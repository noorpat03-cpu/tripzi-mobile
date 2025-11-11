import axios from 'axios';

interface TSAWaitTimeData {
  airport: string;
  currentWaitTime: string;
  recommendation: string;
  source: 'real-time' | 'estimated' | 'historical';
  confidence: 'high' | 'medium' | 'low';
}

/**
 * TSA Wait Time Service
 * Provides security wait time estimates for airport departure reminders
 * 
 * Data Sources (priority order):
 * 1. TSA MyTSA API (free, official, but intermittently unavailable)
 * 2. Intelligent time-based estimates (always available)
 */
export class TSAWaitTimeService {
  private static readonly TSA_API_BASE = 'http://apps.tsa.dhs.gov/MyTSAWebService/GetTSOWaitTimes.ashx';
  
  /**
   * Get TSA wait time estimate for an airport
   */
  static async getWaitTime(airportCode: string, departureTime: Date): Promise<TSAWaitTimeData> {
    // Try official TSA API first
    const realTimeData = await this.fetchTSAAPIData(airportCode);
    if (realTimeData) {
      return realTimeData;
    }
    
    // Fallback to intelligent time-based estimate
    return this.getIntelligentEstimate(airportCode, departureTime);
  }
  
  /**
   * Try fetching from official TSA MyTSA API
   */
  private static async fetchTSAAPIData(airportCode: string): Promise<TSAWaitTimeData | null> {
    try {
      const response = await axios.get(this.TSA_API_BASE, {
        params: {
          ap: airportCode,
          output: 'json'
        },
        timeout: 5000
      });
      
      if (response.data && Array.isArray(response.data)) {
        // Parse TSA API response (last 25 wait times in 10-minute increments)
        const recentWaitTimes = response.data
          .filter((entry: any) => entry.WaitTime !== undefined)
          .map((entry: any) => entry.WaitTime * 10); // Convert to minutes
        
        if (recentWaitTimes.length > 0) {
          const avgWaitTime = Math.round(
            recentWaitTimes.reduce((a: number, b: number) => a + b, 0) / recentWaitTimes.length
          );
          
          return {
            airport: airportCode,
            currentWaitTime: this.formatWaitTime(avgWaitTime),
            recommendation: this.getRecommendation(avgWaitTime),
            source: 'real-time',
            confidence: 'high'
          };
        }
      }
      
      return null;
    } catch (error) {
      // TSA API unavailable or error - silently fall back
      return null;
    }
  }
  
  /**
   * Generate intelligent estimate based on day/time patterns
   */
  private static getIntelligentEstimate(airportCode: string, departureTime: Date): TSAWaitTimeData {
    const hour = departureTime.getHours();
    const day = departureTime.getDay(); // 0 = Sunday
    const isWeekend = day === 0 || day === 6;
    
    // Peak hours: 5-9 AM and 4-7 PM on weekdays
    const isMorningRush = hour >= 5 && hour <= 9;
    const isEveningRush = hour >= 16 && hour <= 19;
    const isPeakTime = !isWeekend && (isMorningRush || isEveningRush);
    
    // Major hub airports tend to have longer waits
    const majorHubs = ['ATL', 'ORD', 'LAX', 'DFW', 'DEN', 'JFK', 'SFO', 'LAS', 'SEA', 'MCO'];
    const isMajorHub = majorHubs.includes(airportCode.toUpperCase());
    
    let estimatedMinutes: number;
    
    if (isPeakTime && isMajorHub) {
      estimatedMinutes = 25; // Peak time at major hub
    } else if (isPeakTime) {
      estimatedMinutes = 15; // Peak time at regular airport
    } else if (isMajorHub) {
      estimatedMinutes = 15; // Off-peak at major hub
    } else if (isWeekend) {
      estimatedMinutes = 20; // Weekend travel surge
    } else {
      estimatedMinutes = 10; // Off-peak at regular airport
    }
    
    return {
      airport: airportCode,
      currentWaitTime: this.formatWaitTime(estimatedMinutes),
      recommendation: this.getRecommendation(estimatedMinutes),
      source: 'estimated',
      confidence: 'medium'
    };
  }
  
  /**
   * Format wait time into readable string
   */
  private static formatWaitTime(minutes: number): string {
    if (minutes <= 5) return 'Under 5 minutes';
    if (minutes <= 10) return '5-10 minutes';
    if (minutes <= 15) return '10-15 minutes';
    if (minutes <= 20) return '15-20 minutes';
    if (minutes <= 30) return '20-30 minutes';
    return 'Over 30 minutes';
  }
  
  /**
   * Get arrival recommendation based on wait time
   */
  private static getRecommendation(minutes: number): string {
    const disclaimer = '\n\n⚠️ **Disclaimer:** Wait times are estimates based on historical patterns and can change rapidly. Always check airport monitors for real-time status.';
    
    if (minutes <= 10) {
      return 'Security wait times are looking good! TSA recommends arriving 2 hours early for domestic flights.' + disclaimer;
    } else if (minutes <= 20) {
      return 'Moderate security wait expected. TSA recommends arriving 2 hours early for domestic flights.' + disclaimer;
    } else {
      return 'Higher than usual wait times expected. Consider arriving 2.5 hours before your flight.' + disclaimer;
    }
  }
}
