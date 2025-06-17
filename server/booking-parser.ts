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
    
    // Clean and normalize content
    const normalizedContent = content.toLowerCase();
    
    // Parse flights
    const flights = this.parseFlights(content, normalizedContent);
    bookings.push(...flights);
    
    // Parse hotels
    const hotels = this.parseHotels(content, normalizedContent);
    bookings.push(...hotels);
    
    // Parse car rentals
    const cars = this.parseCars(content, normalizedContent);
    bookings.push(...cars);
    
    // Parse activities/restaurants
    const activities = this.parseActivities(content, normalizedContent);
    bookings.push(...activities);
    
    return bookings;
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
  
  private static parseDate(dateString: string): string | null {
    if (!dateString) return null;
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return null;
      return date.toISOString().split('T')[0];
    } catch {
      return null;
    }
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