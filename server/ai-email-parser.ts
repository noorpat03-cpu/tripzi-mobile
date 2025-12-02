// DeepSeek via OpenRouter configuration (Rachel AI companion)
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY!;
const OPENROUTER_BACKUP_KEY = process.env.OPENROUTER_DEEPSEEKBACKUP_KEY!;
const DEEPSEEK_MODEL = 'deepseek/deepseek-chat';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

// Token limit for DeepSeek (reserve space for system prompt and response)
const MAX_CONTENT_TOKENS = 20000; // Leave room for ~12k system prompt + response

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
  source?: string;
}

export class AIEmailParser {
  /**
   * INTELLIGENT EMAIL PREPROCESSING
   * Extracts only booking-relevant content from HTML emails to fit within token limits
   * This is the key to handling 78k+ token emails with DeepSeek's 32k limit
   */
  private static intelligentContentExtraction(htmlBody: string, subject: string): string {
    console.log(`📧 [Smart Parser] Original email size: ${htmlBody.length} chars`);
    
    // Step 1: Remove all HTML comments, scripts, styles, and invisible content
    let text = htmlBody
      // Remove HTML comments
      .replace(/<!--[\s\S]*?-->/gi, '')
      // Remove script tags and content
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      // Remove style tags and content
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      // Remove noscript tags
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '')
      // Remove head section
      .replace(/<head\b[^<]*(?:(?!<\/head>)<[^<]*)*<\/head>/gi, '')
      // Remove img tags (we can't process images anyway)
      .replace(/<img[^>]*>/gi, '')
      // Remove svg content
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
      // Remove base64 encoded content
      .replace(/data:[^;]+;base64,[a-zA-Z0-9+/=]+/gi, '')
      // Remove CSS inline styles (they add noise)
      .replace(/style="[^"]*"/gi, '')
      .replace(/class="[^"]*"/gi, '')
      .replace(/id="[^"]*"/gi, '');
    
