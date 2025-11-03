import { Resend } from 'resend';
import { db } from './db';
import { users, cities, flightTracking, travelBookings, trips } from '../shared/schema';
import { eq, and, gte, lte } from 'drizzle-orm';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_DEEPSEEKBACKUP_KEY;
const DEEPSEEK_MODEL = 'deepseek/deepseek-chat';

interface TripSummaryData {
  flight: any;
  user: any;
  allBookings: any[];
  departureCity: any;
  arrivalCity: any;
  weather: any;
  tripDetails: any;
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

// Cache Resend credentials to reduce connector lookups
let cachedResendCredentials: { client: Resend; fromEmail: string } | null = null;
let credentialsCacheTime: number = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getResendClient() {
  const now = Date.now();
  
  if (cachedResendCredentials && (now - credentialsCacheTime) < CACHE_TTL) {
    return cachedResendCredentials;
  }
  
  const { apiKey, fromEmail } = await getCredentials();
  cachedResendCredentials = {
    client: new Resend(apiKey),
    fromEmail: fromEmail || 'onboarding@resend.dev'
  };
  credentialsCacheTime = now;
  
  return cachedResendCredentials;
}

async function generateRachelExecutiveSummary(summaryData: TripSummaryData): Promise<string> {
  if (!OPENROUTER_API_KEY) {
    return getDefaultExecutiveSummary(summaryData);
  }

  try {
    const prompt = buildExecutiveSummaryPrompt(summaryData);
    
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
            content: `You are Rachel, Tripzi's professional and warm AI travel companion. You're writing a polished, executive-style pre-travel briefing email 48 hours before departure. This is a comprehensive trip overview that helps the traveler see the complete picture of their journey. Be professional yet friendly, thorough yet concise. Format your response with clear sections and helpful headers. If they're missing bookings (hotel, car rental), subtly mention it as a helpful reminder, not a criticism.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      console.error('Rachel AI error:', response.statusText);
      return getDefaultExecutiveSummary(summaryData);
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content;
    
    if (summary) {
      return summary.trim();
    }
    
    return getDefaultExecutiveSummary(summaryData);
  } catch (error) {
    console.error('Error generating Rachel executive summary:', error);
    return getDefaultExecutiveSummary(summaryData);
  }
}

function buildExecutiveSummaryPrompt(summaryData: TripSummaryData): string {
  const { flight, user, allBookings, departureCity, arrivalCity, weather, tripDetails } = summaryData;
  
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

  // Categorize bookings
  const hotels = allBookings.filter(b => b.type === 'hotel');
  const cars = allBookings.filter(b => b.type === 'car');
  const activities = allBookings.filter(b => b.type === 'activity');
  const restaurants = allBookings.filter(b => b.type === 'restaurant');

  let bookingsSummary = `**Your Bookings:**\n`;
  
  if (hotels.length > 0) {
    bookingsSummary += `\n**Hotels (${hotels.length}):**\n`;
    hotels.forEach(h => {
      const details = h.details as any;
      bookingsSummary += `- ${h.title || 'Hotel'}\n`;
      bookingsSummary += `  Check-in: ${h.startDate}${h.startTime ? ` at ${h.startTime}` : ''}\n`;
      if (h.endDate) bookingsSummary += `  Check-out: ${h.endDate}\n`;
      if (details?.address) bookingsSummary += `  Location: ${details.address}\n`;
    });
  }
  
  if (cars.length > 0) {
    bookingsSummary += `\n**Car Rentals (${cars.length}):**\n`;
    cars.forEach(c => {
      bookingsSummary += `- ${c.title || 'Car Rental'}\n`;
      bookingsSummary += `  Pickup: ${c.startDate}${c.startTime ? ` at ${c.startTime}` : ''}\n`;
      if (c.location) bookingsSummary += `  Location: ${c.location}\n`;
    });
  }
  
  if (activities.length > 0) {
    bookingsSummary += `\n**Activities (${activities.length}):**\n`;
    activities.slice(0, 3).forEach(a => {
      bookingsSummary += `- ${a.title} on ${a.startDate}\n`;
    });
    if (activities.length > 3) {
      bookingsSummary += `- ...and ${activities.length - 3} more activities\n`;
    }
  }

  if (restaurants.length > 0) {
    bookingsSummary += `\n**Dining Reservations (${restaurants.length}):**\n`;
    restaurants.slice(0, 2).forEach(r => {
      bookingsSummary += `- ${r.title} on ${r.startDate}${r.startTime ? ` at ${r.startTime}` : ''}\n`;
    });
  }

  return `Generate a polished, executive-style 48-hour pre-travel briefing for ${user.firstName || 'the traveler'}.

**Primary Flight:**
- Flight: ${flight.airline}${flight.flightNumber}
- From: ${flight.departureAirport} (${departureCity?.name || 'Unknown'})
- To: ${flight.arrivalAirport} (${arrivalCity?.name || 'Unknown'})
- Departure: ${departureTime}
- Arrival: ${arrivalTime}

${bookingsSummary}

**Destination Weather (48-hour forecast):**
${weather ? `Temperature: ${weather.temperature}°C, Conditions: ${weather.weatherDescription}` : 'Weather data unavailable'}

**Destination Info:**
${arrivalCity ? `City: ${arrivalCity.name}, ${arrivalCity.country}
Currency: ${arrivalCity.currency} (${arrivalCity.currencySymbol})
Timezone: ${arrivalCity.timezone || 'Unknown'}` : 'Limited destination data available'}

**Missing Bookings to Consider:**
${hotels.length === 0 ? '- No hotel reservation on file (if you need accommodation, book soon!)' : ''}
${cars.length === 0 ? '- No car rental booked (public transport or rideshare available at destination)' : ''}

Please provide a comprehensive executive summary with these sections:

1. **Trip Overview** - Brief snapshot of the journey (1-2 sentences)
2. **Flight Details** - Key info about the primary flight
3. **Accommodations & Transportation** - Summary of hotels and car rentals (or gentle reminder if missing)
4. **Activities & Dining** - Highlight key activities and reservations
5. **Weather & What to Pack** - Forecast and packing recommendations
6. **Pre-Departure Checklist** - Important reminders for the next 48 hours:
   - Passport/ID verification
   - Travel insurance check
   - Download offline maps
   - Notify bank/credit cards
   - Charge all devices
   - Print/save boarding passes
7. **Local Insights** - Currency, customs, transportation tips for ${arrivalCity?.name || 'destination'}

Keep it professional, comprehensive, and actionable. Use a warm but executive tone. Make missing bookings sound like helpful reminders, not warnings.`;
}

function getDefaultExecutiveSummary(summaryData: TripSummaryData): string {
  const { flight, allBookings, arrivalCity, weather } = summaryData;
  
  const hotels = allBookings.filter(b => b.type === 'hotel');
  const cars = allBookings.filter(b => b.type === 'car');
  const activities = allBookings.filter(b => b.type === 'activity');
  
  return `
**Trip Overview** 🌍
Your journey to ${arrivalCity?.name || 'your destination'} departs in 48 hours. Here's your complete travel briefing.

**Flight Details** ✈️
${flight.airline}${flight.flightNumber}
${flight.departureAirport} → ${flight.arrivalAirport}
Departure: ${new Date(flight.scheduledDepartureUtc).toLocaleString()}

**Accommodations & Transportation** 🏨
${hotels.length > 0 ? `✅ Hotel: ${hotels[0].title}
Check-in: ${hotels[0].startDate}` : '⚠️ No hotel reservation found. If you need accommodation, we recommend booking soon to secure the best rates.'}

${cars.length > 0 ? `✅ Car Rental: ${cars[0].title}
Pickup: ${cars[0].startDate}` : '💡 No car rental booked. Public transportation and rideshare services are available at your destination.'}

**Activities** 🎯
${activities.length > 0 ? `${activities.length} activities planned` : 'No activities booked yet'}

**Weather & Packing** 🌤️
${weather ? `Expected conditions: ${weather.temperature}°C, ${weather.weatherDescription}
Pack layers and check the forecast closer to departure.` : 'Check the local weather forecast to pack appropriately.'}

**Pre-Departure Checklist** ✓
- [ ] Verify passport validity (6+ months remaining)
- [ ] Notify bank/credit cards of travel
- [ ] Download offline maps for ${arrivalCity?.name || 'destination'}
- [ ] Save digital copies of important documents
- [ ] Check airline baggage policies
- [ ] Charge all devices and bring adapters

**Local Insights** 💰
${arrivalCity ? `Currency: ${arrivalCity.currency} (${arrivalCity.currencySymbol})
Consider exchanging some cash or using ATMs upon arrival.
Local time: ${arrivalCity.timezone || 'Check timezone difference'}` : 'Research local customs and transportation options.'}

**What's Next**
- Tomorrow (24 hours before): Online check-in opens
- Departure day: Arrive at airport 2-3 hours early

Safe travels! I'll send you a final check-in reminder tomorrow.

— Rachel, your Tripzi AI companion
  `.trim();
}

async function findCityByAirportCode(iataCode: string): Promise<any> {
  try {
    const airportCityMap: { [key: string]: string } = {
      'JFK': 'New York', 'LAX': 'Los Angeles', 'ORD': 'Chicago', 'DFW': 'Dallas',
      'DEN': 'Denver', 'SFO': 'San Francisco', 'LAS': 'Las Vegas', 'SEA': 'Seattle',
      'MIA': 'Miami', 'MCO': 'Orlando', 'EWR': 'New York', 'BOS': 'Boston',
      'LHR': 'London', 'CDG': 'Paris', 'FRA': 'Frankfurt', 'AMS': 'Amsterdam',
      'MAD': 'Madrid', 'FCO': 'Rome', 'DXB': 'Dubai', 'HKG': 'Hong Kong',
      'SIN': 'Singapore', 'NRT': 'Tokyo', 'ICN': 'Seoul', 'PEK': 'Beijing',
      'SYD': 'Sydney', 'MEL': 'Melbourne', 'YYZ': 'Toronto', 'YVR': 'Vancouver',
      'GRU': 'São Paulo', 'MEX': 'Mexico City', 'LIM': 'Lima', 'BOG': 'Bogotá',
      'IAH': 'Houston'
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

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`;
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

export async function send48HourExecutiveSummary(flightTrackingId: number): Promise<boolean> {
  try {
    console.log(`📧 Preparing Rachel's 48-hour executive summary for flight ${flightTrackingId}...`);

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

    // Get the booking associated with this flight
    const flightBooking = await db.query.travelBookings.findFirst({
      where: eq(travelBookings.id, flight.bookingId)
    });

    // Get all bookings for this trip (same trip ID as flight)
    let allBookings: any[] = [];
    let tripDetails = null;
    
    if (flightBooking?.tripId) {
      allBookings = await db.query.travelBookings.findMany({
        where: eq(travelBookings.tripId, flightBooking.tripId)
      });
      
      tripDetails = await db.query.trips.findFirst({
        where: eq(trips.id, flightBooking.tripId)
      });
    }

    // Get city data
    let departureCity = null;
    let arrivalCity = null;

    if (flightBooking?.details) {
      const details = flightBooking.details as any;
      
      if (details.departure?.city) {
        departureCity = await db.query.cities.findFirst({
          where: eq(cities.name, details.departure.city)
        });
      }
      
      if (!departureCity && flight.departureAirport) {
        departureCity = await findCityByAirportCode(flight.departureAirport);
      }
      
      if (details.arrival?.city) {
        arrivalCity = await db.query.cities.findFirst({
          where: eq(cities.name, details.arrival.city)
        });
      }
      
      if (!arrivalCity && flight.arrivalAirport) {
        arrivalCity = await findCityByAirportCode(flight.arrivalAirport);
      }
    }

    // Get destination weather
    const weather = arrivalCity ? await getDestinationWeather(arrivalCity.id) : null;

    // Prepare summary data
    const summaryData: TripSummaryData = {
      flight,
      user,
      allBookings,
      departureCity,
      arrivalCity,
      weather,
      tripDetails
    };

    // Generate Rachel's executive summary
    const executiveSummary = await generateRachelExecutiveSummary(summaryData);

    // Send email
    const { client, fromEmail } = await getResendClient();

    const departureTime = new Date(flight.scheduledDepartureUtc).toLocaleString('en-US', {
      timeZone: flight.departureTimezone || 'UTC',
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    const html = generateExecutiveSummaryHTML(
      flight,
      user,
      departureTime,
      executiveSummary,
      arrivalCity,
      allBookings
    );

    const { data, error } = await client.emails.send({
      from: fromEmail,
      to: user.email,
      subject: `📋 Your Trip Briefing: Departing ${departureTime.split(',')[0]} - Executive Summary from Rachel`,
      html,
      text: `Hi ${user.firstName || 'there'},\n\nYour trip departs in 48 hours! Here's your comprehensive travel briefing.\n\n${executiveSummary}\n\nSafe travels!\n\n- Rachel, your Tripzi AI companion`
    });

    if (error) {
      console.error('❌ Resend executive summary error:', error);
      return false;
    }

    console.log(`✅ Rachel's 48-hour executive summary sent to ${user.email}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('❌ Error sending Rachel 48-hour executive summary:', error.message);
    return false;
  }
}

function generateExecutiveSummaryHTML(
  flight: any,
  user: any,
  departureTime: string,
  executiveSummary: string,
  arrivalCity: any,
  allBookings: any[]
): string {
  // Convert markdown-style summary to HTML
  const lines = executiveSummary.split('\n');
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
    
    if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('[ ]') || trimmed.startsWith('[x]')) {
      if (!inList) {
        htmlParts.push('<ul style="margin: 10px 0; padding-left: 20px;">');
        inList = true;
      }
      const content = trimmed.replace(/^[•\-]\s*/, '').replace(/^\[.\]\s*/, '');
      htmlParts.push(`<li style="margin: 8px 0;">${content}</li>`);
      continue;
    }
    
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
    htmlParts.push(`<p style="margin: 12px 0; line-height: 1.6;">${trimmed}</p>`);
  }
  
  if (inList) {
    htmlParts.push('</ul>');
  }
  
  const summaryHTML = htmlParts.join('\n');

  // Count bookings by type
  const hotels = allBookings.filter(b => b.type === 'hotel').length;
  const cars = allBookings.filter(b => b.type === 'car').length;
  const activities = allBookings.filter(b => b.type === 'activity').length;

  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.6; color: #1f2937; margin: 0; padding: 0; background: #f9fafb; }
    .container { max-width: 700px; margin: 0 auto; background: white; }
    .header { background: linear-gradient(135deg, #0EA5E9 0%, #3B82F6 100%); color: white; padding: 50px 30px; text-align: center; }
    .executive-badge { background: rgba(255,255,255,0.2); display: inline-block; padding: 8px 16px; border-radius: 20px; font-size: 13px; margin-bottom: 15px; font-weight: 600; }
    .stats-bar { display: flex; justify-content: space-around; background: #F0F9FF; padding: 20px; margin: 25px 0; border-radius: 12px; }
    .stat-item { text-align: center; }
    .stat-number { font-size: 28px; font-weight: bold; color: #0EA5E9; }
    .stat-label { font-size: 13px; color: #6B7280; margin-top: 5px; }
    .rachel-intro { background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 20px; margin: 20px 0; border-radius: 8px; }
    .flight-card { background: white; border: 2px solid #E5E7EB; border-radius: 12px; padding: 25px; margin: 25px 0; }
    .content { padding: 30px; }
    .summary { background: #FAFAFA; padding: 30px; border-radius: 12px; margin: 25px 0; }
    .footer { background: #1F2937; color: white; padding: 30px; text-align: center; }
    .button { display: inline-block; background: #0EA5E9; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; margin: 15px 0; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="executive-badge">📋 EXECUTIVE TRAVEL BRIEFING</div>
      <h1 style="margin: 10px 0; font-size: 32px;">48-Hour Pre-Travel Summary</h1>
      <p style="font-size: 18px; margin: 10px 0; opacity: 0.95;">Comprehensive Trip Overview</p>
      <p style="font-size: 16px; margin-top: 20px; opacity: 0.9;">Departing ${departureTime}</p>
    </div>

    <div class="content">
      <div class="stats-bar">
        <div class="stat-item">
          <div class="stat-number">1</div>
          <div class="stat-label">Flight</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">${hotels}</div>
          <div class="stat-label">Hotels</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">${cars}</div>
          <div class="stat-label">Car Rentals</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">${activities}</div>
          <div class="stat-label">Activities</div>
        </div>
      </div>

      <div class="rachel-intro">
        <p style="margin: 0; font-size: 16px;">
          <strong>Hello ${user.firstName || 'there'}! 👋</strong><br>
          Rachel here with your comprehensive 48-hour travel briefing. I've compiled everything you need to know for your upcoming journey. Take a few minutes to review this summary and ensure you're fully prepared.
        </p>
      </div>

      <div class="flight-card">
        <div style="text-align: center; margin-bottom: 15px;">
          <div style="font-size: 28px; font-weight: bold; color: #0EA5E9;">${flight.airline} ${flight.flightNumber}</div>
          <div style="color: #6B7280; margin-top: 8px; font-size: 16px;">${flight.departureAirport} → ${flight.arrivalAirport}</div>
        </div>
      </div>

      <div class="summary">
        ${summaryHTML}
      </div>

      <div style="text-align: center; margin: 35px 0;">
        <a href="https://tripzi.app/itinerary" class="button">View Complete Itinerary →</a>
      </div>

      <div style="background: #F0FDF4; border-left: 4px solid #22C55E; padding: 20px; border-radius: 8px; margin: 25px 0;">
        <strong style="color: #166534;">✓ Next Steps</strong>
        <p style="margin: 10px 0 0 0; color: #15803D;">
          • Tomorrow (24 hours): I'll send your final check-in reminder<br>
          • Download Tripzi app for real-time flight updates<br>
          • Enable push notifications for instant gate change alerts
        </p>
      </div>
    </div>

    <div class="footer">
      <div style="font-size: 28px; margin-bottom: 15px;">✈️ Tripzi</div>
      <p style="margin: 10px 0; opacity: 0.9;">Your AI-Powered Travel Companion</p>
      <p style="font-size: 14px; opacity: 0.7; margin: 20px 0 0 0;">
        This executive briefing was personally prepared by Rachel.<br>
        Safe travels and enjoy your trip!
      </p>
    </div>
  </div>
</body>
</html>
  `;
}
