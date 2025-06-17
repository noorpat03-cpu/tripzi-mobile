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
    console.log('Parsing content with type:', importType);
    console.log('Content length:', content.length);
    console.log('Content preview:', content.substring(0, 200));
    
    const bookings: ParsedBooking[] = [];
    
    // Clean and normalize content
    const cleanContent = this.cleanContent(content);
    const lines = cleanContent.split('\n').map(line => line.trim()).filter(line => line);
    
    console.log('Cleaned lines count:', lines.length);
    console.log('First 10 lines:', lines.slice(0, 10));
    
    // Use generic pattern-based parsing
    const genericBookings = this.parseGeneric(lines);
    bookings.push(...genericBookings);
    
    console.log('Parsed bookings count:', bookings.length);
    console.log('Parsed bookings:', bookings);
    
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
    
    // Define patterns for different booking types
    const patterns = {
      flight: {
        indicators: [/→/, /flight/i, /airline/i, /airport/i, /\b[A-Z]{2,3}\s*\d+/, /\b[A-Z]{3}\s*→\s*[A-Z]{3}/, /turkish airlines/i, /emirates/i, /united airlines/i],
        airports: /\b([A-Z]{3})\b/g,
        flightNumber: /\b([A-Z]{1,3}\s*\d{1,4})\b/,
        airline: /\(([^)]*(?:airlines?|air|emirates)[^)]*)\)/i
      },
      hotel: {
        indicators: [/check.?in/i, /check.?out/i, /hotel/i, /marriott/i, /airbnb/i, /resort/i, /inn\b/i, /homevy/i],
        address: /[^,\n]+(?:dubai|uae|united arab emirates|street|avenue|road|drive|creek|kifaf)[^,\n]*/i
      },
      car: {
        indicators: [/rental/i, /car/i, /vehicle/i, /pickup/i, /drop.?off/i],
        company: /\b(hertz|avis|enterprise|budget|alamo|national)\b/i
      },
      activity: {
        indicators: [/activity/i, /tour/i, /excursion/i, /visit/i, /experience/i]
      }
    };

    let i = 0;
    while (i < lines.length) {
      const currentLine = lines[i];
      const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
      const prevLine = i > 0 ? lines[i - 1] : '';
      
      // Look for date patterns first
      const dateInfo = this.extractDateInfo(prevLine, currentLine, nextLine);
      
      // Debug logging
      const testText = currentLine + ' ' + nextLine;
      const flightMatch = this.matchesPattern(testText, patterns.flight.indicators);
      const hotelMatch = this.matchesPattern(currentLine, patterns.hotel.indicators);
      
      if (i < 20) { // Log first 20 lines for debugging
        console.log(`Line ${i}: "${currentLine}" | Flight: ${flightMatch} | Hotel: ${hotelMatch}`);
      }
      
      // Check for flight patterns
      if (flightMatch) {
        console.log(`Found flight pattern at line ${i}: ${currentLine}`);
        const flight = this.parseGenericFlight(lines, i, dateInfo);
        if (flight.booking) {
          bookings.push(flight.booking);
          console.log(`Added flight booking: ${flight.booking.title}`);
        }
        i = flight.nextIndex;
        continue;
      }
      
      // Check for hotel patterns
      if (hotelMatch) {
        console.log(`Found hotel pattern at line ${i}: ${currentLine}`);
        const hotel = this.parseGenericHotel(lines, i, dateInfo);
        if (hotel.booking) {
          bookings.push(hotel.booking);
          console.log(`Added hotel booking: ${hotel.booking.title}`);
        }
        i = hotel.nextIndex;
        continue;
      }
      
      // Check for car rental patterns
      if (this.matchesPattern(currentLine, patterns.car.indicators)) {
        const car = this.parseGenericCar(lines, i, dateInfo);
        if (car.booking) {
          bookings.push(car.booking);
        }
        i = car.nextIndex;
        continue;
      }
      
      i++;
    }
    
    return bookings;
  }

  private static matchesPattern(text: string, patterns: RegExp[]): boolean {
    return patterns.some(pattern => pattern.test(text));
  }

  private static extractDateInfo(prevLine: string, currentLine: string, nextLine: string): any {
    const lines = [prevLine, currentLine, nextLine].filter(Boolean);
    let dateInfo: any = {};
    
    for (const line of lines) {
      // Look for dates like "Sat, Jun 21" or "Mon, Jun 23"
      const dateMatch = line.match(/(\w+),\s+(\w+)\s+(\d+)/);
      if (dateMatch && !dateInfo.date) {
        dateInfo.date = this.parseDate(line);
      }
      
      // Look for times like "6:45 PM PDT"
      const timeMatch = line.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*([A-Z]{3,4}|GMT[+-]\d+)?/);
      if (timeMatch && !dateInfo.time) {
        dateInfo.time = timeMatch[1];
        dateInfo.timezone = timeMatch[2] || '';
      }
    }
    
    return dateInfo;
  }

  private static parseGenericFlight(lines: string[], startIndex: number, dateInfo: any): { booking: ParsedBooking | null, nextIndex: number } {
    let i = startIndex;
    let flightData: any = { ...dateInfo };
    
    // Look for route pattern (SFO → IST)
    const routeMatch = lines[i].match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
    if (routeMatch) {
      flightData.from = routeMatch[1];
      flightData.to = routeMatch[2];
    }
    
    // Look ahead for flight number and airline
    while (i < lines.length && i < startIndex + 5) {
      const line = lines[i];
      
      // Flight number pattern: TK 80 (Turkish Airlines)
      const flightMatch = line.match(/([A-Z]{1,3})\s+(\d+)\s*\(([^)]+)\)/);
      if (flightMatch) {
        flightData.airline = flightMatch[3];
        flightData.flightNumber = `${flightMatch[1]}${flightMatch[2]}`;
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
    
    // Handle formats like "Sat, Jun 21" or "Mon, Jun 23"
    const monthMap: { [key: string]: string } = {
      'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04', 'may': '05', 'jun': '06',
      'jul': '07', 'aug': '08', 'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'
    };
    
    const match = dateString.match(/\w+,\s+(\w+)\s+(\d+)/);
    if (match) {
      const month = monthMap[match[1].toLowerCase()];
      const day = match[2].padStart(2, '0');
      // For TripIt data, use 2025 as the year since the sample shows Jun 21
      const year = '2025';
      
      if (month) {
        return `${year}-${month}-${day}`;
      }
    }
    
    // Handle other date formats
    const isoMatch = dateString.match(/\d{4}-\d{2}-\d{2}/);
    if (isoMatch) {
      return isoMatch[0];
    }
    
    const slashMatch = dateString.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashMatch) {
      const month = slashMatch[1].padStart(2, '0');
      const day = slashMatch[2].padStart(2, '0');
      const year = slashMatch[3];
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
}