    // Step 2: Convert HTML to readable text
    text = text
      // Convert line breaks
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<\/h[1-6]>/gi, '\n\n')
      // Remove all remaining HTML tags
      .replace(/<[^>]+>/g, ' ')
      // Decode common HTML entities
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&ldquo;/gi, '"')
      .replace(/&rdquo;/gi, '"')
      .replace(/&lsquo;/gi, "'")
      .replace(/&rsquo;/gi, "'")
      .replace(/&mdash;/gi, '—')
      .replace(/&ndash;/gi, '–')
      .replace(/&#\d+;/gi, ' ')
      // Clean up whitespace
      .replace(/\t/g, ' ')
      .replace(/\r/g, '')
      .replace(/ +/g, ' ')
      .replace(/\n +/g, '\n')
      .replace(/ +\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n');
    
    console.log(`📧 [Smart Parser] After HTML strip: ${text.length} chars`);
    
    // Step 3: Remove marketing/footer content (bottom-heavy emails)
    const noisePatterns = [
      // Unsubscribe and email preferences
      /unsubscribe\s*from\s*(?:this|these|all|our)\s*(?:email|list|newsletter|marketing)[^\n]*/gi,
      /manage\s*(?:your\s*)?(?:email\s*)?preferences[^\n]*/gi,
      /email\s*preferences[^\n]*/gi,
      /update\s*(?:your\s*)?preferences[^\n]*/gi,
      /click\s*here\s*to\s*unsubscribe[^\n]*/gi,
      /opt[\s-]?out[^\n]*/gi,
      
      // Legal and privacy
      /privacy\s*policy[^\n]*/gi,
      /terms\s*(?:of\s*)?(?:use|service|conditions)[^\n]*/gi,
      /all\s*rights\s*reserved[^\n]*/gi,
      /copyright\s*©?\s*\d{4}[^\n]*/gi,
      /©\s*\d{4}[^\n]*/gi,
      
      // Social media links
      /follow\s*us\s*on[^\n]*/gi,
      /connect\s*with\s*us[^\n]*/gi,
      /like\s*us\s*on\s*facebook[^\n]*/gi,
      /find\s*us\s*on[^\n]*/gi,
      
      // Generic marketing
      /view\s*(?:this\s*)?(?:email\s*)?in\s*(?:your\s*)?browser[^\n]*/gi,
      /add\s*(?:us\s*)?to\s*your\s*(?:address\s*)?book[^\n]*/gi,
      /having\s*trouble\s*viewing[^\n]*/gi,
      /if\s*you\s*cannot\s*(?:see|view)[^\n]*/gi,
      /this\s*email\s*was\s*sent\s*to[^\n]*/gi,
      /you\s*(?:are\s*)?receiv(?:ed|ing)\s*this\s*(?:email|message)\s*because[^\n]*/gi,
      
      // Download app promotions
      /download\s*(?:the|our)\s*app[^\n]*/gi,
      /get\s*(?:the|our)\s*app[^\n]*/gi,
      /available\s*on\s*(?:the\s*)?app\s*store[^\n]*/gi,
      /get\s*it\s*on\s*google\s*play[^\n]*/gi,
      
      // Customer service generic (not booking-specific)
      /questions\?\s*contact[^\n]*/gi,
      /need\s*help\?\s*visit[^\n]*/gi,
      
      // Filler content
      /\[if\s*mso\][^\[]*\[endif\]/gi,
      /\[if\s*!mso\][^\[]*\[endif\]/gi,
    ];
    
    for (const pattern of noisePatterns) {
      text = text.replace(pattern, '');
    }
    
    console.log(`📧 [Smart Parser] After noise removal: ${text.length} chars`);
    
    // Step 4: Extract booking-relevant sections using smart pattern matching
    const bookingKeywords = [
      // Confirmation identifiers
      'confirmation', 'booking', 'reservation', 'reference', 'record locator', 
      'itinerary', 'e-ticket', 'ticket number', 'PNR',
      
      // Flight terms
      'flight', 'airline', 'departure', 'arrival', 'gate', 'terminal',
      'boarding', 'passenger', 'seat', 'cabin class', 'check-in',
      
      // Hotel terms
      'hotel', 'check-in', 'check-out', 'room', 'guest', 'night',
      'accommodation', 'stay', 'property',
      
      // Car rental terms
      'car rental', 'vehicle', 'pickup', 'drop-off', 'rental',
      
      // Train terms
      'train', 'rail', 'station', 'carriage', 'platform',
      
      // Common booking elements
      'traveler', 'passenger', 'date', 'time', 'duration',
      'total', 'price', 'cost', 'paid', 'payment',
      
      // Airports (IATA codes pattern will catch these)
      'airport',
    ];
    
    // Split into paragraphs/sections
    const sections = text.split(/\n\n+/);
    const relevantSections: string[] = [];
    const contextBuffer: string[] = []; // Keep track of context
    
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i].trim();
      if (!section || section.length < 5) continue;
      
      const sectionLower = section.toLowerCase();
      
      // Check if section contains booking-relevant keywords
      const isRelevant = bookingKeywords.some(kw => sectionLower.includes(kw.toLowerCase()));
      
      // Check for date patterns (YYYY-MM-DD, MM/DD/YYYY, Month DD, etc.)
      const hasDate = /\b\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(section);
      
      // Check for time patterns (HH:MM, H:MM AM/PM)
      const hasTime = /\b\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?\b/.test(section);
      
      // Check for IATA airport codes (3 uppercase letters)
      const hasAirportCode = /\b[A-Z]{3}\b/.test(section);
      
      // Check for confirmation number patterns (alphanumeric 5-8 chars)
      const hasConfirmationNumber = /\b[A-Z0-9]{5,8}\b/.test(section);
      
      // Check for flight number patterns (XX123, XXX1234)
      const hasFlightNumber = /\b[A-Z]{2,3}\s*\d{1,4}\b/.test(section);
      
      // Check for price/currency patterns - ENHANCED for cost extraction
      const hasPrice = /\$\s*[\d,]+\.?\d*|\bUSD\s*[\d,]+|€\s*[\d,]+|\bEUR\s*[\d,]+|£\s*[\d,]+|\bGBP\s*[\d,]+|\bAED\s*[\d,]+/i.test(section);
      
      // Check for cost/payment keywords specifically
      const hasCostKeyword = /\b(total|cost|price|amount|payment|paid|charge|fare|rate|subtotal|tax|fee|grand total)\b/i.test(section);
      
      // Score the section
      let score = 0;
      if (isRelevant) score += 3;
      if (hasDate) score += 2;
      if (hasTime) score += 2;
      if (hasAirportCode) score += 3;
      if (hasConfirmationNumber) score += 4;
      if (hasFlightNumber) score += 4;
      if (hasPrice) score += 4; // INCREASED: Price info is important
      if (hasCostKeyword) score += 3; // NEW: Cost keywords boost relevance
      
      // Include section if score is high enough
      if (score >= 2) {
        // Add some context from previous section if it was borderline relevant
        if (contextBuffer.length > 0 && relevantSections.length > 0) {
          const lastContext = contextBuffer[contextBuffer.length - 1];
          if (!relevantSections.includes(lastContext)) {
            relevantSections.push(lastContext);
          }
        }
        relevantSections.push(section);
      }
      
      // Keep last section as potential context
      if (section.length > 20 && section.length < 500) {
        contextBuffer.push(section);
        if (contextBuffer.length > 2) contextBuffer.shift();
      }
    }
    
    // If we found relevant sections, use them; otherwise use cleaned full text
    let extractedContent: string;
    if (relevantSections.length > 0) {
      extractedContent = relevantSections.join('\n\n');
      console.log(`📧 [Smart Parser] Extracted ${relevantSections.length} relevant sections`);
    } else {
      // Fallback: use first portion of cleaned text
      extractedContent = text;
      console.log(`📧 [Smart Parser] No specific sections found, using cleaned text`);
    }
    
    console.log(`📧 [Smart Parser] Content for AI: ${extractedContent.length} chars`);
    
    // Step 5: Final size check - if still too large, truncate intelligently
    // Rough estimate: 1 token ≈ 4 chars for English text
    const estimatedTokens = Math.ceil(extractedContent.length / 4);
    
    if (estimatedTokens > MAX_CONTENT_TOKENS) {
      console.log(`📧 [Smart Parser] Content too large (${estimatedTokens} est. tokens), truncating...`);
      
      // Prioritize beginning (usually has confirmation info) and middle (itinerary)
      const maxChars = MAX_CONTENT_TOKENS * 4;
      const frontChars = Math.floor(maxChars * 0.6); // 60% from front
      const backChars = Math.floor(maxChars * 0.3);  // 30% from back
      
      const front = extractedContent.substring(0, frontChars);
      const back = extractedContent.substring(extractedContent.length - backChars);
      
      extractedContent = front + '\n\n[...content truncated...]\n\n' + back;
      console.log(`📧 [Smart Parser] Truncated to: ${extractedContent.length} chars`);
    }
    
    return extractedContent;
  }
  
  /**
   * Pre-filter to skip obvious promotional/marketing emails that are not booking confirmations
   */
  private static isLikelyPromotionalEmail(subject: string, emailBody: string): boolean {
    const subjectLower = subject.toLowerCase();
    const bodyLower = emailBody.toLowerCase().substring(0, 3000);
    
    // Promotional keywords that indicate NOT a booking confirmation
    const promotionalKeywords = [
      'black friday', 'cyber monday', 'sale', 'discount', 'off everything',
      'limited time', 'flash deal', 'special offer', 'promo code', 'coupon',
      'shop now', 'buy now', 'order now', 'don\'t miss', 'expires soon',
      '% off', 'save up to', 'free shipping', 'clearance',
      'what to watch', 'recommended for you', 'you might like',
      'newsletter', 'weekly digest', 'daily deals', 'trending',
      'new arrivals', 'just dropped', 'flash sale', 'last chance',
      'gift guide', 'holiday savings', 'member exclusive'
    ];
    
    // Booking confirmation keywords that override promotional detection
    const bookingKeywords = [
      'confirmation number', 'booking reference', 'reservation number',
      'itinerary', 'e-ticket', 'boarding pass', 'check-in available',
      'your trip to', 'your flight', 'your reservation', 'your booking',
      'passenger:', 'traveler:', 'guest:',
      'departure:', 'arrival:', 'flight number', 'gate:',
      'confirmed:', 'booked:', 'reservation confirmed',
      'record locator', 'pnr:'
    ];
    
    // Subject-specific booking indicators (high confidence)
    const subjectBookingPatterns = [
      /confirm(ed|ation)/i,
      /your\s+(trip|flight|booking|reservation)/i,
      /itinerary/i,
      /e-?ticket/i,
      /booking\s+reference/i,
      /reservation\s+(number|#)/i,
    ];
    
    // Check if subject indicates booking
    const subjectIsBooking = subjectBookingPatterns.some(pattern => pattern.test(subjectLower));
    if (subjectIsBooking) {
      console.log(`📧 [Pre-filter] Subject indicates booking confirmation`);
      return false;
    }
    
    // Check if it has booking keywords (priority)
    const hasBookingKeywords = bookingKeywords.some(kw => 
      subjectLower.includes(kw) || bodyLower.includes(kw)
    );
    
    if (hasBookingKeywords) {
      return false;
    }
    
    // Check if it has promotional keywords
    const hasPromotionalKeywords = promotionalKeywords.some(kw => 
      subjectLower.includes(kw) || bodyLower.includes(kw)
    );
    
    return hasPromotionalKeywords;
  }
  
  /**
   * Uses DeepSeek AI to intelligently parse booking confirmation emails
   * Smart preprocessing ensures emails fit within token limits
   */
  static async parseBookingEmail(emailBody: string, subject: string): Promise<ParsedBooking[]> {
    console.log('🤖 [AI Parser] Starting AI-powered email parsing...');
    console.log(`📧 Subject: ${subject}`);
    
    // Pre-filter promotional emails
    if (this.isLikelyPromotionalEmail(subject, emailBody)) {
      console.log('📢 [AI Parser] Skipping promotional email (no booking keywords found)');
      return [];
    }
    
    // Smart content extraction - this is key for fitting within token limits
    const extractedContent = this.intelligentContentExtraction(emailBody, subject);
    
    // Parse with DeepSeek
    try {
      console.log('🧠 [AI Parser] Using DeepSeek (Rachel\'s AI) for parsing...');
      return await this.parseWithDeepSeek(extractedContent, subject);
    } catch (error) {
      console.error('❌ [AI Parser] DeepSeek parsing failed:', error);
      throw error;
    }
  }
  
  /**
   * Parse using DeepSeek via OpenRouter
   */
  private static async parseWithDeepSeek(emailContent: string, subject: string): Promise<ParsedBooking[]> {
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    
    const systemPrompt = `You are an expert at extracting structured travel booking information from confirmation emails.

Your task is to analyze booking confirmation emails from ANY source (airlines, hotels, car rentals, trains, Expedia, Booking.com, American Express Travel, etc.) and extract ALL booking details into a structured JSON format.

CRITICAL RULES:
1. Extract ALL travelers - don't miss any passenger/guest names
2. **MULTI-LEG FLIGHTS ARE CRITICAL**: Extract EVERY SINGLE FLIGHT SEGMENT as a separate entry in the "flights" array:
   - If there are 2 flights (e.g., Cairo→Casablanca, then Casablanca→Marrakech), include BOTH as separate objects
   - If there are connections or layovers, each leg is a separate flight entry
   - Return flights (on a different day) are separate flight entries
   - NEVER combine or merge multiple flight segments into one
   - Each flight leg has its own departure/arrival airports, times, and dates
3. Use ISO date format (YYYY-MM-DD) for all dates
4. Use 12-hour format with AM/PM for times (e.g., "5:00 AM", "2:30 PM") - NEVER use 24-hour format
5. Extract ALL confirmation numbers
6. If information is missing, use null (don't guess)
7. Extract airport codes (IATA 3-letter codes) for flights
8. Identify the booking source (airline name, hotel chain, OTA)
9. For hotels, extract city from hotel name or address
10. YEAR: Default to ${currentYear} or ${nextYear} for travel bookings - never past years

EXAMPLE: A trip with Cairo (CAI) → Casablanca (CMN) → Marrakech (RAK) should have 2 separate flight entries in the "flights" array.

Return ONLY valid JSON array. No explanations, no markdown, just JSON.`;

    const userPrompt = `Extract ALL booking details from this confirmation email. IMPORTANT: If there are multiple flight legs, include EACH LEG as a separate object in the "flights" array.

Subject: ${subject}

Email Content:
${emailContent}

Return a JSON array with this structure:
[{
  "type": "flight" | "hotel" | "car" | "train" | "activity",
  "confirmationNumber": "string",
  "source": "airline/hotel/OTA name",
  "travelers": [{"firstName": "string", "lastName": "string", "email": "string or null"}],
  "flights": [
    {
      "airline": "string",
      "flightNumber": "string (e.g., MS847)",
      "departureAirport": "CAI",
      "arrivalAirport": "CMN",
      "departureCity": "Cairo",
      "arrivalCity": "Casablanca",
      "departureDate": "YYYY-MM-DD",
      "departureTime": "H:MM AM/PM",
      "arrivalDate": "YYYY-MM-DD",
      "arrivalTime": "H:MM AM/PM",
      "class": "string or null",
      "seatNumber": "string or null"
    },
    {
      "airline": "string",
      "flightNumber": "string (e.g., MS848)",
      "departureAirport": "CMN",
      "arrivalAirport": "RAK",
      "departureCity": "Casablanca",
      "arrivalCity": "Marrakech",
      "departureDate": "YYYY-MM-DD",
      "departureTime": "H:MM AM/PM",
      "arrivalDate": "YYYY-MM-DD",
      "arrivalTime": "H:MM AM/PM",
      "class": "string or null",
      "seatNumber": "string or null"
    }
  ],
  "hotel": {
    "name": "string",
    "address": "string",
    "city": "string",
    "checkInDate": "YYYY-MM-DD",
    "checkInTime": "string or null",
    "checkOutDate": "YYYY-MM-DD",
    "roomType": "string or null"
  },
  "car": {
    "company": "string",
    "pickupLocation": "string",
    "pickupCity": "string",
    "pickupDate": "YYYY-MM-DD",
    "pickupTime": "string",
    "dropoffDate": "YYYY-MM-DD",
    "dropoffTime": "string"
  },
  "totalCost": number or null,
  "currency": "string or null"
}]

If no valid booking found, return: []`;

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
        temperature: 0,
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
    
    // Robust response validation
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid DeepSeek response: not an object');
    }
    
    if (!data.choices || !Array.isArray(data.choices) || data.choices.length === 0) {
      console.error('DeepSeek response structure:', JSON.stringify(data).substring(0, 500));
      throw new Error('Invalid DeepSeek response: missing choices array');
    }
    
    const firstChoice = data.choices[0];
    if (!firstChoice || !firstChoice.message) {
      throw new Error('Invalid DeepSeek response: missing message');
    }
    
    const content = firstChoice.message.content;
    if (!content) {
      throw new Error('No content in DeepSeek response');
    }

    return this.parseAIResponse(content);
  }
  
  /**
   * Parse AI response and extract bookings
   * Handles cases where DeepSeek adds explanatory text after the JSON
   */
  private static parseAIResponse(responseText: string): ParsedBooking[] {
    try {
      let jsonText = responseText.trim();
      
      // Remove markdown code blocks if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      // Extract JSON array - DeepSeek sometimes adds explanatory text after the JSON
      // Find the JSON array boundaries
      const arrayStart = jsonText.indexOf('[');
      if (arrayStart !== -1) {
        let depth = 0;
        let arrayEnd = -1;
        
        for (let i = arrayStart; i < jsonText.length; i++) {
          if (jsonText[i] === '[') depth++;
          else if (jsonText[i] === ']') {
            depth--;
            if (depth === 0) {
              arrayEnd = i + 1;
              break;
            }
          }
        }
        
        if (arrayEnd !== -1) {
          jsonText = jsonText.substring(arrayStart, arrayEnd);
        }
      }

      const parsedBookings: ParsedBooking[] = JSON.parse(jsonText);
      
      console.log(`✅ [AI Parser] Successfully extracted ${parsedBookings.length} booking(s)`);
      
      // Log summary
      parsedBookings.forEach((booking, idx) => {
        console.log(`📋 Booking ${idx + 1}: ${booking.type} from ${booking.source}`);
        console.log(`   Confirmation: ${booking.confirmationNumber}`);
        console.log(`   Travelers: ${booking.travelers?.length || 0}`);
        
        if (booking.flights) {
          booking.flights.forEach((flight, i) => {
            console.log(`   Flight ${i + 1}: ${flight.airline} ${flight.flightNumber}: ${flight.departureAirport}→${flight.arrivalAirport}`);
          });
        }
        if (booking.hotel) {
          console.log(`   Hotel: ${booking.hotel.name} in ${booking.hotel.city}`);
        }
      });

      return parsedBookings;
      
    } catch (error) {
      console.error('❌ [AI Parser] Error parsing AI response:', error);
      if (error instanceof SyntaxError) {
        console.error('Raw response:', responseText.substring(0, 500));
      }
      throw error;
    }
  }
  
  /**
   * Normalize date year - fixes OCR errors with wrong years
   */
  private static normalizeDateYear(dateString: string): string {
    if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return dateString;
    }

    const date = new Date(dateString);
    const now = new Date();
    const yearDifference = now.getFullYear() - date.getFullYear();

    if (yearDifference > 1 || (yearDifference === 1 && now.getMonth() - date.getMonth() > 6)) {
      console.log(`⚠️ [Date Normalizer] Date ${dateString} is ${yearDifference}+ years old - likely OCR error`);
      
      const currentYear = now.getFullYear();
      const month = date.getMonth();
      const day = date.getDate();
      
      const thisYear = new Date(currentYear, month, day);
      if (thisYear.getTime() >= now.getTime() - (30 * 24 * 60 * 60 * 1000)) {
        const correctedDate = thisYear.toISOString().split('T')[0];
        console.log(`✅ [Date Normalizer] Corrected ${dateString} → ${correctedDate}`);
        return correctedDate;
      }
      
      const nextYear = new Date(currentYear + 1, month, day);
      const correctedDate = nextYear.toISOString().split('T')[0];
      console.log(`✅ [Date Normalizer] Corrected ${dateString} → ${correctedDate}`);
      return correctedDate;
    }

    return dateString;
  }

  /**
   * Normalize time to 12-hour AM/PM format
   */
  static normalizeTimeToAmPm(time: string | undefined): string | undefined {
    if (!time) return undefined;
    
    if (/\s*(AM|PM|am|pm)\s*$/i.test(time)) {
      return time.replace(/\s*(AM|PM)\s*$/i, (match) => ' ' + match.trim().toUpperCase());
    }
    
    const match24 = time.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      let hour = parseInt(match24[1], 10);
      const minute = match24[2];
      
      if (hour === 0) {
        return `12:${minute} AM`;
      } else if (hour < 12) {
        return `${hour}:${minute} AM`;
      } else if (hour === 12) {
        return `12:${minute} PM`;
      } else {
        return `${hour - 12}:${minute} PM`;
      }
    }
    
    console.warn(`[Time Normalizer] Unknown time format: "${time}"`);
    return time;
  }

  /**
   * Convert 12-hour AM/PM time to 24-hour format
   */
  static convertTo24Hour(time: string | undefined): string | undefined {
    if (!time) return undefined;
    
    const match24 = time.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      const hour = match24[1].padStart(2, '0');
      return `${hour}:${match24[2]}`;
    }
    
    const matchAmPm = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (matchAmPm) {
      let hour = parseInt(matchAmPm[1], 10);
      const minute = matchAmPm[2];
      const period = matchAmPm[3].toUpperCase();
      
      if (period === 'AM') {
        if (hour === 12) hour = 0;
      } else {
        if (hour !== 12) hour += 12;
      }
      
      return `${hour.toString().padStart(2, '0')}:${minute}`;
    }
    
    return time;
  }

  /**
   * Convert AI-parsed bookings to database format
   */
  static convertToDBFormat(aiBooking: ParsedBooking, userId: string) {
    const dbBookings: any[] = [];
    
    if (aiBooking.type === 'flight' && aiBooking.flights) {
      aiBooking.flights.forEach((flight) => {
        const title = `${flight.airline} ${flight.flightNumber}: ${flight.departureCity} → ${flight.arrivalCity}`;
        const location = `${flight.departureAirport} → ${flight.arrivalAirport}`;
        
        const normalizedDepartureDate = this.normalizeDateYear(flight.departureDate);
        const normalizedArrivalDate = this.normalizeDateYear(flight.arrivalDate);
        const normalizedDepartureTime = this.normalizeTimeToAmPm(flight.departureTime);
        const normalizedArrivalTime = this.normalizeTimeToAmPm(flight.arrivalTime);
        const departureTime24 = this.convertTo24Hour(flight.departureTime) || flight.departureTime;
        const departureTimestamp = `${normalizedDepartureDate}T${departureTime24}:00Z`;
        
        console.log(`[Time Normalizer] Flight ${flight.flightNumber}: ${flight.departureTime} → ${normalizedDepartureTime}`);
        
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
            baggage: null,
            departureTime: departureTimestamp,
            travelers: aiBooking.travelers,
            totalCost: aiBooking.totalCost,
            currency: aiBooking.currency,
            source: aiBooking.source,
          }
        });
      });
    } else if (aiBooking.type === 'hotel' && aiBooking.hotel) {
      const title = aiBooking.hotel.name;
      let location = aiBooking.hotel.city;
      
      if (!location || location === 'undefined') {
        const cityMatch = title.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+Hotel/i);
        if (cityMatch) {
          location = cityMatch[1];
          console.log(`[Hotel Parser] Extracted city "${location}" from hotel name`);
        } else if (aiBooking.hotel.address) {
          const addressParts = aiBooking.hotel.address.split(',');
          if (addressParts.length >= 2) {
            location = addressParts[addressParts.length - 2].trim();
          }
        }
      }
      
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
      const location = aiBooking.car.pickupCity;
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
      const normalizedDeparture = this.normalizeTimeToAmPm(aiBooking.train.departureTime);
      const normalizedArrival = this.normalizeTimeToAmPm(aiBooking.train.arrivalTime);
      
      dbBookings.push({
        userId,
        type: 'train' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: this.normalizeDateYear(aiBooking.train.departureDate),
        endDate: this.normalizeDateYear(aiBooking.train.arrivalDate),
        startTime: normalizedDeparture,
        endTime: normalizedArrival,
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
    } else if (aiBooking.type === 'activity') {
      dbBookings.push({
        userId,
        type: 'activity' as const,
        title: aiBooking.source || 'Activity',
        confirmationNumber: aiBooking.confirmationNumber,
        status: 'confirmed' as const,
        details: {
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
 * Create an expense record from a travel booking that has cost data
 * This auto-creates expenses when bookings are imported via email
 */
export async function createExpenseFromBooking(
  booking: any,
  userId: string,
  _storage: any
): Promise<void> {
  try {
    // Import database and schema directly for expense operations
    const { db } = await import('./db');
    const { expenseCategories, expenses } = await import('@shared/schema');
    const { eq, and } = await import('drizzle-orm');
    
    const details = booking.details || {};
    const totalCost = details.totalCost || details.cost;
    const currency = details.currency || 'USD';
    
    // Skip if no cost data
    if (!totalCost || parseFloat(String(totalCost)) <= 0) {
      console.log(`📋 [Expense] No cost data for booking ${booking.id}, skipping expense creation`);
      return;
    }
    
    // Map booking type to expense category code (must match expense_categories table)
    const categoryCodeMap: Record<string, string> = {
      'flight': 'flights',
      'hotel': 'hotels',
      'car': 'transportation',
      'train': 'transportation',
      'activity': 'activities'
    };
    
    const categoryCode = categoryCodeMap[booking.type] || 'other';
    
    // Get the category ID from the database
    const categoryResult = await db.select()
      .from(expenseCategories)
      .where(eq(expenseCategories.code, categoryCode))
      .limit(1);
    
    if (categoryResult.length === 0) {
      console.warn(`⚠️ [Expense] Category not found for code: ${categoryCode}`);
      return;
    }
    
    const category = categoryResult[0];
    
    // Check if expense already exists for this booking
    const existingExpenseResult = await db.select()
      .from(expenses)
      .where(
        and(
          eq(expenses.bookingId, booking.id),
          eq(expenses.source, 'booking_cost')
        )
      )
      .limit(1);
    
    if (existingExpenseResult.length > 0) {
      console.log(`📋 [Expense] Expense already exists for booking ${booking.id}`);
      return;
    }
    
    // Create expense record with correct schema
    const [expense] = await db.insert(expenses).values({
      userId,
      tripId: booking.tripId || null,
      journeyId: null,
      bookingId: booking.id,
      categoryId: category.id,
      title: booking.title,
      description: `Imported from ${details.source || 'booking'}`,
      amount: String(parseFloat(String(totalCost))),
      currency,
      expenseDate: booking.startDate,
      paymentMethod: 'Credit Card',
      source: 'booking_cost',
    }).returning();
    
    console.log(`✅ [Expense] Created expense ${expense.id} for booking ${booking.id}: ${currency} ${totalCost}`);
  } catch (error) {
    console.error(`❌ [Expense] Failed to create expense for booking ${booking.id}:`, error);
  }
}
