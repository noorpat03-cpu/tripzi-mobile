import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// DeepSeek via OpenRouter configuration (same as Rachel AI companion)
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY!;
const OPENROUTER_BACKUP_KEY = process.env.OPENROUTER_DEEPSEEKBACKUP_KEY!;
const DEEPSEEK_MODEL = 'deepseek/deepseek-chat';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

interface ParsedBooking {
  type: 'flight' | 'hotel' | 'car' | 'train' | 'activity';
  confirmationNumber: string;
  travelers: Array<{
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    frequentFlyerNumber?: string;
  }>;
  
  // Flight-specific
  flights?: Array<{
    airline: string;
    flightNumber: string;
    departureAirport: string;
    arrivalAirport: string;
    departureCity: string;
    arrivalCity: string;
    departureDate: string;
    departureTime: string;
    arrivalDate: string;
    arrivalTime: string;
    duration?: string;
    aircraft?: string;
    class?: string;
    seatNumber?: string;
    terminal?: string;
    gate?: string;
  }>;
  
  // Hotel-specific
  hotel?: {
    name: string;
    address: string;
    city: string;
    checkInDate: string;
    checkInTime?: string;
    checkOutDate: string;
    checkOutTime?: string;
    roomType?: string;
    numberOfNights?: number;
  };
  
  // Car-specific
  car?: {
    company: string;
    pickupLocation: string;
    pickupCity: string;
    dropoffLocation: string;
    dropoffCity: string;
    pickupDate: string;
    pickupTime: string;
    dropoffDate: string;
    dropoffTime: string;
    carType?: string;
  };
  
  // Train-specific
  train?: {
    operator: string;
    trainNumber: string;
    departureStation: string;
    arrivalStation: string;
    departureCity: string;
    arrivalCity: string;
    departureDate: string;
    departureTime: string;
    arrivalDate: string;
    arrivalTime: string;
    class?: string;
    seatNumber?: string;
    carNumber?: string;
  };
  
  // Payment details
  totalCost?: number;
  currency?: string;
  paymentMethod?: string;
  
  // Source info
  source?: string; // e.g., "United Airlines", "Expedia", "Booking.com", "American Express"
}

export class AIEmailParser {
  /**
   * Pre-filter to skip obvious promotional/marketing emails that are not booking confirmations
   * This saves API calls and prevents rate limiting
   */
  private static isLikelyPromotionalEmail(subject: string, emailBody: string): boolean {
    const subjectLower = subject.toLowerCase();
    const bodyLower = emailBody.toLowerCase().substring(0, 2000); // Check first 2000 chars
    
    // Promotional keywords that indicate NOT a booking confirmation
    const promotionalKeywords = [
      'black friday', 'cyber monday', 'sale', 'discount', 'off everything',
      'limited time', 'flash deal', 'special offer', 'promo code', 'coupon',
      'shop now', 'buy now', 'order now', 'don\'t miss', 'expires soon',
      'unsubscribe', 'marketing preferences', 'email preferences',
      '% off', 'save up to', 'free shipping', 'clearance',
      'what to watch', 'recommended for you', 'you might like',
      'newsletter', 'weekly digest', 'daily deals'
    ];
    
    // Booking confirmation keywords that override promotional detection
    const bookingKeywords = [
      'confirmation number', 'booking reference', 'reservation number',
      'itinerary', 'e-ticket', 'boarding pass', 'check-in',
      'your trip', 'your flight', 'your reservation', 'your booking',
      'passenger name', 'traveler name', 'guest name',
      'departure', 'arrival', 'flight number', 'gate'
    ];
    
    // Check if it has booking keywords (priority)
    const hasBookingKeywords = bookingKeywords.some(kw => 
      subjectLower.includes(kw) || bodyLower.includes(kw)
    );
    
    if (hasBookingKeywords) {
      return false; // Not promotional - has booking keywords
    }
    
    // Check if it has promotional keywords
    const hasPromotionalKeywords = promotionalKeywords.some(kw => 
      subjectLower.includes(kw) || bodyLower.includes(kw)
    );
    
    return hasPromotionalKeywords;
  }
  
