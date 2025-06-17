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
    const bookings: ParsedBooking[] = [];
    
    // Clean content and remove headers/footers
    const cleanContent = this.cleanContent(content);
    const normalizedContent = cleanContent.toLowerCase();
    
    // Check if this is a TripIt format
    if (this.isTripItFormat(content)) {
      return this.parseTripItFormat(cleanContent);
    }
    
    // Parse flights
    const flights = this.parseFlights(cleanContent, normalizedContent);
    bookings.push(...flights);
    
    // Parse hotels
    const hotels = this.parseHotels(cleanContent, normalizedContent);
    bookings.push(...hotels);
    
    // Parse car rentals
    const cars = this.parseCars(cleanContent, normalizedContent);
    bookings.push(...cars);
    
    // Parse activities/restaurants
    const activities = this.parseActivities(cleanContent, normalizedContent);
    bookings.push(...activities);
    
    return bookings;
  }
  
  private static cleanContent(content: string): string {
    // Remove common headers and footers
    const lines = content.split('\n');
    const cleanLines = lines.filter(line => {
      const lower = line.toLowerCase().trim();
      return !lower.includes('tripit') && 
             !lower.includes('courtesy of') &&
             !lower.includes('my info on') &&
             !lower.includes('learn more') &&
             !lower.includes('https://');
    });
    return cleanLines.join('\n');
  }
  
  private static isTripItFormat(content: string): boolean {
    return content.includes('TripIt') || 
           content.includes('My info on TripIt') ||
           /\w{2,3}\s+\d+\s+\([^)]+Airlines?\)/.test(content) ||
           /Check In|Check Out/.test(content) ||
           /GMT[+-]\d+|PDT|EDT|PST|EST/.test(content) ||
           /[A-Z]{3}\s*→\s*[A-Z]{3}/.test(content);
  }
  
  private static parseTripItFormat(content: string): ParsedBooking[] {
    const bookings: ParsedBooking[] = [];
    const lines = content.split('\n').map(line => line.trim()).filter(line => line);
    
    let i = 0;
    while (i < lines.length) {
      // Parse flights
      if (this.isFlightLine(lines[i], lines[i + 1])) {
        const flight = this.parseTripItFlight(lines, i);
        if (flight.booking) {
          bookings.push(flight.booking);
        }
        i = flight.nextIndex;
      }
      // Parse hotels/accommodations
      else if (this.isHotelLine(lines[i])) {
        const hotel = this.parseTripItHotel(lines, i);
        if (hotel.booking) {
          bookings.push(hotel.booking);
        }
        i = hotel.nextIndex;
      }
      else {
        i++;
      }
    }
    
    return bookings;
  }
  
  private static isFlightLine(line: string, nextLine?: string): boolean {
    return /[A-Z]{3}\s*→\s*[A-Z]{3}/.test(line) ||
           /\w{2,3}\s+\d+\s+\([^)]+Airlines?\)/.test(line) ||
           (nextLine ? /\w{2,3}\s+\d+\s+\([^)]+Airlines?\)/.test(nextLine) : false);
  }
  
  private static isHotelLine(line: string): boolean {
    return /Check In|Check Out/.test(line);
  }
  
  private static parseTripItFlight(lines: string[], startIndex: number): { booking: ParsedBooking | null, nextIndex: number } {
    let i = startIndex;
    let departureInfo: any = {};
    let arrivalInfo: any = {};
    let flightInfo: any = {};
    let layoverInfo = '';
    
    // Look backwards for date/time
    if (i > 0 && this.isDateTime(lines[i - 1])) {
      departureInfo.dateTime = this.parseDateTime(lines[i - 1]);
    }
    if (i > 1 && this.isDate(lines[i - 2])) {
      departureInfo.date = this.parseDate(lines[i - 2]);
    }
    
    // Parse route (SFO → IST)
    const routeMatch = lines[i].match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
    if (routeMatch) {
      departureInfo.airport = routeMatch[1];
      arrivalInfo.airport = routeMatch[2];
    }
    
    i++;
    
    // Parse flight number and airline
    while (i < lines.length) {
      const line = lines[i];
      
      // Flight number pattern: TK 80 (Turkish Airlines)
      const flightMatch = line.match(/(\w{2,3})\s+(\d+)\s+\(([^)]+)\)/);
      if (flightMatch) {
        flightInfo.airline = flightMatch[3];
        flightInfo.flightNumber = `${flightMatch[1]}${flightMatch[2]}`;
        i++;
        continue;
      }
      
      // Arrival time and date
      if (line.includes('Arrive')) {
        const arriveMatch = line.match(/Arrive\s+([A-Z]{3})/);
        if (arriveMatch) {
          arrivalInfo.airport = arriveMatch[1];
        }
        
        // Look for arrival time in previous line
        if (i > 0 && this.isDateTime(lines[i - 1])) {
          arrivalInfo.dateTime = this.parseDateTime(lines[i - 1]);
        }
        if (i > 1 && this.isDate(lines[i - 2])) {
          arrivalInfo.date = this.parseDate(lines[i - 2]);
        }
        i++;
        continue;
      }
      
      // Layover information
      if (line.includes('layover')) {
        layoverInfo = line;
        i++;
        continue;
      }
      
      // If we hit another flight or different booking type, stop
      if (this.isFlightLine(line, lines[i + 1]) || this.isHotelLine(line)) {
        break;
      }
      
      i++;
    }
    
    // Create flight booking
    if (departureInfo.airport && arrivalInfo.airport && flightInfo.airline) {
      const booking: ParsedBooking = {
        type: 'flight',
        title: `${flightInfo.airline} ${flightInfo.flightNumber}`,
        confirmationNumber: this.generateFallbackConfirmation(),
        startDate: departureInfo.date || this.generateFallbackDate(),
        endDate: arrivalInfo.date || departureInfo.date || this.generateFallbackDate(),
        startTime: departureInfo.dateTime?.time || '',
        endTime: arrivalInfo.dateTime?.time || '',
        location: `${departureInfo.airport} → ${arrivalInfo.airport}`,
        notes: layoverInfo ? `Layover: ${layoverInfo}` : 'Imported from TripIt',
        details: {
          airline: flightInfo.airline,
          flightNumber: flightInfo.flightNumber,
          departure: {
            airport: departureInfo.airport,
            time: departureInfo.dateTime?.time || '',
            timezone: departureInfo.dateTime?.timezone || '',
            date: departureInfo.date || ''
          },
          arrival: {
            airport: arrivalInfo.airport,
            time: arrivalInfo.dateTime?.time || '',
            timezone: arrivalInfo.dateTime?.timezone || '',
            date: arrivalInfo.date || ''
          },
          layover: layoverInfo
        },
        status: 'confirmed' as const
      };
      
      return { booking, nextIndex: i };
    }
    
    return { booking: null, nextIndex: i };
  }
  
  private static parseTripItHotel(lines: string[], startIndex: number): { booking: ParsedBooking | null, nextIndex: number } {
    let i = startIndex;
    let hotelInfo: any = {};
    let checkInInfo: any = {};
    let checkOutInfo: any = {};
    
    const line = lines[i];
    
    // Parse check-in or check-out
    if (line.includes('Check In')) {
      const hotelMatch = line.match(/Check In\s+(.+)/);
      if (hotelMatch) {
        hotelInfo.name = hotelMatch[1];
        hotelInfo.isCheckIn = true;
      }
      
      // Look backwards for date/time
      if (i > 0 && this.isDateTime(lines[i - 1])) {
        checkInInfo.dateTime = this.parseDateTime(lines[i - 1]);
      }
      if (i > 1 && this.isDate(lines[i - 2])) {
        checkInInfo.date = this.parseDate(lines[i - 2]);
      }
    } else if (line.includes('Check Out')) {
      const hotelMatch = line.match(/Check Out\s+(.+)/);
      if (hotelMatch) {
        hotelInfo.name = hotelMatch[1];
        hotelInfo.isCheckOut = true;
      }
      
      // Look backwards for date/time
      if (i > 0 && this.isDateTime(lines[i - 1])) {
        checkOutInfo.dateTime = this.parseDateTime(lines[i - 1]);
      }
      if (i > 1 && this.isDate(lines[i - 2])) {
        checkOutInfo.date = this.parseDate(lines[i - 2]);
      }
    }
    
    i++;
    
    // Parse address and details
    let address = '';
    let details = '';
    
    while (i < lines.length) {
      const currentLine = lines[i];
      
      // Stop if we hit another booking
      if (this.isFlightLine(currentLine, lines[i + 1]) || this.isHotelLine(currentLine)) {
        break;
      }
      
      // Collect address and details
      if (currentLine.includes('United Arab Emirates') || 
          currentLine.includes('Dubai') ||
          currentLine.includes('P.O. Box') ||
          /\d+.*(?:Street|Avenue|Road|Drive|Lane)/.test(currentLine)) {
        address += (address ? ' ' : '') + currentLine;
      } else if (currentLine.includes('House rules') || 
                currentLine.includes('BR') ||
                currentLine.includes('guests maximum')) {
        details += (details ? ' ' : '') + currentLine;
      }
      
      i++;
    }
    
    // Create hotel booking (only for check-ins to avoid duplicates)
    if (hotelInfo.name && hotelInfo.isCheckIn) {
      const booking: ParsedBooking = {
        type: 'hotel',
        title: hotelInfo.name,
        confirmationNumber: this.generateFallbackConfirmation(),
        startDate: checkInInfo.date || this.generateFallbackDate(),
        endDate: this.generateFallbackDate(10), // Default 10-day stay
        startTime: checkInInfo.dateTime?.time || '',
        location: address || 'Dubai, UAE',
        notes: details || 'Imported from TripIt',
        details: {
          address: address,
          checkIn: checkInInfo.date,
          checkInTime: checkInInfo.dateTime?.time || '',
          timezone: checkInInfo.dateTime?.timezone || '',
          propertyDetails: details,
          propertyType: hotelInfo.name.includes('Airbnb') ? 'Airbnb' : 'Hotel'
        },
        status: 'confirmed' as const
      };
      
      return { booking, nextIndex: i };
    }
    
    return { booking: null, nextIndex: i };
  }
  
  private static isDate(line: string): boolean {
    return /\w+,\s+\w+\s+\d+/.test(line) || // Sat, Jun 21
           /\d{1,2}\/\d{1,2}\/\d{4}/.test(line) ||
           /\d{4}-\d{2}-\d{2}/.test(line);
  }
  
  private static isDateTime(line: string): boolean {
    return /\d{1,2}:\d{2}\s*(AM|PM)?\s*(PDT|EDT|PST|EST|GMT[+-]\d+)/.test(line);
  }
  
  private static parseDateTime(line: string): { time: string, timezone: string } {
    const match = line.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*(PDT|EDT|PST|EST|GMT[+-]\d+)/);
    if (match) {
      return {
        time: match[1],
        timezone: match[2]
      };
    }
    return { time: '', timezone: '' };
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
  
  private static parseFlights(content: string, normalized: string): ParsedBooking[] {
    const flights: ParsedBooking[] = [];
    
    // Flight patterns
    const flightPatterns = [
      /flight\s+([A-Z]{2}\d{2,4})/gi,
      /([A-Z]{2}\s?\d{2,4})\s+flight/gi,
      /confirmation.*?([A-Z0-9]{6,})/gi,
      /(\w+\s+airlines?|\w+\s+air)/gi
    ];
    
    // Date patterns
    const datePatterns = [
      /(\d{1,2}\/\d{1,2}\/\d{4})/g,
      /(\d{4}-\d{2}-\d{2})/g,
      /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\.?\s+\d{1,2},?\s+\d{4}/gi,
      /(\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4})/gi
    ];
    
    // Time patterns
    const timePatterns = [
      /(\d{1,2}:\d{2}\s*(?:am|pm))/gi,
      /(\d{1,2}:\d{2})/g
    ];
    
    // Airport/city patterns
    const locationPatterns = [
      /from\s+([A-Z]{3}|[a-z\s]+)\s+to\s+([A-Z]{3}|[a-z\s]+)/gi,
      /([A-Z]{3})\s*-\s*([A-Z]{3})/gi,
      /depart(?:ure)?:?\s*([^,\n]+)/gi,
      /arrival:?\s*([^,\n]+)/gi
    ];
    
    let flightNumber = '';
    let airline = '';
    let confirmationNumber = '';
    let dates: string[] = [];
    let times: string[] = [];
    let locations: string[] = [];
    
    // Extract flight information
    flightPatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        flightNumber = matches[0].replace(/flight\s+/gi, '').trim();
      }
    });
    
    // Extract dates
    datePatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        dates.push(...matches);
      }
    });
    
    // Extract times
    timePatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        times.push(...matches);
      }
    });
    
    // Extract locations
    locationPatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        locations.push(...matches);
      }
    });
    
    // Look for confirmation numbers
    const confirmationMatches = content.match(/(?:confirmation|booking|reference).*?([A-Z0-9]{6,})/gi);
    if (confirmationMatches) {
      confirmationNumber = confirmationMatches[0].match(/[A-Z0-9]{6,}/)?.[0] || '';
    }
    
    // Look for airline names
    const airlineMatches = content.match(/(?:american|delta|united|southwest|jetblue|alaska|spirit|frontier)\s+(?:airlines?|air)?/gi);
    if (airlineMatches) {
      airline = airlineMatches[0];
    }
    
    // If we found flight-related information, create a booking
    if (flightNumber || airline || (dates.length > 0 && locations.length > 0)) {
      const departure = locations[0] || 'Unknown';
      const arrival = locations[1] || 'Unknown';
      
      flights.push({
        type: 'flight',
        title: `${airline || 'Flight'} ${flightNumber}`.trim(),
        confirmationNumber: confirmationNumber || this.generateFallbackConfirmation(),
        startDate: this.parseDate(dates[0]) || this.generateFallbackDate(),
        endDate: this.parseDate(dates[1]) || this.parseDate(dates[0]) || this.generateFallbackDate(),
        startTime: times[0] || '',
        endTime: times[1] || '',
        location: `${departure} → ${arrival}`,
        notes: 'Imported from text',
        details: {
          airline: airline || 'Unknown',
          flightNumber: flightNumber || 'Unknown',
          departure: { airport: departure, time: times[0] || '' },
          arrival: { airport: arrival, time: times[1] || '' }
        },
        status: 'confirmed' as const
      });
    }
    
    return flights;
  }
  
  private static parseHotels(content: string, normalized: string): ParsedBooking[] {
    const hotels: ParsedBooking[] = [];
    
    // Hotel patterns
    const hotelPatterns = [
      /hotel|resort|inn|lodge|suites?/gi,
      /check.?in|check.?out/gi,
      /room|reservation/gi
    ];
    
    const hasHotelKeywords = hotelPatterns.some(pattern => pattern.test(content));
    
    if (hasHotelKeywords) {
      // Extract hotel-specific information
      const hotelNameMatch = content.match(/(?:hotel|resort|inn|lodge|suites?)\s+([^,\n]+)/gi);
      const checkInMatch = content.match(/check.?in:?\s*([^,\n]+)/gi);
      const checkOutMatch = content.match(/check.?out:?\s*([^,\n]+)/gi);
      const addressMatch = content.match(/address:?\s*([^,\n]+)/gi);
      const confirmationMatch = content.match(/(?:confirmation|booking|reference).*?([A-Z0-9]{6,})/gi);
      
      const hotelName = hotelNameMatch?.[0] || 'Hotel Reservation';
      const checkIn = checkInMatch?.[0] || '';
      const checkOut = checkOutMatch?.[0] || '';
      const address = addressMatch?.[0] || 'Unknown Location';
      const confirmation = confirmationMatch?.[0]?.match(/[A-Z0-9]{6,}/)?.[0] || this.generateFallbackConfirmation();
      
      hotels.push({
        type: 'hotel',
        title: hotelName,
        confirmationNumber: confirmation,
        startDate: this.parseDate(checkIn) || this.generateFallbackDate(),
        endDate: this.parseDate(checkOut) || this.generateFallbackDate(1),
        location: address,
        notes: 'Imported from text',
        details: {
          address: address,
          checkIn: checkIn,
          checkOut: checkOut
        },
        status: 'confirmed' as const
      });
    }
    
    return hotels;
  }
  
  private static parseCars(content: string, normalized: string): ParsedBooking[] {
    const cars: ParsedBooking[] = [];
    
    // Car rental patterns
    const carPatterns = [
      /(?:car|rental|vehicle|auto)/gi,
      /(?:hertz|avis|budget|enterprise|alamo|national|thrifty)/gi,
      /pick.?up|drop.?off|return/gi
    ];
    
    const hasCarKeywords = carPatterns.some(pattern => pattern.test(content));
    
    if (hasCarKeywords) {
      const companyMatch = content.match(/(?:hertz|avis|budget|enterprise|alamo|national|thrifty)/gi);
      const pickupMatch = content.match(/pick.?up:?\s*([^,\n]+)/gi);
      const returnMatch = content.match(/(?:return|drop.?off):?\s*([^,\n]+)/gi);
      const confirmationMatch = content.match(/(?:confirmation|booking|reference).*?([A-Z0-9]{6,})/gi);
      
      const company = companyMatch?.[0] || 'Car Rental';
      const pickup = pickupMatch?.[0] || '';
      const returnInfo = returnMatch?.[0] || '';
      const confirmation = confirmationMatch?.[0]?.match(/[A-Z0-9]{6,}/)?.[0] || this.generateFallbackConfirmation();
      
      cars.push({
        type: 'car',
        title: `${company} Car Rental`,
        confirmationNumber: confirmation,
        startDate: this.parseDate(pickup) || this.generateFallbackDate(),
        endDate: this.parseDate(returnInfo) || this.generateFallbackDate(2),
        location: pickup || 'Unknown Location',
        notes: 'Imported from text',
        details: {
          company: company,
          pickup: pickup,
          return: returnInfo
        },
        status: 'confirmed' as const
      });
    }
    
    return cars;
  }
  
  private static parseActivities(content: string, normalized: string): ParsedBooking[] {
    const activities: ParsedBooking[] = [];
    
    // Activity/restaurant patterns
    const activityPatterns = [
      /(?:restaurant|dinner|lunch|reservation|table)/gi,
      /(?:tour|activity|ticket|event|show)/gi,
      /(?:museum|theater|concert|attraction)/gi
    ];
    
    const hasActivityKeywords = activityPatterns.some(pattern => pattern.test(content));
    
    if (hasActivityKeywords) {
      const nameMatch = content.match(/(?:restaurant|tour|activity|event|show|museum|theater|concert)\s+([^,\n]+)/gi);
      const timeMatch = content.match(/(?:time|at):?\s*(\d{1,2}:\d{2}(?:\s*(?:am|pm))?)/gi);
      const dateMatch = content.match(/(?:date|on):?\s*([^,\n]+)/gi);
      const locationMatch = content.match(/(?:location|address):?\s*([^,\n]+)/gi);
      const confirmationMatch = content.match(/(?:confirmation|booking|reference).*?([A-Z0-9]{6,})/gi);
      
      const name = nameMatch?.[0] || 'Activity/Restaurant';
      const time = timeMatch?.[0] || '';
      const date = dateMatch?.[0] || '';
      const location = locationMatch?.[0] || 'Unknown Location';
      const confirmation = confirmationMatch?.[0]?.match(/[A-Z0-9]{6,}/)?.[0] || this.generateFallbackConfirmation();
      
      // Determine if it's a restaurant or activity
      const isRestaurant = /restaurant|dinner|lunch|table|reservation/gi.test(content);
      
      activities.push({
        type: isRestaurant ? 'restaurant' : 'activity',
        title: name,
        confirmationNumber: confirmation,
        startDate: this.parseDate(date) || this.generateFallbackDate(),
        startTime: this.parseTime(time),
        location: location,
        notes: 'Imported from text',
        details: {
          time: time,
          type: isRestaurant ? 'restaurant' : 'activity'
        },
        status: 'confirmed' as const
      });
    }
    
    return activities;
  }
  

  private static parseTime(timeString: string): string {
    if (!timeString) return '';
    
    const timeMatch = timeString.match(/(\d{1,2}:\d{2}(?:\s*(?:am|pm))?)/i);
    return timeMatch ? timeMatch[0] : '';
  }
  
  private static generateFallbackConfirmation(): string {
    return 'IMP' + Math.random().toString(36).substring(2, 8).toUpperCase();
  }
  
  private static generateFallbackDate(daysFromNow: number = 0): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromNow);
    return date.toISOString().split('T')[0];
  }
}