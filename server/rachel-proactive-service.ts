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
   * Comprehensive briefing with sightseeing, food, and weather
   * Personalized for individual recipients with their names
   */
  static async generateDailyBriefing(
    userId: string,
    journeyState: JourneyState,
    recipientFirstName?: string
  ): Promise<ProactiveMessage | null> {
    try {
      const { currentCity, todaysBookings, upcomingBookings, phase, currentTrip } = journeyState;
      
      if (!currentCity || phase === 'post_trip' || phase === 'pre_departure') {
        return null;
      }

      // Find hotel booking to get location context
      let hotelLocation = currentCity;
      let hotelName = '';
      const hotelBooking = todaysBookings.find(b => b.type === 'hotel') || 
                          upcomingBookings.find(b => b.type === 'hotel');
      
      if (hotelBooking) {
        hotelName = hotelBooking.hotelName || '';
        hotelLocation = hotelBooking.location || currentCity;
      }

      // Fetch weather data for the city
      let weatherInfo = '';
      try {
        const { getCityById } = await import('./db');
        const city = currentTrip?.cityId ? await getCityById(currentTrip.cityId) : null;
        
        if (city?.latitude && city?.longitude) {
          const weatherResponse = await axios.get(
            `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`
          );
          
          const current = weatherResponse.data.current;
          const daily = weatherResponse.data.daily;
          const temp = Math.round(current.temperature_2m);
          const high = Math.round(daily.temperature_2m_max[0]);
          const low = Math.round(daily.temperature_2m_min[0]);
          
          weatherInfo = `Today's weather: ${temp}°F (High: ${high}°F, Low: ${low}°F)`;
        }
      } catch (error) {
        log(`[Rachel Proactive] Could not fetch weather: ${error}`);
      }

      // Generate comprehensive AI briefing
      const personalGreeting = recipientFirstName ? `Good morning, ${recipientFirstName}!` : 'Good morning!';
      const prompt = `You are Rachel, an AI travel companion. Generate a comprehensive morning briefing for a traveler in ${currentCity}.

START WITH THIS GREETING: "${personalGreeting}"

Then include:

CONTEXT:
${hotelName ? `Staying at: ${hotelName} in ${hotelLocation}` : `Location: ${currentCity}`}
${weatherInfo}

Today's bookings: ${todaysBookings.length > 0 ? JSON.stringify(todaysBookings.map(b => ({
        type: b.type,
        name: b.hotelName || b.activityName || b.airline,
        time: b.startDate || b.checkInDate || b.activityDate
      }))) : 'Free day - no bookings'}

1. Today's Overview - Mention today's activities or that it's a free day
2. Sightseeing Suggestions - ${todaysBookings.length === 0 ? `Recommend 2-3 must-see attractions or activities near ${hotelLocation}. Be specific with names.` : 'If there\'s free time, suggest one nearby attraction'}
3. Food Recommendations - Suggest 1-2 local food specialties or restaurants to try in ${currentCity}
4. Weather Tip - ${weatherInfo ? `Based on the weather (${weatherInfo}), provide a practical tip (what to wear, bring umbrella, etc.)` : 'Remind them to check the weather'}

Keep it conversational, warm, and actionable. Make it feel like a friend giving travel tips. Use natural paragraphs, not numbered lists. Address ${recipientFirstName || 'the traveler'} personally throughout.`;

      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: 'deepseek/deepseek-chat',
          messages: [
            { role: 'system', content: 'You are Rachel, a warm and knowledgeable AI travel companion. Write like a helpful friend who knows the city well.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.8,
          max_tokens: 500
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const messageBody = response.data.choices[0]?.message?.content || 
        `${personalGreeting} ${todaysBookings.length > 0 ? 'You have activities planned today.' : `Today is your free day in ${currentCity}—perfect for exploring at your own pace.`} ${weatherInfo ? weatherInfo + '. ' : ''}Let me know if you need any recommendations!`;

      return {
        title: `Good Morning, ${recipientFirstName || 'Traveler'}! ☀️`,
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
      // NOTE: Daily briefings at 8 AM are handled by sendMorningBriefings() in journey-monitoring-cron
      switch (phase) {
        case 'departure_soon':
          log(`[Rachel Proactive] Generating departure reminder`);
          // Send departure reminder if flight is today
          return await this.generateDepartureReminder(userId, journeyState);
          
        case 'at_destination':
          log(`[Rachel Proactive] User at destination - daily briefings handled by sendMorningBriefings()`);
          // Daily briefings are sent by sendMorningBriefings() at 8 AM with deduplication
          return null;
          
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
