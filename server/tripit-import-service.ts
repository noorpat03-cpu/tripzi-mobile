import ical from 'node-ical';
import { db } from './db';
import { trips, travelBookings, flightTracking } from '../shared/schema';
import { eq } from 'drizzle-orm';

interface ParsedBooking {
  type: 'flight' | 'hotel' | 'restaurant' | 'activity' | 'transport';
  data: any;
  startDate: Date;
  endDate: Date;
  location: string;
  country?: string;
  city?: string;
}

interface TripItImportResult {
  success: boolean;
  tripsCreated: number;
  bookingsCreated: number;
  errors: string[];
  preview?: {
    destinations: { city: string; country: string; bookings: ParsedBooking[] }[];
  };
}

class TripItImportService {
  async parseICalFile(fileContent: string): Promise<ParsedBooking[]> {
    const events = ical.parseICS(fileContent);
    const bookings: ParsedBooking[] = [];

    for (const event of Object.values(events)) {
      if (event.type !== 'VEVENT') continue;

      const parsed = this.parseEvent(event);
      if (parsed) {
        bookings.push(parsed);
      }
    }

    return bookings.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }

  private parseEvent(event: any): ParsedBooking | null {
    const summary = event.summary?.toLowerCase() || '';
    const description = event.description?.toLowerCase() || '';
    const location = event.location || '';

    // Determine booking type
    let type: ParsedBooking['type'] = 'activity';
    
    if (summary.includes('flight') || description.includes('flight') || /\b[A-Z]{2}\d{1,4}\b/.test(event.summary || '')) {
      type = 'flight';
    } else if (summary.includes('hotel') || summary.includes('lodging') || description.includes('hotel')) {
      type = 'hotel';
    } else if (summary.includes('restaurant') || summary.includes('dining') || description.includes('dinner')) {
      type = 'restaurant';
    } else if (summary.includes('car') || summary.includes('train') || summary.includes('transport')) {
      type = 'transport';
    }

    // Extract location details
    const { city, country } = this.parseLocation(location, event.summary);

    const booking: ParsedBooking = {
      type,
      data: this.extractBookingData(type, event),
      startDate: new Date(event.start),
      endDate: new Date(event.end || event.start),
      location,
      city,
      country
    };

    return booking;
  }

  private parseLocation(location: string, summary?: string): { city?: string; country?: string } {
    const locationText = `${location} ${summary || ''}`;
    
    // Extract city and country from location
    const parts = location.split(',').map(p => p.trim());
    
    if (parts.length >= 2) {
      return {
        city: parts[0],
        country: parts[parts.length - 1]
      };
    }

    // Try to extract from airport codes (e.g., "SFO to LAX")
    const airportMatch = locationText.match(/([A-Z]{3})\s*(?:to|->|→)\s*([A-Z]{3})/);
    if (airportMatch) {
      return {
        city: this.getAirportCity(airportMatch[1]),
        country: undefined
      };
    }

    return { city: parts[0], country: undefined };
  }

  private getAirportCity(code: string): string {
    const airports: Record<string, string> = {
      'SFO': 'San Francisco', 'LAX': 'Los Angeles', 'JFK': 'New York', 'LHR': 'London',
      'CDG': 'Paris', 'NRT': 'Tokyo', 'DXB': 'Dubai', 'SIN': 'Singapore',
      'HKG': 'Hong Kong', 'ICN': 'Seoul', 'BKK': 'Bangkok', 'DEL': 'Delhi',
      'SYD': 'Sydney', 'MEL': 'Melbourne', 'AKL': 'Auckland', 'YYZ': 'Toronto',
      'ORD': 'Chicago', 'DFW': 'Dallas', 'ATL': 'Atlanta', 'MIA': 'Miami',
      'SEA': 'Seattle', 'BOS': 'Boston', 'DEN': 'Denver', 'LAS': 'Las Vegas'
    };
    return airports[code] || code;
  }

