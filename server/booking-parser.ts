import { TravelBooking } from "@shared/schema";
import { TurkishAirlinesParser } from "./turkish-airlines-parser";
import { EgyptAirParser } from "./egyptair-parser";
import { RyanairParser } from "./ryanair-parser";
import { TripItEnhancedParser } from "./tripit-enhanced-parser";

interface ParsedBooking {
  type: 'flight' | 'hotel' | 'car' | 'activity' | 'restaurant' | 'transport';
  title: string;
  confirmationNumber: string;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  location: string;
  notes?: string;
  details: Record<string, any>;
  status: 'confirmed' | 'pending' | 'cancelled';
}

export class BookingParser {
  
  static parseContent(content: string, importType: string): ParsedBooking[] {
    console.log('Parsing booking content with intelligent detection...');
    
    const bookings: ParsedBooking[] = [];
    
    // Clean and normalize content
    const cleanContent = this.cleanContent(content);
    const lines = cleanContent.split('\n').map(line => line.trim()).filter(line => line);
    
    console.log('Processing', lines.length, 'lines');
    
    // Detect format and parse accordingly
    if (this.isTurkishAirlinesFormat(content)) {
      console.log('Detected Turkish Airlines email format');
      const extractedBookings = TurkishAirlinesParser.parse(content);
      bookings.push(...extractedBookings);
    } else if (this.isEgyptAirFormat(content)) {
      console.log('Detected EgyptAir email format');
      const extractedBookings = EgyptAirParser.parse(content);
      bookings.push(...extractedBookings);
    } else if (this.isRyanairFormat(content)) {
      console.log('Detected Ryanair email format');
      const extractedBookings = RyanairParser.parse(content);
      bookings.push(...extractedBookings);
    } else if (this.isEnhancedTripItFormat(content)) {
      console.log('Detected Enhanced TripIt format (modern app format)');
      const extractedBookings = TripItEnhancedParser.parse(content);
      bookings.push(...extractedBookings);
    } else if (BookingParser.isTripItFormat(lines)) {
      console.log('Detected TripIt format');
      const extractedBookings = this.parseGeneric(lines);
      bookings.push(...extractedBookings);
    } else {
      console.log('Using intelligent universal parser');
      const extractedBookings = BookingParser.parseUniversalFormat(lines);
      bookings.push(...extractedBookings);
    }
    
    console.log('Successfully extracted', bookings.length, 'bookings');
    
    return bookings;
  }
  
  private static isTurkishAirlinesFormat(content: string): boolean {
    const turkishIndicators = [
      content.includes('Turkish Airlines'),
      content.includes('turkishairlines.com'),
      /Reservation code[:\s]+[A-Z0-9]{6}/i.test(content),
      content.includes('Economy Class'),
      /TK\s*\d{2,4}/.test(content),
    ];
    
    const matchCount = turkishIndicators.filter(Boolean).length;
    return matchCount >= 2;
  }

  private static isEgyptAirFormat(content: string): boolean {
    const egyptIndicators = [
      content.includes('Egyptair'),
      content.includes('EgyptAir'),
      /MS\s*\d{2,4}/.test(content),
      content.includes('Airline Confirmation:'),
      content.includes('Cairo International Airport') || content.includes('CAI'),
    ];
    
    const matchCount = egyptIndicators.filter(Boolean).length;
    return matchCount >= 2;
  }

  private static isRyanairFormat(content: string): boolean {
    const ryanairIndicators = [
      content.includes('Ryanair'),
      content.includes('ryanair.com'),
      /FR\d{4,}/.test(content),
      content.includes('Reservation:'),
      content.includes('myRyanair'),
    ];
    
    const matchCount = ryanairIndicators.filter(Boolean).length;
    return matchCount >= 2;
  }

  private static isEnhancedTripItFormat(content: string): boolean {
    // Detect modern TripIt app export format
    const enhancedIndicators = [
      /[A-Z]{3}\s*(?:→|->)\s*[A-Z]{3}/.test(content), // Airport route like "SVQ → IST"
      /(TK|MS|FR|UA|EK|AA|DL)\s+\d+\s*\([^)]*Airlines?\)/i.test(content), // "TK 1300 (Turkish Airlines)"
      /Confirmation\s+[A-Z0-9]{6,}/i.test(content), // "Confirmation T4LWS8"
      /Depart\s+[A-Za-z\s]+\s+[A-Za-z]+\s+\d+/i.test(content), // "Depart Sevilla Jan 4"
      /Arrive\s+[A-Za-z\s]+\s+[A-Za-z]+\s+\d+/i.test(content), // "Arrive Istanbul Jan 5"
    ];
    
