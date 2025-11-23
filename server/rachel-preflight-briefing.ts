import { Resend } from 'resend';
import { db } from './db';
import { users, cities, flightTracking, travelBookings } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { getAirlineCheckInLink } from './airline-checkin-links';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_DEEPSEEKBACKUP_KEY;
const DEEPSEEK_MODEL = 'deepseek/deepseek-chat';

interface FlightBriefingData {
  flight: any;
  user: any;
  departureCity: any;
  arrivalCity: any;
  weather: any;
}

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  const connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key, 
    fromEmail: connectionSettings.settings.from_email
  };
}

// Cache Resend credentials to reduce connector lookups during busy cron cycles
let cachedResendCredentials: { client: Resend; fromEmail: string } | null = null;
let credentialsCacheTime: number = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getResendClient() {
  const now = Date.now();
  
  // Return cached credentials if still valid
  if (cachedResendCredentials && (now - credentialsCacheTime) < CACHE_TTL) {
    return cachedResendCredentials;
  }
  
  // Fetch fresh credentials
  const { apiKey, fromEmail } = await getCredentials();
  cachedResendCredentials = {
    client: new Resend(apiKey),
    fromEmail: fromEmail || 'onboarding@resend.dev'
  };
  credentialsCacheTime = now;
  
  return cachedResendCredentials;
}

