/**
 * AI-Powered Scraper Health Monitoring Service
 * Uses DeepSeek AI to analyze scraper health, detect issues, and suggest fixes
 */

import { OpenAI } from 'openai';

interface HealthMetrics {
  totalSearches: number;
  successfulSearches: number;
  failedSearches: number;
  zeroResultSearches: number;
  parseErrors: number;
  browserCrashes: number;
  lastError?: string;
  lastErrorTime?: Date;
  errorPatterns: Record<string, number>; // error type -> count
  averageFlightsReturned: number;
}

interface HealthAlert {
  severity: 'info' | 'warning' | 'critical';
  message: string;
  recommendation?: string;
  timestamp: Date;
}

export class ScraperHealthMonitor {
  private metrics: HealthMetrics = {
    totalSearches: 0,
    successfulSearches: 0,
    failedSearches: 0,
    zeroResultSearches: 0,
    parseErrors: 0,
    browserCrashes: 0,
    errorPatterns: {},
    averageFlightsReturned: 0
  };

  private alerts: HealthAlert[] = [];
  private deepseek: OpenAI;
  private totalFlightsReturned = 0;

  constructor() {
    this.deepseek = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
      defaultHeaders: {
        'HTTP-Referer': 'https://tripzi.app',
        'X-Title': 'Tripzi Travel Platform'
      }
    });
  }

  /**
   * Record a successful search
   */
  recordSuccess(flightCount: number): void {
    this.metrics.totalSearches++;
    this.metrics.successfulSearches++;
    this.totalFlightsReturned += flightCount;
    this.metrics.averageFlightsReturned = this.totalFlightsReturned / this.metrics.successfulSearches;

    if (flightCount === 0) {
      this.metrics.zeroResultSearches++;
      this.checkZeroResultThreshold();
    }

    console.log(`[Health Monitor] ✓ Success: ${flightCount} flights returned (Avg: ${this.metrics.averageFlightsReturned.toFixed(1)})`);
  }

  /**
   * Record a browser error
   */
  recordBrowserError(error: string): void {
    this.metrics.totalSearches++;
    this.metrics.failedSearches++;
    this.metrics.browserCrashes++;
    this.metrics.lastError = error;
    this.metrics.lastErrorTime = new Date();

    this.trackErrorPattern('browser_error');
    
    console.error(`[Health Monitor] ✗ Browser error: ${error}`);
    this.checkBrowserHealthThreshold();
  }

  /**
   * Record a parse error
   */
  recordParseError(error: string): void {
    this.metrics.totalSearches++;
    this.metrics.failedSearches++;
    this.metrics.parseErrors++;
    this.metrics.lastError = error;
    this.metrics.lastErrorTime = new Date();

    this.trackErrorPattern('parse_error');
    
    console.error(`[Health Monitor] ✗ Parse error: ${error}`);
    this.checkParseErrorThreshold();
  }

  /**
   * Track error patterns for AI analysis
   */
  private trackErrorPattern(errorType: string): void {
    if (!this.metrics.errorPatterns[errorType]) {
      this.metrics.errorPatterns[errorType] = 0;
    }
    this.metrics.errorPatterns[errorType]++;
  }

  /**
   * Check if zero-result rate is concerning
   */
  private checkZeroResultThreshold(): void {
    const zeroResultRate = this.metrics.zeroResultSearches / this.metrics.totalSearches;
    
    if (zeroResultRate > 0.5 && this.metrics.totalSearches > 10) {
      this.addAlert({
        severity: 'critical',
        message: `High zero-result rate: ${(zeroResultRate * 100).toFixed(1)}% of searches return no flights`,
        recommendation: 'Google Flights may have changed their UI or blocked scraping. Verify manually.',
        timestamp: new Date()
      });
    }
  }

  /**
   * Check browser health threshold
   */
  private checkBrowserHealthThreshold(): void {
    const browserErrorRate = this.metrics.browserCrashes / this.metrics.totalSearches;
    
    if (browserErrorRate > 0.3 && this.metrics.totalSearches > 5) {
      this.addAlert({
        severity: 'critical',
        message: `High browser crash rate: ${(browserErrorRate * 100).toFixed(1)}%`,
        recommendation: 'Browser may need restart or Chromium path may be incorrect.',
        timestamp: new Date()
      });
    }
  }

  /**
   * Check parse error threshold
   */
  private checkParseErrorThreshold(): void {
    const parseErrorRate = this.metrics.parseErrors / this.metrics.totalSearches;
    
    if (parseErrorRate > 0.4 && this.metrics.totalSearches > 5) {
      this.addAlert({
        severity: 'critical',
        message: `High parse error rate: ${(parseErrorRate * 100).toFixed(1)}%`,
        recommendation: 'Google Flights DOM structure may have changed. Update selectors.',
        timestamp: new Date()
      });
    }
  }

  /**
   * Add health alert
   */
  private addAlert(alert: HealthAlert): void {
    this.alerts.push(alert);
    
    // Keep only last 50 alerts
    if (this.alerts.length > 50) {
      this.alerts = this.alerts.slice(-50);
    }

    console.warn(`[Health Monitor] ${alert.severity.toUpperCase()}: ${alert.message}`);
  }

  /**
   * Get current health metrics
   */
  getMetrics(): HealthMetrics {
    return { ...this.metrics };
  }

  /**
   * Get recent alerts
   */
  getAlerts(limit: number = 10): HealthAlert[] {
    return this.alerts.slice(-limit);
  }

  /**
   * Calculate health score (0-100)
   */
  getHealthScore(): number {
    if (this.metrics.totalSearches === 0) return 100;

    const successRate = this.metrics.successfulSearches / this.metrics.totalSearches;
    const zeroResultPenalty = (this.metrics.zeroResultSearches / this.metrics.totalSearches) * 0.3;
    const browserPenalty = (this.metrics.browserCrashes / this.metrics.totalSearches) * 0.5;
    const parsePenalty = (this.metrics.parseErrors / this.metrics.totalSearches) * 0.4;

    const score = Math.max(0, Math.min(100, 
      (successRate * 100) - (zeroResultPenalty * 100) - (browserPenalty * 100) - (parsePenalty * 100)
    ));

    return Math.round(score);
  }

  /**
   * Get AI-powered health analysis using DeepSeek
   */
  async getAIHealthAnalysis(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    summary: string;
    recommendations: string[];
  }> {
    const score = this.getHealthScore();
    const recentAlerts = this.getAlerts(5);

    try {
      const prompt = `Analyze the following scraper health metrics and provide a concise status report:

Health Score: ${score}/100
Total Searches: ${this.metrics.totalSearches}
Success Rate: ${((this.metrics.successfulSearches / this.metrics.totalSearches) * 100).toFixed(1)}%
Zero Results: ${this.metrics.zeroResultSearches} (${((this.metrics.zeroResultSearches / this.metrics.totalSearches) * 100).toFixed(1)}%)
Browser Crashes: ${this.metrics.browserCrashes}
Parse Errors: ${this.metrics.parseErrors}
Average Flights/Search: ${this.metrics.averageFlightsReturned.toFixed(1)}

Error Patterns: ${JSON.stringify(this.metrics.errorPatterns)}

Recent Alerts:
${recentAlerts.map(a => `- [${a.severity}] ${a.message}`).join('\n') || 'None'}

Provide:
1. Overall status (healthy/degraded/critical)
2. Brief 2-sentence summary
3. Top 3 actionable recommendations (if any issues detected)

Response format (JSON):
{
  "status": "healthy|degraded|critical",
  "summary": "...",
  "recommendations": ["...", "...", "..."]
}`;

      const response = await this.deepseek.chat.completions.create({
        model: 'deepseek/deepseek-r1',
        messages: [
          {
            role: 'system',
            content: 'You are a technical monitoring expert analyzing web scraper health metrics. Provide concise, actionable insights.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 500,
        response_format: { type: 'json_object' }
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      console.log('[Health Monitor] 🤖 DeepSeek Analysis:', analysis);
      
      return {
        status: analysis.status || 'healthy',
        summary: analysis.summary || 'No analysis available',
        recommendations: analysis.recommendations || []
      };

    } catch (error: any) {
      console.error('[Health Monitor] DeepSeek analysis failed:', error.message);
      
      // Fallback to rule-based analysis
      return this.getRuleBasedAnalysis(score);
    }
  }

  /**
   * Fallback rule-based analysis (when AI fails)
   */
  private getRuleBasedAnalysis(score: number): {
    status: 'healthy' | 'degraded' | 'critical';
    summary: string;
    recommendations: string[];
  } {
    if (score >= 80) {
      return {
        status: 'healthy',
        summary: 'Scraper is operating normally with good success rates and minimal errors.',
        recommendations: []
      };
    } else if (score >= 50) {
      return {
        status: 'degraded',
        summary: 'Scraper is experiencing some issues but still functional. Monitor closely.',
        recommendations: [
          'Check browser connectivity and restart if needed',
          'Verify Google Flights accessibility',
          'Review recent error logs for patterns'
        ]
      };
    } else {
      return {
        status: 'critical',
        summary: 'Scraper is severely degraded with high failure rates. Immediate action required.',
        recommendations: [
          'Restart browser instance immediately',
          'Verify Chromium path and permissions',
          'Check if Google Flights has changed their UI structure',
          'Consider fallback to Oxylabs API temporarily'
        ]
      };
    }
  }

  /**
   * Reset metrics (for testing or scheduled reset)
   */
  resetMetrics(): void {
    this.metrics = {
      totalSearches: 0,
      successfulSearches: 0,
      failedSearches: 0,
      zeroResultSearches: 0,
      parseErrors: 0,
      browserCrashes: 0,
      errorPatterns: {},
      averageFlightsReturned: 0
    };
    this.totalFlightsReturned = 0;
    this.alerts = [];
    console.log('[Health Monitor] Metrics reset');
  }
}

// Singleton instance
export const scraperHealthMonitor = new ScraperHealthMonitor();