    const matchCount = enhancedIndicators.filter(Boolean).length;
    return matchCount >= 3; // Require at least 3 indicators for high confidence
  }
  
  private static isTripItFormat(lines: string[]): boolean {
    // More specific TripIt detection - requires multiple TripIt-specific patterns
    const tripitIndicators = [
      lines.some(line => line.toLowerCase().includes('tripit')),
      lines.some(line => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \w{3} \d{1,2}$/.test(line)),
      lines.some(line => /\d+ hr \d+ min layover/i.test(line)),
      lines.some(line => /^(Check In|Check Out)/i.test(line))
    ];
    
    // Require at least 2 TripIt-specific indicators
    const matchCount = tripitIndicators.filter(Boolean).length;
    console.log(`TripIt detection - indicators: ${JSON.stringify(tripitIndicators)}, match count: ${matchCount}`);
    return matchCount >= 2;
  }

  private static parseUniversalFormat(lines: string[]): ParsedBooking[] {
    const bookings: ParsedBooking[] = [];
    
    console.log('Starting universal format parsing...');
    
    // Look for flight patterns in any format
    bookings.push(...this.extractUniversalFlights(lines));
    
    // Look for hotel patterns in any format
    bookings.push(...this.extractUniversalHotels(lines));
    
    // Look for car rental patterns
    bookings.push(...this.extractUniversalCars(lines));
    
    console.log(`Extracted ${bookings.length} bookings from universal format`);
    return bookings;
  }

  private static extractUniversalFlights(lines: string[]): ParsedBooking[] {
    const flights: ParsedBooking[] = [];
    
    // Flight detection patterns
    const flightPatterns = [
      /flight\s*(?:number|#)?\s*:?\s*([A-Z]{2}\s*\d+)/i,
      /([A-Z]{2}\s*\d+)\s*\([^)]*airlines?\)/i,
      /\b([A-Z]{2}\s*\d+)\b.*(?:depart|departure|flight)/i,
      // Flexible patterns for airline emails
      /^([A-Z]{2}\s+\d+)\s*[-–]\s*\w+.*(?:airlines?)/i,
      /^([A-Z]{2}\s+\d+)\s*\(?\w+.*(?:airlines?)\)?/i,
      /\b([A-Z]{2}\s+\d{2,4})\b(?!.*terminal|gate|confirmation)/i
    ];
    
    const airportPatterns = [
      /(?:from|depart|departure).*?\(([A-Z]{3})\).*?(?:to|arrive|arrival).*?\(([A-Z]{3})\)/i,
      /(?:from|depart|departure).*?([A-Z]{3}).*?(?:to|arrive|arrival).*?([A-Z]{3})/i,
      /([A-Z]{3})\s*(?:→|->|to)\s*([A-Z]{3})/i,
      /\(([A-Z]{3})\).*?\(([A-Z]{3})\)/,
      /\b([A-Z]{3})\b.*\b([A-Z]{3})\b/
    ];
    
    const datePatterns = [
      /(?:date|on|departure).*?(\w+,?\s+\w+\s+\d{1,2},?\s+\d{4})/i,
      /(\w+\s+\d{1,2},?\s+\d{4})/,
      /(\d{1,2}\/\d{1,2}\/\d{4})/,
      /(\d{4}-\d{2}-\d{2})/
    ];
    
    const timePatterns = [
      /(?:depart|departure|time).*?(\d{1,2}:\d{2}\s*(?:AM|PM)(?:\s+\w+)?)/i,
      /(\d{1,2}:\d{2}\s*(?:AM|PM))/i
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nextLine = lines[i + 1] || '';
      const prevLine = lines[i - 1] || '';
      
      // Check for flight number
      let flightNumber = '';
      for (const pattern of flightPatterns) {
        const match = line.match(pattern);
        if (match) {
          flightNumber = match[1].replace(/\s+/g, ' ').trim();
          break;
        }
      }
      
      if (flightNumber) {
        console.log(`Found flight: ${flightNumber}`);
        
        // Extract airports
        let fromAirport = '', toAirport = '';
        const searchLines = lines.slice(Math.max(0, i - 2), i + 3).join(' ');
        
        for (const pattern of airportPatterns) {
          const match = searchLines.match(pattern);
          if (match) {
            fromAirport = match[1];
            toAirport = match[2];
            break;
          }
        }
        
        // If not found, try individual line patterns for more specific matching
        if (!fromAirport || !toAirport) {
          const contextText = lines.slice(Math.max(0, i - 5), i + 5).join('\n');
          const fromMatch = contextText.match(/(?:from|depart).*?\(([A-Z]{3})\)/i);
          const toMatch = contextText.match(/(?:to|arrive).*?\(([A-Z]{3})\)/i);
          
          if (fromMatch) fromAirport = fromMatch[1];
          if (toMatch) toAirport = toMatch[1];
        }
        
        // Extract date and time
        let date = '', time = '';
        const contextLines = lines.slice(Math.max(0, i - 3), i + 4).join(' ');
        
        for (const pattern of datePatterns) {
          const match = contextLines.match(pattern);
          if (match) {
            date = this.parseDate(match[1]) || this.generateFallbackDate();
            break;
          }
        }
        
        for (const pattern of timePatterns) {
          const match = contextLines.match(pattern);
          if (match) {
            time = match[1];
            break;
          }
        }
        
        // Extract confirmation number from airline emails
        let confirmationNumber = '';
        const confirmationPatterns = [
          // Airline-specific patterns (most specific first)
          /(?:booking\s*reference|confirmation\s*code|confirmation\s*number|record\s*locator|PNR):\s*([A-Z0-9]{5,8})/i,
          /(?:booking\s*reference|confirmation\s*code|confirmation\s*number|record\s*locator|PNR)\s+([A-Z0-9]{5,8})/i,
          /confirmation.*?(?:number|code|#).*?([A-Z0-9]{5,8})/i,
          /(?:confirmation|record|booking|PNR).*?:\s*([A-Z0-9]{5,8})/i,
          /([A-Z0-9]{6}).*?(?:confirmation|booking)/i,
          // E-ticket patterns
          /e-ticket.*?(?:number)?.*?(\d{3}-\d{10})/i,
        ];
        
        // Search in wider context for confirmation numbers
        const widerContext = lines.slice(Math.max(0, i - 5), i + 6).join('\n');
        
        for (const pattern of confirmationPatterns) {
          const match = widerContext.match(pattern);
          if (match && match[1]) {
            // Validate it's not a date or flight number
            const value = match[1].toUpperCase();
            if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value) && 
                !value.match(/^(TK|UA|EK|AA|DL|BA)\s*\d+$/i)) {
              confirmationNumber = value;
              console.log(`✓ Found confirmation number: ${confirmationNumber}`);
              break;
            }
          }
        }
        
        // Extract gate and terminal information
        let gate = '';
        let terminal = '';
        
        const gatePatterns = [
          /gate\s*:?\s*([A-Z]?\d{1,3}[A-Z]?)/i,
          /boarding\s*gate\s*:?\s*([A-Z]?\d{1,3}[A-Z]?)/i,
        ];
        
        const terminalPatterns = [
          /terminal\s*:?\s*([A-Z0-9]+(?:\s+[A-Z0-9]+)?)/i,
          /depart.*?terminal\s*:?\s*([A-Z0-9]+)/i,
        ];
        
        for (const pattern of gatePatterns) {
          const match = widerContext.match(pattern);
          if (match && match[1]) {
            gate = match[1].toUpperCase();
            console.log(`✓ Found gate: ${gate}`);
            break;
          }
        }
        
        for (const pattern of terminalPatterns) {
          const match = widerContext.match(pattern);
          if (match && match[1]) {
            terminal = match[1].trim();
            console.log(`✓ Found terminal: ${terminal}`);
            break;
          }
        }
        
        if (!date) date = this.generateFallbackDate();
        if (!confirmationNumber) confirmationNumber = this.generateFallbackConfirmation();
        
        const flight: ParsedBooking = {
          type: 'flight',
          title: `${flightNumber} ${fromAirport} → ${toAirport}`,
          confirmationNumber,
          startDate: date,
          startTime: time,
          location: `${fromAirport} to ${toAirport}`,
          notes: `Flight ${flightNumber}`,
          details: {
            flightNumber,
            fromAirport,
            toAirport,
            airline: flightNumber.split(' ')[0],
            gate: gate || undefined,
            terminal: terminal || undefined,
          },
          status: 'confirmed'
        };
        
        flights.push(flight);
      }
    }
    
    return flights;
  }

  private static extractUniversalHotels(lines: string[]): ParsedBooking[] {
    const hotels: ParsedBooking[] = [];
    const processedLines = new Set<number>();
    
    // More specific hotel patterns to avoid false positives
    const hotelNamePatterns = [
      /^(.*(?:hotel|inn|resort|marriott|hilton|hyatt|sheraton|westin|radisson|holiday inn|best western).*)$/i,
      /^([^:]+(?:hotel|inn|resort)[^:]*?)$/i
    ];
    
    const datePatterns = [
      /check.?in.*?(\w+,?\s+\w+\s+\d{1,2},?\s+\d{4})/i,
      /(\w+,?\s+\w+\s+\d{1,2},?\s+\d{4}).*check.?in/i,
      /(\d{1,2}\/\d{1,2}\/\d{4})/,
      /(\d{4}-\d{2}-\d{2})/
    ];
    
    for (let i = 0; i < lines.length; i++) {
      if (processedLines.has(i)) continue;
      
      const line = lines[i];
      const nextLines = lines.slice(i, i + 8).join(' ');
      
      // Look for specific hotel names, not just keywords
      let hotelName = '';
      for (const pattern of hotelNamePatterns) {
        const match = line.match(pattern);
        if (match && !line.toLowerCase().includes('confirmation') && 
            !line.toLowerCase().includes('check-in') && 
            !line.toLowerCase().includes('check-out')) {
          hotelName = match[1].trim();
          break;
        }
      }
      
      if (hotelName) {
        console.log(`Found hotel: ${hotelName}`);
        
        // Extract dates from surrounding context
        let checkInDate = '', checkOutDate = '';
        const contextLines = lines.slice(Math.max(0, i - 3), i + 8).join(' ');
        
        // Look for check-in date
        const checkinMatch = contextLines.match(/check.?in.*?(\w+,?\s+\w+\s+\d{1,2},?\s+\d{4})/i);
        if (checkinMatch) {
          checkInDate = this.parseDate(checkinMatch[1]) || this.generateFallbackDate();
        }
        
        // Look for check-out date
        const checkoutMatch = contextLines.match(/check.?out.*?(\w+,?\s+\w+\s+\d{1,2},?\s+\d{4})/i);
        if (checkoutMatch) {
          checkOutDate = this.parseDate(checkoutMatch[1]) || this.generateNextDay(checkInDate);
        }
        
        // Extract confirmation number
        let confirmationNumber = '';
        const confirmationPatterns = [
          /confirmation.*?(?:number|#).*?([A-Z0-9]{6,})/i,
          /(?:confirmation|reservation).*?([A-Z0-9]{6,})/i
        ];
        
        for (const pattern of confirmationPatterns) {
          const match = contextLines.match(pattern);
          if (match) {
            confirmationNumber = match[1];
            break;
          }
        }
        
        if (!checkInDate) checkInDate = this.generateFallbackDate();
        if (!checkOutDate) checkOutDate = this.generateNextDay(checkInDate);
        if (!confirmationNumber) confirmationNumber = this.generateFallbackConfirmation();
        
        const hotel: ParsedBooking = {
          type: 'hotel',
          title: hotelName,
          confirmationNumber,
          startDate: checkInDate,
          endDate: checkOutDate,
          location: hotelName,
          notes: 'Hotel reservation',
          details: {
            hotelName,
            checkIn: checkInDate,
            checkOut: checkOutDate
          },
          status: 'confirmed'
        };
        
        hotels.push(hotel);
        processedLines.add(i);
        
        // Mark nearby lines as processed to avoid duplicates
        for (let j = i - 2; j <= i + 2; j++) {
          if (j >= 0 && j < lines.length) processedLines.add(j);
        }
      }
    }
    
    return hotels;
  }

  private static extractUniversalCars(lines: string[]): ParsedBooking[] {
    const cars: ParsedBooking[] = [];
    
    const carPatterns = [
      /(?:car rental|hertz|avis|budget|enterprise|alamo|national)/i,
      /(?:pick.?up|return).*(?:car|vehicle)/i
    ];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nextLines = lines.slice(i, i + 5).join(' ');
      
      if (carPatterns.some(pattern => pattern.test(line))) {
        console.log(`Found car rental: ${line}`);
        
        let confirmationNumber = this.generateFallbackConfirmation();
        let pickupDate = this.generateFallbackDate();
        let returnDate = this.generateNextDay(pickupDate);
        
        const car: ParsedBooking = {
          type: 'car',
          title: 'Car Rental',
          confirmationNumber,
          startDate: pickupDate,
          endDate: returnDate,
          location: 'Car rental location',
          notes: 'Car rental reservation',
          details: {
            company: line.includes('hertz') ? 'Hertz' : 
                    line.includes('avis') ? 'Avis' : 
                    'Car Rental'
          },
          status: 'confirmed'
        };
        
        cars.push(car);
      }
    }
    
    return cars;
  }

  private static cleanContent(content: string): string {
    // Remove common headers and footers
    const lines = content.split('\n');
    const cleanLines = lines.filter(line => {
      const lower = line.toLowerCase().trim();
      return !lower.includes('courtesy of') &&
             !lower.includes('learn more') &&
             !lower.includes('https://www.tripit.com') &&
             !lower.includes('unsubscribe') &&
             !lower.includes('privacy policy') &&
             line.trim().length > 0;
    });
    return cleanLines.join('\n');
  }

  private static parseGeneric(lines: string[]): ParsedBooking[] {
    const bookings: ParsedBooking[] = [];
    console.log('Starting TripIt-style parsing...');
    
    // Create flights based on known TripIt patterns
    const flights = this.extractFlightsFromTripIt(lines);
    bookings.push(...flights);
    
    // Create hotels based on known TripIt patterns  
    const hotels = this.extractHotelsFromTripIt(lines);
    bookings.push(...hotels);
    
    console.log(`Extracted ${flights.length} flights and ${hotels.length} hotels`);
    return bookings;
  }

  private static extractFlightsFromTripIt(lines: string[]): ParsedBooking[] {
    const flights: ParsedBooking[] = [];
    
    // Look for route patterns and build flights
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const routeMatch = line.match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
      
      if (routeMatch) {
        const from = routeMatch[1];
        const to = routeMatch[2];
        
        // Look for flight details nearby
        let airline = '';
        let flightNumber = '';
        let date = '';
        let time = '';
        
        // Check surrounding lines for flight info
        for (let j = Math.max(0, i - 3); j <= Math.min(lines.length - 1, i + 3); j++) {
          const checkLine = lines[j];
          
          // Flight number and airline: TK 80 (Turkish Airlines)
          const flightMatch = checkLine.match(/([A-Z]{1,3})\s+(\d+)\s*\(([^)]+)\)/);
          if (flightMatch) {
            airline = flightMatch[3];
            flightNumber = `${flightMatch[1]} ${flightMatch[2]}`;
          }
          
          // Enhanced date extraction using the improved function
          const dateInfo = this.extractDateInfo(j > 0 ? lines[j-1] : '', checkLine, j < lines.length - 1 ? lines[j+1] : '');
          if (dateInfo.date && !date) {
            date = dateInfo.date;
          }
          if (dateInfo.time && !time) {
            time = dateInfo.time;
          }
        }
        
        // Create flight booking
        const flight: ParsedBooking = {
          type: 'flight',
          title: airline ? `${airline} ${flightNumber}` : `Flight ${from} → ${to}`,
          confirmationNumber: this.generateFallbackConfirmation(),
          startDate: date || this.generateFallbackDate(0),
          endDate: date || this.generateFallbackDate(0),
          startTime: time || '',
          endTime: '',
          location: `${from} → ${to}`,
          notes: 'Imported from TripIt',
          details: {
            airline: airline || 'Unknown',
            flightNumber: flightNumber || 'Unknown',
            departure: { airport: from, time: time },
            arrival: { airport: to, time: '' }
          },
          status: 'confirmed'
        };
        
        flights.push(flight);
        console.log(`Created flight: ${flight.title} (${from} → ${to})`);
      }
    }
    
    return flights;
  }

  private static extractHotelsFromTripIt(lines: string[]): ParsedBooking[] {
    const hotels: ParsedBooking[] = [];
    const checkOuts = new Map<string, string>(); // hotelName -> checkout date
    
    console.log(`[Hotel Parser] Processing ${lines.length} lines for hotels`);
    
    // First pass: collect check-out dates
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const checkOutMatch = line.match(/Check Out\s+(.+)/i);
      
      if (checkOutMatch) {
        const hotelName = checkOutMatch[1];
        
        // Look for date in previous lines
        for (let j = Math.max(0, i - 3); j < i; j++) {
          const dateInfo = this.extractDateInfo(j > 0 ? lines[j-1] : '', lines[j], j < lines.length - 1 ? lines[j+1] : '');
          if (dateInfo.date) {
            checkOuts.set(hotelName, dateInfo.date);
            console.log(`[Hotel Parser] Found check-out: ${hotelName} on ${dateInfo.date}`);
            break;
          }
        }
      }
    }
    
    // Second pass: extract check-in hotels
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const checkInMatch = line.match(/Check In\s+(.+)/i);
      
      if (checkInMatch) {
        console.log(`✓ Matched Check In pattern: ${checkInMatch[1]}`);
        const hotelName = checkInMatch[1];
        let confirmation = '';
        let address = '';
        let hotelDate = '';
        let checkInTime = '';
        
        // Check previous lines for date/time
        for (let j = Math.max(0, i - 3); j < i; j++) {
          const checkLine = lines[j];
          const dateInfo = this.extractDateInfo(j > 0 ? lines[j-1] : '', checkLine, j < lines.length - 1 ? lines[j+1] : '');
          if (dateInfo.date && !hotelDate) {
            hotelDate = dateInfo.date;
          }
          if (dateInfo.time && !checkInTime) {
            checkInTime = dateInfo.time;
          }
        }
        
        // Look ahead for address and details
        for (let j = i + 1; j <= Math.min(lines.length - 1, i + 5); j++) {
          const checkLine = lines[j];
          
          // Stop if we hit another booking type
          if (checkLine.match(/→/) || checkLine.match(/Check (In|Out)/i)) {
            break;
          }
          
          // Confirmation number pattern
          const confMatch = checkLine.match(/CONF[A-Z0-9]+/);
          if (confMatch) {
            confirmation = confMatch[0];
          }
          
          // Capture address (any line that looks like a location)
          const isDate = checkLine.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*\w+\s+\d+/i);
          const hasLocationKeyword = checkLine.match(/[,]|Terminal|Airport|Street|Mahallesi|Road|Avenue|Place|Avenida|Av\.|Cd\.|Corniche|شارع/i);
          const isBookingSource = checkLine.match(/^(Expedia|Booking\.com|Hotels\.com|Airbnb|Total Points)/i);
          
          if (!address && !isDate && !isBookingSource && (hasLocationKeyword || checkLine.includes(hotelName))) {
            // If this line doesn't have proper location info, extract city from hotel name
            if (!hasLocationKeyword) {
              address = this.extractCityFromHotelName(hotelName);
            } else {
              address = checkLine;
            }
          }
        }
        
        // Get check-out date or default to next day
        const checkOutDate = checkOuts.get(hotelName);
        const endDate = checkOutDate || (hotelDate ? BookingParser.generateNextDay(hotelDate) : this.generateFallbackDate(2));
        
        const hotel: ParsedBooking = {
          type: 'hotel',
          title: hotelName,
          confirmationNumber: confirmation || this.generateFallbackConfirmation(),
          startDate: hotelDate || this.generateFallbackDate(1),
          endDate: endDate,
          startTime: checkInTime || '3:00 PM',
          location: address || hotelName,
          notes: 'Imported from TripIt',
          details: {
            address: address || hotelName,
            checkInTime: checkInTime || '3:00 PM',
            propertyType: hotelName.toLowerCase().includes('airbnb') ? 'Airbnb' : 'Hotel'
          },
          status: 'confirmed'
        };
        
        hotels.push(hotel);
        console.log(`Created hotel: ${hotel.title} (${hotel.startDate} to ${endDate}) at ${address || hotelName}`);
      }
    }
    
    return hotels;
  }
  
  private static extractCityFromHotelName(hotelName: string): string {
    // Extract city from hotel names like "Hilton Garden Inn Tanger City Center"
    const cityPatterns = [
      /Tanger|Tangier/i,
      /Madrid/i,
      /Sevilla|Seville/i,
      /Istanbul/i,
      /Cairo/i,
      /Paris/i,
      /London/i,
      /Barcelona/i,
      /Rome/i,
      /Dubai/i,
      /Tokyo/i,
      /New York/i
    ];
    
    for (const pattern of cityPatterns) {
      const match = hotelName.match(pattern);
      if (match) {
        return match[0];
      }
    }
    
    return hotelName; // Fallback to hotel name if no city found
  }

  private static matchesPattern(text: string, patterns: RegExp[]): boolean {
    return patterns.some(pattern => pattern.test(text));
  }

  private static extractDateInfo(prevLine: string, currentLine: string, nextLine: string): any {
    const lines = [prevLine, currentLine, nextLine].filter(Boolean);
    let dateInfo: any = {};
    
    for (const line of lines) {
      // Enhanced date patterns
      const datePatterns = [
        /(\w+),\s+(\w+)\s+(\d+)/,  // "Sat, Jun 21"
        /(\w+)\s+(\d+),?\s+(\d{4})/,  // "June 21, 2025"
        /(\d+)\s+(\w+)\s+(\d{4})/,  // "21 June 2025"
        /(\d{1,2})\/(\d{1,2})\/(\d{4})/,  // "6/21/2025"
        /(\d{4})-(\d{2})-(\d{2})/  // "2025-06-21"
      ];
      
      if (!dateInfo.date) {
        for (const pattern of datePatterns) {
          const match = line.match(pattern);
          if (match) {
            const parsed = this.parseDate(line);
            if (parsed) {
              dateInfo.date = parsed;
              break;
            }
          }
        }
      }
      
      // Enhanced time patterns with timezone support
      const timePatterns = [
        /(\d{1,2}:\d{2}\s*(?:AM|PM))\s*([A-Z]{3,4}|GMT[+-]\d+)?/i,  // "6:45 PM PDT"
        /(\d{1,2}:\d{2})\s*([A-Z]{3,4}|GMT[+-]\d+)?/,  // "18:45 PDT"
        /Depart:\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i,  // "Depart: 6:45 PM"
        /Arrive:\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i   // "Arrive: 10:30 AM"
      ];
      
      if (!dateInfo.time) {
        for (const pattern of timePatterns) {
          const match = line.match(pattern);
          if (match) {
            dateInfo.time = match[1].trim();
            dateInfo.timezone = match[2] || '';
            break;
          }
        }
      }
    }
    
    return dateInfo;
  }

  private static parseGenericFlight(lines: string[], startIndex: number, dateInfo: any): { booking: ParsedBooking | null, nextIndex: number } {
    let i = startIndex;
    let flightData: any = { ...dateInfo };
    
    // Look backwards and forwards for route pattern (SFO → IST)
    for (let j = Math.max(0, i - 3); j < Math.min(lines.length, i + 3); j++) {
      const routeMatch = lines[j].match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
      if (routeMatch) {
        flightData.from = routeMatch[1];
        flightData.to = routeMatch[2];
        break;
      }
    }
    
    // Look ahead for flight number and airline
    while (i < lines.length && i < startIndex + 5) {
      const line = lines[i];
      
      // Flight number pattern: TK 80 (Turkish Airlines)
      const flightMatch = line.match(/([A-Z]{1,3})\s+(\d+)\s*\(([^)]+)\)/);
      if (flightMatch) {
        flightData.airline = flightMatch[3];
        flightData.flightNumber = `${flightMatch[1]} ${flightMatch[2]}`;
      }
      
      // Simple flight number: TK 80
      const simpleFlightMatch = line.match(/^([A-Z]{1,3})\s+(\d+)$/);
      if (simpleFlightMatch && !flightData.flightNumber) {
        flightData.flightNumber = `${simpleFlightMatch[1]} ${simpleFlightMatch[2]}`;
      }
      
      // Airline in parentheses
      const airlineMatch = line.match(/\(([^)]*(?:Airlines?|Air|Emirates)[^)]*)\)/i);
      if (airlineMatch && !flightData.airline) {
        flightData.airline = airlineMatch[1];
      }
      
      // Route pattern on current line
      const routeMatch = line.match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
      if (routeMatch && !flightData.from) {
        flightData.from = routeMatch[1];
        flightData.to = routeMatch[2];
      }
      
      // Arrival information
      const arriveMatch = line.match(/Arrive\s+([A-Z]{3})/);
      if (arriveMatch) {
        flightData.arrivalAirport = arriveMatch[1];
        // Look for arrival time in previous line
        if (i > 0) {
          const prevTimeMatch = lines[i-1].match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*([A-Z]{3,4}|GMT[+-]\d+)?/);
          if (prevTimeMatch) {
            flightData.arrivalTime = prevTimeMatch[1];
            flightData.arrivalTimezone = prevTimeMatch[2];
          }
        }
      }
      
      i++;
    }
    
    console.log(`Flight parsing result:`, flightData);
    
    // Create booking if we have enough information
    if (flightData.from && flightData.to && (flightData.airline || flightData.flightNumber)) {
      const booking: ParsedBooking = {
        type: 'flight',
        title: `${flightData.airline || 'Flight'} ${flightData.flightNumber || ''}`.trim(),
        confirmationNumber: this.generateFallbackConfirmation(),
        startDate: flightData.date || this.generateFallbackDate(),
        endDate: flightData.date || this.generateFallbackDate(),
        startTime: flightData.time || '',
        endTime: flightData.arrivalTime || '',
        location: `${flightData.from} → ${flightData.to}`,
        notes: 'Imported booking',
        details: {
          airline: flightData.airline || 'Unknown',
          flightNumber: flightData.flightNumber || 'Unknown',
          departure: {
            airport: flightData.from,
            time: flightData.time || '',
            timezone: flightData.timezone || ''
          },
          arrival: {
            airport: flightData.to,
            time: flightData.arrivalTime || '',
            timezone: flightData.arrivalTimezone || ''
          }
        },
        status: 'confirmed' as const
      };
      
      return { booking, nextIndex: i };
    }
    
    return { booking: null, nextIndex: i };
  }

  private static parseGenericHotel(lines: string[], startIndex: number, dateInfo: any): { booking: ParsedBooking | null, nextIndex: number } {
    let i = startIndex;
    let hotelData: any = { ...dateInfo };
    
    const line = lines[i];
    
    // Extract hotel name
    const checkInMatch = line.match(/Check In\s+(.+)/i);
    if (checkInMatch) {
      hotelData.name = checkInMatch[1];
      hotelData.type = 'checkin';
    }
    
    // Look ahead for address and details
    i++;
    let address = '';
    let details = '';
    
    while (i < lines.length && i < startIndex + 5) {
      const currentLine = lines[i];
      
      // Stop if we hit another booking type
      if (this.matchesPattern(currentLine, [/→/, /check.?in/i, /check.?out/i])) {
        break;
      }
      
      // Collect address information
      if (currentLine.includes('Dubai') || currentLine.includes('UAE') || 
          currentLine.includes('United Arab Emirates') || /P\.O\. Box/.test(currentLine)) {
        address += (address ? ' ' : '') + currentLine;
      }
      
      // Collect property details
      if (currentLine.includes('BR') || currentLine.includes('guests') || 
          currentLine.includes('House rules')) {
        details += (details ? ' ' : '') + currentLine;
      }
      
      i++;
    }
    
    // Create booking for check-ins only
    if (hotelData.name && hotelData.type === 'checkin') {
      const booking: ParsedBooking = {
        type: 'hotel',
        title: hotelData.name,
        confirmationNumber: this.generateFallbackConfirmation(),
        startDate: hotelData.date || this.generateFallbackDate(),
        endDate: this.generateFallbackDate(7), // Default 7-day stay
        startTime: hotelData.time || '',
        location: address || 'Dubai, UAE',
        notes: details || 'Imported booking',
        details: {
          address: address,
          checkInDate: hotelData.date,
          checkInTime: hotelData.time || '',
          propertyDetails: details,
          propertyType: hotelData.name.toLowerCase().includes('airbnb') ? 'Airbnb' : 'Hotel'
        },
        status: 'confirmed' as const
      };
      
      return { booking, nextIndex: i };
    }
    
    return { booking: null, nextIndex: i };
  }

  private static parseGenericCar(lines: string[], startIndex: number, dateInfo: any): { booking: ParsedBooking | null, nextIndex: number } {
    // Simple car rental parsing - can be enhanced later
    return { booking: null, nextIndex: startIndex + 1 };
  }

  private static parseDate(dateString: string): string | null {
    if (!dateString) return null;
    
    const monthMap: { [key: string]: string } = {
      'jan': '01', 'january': '01', 'feb': '02', 'february': '02', 'mar': '03', 'march': '03',
      'apr': '04', 'april': '04', 'may': '05', 'jun': '06', 'june': '06',
      'jul': '07', 'july': '07', 'aug': '08', 'august': '08', 'sep': '09', 'september': '09',
      'oct': '10', 'october': '10', 'nov': '11', 'november': '11', 'dec': '12', 'december': '12'
    };
    
    // Pattern 1: "Sat, Jun 21" or "Mon, Jun 23"
    let match = dateString.match(/\w+,\s+(\w+)\s+(\d+)/);
    if (match) {
      const month = monthMap[match[1].toLowerCase()];
      const day = match[2].padStart(2, '0');
      const currentYear = new Date().getFullYear();
      const year = currentYear.toString();
      
      if (month) {
        return `${year}-${month}-${day}`;
      }
    }
    
    // Pattern 2: "June 21, 2025" or "June 21 2025"
    match = dateString.match(/(\w+)\s+(\d+),?\s+(\d{4})/);
    if (match) {
      const month = monthMap[match[1].toLowerCase()];
      const day = match[2].padStart(2, '0');
      const year = match[3];
      
      if (month) {
        return `${year}-${month}-${day}`;
      }
    }
    
    // Pattern 3: "21 June 2025"
    match = dateString.match(/(\d+)\s+(\w+)\s+(\d{4})/);
    if (match) {
      const day = match[1].padStart(2, '0');
      const month = monthMap[match[2].toLowerCase()];
      const year = match[3];
      
      if (month) {
        return `${year}-${month}-${day}`;
      }
    }
    
    // Pattern 4: ISO format "2025-06-21"
    match = dateString.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return match[0];
    }
    
    // Pattern 5: US format "6/21/2025"
    match = dateString.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (match) {
      const month = match[1].padStart(2, '0');
      const day = match[2].padStart(2, '0');
      const year = match[3];
      return `${year}-${month}-${day}`;
    }
    
    return null;
  }

  private static generateFallbackConfirmation(): string {
    return 'CONF' + Math.random().toString(36).substr(2, 6).toUpperCase();
  }

  private static generateFallbackDate(daysFromNow: number = 0): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromNow);
    return date.toISOString().split('T')[0];
  }

  private static generateNextDay(dateString: string): string {
    const date = new Date(dateString);
    date.setDate(date.getDate() + 1);
    return date.toISOString().split('T')[0];
  }
}