async function generateRachelInsights(briefingData: FlightBriefingData): Promise<string> {
  if (!OPENROUTER_API_KEY) {
    return getDefaultInsights(briefingData);
  }

  try {
    const prompt = buildRachelPrompt(briefingData);
    
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://tripzi.app',
        'X-Title': 'Tripzi Rachel AI'
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          {
            role: 'system',
            content: `You are Rachel, Tripzi's warm and knowledgeable AI travel companion. You're writing a personalized pre-flight briefing email to help a traveler prepare for their upcoming journey. Be helpful, friendly, and informative. Include practical tips, weather insights, and local knowledge. Keep your tone conversational and caring. Format your response in clear sections with helpful headers.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 1500
      })
    });

    if (!response.ok) {
      console.error('Rachel AI error:', response.statusText);
      return getDefaultInsights(briefingData);
    }

    const data = await response.json();
    const insights = data.choices?.[0]?.message?.content;
    
    if (insights) {
      return insights.trim();
    }
    
    return getDefaultInsights(briefingData);
  } catch (error) {
    console.error('Error generating Rachel insights:', error);
    return getDefaultInsights(briefingData);
  }
}

function buildRachelPrompt(briefingData: FlightBriefingData): string {
  const { flight, user, departureCity, arrivalCity, weather } = briefingData;
  
  const departureTime = new Date(flight.scheduledDepartureUtc).toLocaleString('en-US', {
    timeZone: flight.departureTimezone || 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  const arrivalTime = new Date(flight.scheduledArrivalUtc).toLocaleString('en-US', {
    timeZone: flight.arrivalTimezone || 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  return `Generate a warm, personalized 24-hour pre-flight travel briefing for ${user.firstName || 'the traveler'}.

**Flight Details:**
- Flight: ${flight.airline}${flight.flightNumber}
- From: ${flight.departureAirport} (${departureCity?.name || 'Unknown'})
- To: ${flight.arrivalAirport} (${arrivalCity?.name || 'Unknown'})
- Departure: ${departureTime}
- Arrival: ${arrivalTime}

**Destination Weather:**
${weather ? `Temperature: ${weather.temperature}°C, Conditions: ${weather.weatherDescription}` : 'Weather data unavailable'}

**Destination Info:**
${arrivalCity ? `City: ${arrivalCity.name}, ${arrivalCity.country}
Currency: ${arrivalCity.currency} (${arrivalCity.currencySymbol})
Timezone: ${arrivalCity.timezone || 'Unknown'}` : 'Limited destination data available'}

Please provide:
1. **Check-in Reminder** - Friendly reminder about online check-in (mention it's usually available 24 hours before departure)
2. **Travel to Airport** - Suggest when to leave for the airport (recommend 2-3 hours before international flights, 90 minutes for domestic)
3. **Destination Weather & Packing Tips** - What to expect and what to bring based on current weather
4. **Local Insights** - Brief helpful tips about the destination (currency, culture, transportation, must-knows)
5. **Pro Tips** - Any other helpful travel advice specific to this journey

Keep it friendly, personal, and genuinely helpful. Use emojis sparingly and naturally.`;
}

function getDefaultInsights(briefingData: FlightBriefingData): string {
  const { flight, arrivalCity, weather } = briefingData;
  
  return `
**Check-in Reminder** ✈️
Your flight ${flight.airline}${flight.flightNumber} departs in 24 hours! Most airlines open online check-in now. Head to your airline's website or app to check in and select your seat.

**Getting to the Airport** 🚗
Plan to arrive at ${flight.departureAirport} at least 2-3 hours before your international flight (or 90 minutes for domestic). Factor in traffic and security wait times.

**Destination Weather** 🌤️
${weather ? `Current conditions in ${arrivalCity?.name || 'your destination'}: ${weather.temperature}°C, ${weather.weatherDescription}. Pack accordingly!` : `Check the local weather forecast for ${arrivalCity?.name || 'your destination'} to pack appropriately.`}

**Local Currency** 💰
${arrivalCity ? `The local currency is ${arrivalCity.currency} (${arrivalCity.currencySymbol}). Consider exchanging some cash or notifying your bank about your travel.` : 'Remember to check the local currency and notify your bank.'}

**Travel Tips** 💡
• Charge all your devices before departure
• Keep important documents easily accessible
• Stay hydrated during the flight
• Download offline maps of your destination

Have a wonderful trip! Safe travels! ✈️
  `.trim();
}

// Helper to find city by airport IATA code
async function findCityByAirportCode(iataCode: string): Promise<any> {
  try {
    // Common IATA code to city mappings for major airports
    const airportCityMap: { [key: string]: string } = {
      'JFK': 'New York', 'LAX': 'Los Angeles', 'ORD': 'Chicago', 'DFW': 'Dallas',
      'DEN': 'Denver', 'SFO': 'San Francisco', 'LAS': 'Las Vegas', 'SEA': 'Seattle',
      'MIA': 'Miami', 'MCO': 'Orlando', 'EWR': 'New York', 'BOS': 'Boston',
      'LHR': 'London', 'CDG': 'Paris', 'FRA': 'Frankfurt', 'AMS': 'Amsterdam',
      'MAD': 'Madrid', 'FCO': 'Rome', 'DXB': 'Dubai', 'HKG': 'Hong Kong',
      'SIN': 'Singapore', 'NRT': 'Tokyo', 'ICN': 'Seoul', 'PEK': 'Beijing',
      'SYD': 'Sydney', 'MEL': 'Melbourne', 'YYZ': 'Toronto', 'YVR': 'Vancouver',
      'GRU': 'São Paulo', 'MEX': 'Mexico City', 'LIM': 'Lima', 'BOG': 'Bogotá'
    };
    
    const cityName = airportCityMap[iataCode];
    if (cityName) {
      return await db.query.cities.findFirst({
        where: eq(cities.name, cityName)
      });
    }
    
    return null;
  } catch (error) {
    console.error(`Error finding city for airport ${iataCode}:`, error);
    return null;
  }
}

async function getDestinationWeather(cityId: number): Promise<any> {
  try {
    const city = await db.query.cities.findFirst({
      where: eq(cities.id, cityId)
    });

    if (!city || !city.latitude || !city.longitude) {
      return null;
    }

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current_weather=true`;
    const weatherResponse = await fetch(weatherUrl);
    
    if (!weatherResponse.ok) {
      return null;
    }

    const weatherData = await weatherResponse.json();
    const weatherCode = weatherData.current_weather.weathercode;
    const temperature = Math.round(weatherData.current_weather.temperature);
    
    const weatherMap: { [key: number]: string } = {
      0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
      45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
      61: "Light rain", 63: "Rain", 65: "Heavy rain",
      71: "Light snow", 73: "Snow", 75: "Heavy snow",
      80: "Rain showers", 81: "Rain showers", 82: "Heavy rain showers",
      95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm"
    };
    
    return {
      temperature,
      weatherDescription: weatherMap[weatherCode] || "N/A"
    };
  } catch (error) {
    console.error('Error fetching destination weather:', error);
    return null;
  }
}

/**
 * Generate pre-flight briefing email content (HTML + subject) without sending
 * Used by fanout service to send to ALL trip recipients
 */
export async function generatePreFlightBriefingEmail(flightTrackingId: number): Promise<{ subject: string; html: string } | null> {
  try {
    console.log(`📧 Generating Rachel's pre-flight briefing content for flight ${flightTrackingId}...`);

    // Get flight tracking data
    const flight = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.id, flightTrackingId)
    });

    if (!flight) {
      console.error(`Flight tracking ${flightTrackingId} not found`);
      return null;
    }

    // Get user data (for first name personalization)
    const user = await db.query.users.findFirst({
      where: eq(users.id, flight.userId)
    });

    if (!user) {
      console.error(`User ${flight.userId} not found`);
      return null;
    }

    // Get booking to find city IDs
    const booking = await db.query.travelBookings.findFirst({
      where: eq(travelBookings.id, flight.bookingId)
    });

    let departureCity = null;
    let arrivalCity = null;

    // Expand destination matching - try IATA codes and city names
    if (booking?.details) {
      const details = booking.details as any;
      
      // Try to find departure city (by name or by IATA code lookup)
      if (details.departure?.city) {
        departureCity = await db.query.cities.findFirst({
          where: eq(cities.name, details.departure.city)
        });
      }
      
      // If not found, try using IATA code from flight object
      if (!departureCity && flight.departureAirport) {
        departureCity = await findCityByAirportCode(flight.departureAirport);
      }
      
      // Try to find arrival city (by name or by IATA code lookup)
      if (details.arrival?.city) {
        arrivalCity = await db.query.cities.findFirst({
          where: eq(cities.name, details.arrival.city)
        });
      }
      
      // If not found, try using IATA code from flight object
      if (!arrivalCity && flight.arrivalAirport) {
        arrivalCity = await findCityByAirportCode(flight.arrivalAirport);
      }
    }

    // Get destination weather
    const weather = arrivalCity ? await getDestinationWeather(arrivalCity.id) : null;

    // Prepare briefing data
    const briefingData: FlightBriefingData = {
      flight,
      user,
      departureCity,
      arrivalCity,
      weather
    };

    // Generate Rachel's AI insights
    const rachelInsights = await generateRachelInsights(briefingData);

    const departureTime = new Date(flight.scheduledDepartureUtc).toLocaleString('en-US', {
      timeZone: flight.departureTimezone || 'UTC',
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    const arrivalTime = new Date(flight.scheduledArrivalUtc).toLocaleString('en-US', {
      timeZone: flight.arrivalTimezone || 'UTC',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    const checkInLink = getAirlineCheckInLink(flight.airline);
    const html = generateBriefingHTML(flight, user, departureTime, arrivalTime, rachelInsights, arrivalCity, checkInLink);

    return {
      subject: `✈️ Your Flight Tomorrow: ${flight.airline}${flight.flightNumber} - Rachel's Travel Briefing`,
      html
    };
  } catch (error: any) {
    console.error('❌ Error generating Rachel pre-flight briefing:', error.message);
    return null;
  }
}

/**
 * Send pre-flight briefing to flight owner only (legacy function)
 * For trips with multiple people, use generatePreFlightBriefingEmail() + fanout service instead
 */
export async function sendRachelPreFlightBriefing(flightTrackingId: number): Promise<boolean> {
  try {
    console.log(`📧 Preparing Rachel's pre-flight briefing for flight ${flightTrackingId}...`);

    // Get flight tracking data
    const flight = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.id, flightTrackingId)
    });

    if (!flight) {
      console.error(`Flight tracking ${flightTrackingId} not found`);
      return false;
    }

    // Get user data
    const user = await db.query.users.findFirst({
      where: eq(users.id, flight.userId)
    });

    if (!user?.email) {
      console.error(`No email found for user ${flight.userId}`);
      return false;
    }

    // Generate email content
    const emailContent = await generatePreFlightBriefingEmail(flightTrackingId);
    if (!emailContent) {
      return false;
    }

    // Send email via Resend (using cached credentials)
    const { client, fromEmail } = await getResendClient();

    const { data, error } = await client.emails.send({
      from: fromEmail,
      to: user.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: `Hi ${user.firstName || 'there'},\n\nYour flight ${flight.airline}${flight.flightNumber} departs tomorrow!\n\nHave a wonderful trip!\n\n- Rachel, your Tripzi AI companion`
    });

    if (error) {
      console.error('❌ Resend briefing error:', error);
      return false;
    }

    console.log(`✅ Rachel's pre-flight briefing sent to ${user.email}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('❌ Error sending Rachel pre-flight briefing:', error.message);
    return false;
  }
}

function generateBriefingHTML(
  flight: any,
  user: any,
  departureTime: string,
  arrivalTime: string,
  rachelInsights: string,
  arrivalCity: any,
  checkInLink: string
): string {
  // Convert markdown-style insights to HTML with proper list wrapping
  const lines = rachelInsights.split('\n');
  const htmlParts: string[] = [];
  let inList = false;
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    if (!trimmed) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      htmlParts.push('<br>');
      continue;
    }
    
    if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      htmlParts.push(`<h3 style="color: #0EA5E9; margin: 25px 0 15px 0; font-size: 18px;">${trimmed.replace(/\*\*/g, '')}</h3>`);
      continue;
    }
    
    if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
      if (!inList) {
        htmlParts.push('<ul style="margin: 10px 0; padding-left: 20px;">');
        inList = true;
      }
      htmlParts.push(`<li style="margin: 8px 0;">${trimmed.substring(1).trim()}</li>`);
      continue;
    }
    
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
    htmlParts.push(`<p style="margin: 12px 0; line-height: 1.6;">${trimmed}</p>`);
  }
  
  // Close any open list
  if (inList) {
    htmlParts.push('</ul>');
  }
  
  const insightsHTML = htmlParts.join('\n');

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.6; color: #1f2937; margin: 0; padding: 0; background: #f9fafb; }
    .container { max-width: 650px; margin: 0 auto; background: white; }
    .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 40px 30px; text-align: center; }
    .rachel-intro { background: #F0F9FF; border-left: 4px solid #0EA5E9; padding: 20px; margin: 20px 0; border-radius: 8px; }
    .flight-card { background: white; border: 2px solid #E5E7EB; border-radius: 12px; padding: 25px; margin: 25px 0; }
    .flight-route { display: flex; align-items: center; justify-content: space-between; margin: 20px 0; }
    .airport { text-align: center; flex: 1; }
    .airport-code { font-size: 32px; font-weight: bold; color: #0EA5E9; }
    .airport-name { font-size: 14px; color: #6B7280; margin-top: 5px; }
    .flight-arrow { font-size: 32px; color: #9CA3AF; margin: 0 20px; }
    .time-info { background: #F9FAFB; padding: 15px; border-radius: 8px; margin: 15px 0; }
    .content { padding: 30px; }
    .insights { background: #FAFAFA; padding: 25px; border-radius: 12px; margin: 25px 0; }
    .footer { background: #1F2937; color: white; padding: 30px; text-align: center; }
    .button { display: inline-block; background: #0EA5E9; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; margin: 15px 0; font-weight: 600; }
    ul { margin: 10px 0; padding-left: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div style="font-size: 48px; margin-bottom: 10px;">✈️</div>
      <h1 style="margin: 10px 0; font-size: 28px;">Your Flight is Tomorrow!</h1>
      <p style="font-size: 18px; margin: 10px 0; opacity: 0.95;">Personal Travel Briefing from Rachel</p>
    </div>

    <div class="content">
      <div class="rachel-intro">
        <p style="margin: 0; font-size: 16px;">
          <strong>Hi ${user.firstName || 'there'}! 👋</strong><br>
          I'm Rachel, your AI travel companion. I've prepared everything you need to know for your flight tomorrow. Let's make sure you're fully prepared for a smooth journey!
        </p>
      </div>

      <div class="flight-card">
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="font-size: 24px; font-weight: bold; color: #0EA5E9;">${flight.airline} ${flight.flightNumber}</div>
          ${flight.gate ? `<div style="color: #6B7280; margin-top: 5px;">Gate ${flight.gate}${flight.terminal ? ` • Terminal ${flight.terminal}` : ''}</div>` : ''}
        </div>

        <div class="flight-route">
          <div class="airport">
            <div class="airport-code">${flight.departureAirport}</div>
            <div class="airport-name">${departureTime}</div>
          </div>
          <div class="flight-arrow">→</div>
          <div class="airport">
            <div class="airport-code">${flight.arrivalAirport}</div>
            <div class="airport-name">${arrivalTime}</div>
          </div>
        </div>

        ${arrivalCity ? `
        <div class="time-info">
          <strong>Destination:</strong> ${arrivalCity.name}, ${arrivalCity.country}<br>
          <strong>Currency:</strong> ${arrivalCity.currency} (${arrivalCity.currencySymbol})<br>
          ${arrivalCity.timezone ? `<strong>Timezone:</strong> ${arrivalCity.timezone}` : ''}
        </div>
        ` : ''}
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${checkInLink}" 
           style="display: inline-block; background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 16px 40px; border-radius: 8px; text-decoration: none; font-size: 18px; font-weight: bold; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          ✈️ Check In Now
        </a>
        <p style="font-size: 14px; color: #6B7280; margin-top: 10px;">
          Get your boarding pass and secure your preferred seat
        </p>
      </div>

      <div class="insights">
        <h2 style="color: #0EA5E9; margin: 0 0 20px 0; font-size: 22px;">📋 Your Travel Briefing</h2>
        ${insightsHTML}
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="https://tripzi.app/itinerary" class="button">View Full Itinerary →</a>
      </div>

      <div style="background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 20px; border-radius: 8px; margin: 25px 0;">
        <strong style="color: #92400E;">💡 Pro Tip:</strong>
        <p style="margin: 10px 0 0 0; color: #78350F;">Download the Tripzi app for real-time flight updates, gate changes, and delay alerts sent directly to your phone!</p>
      </div>
    </div>

    <div class="footer">
      <div style="font-size: 24px; margin-bottom: 10px;">✈️ Tripzi</div>
      <p style="margin: 10px 0; opacity: 0.9;">Your AI-Powered Travel Companion</p>
      <p style="font-size: 14px; opacity: 0.7; margin: 20px 0 0 0;">
        This briefing was personally prepared by Rachel, your Tripzi AI companion.<br>
        Have a wonderful trip!
      </p>
    </div>
  </div>
</body>
</html>
  `;
}