  /**
   * Uses DeepSeek AI (same as Rachel companion) to intelligently parse booking confirmation emails
   * from ANY source (airlines, hotels, Expedia, Booking.com, American Express, etc.)
   * Falls back to Claude if DeepSeek fails
   */
  static async parseBookingEmail(emailBody: string, subject: string): Promise<ParsedBooking[]> {
    console.log('🤖 [AI Parser] Starting AI-powered email parsing...');
    console.log(`📧 Subject: ${subject}`);
    
    // Pre-filter promotional emails to save API calls
    if (this.isLikelyPromotionalEmail(subject, emailBody)) {
      console.log('📢 [AI Parser] Skipping promotional email (no booking keywords found)');
      return [];
    }
    
    // Try DeepSeek first (same AI as Rachel)
    try {
      console.log('🧠 [AI Parser] Using DeepSeek (Rachel\'s AI) for parsing...');
      return await this.parseWithDeepSeek(emailBody, subject);
    } catch (deepseekError) {
      console.warn('⚠️ [AI Parser] DeepSeek failed, falling back to Claude:', deepseekError);
      
      // Fall back to Claude
      try {
        console.log('🧠 [AI Parser] Using Claude as backup...');
        return await this.parseWithClaude(emailBody, subject);
      } catch (claudeError) {
        console.error('❌ [AI Parser] Both DeepSeek and Claude failed');
        throw claudeError;
      }
    }
  }
  
