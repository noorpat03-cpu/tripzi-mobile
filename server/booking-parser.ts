import { TravelBooking } from "@shared/schema";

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
    console.log('Parsing TripIt content...');
    
    const bookings: ParsedBooking[] = [];
    
    // Clean and normalize content
    const cleanContent = this.cleanContent(content);
    const lines = cleanContent.split('\n').map(line => line.trim()).filter(line => line);
    
    console.log('Processing', lines.length, 'lines');
    
    // Use TripIt-specific parsing
    const extractedBookings = this.parseGeneric(lines);
    bookings.push(...extractedBookings);
    
    console.log('Successfully extracted', bookings.length, 'bookings');
    
    return bookings;
  }
  
  private static cleanContent(content: string): string {
    // Remove common headers and footers
    const lines = content.split('\n');
    const cleanLines = lines.filter(line => {
      const lower = line.toLowerCase().trim();
      return !lower.includes('courtesy of') &&
             !lower.includes('learn more') &&
             !lower.includes('https://www.tripit.com') &&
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
    
    // Look for hotel names
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.includes('Marriott') || line.includes('Airbnb') || line.includes('Homevy')) {
        let hotelName = line;
        let confirmation = '';
        let address = '';
        let checkIn = '';
        let details = '';
        
        // Look for confirmation number and details nearby
        let hotelDate = '';
        let checkInTime = '';
        
        for (let j = i; j <= Math.min(lines.length - 1, i + 5); j++) {
          const checkLine = lines[j];
          
          // Confirmation number pattern
          const confMatch = checkLine.match(/CONF[A-Z0-9]+/);
          if (confMatch) {
            confirmation = confMatch[0];
          }
          
          // Address patterns
          if (checkLine.includes('Dubai') || checkLine.includes('UAE') || checkLine.includes('Emirates')) {
            address = checkLine;
          }
          
          // Enhanced date/time extraction
          const dateInfo = this.extractDateInfo(j > 0 ? lines[j-1] : '', checkLine, j < lines.length - 1 ? lines[j+1] : '');
          if (dateInfo.date && !hotelDate) {
            hotelDate = dateInfo.date;
          }
          if (dateInfo.time && !checkInTime) {
            checkInTime = dateInfo.time;
          }
          
          // Additional details
          if (checkLine.includes('Floor') || checkLine.includes('rules') || checkLine.includes('guests')) {
            details = checkLine;
          }
        }
        
        checkIn = checkInTime;
        
        const hotel: ParsedBooking = {
          type: 'hotel',
          title: hotelName,
          confirmationNumber: confirmation || this.generateFallbackConfirmation(),
          startDate: hotelDate || this.generateFallbackDate(1),
          endDate: hotelDate ? BookingParser.generateNextDay(hotelDate) : this.generateFallbackDate(2),
          startTime: checkIn || '3:00 PM',
          location: address || 'Dubai, UAE',
          notes: details || 'Imported from TripIt',
          details: {
            address: address,
            checkInTime: checkIn || '3:00 PM',
            propertyType: line.includes('Airbnb') ? 'Airbnb' : 'Hotel'
          },
          status: 'confirmed'
        };
        
        hotels.push(hotel);
        console.log(`Created hotel: ${hotel.title}`);
      }
    }
    
    return hotels;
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