  private extractBookingData(type: string, event: any): any {
    const summary = event.summary || '';
    const description = event.description || '';
    const location = event.location || '';

    switch (type) {
      case 'flight':
        return this.extractFlightData(summary, description, location, event);
      case 'hotel':
        return this.extractHotelData(summary, description, location, event);
      case 'restaurant':
        return this.extractRestaurantData(summary, description, location, event);
      case 'transport':
        return this.extractTransportData(summary, description, location, event);
      default:
        return this.extractActivityData(summary, description, location, event);
    }
  }

  private extractFlightData(summary: string, description: string, location: string, event: any): any {
    // Extract flight number (e.g., "UA1234", "AA 456")
    const flightMatch = summary.match(/\b([A-Z]{2})\s*(\d{1,4})\b/);
    
    // Extract airports
    const routeMatch = location.match(/([A-Z]{3})\s*(?:to|->|→)\s*([A-Z]{3})/);
    
    // Extract confirmation code
    const confirmMatch = description.match(/confirmation[:\s]+([A-Z0-9]{6})/i);

    return {
      airline: flightMatch ? flightMatch[1] : '',
      flightNumber: flightMatch ? flightMatch[2] : '',
      departureAirport: routeMatch ? routeMatch[1] : '',
      arrivalAirport: routeMatch ? routeMatch[2] : '',
      scheduledDeparture: event.start,
      scheduledArrival: event.end || event.start,
      confirmationCode: confirmMatch ? confirmMatch[1] : '',
      bookingRef: summary
    };
  }

  private extractHotelData(summary: string, description: string, location: string, event: any): any {
    const hotelName = summary.replace(/hotel|lodging/i, '').trim();
    const confirmMatch = description.match(/confirmation[:\s]+([A-Z0-9]{6,})/i);

    return {
      hotelName,
      checkIn: event.start,
      checkOut: event.end || event.start,
      address: location,
      confirmationCode: confirmMatch ? confirmMatch[1] : '',
      bookingRef: summary
    };
  }

  private extractRestaurantData(summary: string, description: string, location: string, event: any): any {
    const restaurantName = summary.replace(/restaurant|dining|dinner|lunch|breakfast/i, '').trim();

    return {
      restaurantName,
      reservationTime: event.start,
      address: location,
      bookingRef: summary
    };
  }

  private extractTransportData(summary: string, description: string, location: string, event: any): any {
    const transportType = summary.includes('car') ? 'car' : summary.includes('train') ? 'train' : 'other';

    return {
      transportType,
      pickupTime: event.start,
      pickupLocation: location,
      bookingRef: summary
    };
  }

  private extractActivityData(summary: string, description: string, location: string, event: any): any {
    return {
      activityName: summary,
      activityTime: event.start,
      location,
      bookingRef: summary
    };
  }

  private async checkDuplicate(userId: string, booking: ParsedBooking): Promise<boolean> {
    // Check if a similar booking already exists
    const existingBookings = await db.select()
      .from(travelBookings)
      .where(eq(travelBookings.userId, userId));

    for (const existing of existingBookings) {
      const existingData = existing.details as any;
      
      // Check for flight duplicates (same flight number and date)
      if (booking.type === 'flight' && existing.type === 'flight') {
        if (existingData.airline === booking.data.airline &&
            existingData.flightNumber === booking.data.flightNumber &&
            existing.startDate === booking.startDate.toISOString().split('T')[0]) {
          return true;
        }
      }
      
      // Check for hotel duplicates (same hotel name and check-in date)
      if (booking.type === 'hotel' && existing.type === 'hotel') {
        if (existingData.hotelName === booking.data.hotelName &&
            existing.startDate === booking.startDate.toISOString().split('T')[0]) {
          return true;
        }
      }
      
      // Check for general duplicates (same title and date)
      if (existing.title === (booking.data.bookingRef || `${booking.type} booking`) &&
          existing.startDate === booking.startDate.toISOString().split('T')[0]) {
        return true;
      }
    }
    
    return false;
  }