  /**
   * Parse using DeepSeek via OpenRouter (same as Rachel AI companion)
   */
  private static async parseWithDeepSeek(emailBody: string, subject: string): Promise<ParsedBooking[]> {
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    
    const systemPrompt = `You are an expert at extracting structured travel booking information from confirmation emails.

Your task is to analyze booking confirmation emails from ANY source (airlines, hotels, car rentals, trains, Expedia, Booking.com, American Express, etc.) and extract ALL booking details into a structured JSON format.

CRITICAL RULES:
1. Extract ALL travelers - don't miss any passenger/guest names
2. For flights, extract EVERY segment (outbound, return, connections)
3. Use ISO date format (YYYY-MM-DD) for all dates
4. Use 12-hour format with AM/PM for times (e.g., "5:00 AM", "2:30 PM", "11:45 AM") - NEVER use 24-hour format
5. Extract ALL confirmation numbers
6. If information is missing, use null (don't guess or hallucinate)
7. For multi-traveler bookings, list ALL travelers with their details
8. Extract airport codes (IATA) for flights
9. Identify the booking source (airline name, hotel chain, OTA like Expedia)
10. HOTEL CITY IS CRITICAL: For hotels, ALWAYS try to extract city from: hotel name (e.g., "Omni Houston Hotel" → "Houston"), address, or email context. Only use null if absolutely no city information exists anywhere in the email
11. SMART YEAR DETECTION: If the email/screenshot doesn't show a clear year, or if you extract a date from an image, default to ${currentYear} or ${nextYear}. Travel bookings are NEVER for past years (2023, 2022, etc.). If you see "Nov 6" without a year in an image, assume it's ${currentYear} or ${nextYear}. For OCR text from screenshots, years are often misread - use ${currentYear} as default.

Return ONLY valid JSON array of bookings. No explanations, no markdown, just JSON.`;

    const userPrompt = `Extract ALL booking details from this confirmation email. Pay special attention to extracting ALL travelers.

Subject: ${subject}

Email Content:
${emailBody}

Return a JSON array of ParsedBooking objects with this structure:
{
  "type": "flight" | "hotel" | "car" | "train" | "activity",
  "confirmationNumber": "string",
  "source": "airline/hotel/OTA name",
  "travelers": [
    {
      "firstName": "string",
      "lastName": "string",
      "email": "string or null",
      "phone": "string or null",
      "frequentFlyerNumber": "string or null"
    }
  ],
  "flights": [ /* for flight bookings */
    {
      "airline": "string",
      "flightNumber": "string (e.g., UA776)",
      "departureAirport": "IATA code",
      "arrivalAirport": "IATA code",
      "departureCity": "full city name",
      "arrivalCity": "full city name",
      "departureDate": "YYYY-MM-DD",
      "departureTime": "H:MM AM/PM (e.g., 5:00 AM, 2:30 PM)",
      "arrivalDate": "YYYY-MM-DD",
      "arrivalTime": "H:MM AM/PM (e.g., 6:25 AM, 11:45 PM)",
      "duration": "string or null",
      "aircraft": "string or null",
      "class": "string or null",
      "seatNumber": "string or null"
    }
  ],
  "hotel": { /* for hotel bookings */
    "name": "hotel name",
    "address": "full street address",
    "city": "city name (REQUIRED - extract from address or hotel name)",
    "checkInDate": "YYYY-MM-DD",
    "checkInTime": "HH:MM or null",
    "checkOutDate": "YYYY-MM-DD",
    "checkOutTime": "HH:MM or null",
    "roomType": "string or null",
    "numberOfNights": number or null
  },
  "car": { /* for car rentals */
    "company": "rental company name",
    "pickupLocation": "pickup address",
    "pickupCity": "city name",
    "dropoffLocation": "dropoff address",
    "dropoffCity": "city name",
    "pickupDate": "YYYY-MM-DD",
    "pickupTime": "HH:MM",
    "dropoffDate": "YYYY-MM-DD",
    "dropoffTime": "HH:MM",
    "carType": "string or null"
  },
  "train": { /* for train bookings */
    "operator": "train operator/company",
    "trainNumber": "string",
    "departureStation": "station name",
    "arrivalStation": "station name",
    "departureCity": "city name",
    "arrivalCity": "city name",
    "departureDate": "YYYY-MM-DD",
    "departureTime": "HH:MM",
    "arrivalDate": "YYYY-MM-DD",
    "arrivalTime": "HH:MM",
    "class": "string or null",
    "seatNumber": "string or null",
    "carNumber": "string or null"
  },
  "totalCost": number or null,
  "currency": "string or null"
}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];

    // Try primary key first
    let response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://tripzi.app',
        'X-Title': 'Tripzi Travel Platform'
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages,
        temperature: 0, // Deterministic for data extraction
        max_tokens: 4000,
      })
    });

    // If primary key fails, try backup key
    if (!response.ok && OPENROUTER_BACKUP_KEY) {
      console.log('🔄 [AI Parser] Primary key failed, trying backup key...');
      response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_BACKUP_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://tripzi.app',
          'X-Title': 'Tripzi Travel Platform'
        },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          messages,
          temperature: 0,
          max_tokens: 4000,
        })
      });
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DeepSeek API error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    
    // Robust null checking for DeepSeek response structure
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid DeepSeek response: not an object');
    }
    
    if (!data.choices || !Array.isArray(data.choices) || data.choices.length === 0) {
      console.error('DeepSeek response missing choices:', JSON.stringify(data).substring(0, 500));
      throw new Error('Invalid DeepSeek response: missing choices array');
    }
    
    const firstChoice = data.choices[0];
    if (!firstChoice || !firstChoice.message) {
      console.error('DeepSeek response missing message:', JSON.stringify(firstChoice).substring(0, 500));
      throw new Error('Invalid DeepSeek response: missing message in first choice');
    }
    
    const content = firstChoice.message.content;
    if (!content) {
      throw new Error('No content in DeepSeek response');
    }

    return this.parseAIResponse(content);
  }
  
  /**
   * Parse using Claude as backup
   */
  private static async parseWithClaude(emailBody: string, subject: string): Promise<ParsedBooking[]> {
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      temperature: 0, // Use 0 for deterministic extraction
      system: `You are an expert at extracting structured travel booking information from confirmation emails.

Your task is to analyze booking confirmation emails from ANY source (airlines, hotels, car rentals, trains, Expedia, Booking.com, American Express, etc.) and extract ALL booking details into a structured JSON format.

CRITICAL RULES:
1. Extract ALL travelers - don't miss any passenger/guest names
2. For flights, extract EVERY segment (outbound, return, connections)
3. Use ISO date format (YYYY-MM-DD) for all dates
4. Use 12-hour format with AM/PM for times (e.g., "5:00 AM", "2:30 PM", "11:45 AM") - NEVER use 24-hour format
5. Extract ALL confirmation numbers
6. If information is missing, use null (don't guess or hallucinate)
7. For multi-traveler bookings, list ALL travelers with their details
8. Extract airport codes (IATA) for flights
9. Identify the booking source (airline name, hotel chain, OTA like Expedia)
10. HOTEL CITY IS CRITICAL: For hotels, ALWAYS try to extract city from: hotel name (e.g., "Omni Houston Hotel" → "Houston"), address, or email context. Only use null if absolutely no city information exists anywhere in the email
11. SMART YEAR DETECTION: If the email/screenshot doesn't show a clear year, or if you extract a date from an image, default to ${currentYear} or ${nextYear}. Travel bookings are NEVER for past years (2023, 2022, etc.). If you see "Nov 6" without a year in an image, assume it's ${currentYear} or ${nextYear}. For OCR text from screenshots, years are often misread - use ${currentYear} as default.

Return ONLY valid JSON array of bookings. No explanations, no markdown, just JSON.`,
        messages: [
          {
            role: 'user',
            content: `Extract ALL booking details from this confirmation email. Pay special attention to extracting ALL travelers.

Subject: ${subject}

Email Content:
${emailBody}

Return a JSON array of ParsedBooking objects with this structure:
{
  "type": "flight" | "hotel" | "car" | "train" | "activity",
  "confirmationNumber": "string",
  "source": "airline/hotel/OTA name",
  "travelers": [
    {
      "firstName": "string",
      "lastName": "string",
      "email": "string or null",
      "phone": "string or null",
      "frequentFlyerNumber": "string or null"
    }
  ],
  "flights": [ /* for flight bookings */
    {
      "airline": "string",
      "flightNumber": "string (e.g., UA776)",
      "departureAirport": "IATA code",
      "arrivalAirport": "IATA code",
      "departureCity": "full city name",
      "arrivalCity": "full city name",
      "departureDate": "YYYY-MM-DD",
      "departureTime": "H:MM AM/PM (e.g., 5:00 AM, 2:30 PM)",
      "arrivalDate": "YYYY-MM-DD",
      "arrivalTime": "H:MM AM/PM (e.g., 6:25 AM, 11:45 PM)",
      "duration": "string or null",
      "aircraft": "string or null",
      "class": "string or null",
      "seatNumber": "string or null"
    }
  ],
  "hotel": { /* for hotel bookings */
    "name": "hotel name",
    "address": "full street address",
    "city": "city name (REQUIRED - extract from address or hotel name)",
    "checkInDate": "YYYY-MM-DD",
    "checkInTime": "H:MM AM/PM or null",
    "checkOutDate": "YYYY-MM-DD",
    "checkOutTime": "H:MM AM/PM or null",
    "roomType": "string or null",
    "numberOfNights": number or null
  },
  "car": { /* for car rentals */
    "company": "rental company name",
    "pickupLocation": "pickup address",
    "pickupCity": "city name",
    "dropoffLocation": "dropoff address",
    "dropoffCity": "city name",
    "pickupDate": "YYYY-MM-DD",
    "pickupTime": "H:MM AM/PM",
    "dropoffDate": "YYYY-MM-DD",
    "dropoffTime": "H:MM AM/PM",
    "carType": "string or null"
  },
  "train": { /* for train bookings */
    "operator": "train operator/company",
    "trainNumber": "string",
    "departureStation": "station name",
    "arrivalStation": "station name",
    "departureCity": "city name",
    "arrivalCity": "city name",
    "departureDate": "YYYY-MM-DD",
    "departureTime": "H:MM AM/PM",
    "arrivalDate": "YYYY-MM-DD",
    "arrivalTime": "H:MM AM/PM",
    "class": "string or null",
    "seatNumber": "string or null",
    "carNumber": "string or null"
  },
  "totalCost": number or null,
  "currency": "string or null"
}`
          }
        ],
      });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude');
    }

    return this.parseAIResponse(content.text);
  }
  
  /**
   * Shared method to parse AI response (works for both DeepSeek and Claude)
   */
  private static parseAIResponse(responseText: string): ParsedBooking[] {
    try {
      // Extract JSON from response (AI might wrap it in markdown)
      let jsonText = responseText.trim();
      
      // Remove markdown code blocks if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/,'').replace(/\s*```$/,'');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/,'').replace(/\s*```$/,'');
      }

      const parsedBookings: ParsedBooking[] = JSON.parse(jsonText);
      
      console.log(`✅ [AI Parser] Successfully extracted ${parsedBookings.length} booking(s)`);
      
      // Log summary for debugging
      parsedBookings.forEach((booking, idx) => {
        console.log(`📋 Booking ${idx + 1}:`);
        console.log(`   Type: ${booking.type}`);
        console.log(`   Source: ${booking.source}`);
        console.log(`   Confirmation: ${booking.confirmationNumber}`);
        console.log(`   Travelers: ${booking.travelers?.length || 0}`);
        
        if (booking.flights) {
          console.log(`   Flights: ${booking.flights.length} segments`);
          booking.flights.forEach((flight, i) => {
            console.log(`     ${i + 1}. ${flight.airline} ${flight.flightNumber}: ${flight.departureAirport}→${flight.arrivalAirport} on ${flight.departureDate}`);
          });
        }
        
        if (booking.travelers) {
          console.log(`   Traveler Details:`);
          booking.travelers.forEach((traveler, i) => {
            console.log(`     ${i + 1}. ${traveler.firstName} ${traveler.lastName}`);
          });
        }
      });

      return parsedBookings;
      
    } catch (error) {
      console.error('❌ [AI Parser] Error parsing AI response:', error);
      
      // If JSON parsing fails, log the raw response for debugging
      if (error instanceof SyntaxError) {
        console.error('❌ [AI Parser] Failed to parse JSON response');
        console.error('Raw response:', responseText.substring(0, 500));
      }
      
      throw error;
    }
  }
  
  /**
   * Smart date normalization - fixes past dates from OCR/AI extraction
   * If a date is more than 1 year in the past, it's clearly an OCR error (wrong year)
   * Adjusts to current or next year to match the most likely correct date
   * Uses conservative 1-year threshold to avoid breaking near-term cross-year trips
   */
  private static normalizeDateYear(dateString: string): string {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return dateString; // Invalid format, return as-is
    }

    const date = new Date(dateString);
    const now = new Date();
    const yearDifference = now.getFullYear() - date.getFullYear();

    // Only fix dates that are clearly wrong (more than 1 year old)
    // This preserves recent past dates (last-minute bookings, late imports)
    if (yearDifference > 1 || (yearDifference === 1 && now.getMonth() - date.getMonth() > 6)) {
      console.log(`⚠️ [Date Normalizer] Date ${dateString} is ${yearDifference}+ years old - likely OCR error`);
      
      const currentYear = now.getFullYear();
      const month = date.getMonth();
      const day = date.getDate();
      
      // Try current year first
      const thisYear = new Date(currentYear, month, day);
      if (thisYear.getTime() >= now.getTime() - (30 * 24 * 60 * 60 * 1000)) { // Allow 30 days in past for immediate travel
        const correctedDate = thisYear.toISOString().split('T')[0];
        console.log(`✅ [Date Normalizer] Corrected ${dateString} → ${correctedDate} (current year)`);
        return correctedDate;
      }
      
      // If that's too far in past, use next year
      const nextYear = new Date(currentYear + 1, month, day);
      const correctedDate = nextYear.toISOString().split('T')[0];
      console.log(`✅ [Date Normalizer] Corrected ${dateString} → ${correctedDate} (next year)`);
      return correctedDate;
    }

    return dateString; // Date is recent enough, keep as-is
  }

  /**
   * Normalize time to 12-hour AM/PM format for consistent display
   * Converts 24-hour format (05:00) to 12-hour AM/PM (5:00 AM)
   * Leaves already-formatted times (5:00 AM) unchanged
   */
  static normalizeTimeToAmPm(time: string | undefined): string | undefined {
    if (!time) return undefined;
    
    // Already has AM/PM - return as-is (normalize spacing/case)
    if (/\s*(AM|PM|am|pm)\s*$/i.test(time)) {
      // Normalize format: "5:00AM" -> "5:00 AM", "5:00  PM" -> "5:00 PM"
      return time.replace(/\s*(AM|PM)\s*$/i, (match) => ' ' + match.trim().toUpperCase());
    }
    
    // 24-hour format (HH:MM or H:MM)
    const match24 = time.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      let hour = parseInt(match24[1], 10);
      const minute = match24[2];
      
      if (hour === 0) {
        return `12:${minute} AM`; // Midnight
      } else if (hour < 12) {
        return `${hour}:${minute} AM`;
      } else if (hour === 12) {
        return `12:${minute} PM`; // Noon
      } else {
        return `${hour - 12}:${minute} PM`;
      }
    }
    
    // Unknown format - return as-is
    console.warn(`[Time Normalizer] ⚠️ Unknown time format: "${time}"`);
    return time;
  }

  /**
   * Convert 12-hour AM/PM time to 24-hour format for ISO timestamp generation
   * Converts "5:00 AM" -> "05:00", "2:30 PM" -> "14:30"
   */
  static convertTo24Hour(time: string | undefined): string | undefined {
    if (!time) return undefined;
    
    // Already 24-hour format
    const match24 = time.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      const hour = match24[1].padStart(2, '0');
      return `${hour}:${match24[2]}`;
    }
    
    // 12-hour AM/PM format
    const matchAmPm = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (matchAmPm) {
      let hour = parseInt(matchAmPm[1], 10);
      const minute = matchAmPm[2];
      const period = matchAmPm[3].toUpperCase();
      
      if (period === 'AM') {
        if (hour === 12) hour = 0; // 12:xx AM -> 00:xx
      } else {
        if (hour !== 12) hour += 12; // PM and not 12 -> add 12
      }
      
      return `${hour.toString().padStart(2, '0')}:${minute}`;
    }
    
    console.warn(`[Time Converter] ⚠️ Unknown time format for 24h conversion: "${time}"`);
    return time;
  }

  /**
   * Convert AI-parsed bookings to database format
   * Stores booking-specific data in the `details` JSONB column
   */
  static convertToDBFormat(aiBooking: ParsedBooking, userId: string) {
    const dbBookings: any[] = [];
    
    if (aiBooking.type === 'flight' && aiBooking.flights) {
      aiBooking.flights.forEach((flight) => {
        const title = `${flight.airline} ${flight.flightNumber}: ${flight.departureCity} → ${flight.arrivalCity}`;
        const location = `${flight.departureAirport} → ${flight.arrivalAirport}`;
        
        // Normalize dates (fix OCR errors with wrong years)
        const normalizedDepartureDate = this.normalizeDateYear(flight.departureDate);
        const normalizedArrivalDate = this.normalizeDateYear(flight.arrivalDate);
        
        // CRITICAL: Normalize times to 12-hour AM/PM format for consistent display
        // This ensures AI email imports match TripIt imports visually
        const normalizedDepartureTime = this.normalizeTimeToAmPm(flight.departureTime);
        const normalizedArrivalTime = this.normalizeTimeToAmPm(flight.arrivalTime);
        
        // Convert time to 24-hour format for ISO timestamp generation (for monitoring)
        const departureTime24 = this.convertTo24Hour(flight.departureTime) || flight.departureTime;
        
        // Combine date + time into ISO 8601 timestamp for Rachel AI monitoring
        // Default to UTC if no timezone info available (will be refined by airport lookup)
        const departureTimestamp = `${normalizedDepartureDate}T${departureTime24}:00Z`;
        
        console.log(`[Time Normalizer] 🕐 Flight ${flight.flightNumber}: ${flight.departureTime} → ${normalizedDepartureTime}, ISO: ${departureTimestamp}`);
        
        dbBookings.push({
          userId,
          type: 'flight' as const,
          title,
          confirmationNumber: aiBooking.confirmationNumber,
          startDate: normalizedDepartureDate,
          endDate: normalizedArrivalDate,
          startTime: normalizedDepartureTime,
          endTime: normalizedArrivalTime,
          location,
          notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
          status: 'confirmed' as const,
          details: {
            // Flight-specific details (matching manual edit form structure)
            airline: flight.airline,
            flightNumber: flight.flightNumber,
            departure: {
              airport: flight.departureAirport,
              city: flight.departureCity,
              time: normalizedDepartureTime,
            },
            arrival: {
              airport: flight.arrivalAirport,
              city: flight.arrivalCity,
              time: normalizedArrivalTime,
            },
            duration: flight.duration,
            aircraft: flight.aircraft,
            class: flight.class,
            seatNumber: flight.seatNumber,
            terminal: flight.terminal,
            gate: flight.gate,
            baggage: null, // Can be extracted from email if available
            
            // CRITICAL: ISO 8601 timestamp for Rachel AI timezone-aware monitoring
            // Format: YYYY-MM-DDTHH:MM:SS±HH:MM (will be refined by airport timezone lookup)
            departureTime: departureTimestamp,
            
            // Booking metadata
            travelers: aiBooking.travelers,
            totalCost: aiBooking.totalCost,
            currency: aiBooking.currency,
            source: aiBooking.source,
          }
        });
      });
    } else if (aiBooking.type === 'hotel' && aiBooking.hotel) {
      const title = aiBooking.hotel.name;
      
      // Extract city - use extracted city, or fallback to parsing from hotel name/address
      let location = aiBooking.hotel.city;
      
      if (!location || location === 'undefined') {
        // Try to extract city from hotel name (e.g., "Omni Houston Hotel" → "Houston")
        const cityMatch = title.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+Hotel/i);
        if (cityMatch) {
          location = cityMatch[1];
          console.log(`[Hotel Parser] 🏨 Extracted city "${location}" from hotel name: "${title}"`);
        } else if (aiBooking.hotel.address) {
          // Try to extract from address
          const addressParts = aiBooking.hotel.address.split(',');
          if (addressParts.length >= 2) {
            location = addressParts[addressParts.length - 2].trim();
            console.log(`[Hotel Parser] 🏨 Extracted city "${location}" from address: "${aiBooking.hotel.address}"`);
          }
        }
      }
      
      // Normalize hotel check-in/out times to 12-hour AM/PM format
      const normalizedCheckIn = this.normalizeTimeToAmPm(aiBooking.hotel.checkInTime);
      const normalizedCheckOut = this.normalizeTimeToAmPm(aiBooking.hotel.checkOutTime);
      
      dbBookings.push({
        userId,
        type: 'hotel' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: this.normalizeDateYear(aiBooking.hotel.checkInDate),
        endDate: this.normalizeDateYear(aiBooking.hotel.checkOutDate),
        startTime: normalizedCheckIn,
        endTime: normalizedCheckOut,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          hotelName: aiBooking.hotel.name,
          hotelAddress: aiBooking.hotel.address,
          roomType: aiBooking.hotel.roomType,
          numberOfNights: aiBooking.hotel.numberOfNights,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    } else if (aiBooking.type === 'car' && aiBooking.car) {
      const title = `${aiBooking.car.company} Car Rental`;
      const location = `${aiBooking.car.pickupCity}`;
      
      // Normalize car pickup/dropoff times to 12-hour AM/PM format
      const normalizedPickup = this.normalizeTimeToAmPm(aiBooking.car.pickupTime);
      const normalizedDropoff = this.normalizeTimeToAmPm(aiBooking.car.dropoffTime);
      
      dbBookings.push({
        userId,
        type: 'car' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: this.normalizeDateYear(aiBooking.car.pickupDate),
        endDate: this.normalizeDateYear(aiBooking.car.dropoffDate),
        startTime: normalizedPickup,
        endTime: normalizedDropoff,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          company: aiBooking.car.company,
          pickupLocation: aiBooking.car.pickupLocation,
          pickupCity: aiBooking.car.pickupCity,
          dropoffLocation: aiBooking.car.dropoffLocation,
          dropoffCity: aiBooking.car.dropoffCity,
          carType: aiBooking.car.carType,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    } else if (aiBooking.type === 'train' && aiBooking.train) {
      const title = `${aiBooking.train.operator} ${aiBooking.train.trainNumber}: ${aiBooking.train.departureCity} → ${aiBooking.train.arrivalCity}`;
      const location = `${aiBooking.train.departureStation} → ${aiBooking.train.arrivalStation}`;
      
      // Normalize train departure/arrival times to 12-hour AM/PM format
      const normalizedTrainDeparture = this.normalizeTimeToAmPm(aiBooking.train.departureTime);
      const normalizedTrainArrival = this.normalizeTimeToAmPm(aiBooking.train.arrivalTime);
      
      dbBookings.push({
        userId,
        type: 'train' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: this.normalizeDateYear(aiBooking.train.departureDate),
        endDate: this.normalizeDateYear(aiBooking.train.arrivalDate),
        startTime: normalizedTrainDeparture,
        endTime: normalizedTrainArrival,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          operator: aiBooking.train.operator,
          trainNumber: aiBooking.train.trainNumber,
          departureStation: aiBooking.train.departureStation,
          arrivalStation: aiBooking.train.arrivalStation,
          departureCity: aiBooking.train.departureCity,
          arrivalCity: aiBooking.train.arrivalCity,
          class: aiBooking.train.class,
          seatNumber: aiBooking.train.seatNumber,
          carNumber: aiBooking.train.carNumber,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    }
    
    return dbBookings;
  }
}

/**
 * Helper function to create expense records from booking data
 * FIXED: Proper TypeScript types, duplicate checking, correct amount handling
 */
export async function createExpenseFromBooking(
  booking: { 
    id: number;
    type: string;
    title: string;
    totalCost?: number | string;
    currency?: string;
    paymentMethod?: string;
    startDate: string;
    startTime?: string | null;
    tripId?: number | null;
    journeyId?: number | null;
    details?: Record<string, any>;
  },
  userId: string,
  storage: {
    getExpenseByBooking: (bookingId: number, userId: string) => Promise<any>;
    getExpenseCategoryByCode: (code: string) => Promise<any>;
    createExpenseCategory: (category: any) => Promise<any>;
    createExpense: (expense: any) => Promise<any>;
  }
): Promise<any | null> {
  try {
    // DUPLICATE CHECK: Don't create expense if one already exists for this booking
    const existingExpense = await storage.getExpenseByBooking(booking.id, userId);
    if (existingExpense) {
      console.log(`[Expense] Expense already exists for booking ${booking.id}, skipping duplicate creation`);
      return existingExpense;
    }

    // Check if booking has cost data
    const totalCost = booking.totalCost || booking.details?.totalCost;
    const currency = booking.currency || booking.details?.currency || 'USD';
    const paymentMethod = booking.paymentMethod || booking.details?.paymentMethod;

    if (!totalCost || Number(totalCost) <= 0) {
      console.log(`[Expense] No cost data for booking ${booking.id}, skipping expense creation`);
      return null;
    }

    // FIXED: Convert amount to number, not string
    const amountNumber = typeof totalCost === 'string' ? parseFloat(totalCost) : totalCost;
    
    if (isNaN(amountNumber) || amountNumber <= 0) {
      console.log(`[Expense] Invalid amount for booking ${booking.id}: ${totalCost}`);
      return null;
    }

    // Map booking type to expense category code
    const categoryCodeMap: Record<string, string> = {
      'flight': 'flight',
      'hotel': 'hotel',
      'car': 'car',
      'train': 'train',
      'activity': 'activity',
      'restaurant': 'food',
      'transport': 'transport',
    };

    const categoryCode = categoryCodeMap[booking.type] || 'other';

    // Get or create the expense category
    let category = await storage.getExpenseCategoryByCode(categoryCode);
    
    if (!category) {
      // Create default category if it doesn't exist
      const categoryLabels: Record<string, { label: string; icon: string; color: string }> = {
        'flight': { label: 'Flights', icon: '✈️', color: '#3b82f6' },
        'hotel': { label: 'Hotels', icon: '🏨', color: '#10b981' },
        'car': { label: 'Car Rentals', icon: '🚗', color: '#f59e0b' },
        'train': { label: 'Trains', icon: '🚄', color: '#8b5cf6' },
        'activity': { label: 'Activities', icon: '🎭', color: '#ec4899' },
        'food': { label: 'Food & Dining', icon: '🍽️', color: '#ef4444' },
        'transport': { label: 'Transportation', icon: '🚕', color: '#06b6d4' },
        'other': { label: 'Other', icon: '💰', color: '#6b7280' },
      };

      const categoryData = categoryLabels[categoryCode] || categoryLabels['other'];
      
      category = await storage.createExpenseCategory({
        code: categoryCode,
        label: categoryData.label,
        icon: categoryData.icon,
        color: categoryData.color,
        isActive: true,
        displayOrder: 0,
      });
      
      console.log(`[Expense] Created new category: ${categoryCode}`);
    }

    // Create expense record with proper types
    const expenseData = {
      userId,
      bookingId: booking.id,
      tripId: booking.tripId || null,
      journeyId: booking.journeyId || null,
      title: booking.title,
      description: `Auto-imported from ${booking.type} booking`,
      categoryId: category.id,
      amount: amountNumber, // FIXED: Now properly a number
      currency,
      paymentMethod: paymentMethod || null,
      expenseDate: booking.startDate,
      expenseTime: booking.startTime || null,
      source: 'auto_parsed' as const,
    };

    const expense = await storage.createExpense(expenseData);
    console.log(`[Expense] Created expense ${expense.id} for booking ${booking.id}: ${currency} ${amountNumber}`);
    
    return expense;
  } catch (error) {
    console.error('[Expense] Failed to create expense from booking:', error);
    return null;
  }
}
