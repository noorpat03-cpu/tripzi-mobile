import axios from 'axios';
import { ApiUsageTracker } from './api-usage-tracker';

interface OxylabsFlightSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  adults: number;
  returnDate?: string;
}

interface OxylabsFlightResult {
  price: number;
  currency: string;
  airline: string;
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: number;
  deepLink?: string;
}

export class OxylabsService {
  private readonly baseUrl = 'https://realtime.oxylabs.io/v1/queries';
  private readonly username = process.env.OXYLABS_USERNAME;
  private readonly password = process.env.OXYLABS_PASSWORD;

  async searchFlights(params: OxylabsFlightSearchParams): Promise<any[]> {
    const tracker = new ApiUsageTracker('oxylabs');
    
    try {
      // Check API usage before making the call
      const usageCheck = await tracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.error('[Oxylabs Search] ❌ API limit reached:', usageCheck.message);
        const error: any = new Error(usageCheck.message || 'Oxylabs API limit exceeded');
        error.code = 'QUOTA_EXCEEDED';
        throw error;
      }

      // Build Google Flights URL
      const googleFlightsUrl = this.buildGoogleFlightsUrl(params);
      console.log('[Oxylabs Search] Scraping:', googleFlightsUrl);

      // Make request to Oxylabs with Google source (supports google.com domains)
      const response = await axios.post(
        this.baseUrl,
        {
          source: 'google',
          url: googleFlightsUrl,
          render: 'html',
          parse: false  // Get raw HTML first to analyze structure
        },
        {
          auth: {
            username: this.username!,
            password: this.password!
          },
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 30000 // Google Flights needs time to render
        }
      );

      console.log('[Oxylabs Search] Response status:', response.data?.job?.status);
      
      // Parse the scraped data
      const flights = this.parseGoogleFlightsData(response.data);
      
      // Only increment usage if we got actual data
      if (flights.length > 0) {
        const usageResult = await tracker.incrementUsage();
        if (usageResult.warning) {
          console.warn(`[Oxylabs Search] ${usageResult.warning}`);
        }
        console.log(`[Oxylabs Search] ✓ Found ${flights.length} flights (quota consumed)`);
      } else {
        console.warn('[Oxylabs Search] ⚠️ Parsing returned 0 flights (quota NOT consumed)');
        console.log('[Oxylabs Search] Raw response for debugging:', JSON.stringify(response.data, null, 2));
      }
      
      return flights;
    } catch (error: any) {
      // Don't consume quota on failures
      if (error.code === 'QUOTA_EXCEEDED') {
        throw error; // Pass through quota errors
      }
      
      if (error.response?.status === 401) {
        console.error('[Oxylabs Search] Authentication failed - check credentials');
        const authError: any = new Error('Oxylabs authentication failed');
        authError.code = 'AUTH_FAILED';
        throw authError;
      }
      if (error.response?.status === 403) {
        console.error('[Oxylabs Search] Free trial limit reached or subscription needed');
        const quotaError: any = new Error('Oxylabs API limit reached - upgrade needed');
        quotaError.code = 'QUOTA_EXCEEDED';
        throw quotaError;
      }
      console.error('[Oxylabs Search] Search failed:', error.response?.data || error.message);
      const searchError: any = new Error('Oxylabs flight search failed');
      searchError.code = 'SEARCH_FAILED';
      throw searchError;
    }
  }
  private buildGoogleFlightsUrl(params: OxylabsFlightSearchParams): string {
    const { originLocationCode, destinationLocationCode, departureDate, returnDate, adults } = params;
    
    // Google Flights URL format
    const baseUrl = 'https://www.google.com/travel/flights';
    const searchParams = new URLSearchParams({
      hl: 'en',
      curr: 'USD'
    });
    
    // Build flight search string
    if (returnDate) {
      // Round trip
      searchParams.append('q', `Flights from ${originLocationCode} to ${destinationLocationCode} departing ${departureDate} returning ${returnDate} ${adults} passenger${adults > 1 ? 's' : ''}`);
    } else {
      // One way
      searchParams.append('q', `Flights from ${originLocationCode} to ${destinationLocationCode} on ${departureDate} ${adults} passenger${adults > 1 ? 's' : ''}`);
    }
    
    return `${baseUrl}?${searchParams.toString()}`;
  }

  private parseGoogleFlightsData(data: any): any[] {
    try {
      // Oxylabs returns HTML in results[0].content
      const html = data?.results?.[0]?.content;
      
      if (!html || typeof html !== 'string') {
        console.warn('[Oxylabs Parse] No HTML content in response');
        return [];
      }

      console.log('[Oxylabs Parse] Processing HTML of length:', html.length);

      // Extract flight cards using aria-label attributes
      // Google Flights embeds all flight data in aria-label text
      // Enhanced regex to handle: commas in prices, decimals, various stop formats
      const flightRegex = /aria-label="From ([\d,]+(?:\.\d+)?) US dollars[^"]*?(Nonstop|[\d]+ stops?)[^"]*?with ([^.]+)\. Leaves ([^"]+) at ([^"]+) on ([^"]+) and arrives at ([^"]+) at ([^"]+) on ([^"]+)\. Total duration ([^.]+?)\./gi;
      
      const flights: any[] = [];
      let match;
      
      while ((match = flightRegex.exec(html)) !== null) {
        const [
          fullMatch,
          price,
          stops,
          airline,
          departureAirport,
          departureTime,
          departureDate,
          arrivalAirport,
          arrivalTime,
          arrivalDate,
          duration
        ] = match;

        // Parse price (remove commas and parse as float)
        const parsedPrice = parseFloat(price.replace(/,/g, ''));
        
        flights.push({
          price: Math.round(parsedPrice), // Round to nearest dollar
          stops: this.parseStops(stops),
          airline: airline.trim(),
          departure: {
            airport: this.extractAirportCode(departureAirport),
            airportName: departureAirport.trim(),
            time: departureTime.trim(),
            date: departureDate.trim()
          },
          arrival: {
            airport: this.extractAirportCode(arrivalAirport),
            airportName: arrivalAirport.trim(),
            time: arrivalTime.trim(),
            date: arrivalDate.trim()
          },
          duration: duration.trim()
        });
      }

      console.log(`[Oxylabs Parse] Extracted ${flights.length} flights from aria-labels`);

      // Transform to Amadeus-compatible format
      return flights.map((flight, index) => ({
        id: `oxylabs-${Date.now()}-${index}`,
        price: {
          total: flight.price.toString(),
          currency: 'USD'
        },
        itineraries: this.transformOxylabsFlight(flight),
        validatingAirlineCodes: [this.getAirlineCode(flight.airline)],
        numberOfBookableSeats: 9,
        source: 'oxylabs'
      }));
    } catch (error: any) {
      console.error('[Oxylabs Parse] Failed to parse response:', error.message);
      console.error('[Oxylabs Parse] Stack:', error.stack);
      return [];
    }
  }

  private parseStops(stopsText: string): number {
    if (stopsText === 'Nonstop') return 0;
    const match = stopsText.match(/(\d+) stop/);
    return match ? parseInt(match[1]) : 0;
  }

  private extractAirportCode(airportText: string): string {
    // First, try to extract 3-letter IATA code if present
    const codeMatch = airportText.match(/\b([A-Z]{3})\b/);
    if (codeMatch) return codeMatch[1];
    
    // Comprehensive airport name to code mapping (top 100 US/international airports)
    const airportMap: Record<string, string> = {
      // New York
      'John F. Kennedy International Airport': 'JFK',
      'LaGuardia Airport': 'LGA',
      'Newark Liberty International Airport': 'EWR',
      // California
      'Los Angeles International Airport': 'LAX',
      'San Francisco International Airport': 'SFO',
      'San Diego International Airport': 'SAN',
      'Sacramento International Airport': 'SMF',
      'Oakland International Airport': 'OAK',
      'San Jose International Airport': 'SJC',
      'Burbank Bob Hope Airport': 'BUR',
      'Long Beach Airport': 'LGB',
      'Ontario International Airport': 'ONT',
      'John Wayne Airport': 'SNA',
      'Palm Springs International Airport': 'PSP',
      // Florida
      'Miami International Airport': 'MIA',
      'Orlando International Airport': 'MCO',
      'Fort Lauderdale-Hollywood International Airport': 'FLL',
      'Tampa International Airport': 'TPA',
      'Southwest Florida International Airport': 'RSW',
      'Jacksonville International Airport': 'JAX',
      'Palm Beach International Airport': 'PBI',
      // Texas
      'Dallas/Fort Worth International Airport': 'DFW',
      'George Bush Intercontinental Airport': 'IAH',
      'William P. Hobby Airport': 'HOU',
      'Austin-Bergstrom International Airport': 'AUS',
      'San Antonio International Airport': 'SAT',
      'Dallas Love Field': 'DAL',
      'El Paso International Airport': 'ELP',
      // Illinois
      "O'Hare International Airport": 'ORD',
      'Midway International Airport': 'MDW',
      // Georgia
      'Hartsfield-Jackson Atlanta International Airport': 'ATL',
      // Nevada
      'Harry Reid International Airport': 'LAS',
      'McCarran International Airport': 'LAS',
      'Reno-Tahoe International Airport': 'RNO',
      // Colorado
      'Denver International Airport': 'DEN',
      // Washington
      'Seattle-Tacoma International Airport': 'SEA',
      // Arizona
      'Phoenix Sky Harbor International Airport': 'PHX',
      // Massachusetts
      'Logan International Airport': 'BOS',
      // Pennsylvania
      'Philadelphia International Airport': 'PHL',
      'Pittsburgh International Airport': 'PIT',
      // North Carolina
      'Charlotte Douglas International Airport': 'CLT',
      // Michigan
      'Detroit Metropolitan Wayne County Airport': 'DTW',
      // Minnesota
      'Minneapolis-St Paul International Airport': 'MSP',
      // Missouri
      'Kansas City International Airport': 'MCI',
      'Lambert-St. Louis International Airport': 'STL',
      // Utah
      'Salt Lake City International Airport': 'SLC',
      // Tennessee
      'Nashville International Airport': 'BNA',
      'Memphis International Airport': 'MEM',
      // Oregon
      'Portland International Airport': 'PDX',
      // Hawaii
      'Daniel K. Inouye International Airport': 'HNL',
      'Kahului Airport': 'OGG',
      'Lihue Airport': 'LIH',
      'Kona International Airport': 'KOA',
      // International
      'London Heathrow Airport': 'LHR',
      'London Gatwick Airport': 'LGW',
      'Charles de Gaulle Airport': 'CDG',
      'Amsterdam Airport Schiphol': 'AMS',
      'Frankfurt Airport': 'FRA',
      'Munich Airport': 'MUC',
      'Barcelona-El Prat Airport': 'BCN',
      'Madrid-Barajas Airport': 'MAD',
      'Rome Fiumicino Airport': 'FCO',
      'Toronto Pearson International Airport': 'YYZ',
      'Vancouver International Airport': 'YVR',
      'Montreal-Pierre Elliott Trudeau International Airport': 'YUL',
      'Cancun International Airport': 'CUN',
      'Tokyo Haneda Airport': 'HND',
      'Tokyo Narita International Airport': 'NRT',
      'Beijing Capital International Airport': 'PEK',
      'Shanghai Pudong International Airport': 'PVG',
      'Hong Kong International Airport': 'HKG',
      'Singapore Changi Airport': 'SIN',
      'Sydney Kingsford Smith Airport': 'SYD',
      'Melbourne Airport': 'MEL',
      'Dubai International Airport': 'DXB',
      'Incheon International Airport': 'ICN'
    };
    
    // Try exact match
    const exactMatch = airportMap[airportText];
    if (exactMatch) return exactMatch;
    
    // Try partial match (case-insensitive)
    const lowerText = airportText.toLowerCase();
    for (const [name, code] of Object.entries(airportMap)) {
      if (name.toLowerCase().includes(lowerText) || lowerText.includes(name.toLowerCase())) {
        return code;
      }
    }
    
    // Log unknown airport for future mapping
    console.warn(`[Oxylabs Parse] Unknown airport: ${airportText}`);
    return 'XXX';
  }

  private getAirlineCode(airlineName: string): string {
    // Comprehensive airline name to IATA code mapping
    const airlineMap: Record<string, string> = {
      // US Airlines
      'American': 'AA',
      'American Airlines': 'AA',
      'Delta': 'DL',
      'Delta Air Lines': 'DL',
      'United': 'UA',
      'United Airlines': 'UA',
      'Southwest': 'WN',
      'Southwest Airlines': 'WN',
      'Alaska': 'AS',
      'Alaska Airlines': 'AS',
      'JetBlue': 'B6',
      'JetBlue Airways': 'B6',
      'Spirit': 'NK',
      'Spirit Airlines': 'NK',
      'Frontier': 'F9',
      'Frontier Airlines': 'F9',
      'Hawaiian': 'HA',
      'Hawaiian Airlines': 'HA',
      'Allegiant': 'G4',
      'Allegiant Air': 'G4',
      'Sun Country': 'SY',
      'Sun Country Airlines': 'SY',
      // International Airlines
      'Air Canada': 'AC',
      'WestJet': 'WS',
      'British Airways': 'BA',
      'Virgin Atlantic': 'VS',
      'Lufthansa': 'LH',
      'Air France': 'AF',
      'KLM': 'KL',
      'Iberia': 'IB',
      'Alitalia': 'AZ',
      'Swiss': 'LX',
      'Austrian': 'OS',
      'Brussels Airlines': 'SN',
      'Aer Lingus': 'EI',
      'Finnair': 'AY',
      'Icelandair': 'FI',
      'Norwegian': 'DY',
      'SAS': 'SK',
      'TAP Air Portugal': 'TP',
      'Qantas': 'QF',
      'Air New Zealand': 'NZ',
      'Emirates': 'EK',
      'Qatar Airways': 'QR',
      'Etihad': 'EY',
      'Turkish Airlines': 'TK',
      'Singapore Airlines': 'SQ',
      'Cathay Pacific': 'CX',
      'Japan Airlines': 'JL',
      'ANA': 'NH',
      'Korean Air': 'KE',
      'Asiana': 'OZ',
      'China Eastern': 'MU',
      'China Southern': 'CZ',
      'Air China': 'CA',
      'EVA Air': 'BR',
      'Thai Airways': 'TG',
      'Malaysia Airlines': 'MH',
      'Garuda Indonesia': 'GA',
      'Philippine Airlines': 'PR',
      'LATAM': 'LA',
      'Aeromexico': 'AM',
      'Copa Airlines': 'CM',
      'Avianca': 'AV',
      'Air India': 'AI'
    };
    
    // Try exact match first
    const exactMatch = airlineMap[airlineName];
    if (exactMatch) return exactMatch;
    
    // Try case-insensitive match
    const lowerName = airlineName.toLowerCase();
    for (const [name, code] of Object.entries(airlineMap)) {
      if (name.toLowerCase() === lowerName) {
        return code;
      }
    }
    
    // Try partial match
    for (const [name, code] of Object.entries(airlineMap)) {
      if (lowerName.includes(name.toLowerCase()) || name.toLowerCase().includes(lowerName)) {
        return code;
      }
    }
    
    // Log unknown airline for future mapping
    console.warn(`[Oxylabs Parse] Unknown airline: ${airlineName}`);
    return 'XX';
  }

  private transformOxylabsFlight(flight: any): any[] {
    // Convert Oxylabs format to Amadeus-compatible itinerary
    return [{
      duration: this.convertDurationToISO(flight.duration),
      segments: [{
        departure: {
          iataCode: flight.departure.airport,
          at: this.buildDateTime(flight.departure.date, flight.departure.time)
        },
        arrival: {
          iataCode: flight.arrival.airport,
          at: this.buildDateTime(flight.arrival.date, flight.arrival.time)
        },
        carrierCode: this.getAirlineCode(flight.airline),
        number: '0000', // Not available from aria-label
        aircraft: {
          code: '320' // Default, not available
        },
        duration: this.convertDurationToISO(flight.duration),
        numberOfStops: flight.stops
      }]
    }];
  }

  private convertDurationToISO(duration: string): string {
    // Handle multiple formats:
    // - "6 hr 3 min"
    // - "1 day 3 hr 40 min"
    // - "45 min"
    // - "2 hr"
    
    let totalMinutes = 0;
    
    // Parse days
    const dayMatch = duration.match(/(\d+)\s*day/i);
    if (dayMatch) {
      totalMinutes += parseInt(dayMatch[1]) * 24 * 60;
    }
    
    // Parse hours
    const hourMatch = duration.match(/(\d+)\s*hr/i);
    if (hourMatch) {
      totalMinutes += parseInt(hourMatch[1]) * 60;
    }
    
    // Parse minutes
    const minMatch = duration.match(/(\d+)\s*min/i);
    if (minMatch) {
      totalMinutes += parseInt(minMatch[1]);
    }
    
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    return `PT${hours}H${minutes}M`;
  }

  private buildDateTime(date: string, time: string): string {
    try {
      // Parse "Saturday, November 15" and "11:29 AM" into ISO format
      // For now, use current year as fallback
      const dateStr = `${date} ${new Date().getFullYear()} ${time}`;
      const parsedDate = new Date(dateStr);
      return parsedDate.toISOString();
    } catch {
      return new Date().toISOString();
    }
  }


  async testConnection(): Promise<boolean> {
    try {
      console.log('[Oxylabs Test] Testing API connection...');
      
      const response = await axios.post(
        this.baseUrl,
        {
          source: 'google',
          url: 'https://www.google.com',
          parse: false
        },
        {
          auth: {
            username: this.username!,
            password: this.password!
          },
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const success = response.data?.job?.status === 'done';
      console.log('[Oxylabs Test] Connection test:', success ? '✓ Success' : '✗ Failed');
      
      return success;
    } catch (error: any) {
      console.error('[Oxylabs Test] Connection test failed:', error.message);
      return false;
    }
  }
}