  async importToDatabase(userId: string, bookings: ParsedBooking[]): Promise<TripItImportResult> {
    const result: TripItImportResult = {
      success: true,
      tripsCreated: 0,
      bookingsCreated: 0,
      errors: []
    };

    try {
      // Filter out duplicates
      const uniqueBookings: ParsedBooking[] = [];
      let duplicatesSkipped = 0;
      
      for (const booking of bookings) {
        const isDuplicate = await this.checkDuplicate(userId, booking);
        if (!isDuplicate) {
          uniqueBookings.push(booking);
        } else {
          duplicatesSkipped++;
        }
      }

      if (duplicatesSkipped > 0) {
        result.errors.push(`Skipped ${duplicatesSkipped} duplicate bookings`);
      }

      // Group bookings by destination
      const destinationMap = new Map<string, ParsedBooking[]>();
      
      for (const booking of uniqueBookings) {
        const key = `${booking.city || 'Unknown'}, ${booking.country || 'Unknown'}`;
        if (!destinationMap.has(key)) {
          destinationMap.set(key, []);
        }
        destinationMap.get(key)!.push(booking);
      }

      // Create trips for each destination
      for (const [destination, destBookings] of Array.from(destinationMap)) {
        try {
          const [city, country] = destination.split(', ');
          const startDate = destBookings[0].startDate;
          const endDate = destBookings[destBookings.length - 1].endDate;

          // Create trip
          const [trip] = await db.insert(trips).values({
            userId,
            name: `${city} Trip`,
            startDate,
            endDate,
            description: `Imported from TripIt - ${destBookings.length} bookings`
          }).returning();

          result.tripsCreated++;

          // Create bookings
          for (const booking of destBookings) {
            try {
              const [travelBooking] = await db.insert(travelBookings).values({
                tripId: trip.id,
                userId,
                type: booking.type,
                title: booking.data.bookingRef || `${booking.type} booking`,
                confirmationNumber: booking.data.confirmationCode || '',
                startDate: booking.startDate.toISOString().split('T')[0],
                endDate: booking.endDate.toISOString().split('T')[0],
                location: booking.location,
                details: booking.data,
                status: 'confirmed'
              }).returning();

              result.bookingsCreated++;

              // Create flight tracking if it's a flight
              if (booking.type === 'flight' && booking.data.airline && booking.data.flightNumber) {
                await db.insert(flightTracking).values({
                  bookingId: travelBooking.id,
                  tripId: trip.id,
                  userId,
                  airline: booking.data.airline,
                  flightNumber: booking.data.flightNumber,
                  departureAirport: booking.data.departureAirport,
                  arrivalAirport: booking.data.arrivalAirport,
                  scheduledDepartureUtc: new Date(booking.data.scheduledDeparture),
                  scheduledArrivalUtc: new Date(booking.data.scheduledArrival),
                  status: 'scheduled',
                  trackingEnabled: true
                });
              }
            } catch (error) {
              result.errors.push(`Failed to create booking: ${error}`);
            }
          }
        } catch (error) {
          result.errors.push(`Failed to create trip for ${destination}: ${error}`);
        }
      }

      result.success = result.errors.length === 0;
    } catch (error) {
      result.success = false;
      result.errors.push(`Import failed: ${error}`);
    }

    return result;
  }

  async previewImport(fileContent: string): Promise<TripItImportResult> {
    const bookings = await this.parseICalFile(fileContent);
    
    // Group by destination for preview
    const destinationMap = new Map<string, ParsedBooking[]>();
    
    for (const booking of bookings) {
      const key = `${booking.city || 'Unknown'}, ${booking.country || 'Unknown'}`;
      if (!destinationMap.has(key)) {
        destinationMap.set(key, []);
      }
      destinationMap.get(key)!.push(booking);
    }

    const destinations = Array.from(destinationMap).map(([location, bookings]) => {
      const [city, country] = location.split(', ');
      return { city, country, bookings };
    });

    return {
      success: true,
      tripsCreated: destinations.length,
      bookingsCreated: bookings.length,
      errors: [],
      preview: { destinations }
    };
  }
}

export const tripItImportService = new TripItImportService();
