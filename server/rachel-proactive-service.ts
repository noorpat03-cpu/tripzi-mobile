import axios from 'axios';
import { JourneyStateService, type JourneyState, type JourneyPhase } from './journey-state-service';
import { log } from './vite';
import { TSAWaitTimeService } from './tsa-wait-time-service';

/**
 * Rachel Proactive Service
 * 
 * Generates AI-powered proactive notifications for travelers based on their journey state.
 * Rachel provides personalized engagement throughout the entire travel journey:
 * - Pre-departure briefings (48h, 24h)
 * - Welcome messages on arrival
 * - Daily briefings during trip
 * - Departure day reminders
 * - Location-aware suggestions
 */

interface ProactiveMessage {
  title: string;
  body: string;
  type: 'welcome' | 'daily_briefing' | 'departure_reminder' | 'suggestion';
  priority: 'high' | 'medium' | 'low';
}

export class RachelProactiveService {
  
  /**
   * Generate welcome message when user arrives at destination
   */
  static async generateWelcomeMessage(
    userId: string,
    journeyState: JourneyState
  ): Promise<ProactiveMessage | null> {
    try {
      // Check if user has already been welcomed to this location
      const { currentCity, todaysBookings } = journeyState;
      
      if (!currentCity) return null;
      
      // Use DeepSeek to generate personalized welcome
      const prompt = `You are Rachel, an AI travel companion. A traveler has just arrived in ${currentCity}. 
      
Today's itinerary: ${todaysBookings.length > 0 ? JSON.stringify(todaysBookings) : 'No bookings scheduled'}

Generate a warm, brief welcome message (2-3 sentences) that:
1. Welcomes them to the city
2. Mentions today's key activities if any
3. Offers to help with recommendations

Keep it friendly, concise, and helpful.`;

      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: 'deepseek/deepseek-chat',
          messages: [
            { role: 'system', content: 'You are Rachel, a friendly AI travel companion. Be warm, concise, and helpful.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const messageBody = response.data.choices[0]?.message?.content || 
        `Welcome to ${currentCity}! I'm here to help make your trip amazing. Let me know if you need any recommendations!`;

      return {
        title: `Welcome to ${currentCity}! 🌍`,
        body: messageBody,
        type: 'welcome',
        priority: 'high'
      };
    } catch (error) {
      log(`[Rachel Proactive] Error generating welcome message: ${error}`);
      return null;
    }
  }

  /**
   * Generate daily morning briefing during trip
   */
  static async generateDailyBriefing(
    userId: string,
    journeyState: JourneyState
  ): Promise<ProactiveMessage | null> {
    try {
      const { currentCity, todaysBookings, upcomingBookings, phase } = journeyState;
      
      if (!currentCity || phase === 'post_trip' || phase === 'pre_departure') {
        return null;
      }

      // Generate AI briefing about today
      const prompt = `You are Rachel, an AI travel companion. Generate a morning briefing for a traveler currently in ${currentCity}.

Today's bookings: ${todaysBookings.length > 0 ? JSON.stringify(todaysBookings.map(b => ({
        type: b.type,
        name: b.hotelName || b.activityName || b.airline,
        time: b.startDate || b.checkInDate || b.activityDate
      }))) : 'Free day - no bookings'}

Upcoming bookings: ${upcomingBookings.slice(0, 2).map(b => ({
        type: b.type,
        when: b.startDate || b.checkInDate || b.activityDate
      }))}

Create a brief morning briefing (2-3 sentences) that:
1. Summarizes today's activities
2. Provides a helpful tip or reminder
3. Maintains an upbeat, supportive tone

Keep it concise and actionable.`;

      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: 'deepseek/deepseek-chat',
          messages: [
            { role: 'system', content: 'You are Rachel, a friendly AI travel companion. Be helpful and concise.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const messageBody = response.data.choices[0]?.message?.content || 
        `Good morning! ${todaysBookings.length > 0 ? 'You have activities planned today.' : 'It looks like you have a free day today.'} Let me know if you need any help!`;

      return {
        title: `Good Morning! ☀️`,
        body: messageBody,
        type: 'daily_briefing',
        priority: 'medium'
      };
    } catch (error) {
      log(`[Rachel Proactive] Error generating daily briefing: ${error}`);
      return null;
    }
  }

  /**
   * Generate 24-hour check-in reminder
   * Sent when flight is exactly 24 hours away (airlines open check-in at this time)
   */
  static async generate24HourCheckInReminder(
    userId: string,
    flight: any
  ): Promise<ProactiveMessage | null> {
    try {
      const flightDetails = flight.details || {};
      const airline = flightDetails.airline || flight.airline || 'Unknown';
      const flightNumber = flightDetails.flightNumber || flight.flightNumber || 'Unknown';
      const departureAirport = flightDetails.departure?.airport || 'your departure airport';
      const arrivalAirport = flightDetails.arrival?.airport || 'your destination';

      const prompt = `You are Rachel, an AI travel companion. A traveler's flight is now 24 hours away and online check-in just opened.

Flight details:
- Airline: ${airline}
- Flight: ${flightNumber}
- Route: ${departureAirport} → ${arrivalAirport}

Create an enthusiastic check-in reminder (2-3 sentences) that:
1. Informs them check-in is now open
2. Encourages them to check in early to secure better seats
3. Offers to help with any last-minute trip needs

Keep it upbeat and helpful.`;

      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: 'deepseek/deepseek-chat',
          messages: [
            { role: 'system', content: 'You are Rachel, an enthusiastic AI travel companion. Be upbeat and helpful.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 200
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const messageBody = response.data.choices[0]?.message?.content || 
        `✈️ Check-in is now open for your ${airline} flight! I recommend checking in early to secure the best seat. Let me know if you need any help preparing for your trip!`;

      return {
        title: `Check-In Now Open! ✈️`,
        body: messageBody,
        type: 'departure_reminder',
        priority: 'high'
      };
    } catch (error) {
      log(`[Rachel Proactive] Error generating 24-hour check-in reminder: ${error}`);
      return null;
    }
  }

  /**
   * Generate departure day reminder with TSA wait time
   */
  static async generateDepartureReminder(
    userId: string,
    journeyState: JourneyState
  ): Promise<ProactiveMessage | null> {
    try {
      const { currentCity, todaysBookings, activeFlights } = journeyState;
      
      // Find today's departure flight
      const departureFlight = todaysBookings.find(b => 
        b.type === 'flight' && (b.departureDate || b.startDate)
      );

      if (!departureFlight) return null;

      const departureTime = departureFlight.departureDate || departureFlight.startDate;
      const departureAirport = departureFlight.departureAirport || 'Unknown';
      
      // Get TSA wait time estimate for departure airport
      let tsaInfo = null;
      if (departureAirport !== 'Unknown') {
        try {
          const flightDepartureTime = new Date(departureTime);
          tsaInfo = await TSAWaitTimeService.getWaitTime(departureAirport, flightDepartureTime);
          log(`[Rachel] TSA wait time for ${departureAirport}: ${tsaInfo.currentWaitTime} (${tsaInfo.source})`);
        } catch (error) {
          log(`[Rachel] Failed to get TSA wait time: ${error}`);
        }
      }
      
      const prompt = `You are Rachel, an AI travel companion. A traveler has a departure flight today from ${currentCity}.

Flight details:
- Airline: ${departureFlight.airline || 'Unknown'}
- Flight: ${departureFlight.flightNumber || 'Unknown'}
- Departure: ${departureTime}
- Airport: ${departureAirport}

${tsaInfo ? `Security checkpoint info:
- Current TSA wait time: ${tsaInfo.currentWaitTime}
- ${tsaInfo.recommendation}` : ''}

Create a helpful departure reminder (2-3 sentences) that:
1. Reminds them about the flight
2. ${tsaInfo ? 'Mentions the current security wait time' : 'Suggests arriving at airport with sufficient time'}
3. Offers last-minute assistance

Keep it helpful and reassuring.`;

      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: 'deepseek/deepseek-chat',
          messages: [
            { role: 'system', content: 'You are Rachel, a friendly AI travel companion. Be helpful and reassuring.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 250
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const messageBody = response.data.choices[0]?.message?.content || 
        `Don't forget your flight today! ${tsaInfo ? `Current TSA wait time is ${tsaInfo.currentWaitTime}.` : ''} Make sure to arrive at the airport with plenty of time. Safe travels!`;

      return {
        title: `Departure Day Reminder ✈️`,
        body: messageBody,
        type: 'departure_reminder',
        priority: 'high'
      };
    } catch (error) {
      log(`[Rachel Proactive] Error generating departure reminder: ${error}`);
      return null;
    }
  }

  /**
   * Determine what notification to send based on journey state
   */
  static async determineProactiveAction(
    userId: string,
    userPreferences: any
  ): Promise<ProactiveMessage | null> {
    try {
      // Check user's proactivity preference
      const proactivityLevel = userPreferences?.rachelProactivityLevel || 'moderate';
      
      log(`[Rachel Proactive] Checking user ${userId}, proactivity level: ${proactivityLevel}`);
      
      if (proactivityLevel === 'stand_down') {
        log(`[Rachel Proactive] User is in stand_down mode - skipping`);
        return null; // User requested no proactive messages
      }

      // Get current journey state
      const journeyState = await JourneyStateService.getUserJourneyState(userId);
      
      if (!journeyState) {
        log(`[Rachel Proactive] No journey state found`);
        return null;
      }

      const { phase, todaysBookings, currentCity } = journeyState;
      
      log(`[Rachel Proactive] 🎯 Phase: ${phase}, City: ${currentCity || 'unknown'}, Today's bookings: ${todaysBookings.length}`);

      // Determine what notification to send based on phase
      switch (phase) {
        case 'departure_soon':
          log(`[Rachel Proactive] Generating departure reminder`);
          // Send departure reminder if flight is today
          return await this.generateDepartureReminder(userId, journeyState);
          
        case 'at_destination':
          log(`[Rachel Proactive] Generating daily briefing for ${currentCity}`);
          // Send daily briefing in the morning (this will be called by cron at specific time)
          return await this.generateDailyBriefing(userId, journeyState);
          
        case 'in_transit':
          log(`[Rachel Proactive] User in transit - skipping notifications`);
          // Don't send notifications while in flight
          return null;
          
        case 'returning_home':
          log(`[Rachel Proactive] User returning home - sending safe travels message`);
          // Send safe travels message
          return {
            title: 'Safe Travels Home! 🏠',
            body: 'Hope you had an amazing trip! Let me know when you want to start planning your next adventure.',
            type: 'welcome',
            priority: 'medium'
          };
          
        default:
          log(`[Rachel Proactive] Phase "${phase}" - no notification to send`);
          return null;
      }
    } catch (error) {
      log(`[Rachel Proactive] Error determining proactive action: ${error}`);
      return null;
    }
  }
}
