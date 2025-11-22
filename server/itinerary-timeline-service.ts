import { db } from "./db";
import { trips, travelBookings } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { addMinutes, parseISO } from "date-fns";
import { getAirportTimezoneOffset } from "./airport-timezone-service";

/**
 * Represents a time span when the user is at a specific location
 */
export interface LocationSpan {
  type: 'pre_departure' | 'in_flight' | 'at_destination' | 'layover' | 'activity' | 'hotel_stay';
  location: string; // City name or airport code
  timezone: string; // IANA timezone (e.g., "America/New_York")
  startTime: Date; // When this span begins
  endTime: Date | null; // When this span ends (null = indefinite/open-ended)
  bookingId?: number; // Associated booking ID
  bookingType?: string; // Type of booking (flight, hotel, activity)
  details?: {
    departureAirport?: string;
    arrivalAirport?: string;
    airline?: string;
    flightNumber?: string;
    hotelName?: string;
    activityName?: string;
  };
}

/**
 * Itinerary Timeline Service
 * 
 * Builds a chronological timeline of location spans from trip bookings
 * to accurately determine where a user is physically located at any given time.
 * 
 * Key Logic:
 * 1. Before first flight departure: User is at departure airport (origin timezone)
 * 2. During flight: User is still at departure timezone (until ~5 mins before landing)
 * 3. Few minutes before landing: Switch to destination timezone
 * 4. After arrival: User is at destination (destination timezone)
 * 5. During layover: User is at layover airport (layover timezone)
 * 6. During hotel stay/activities: User is at that city (city timezone)
 * 7. For return flights: Same logic - use current location until landing back home
 */
export class ItineraryTimelineService {
  
  /**
   * Build complete timeline of location spans for a trip
   */
  static async buildTimeline(tripId: number): Promise<LocationSpan[]> {
    console.log(`[ItineraryTimeline] 📅 Building timeline for trip ${tripId}`);
    
    // Get all bookings for this trip, ordered chronologically
    const bookings = await db
      .select()
      .from(travelBookings)
      .where(eq(travelBookings.tripId, tripId))
      .orderBy(travelBookings.startDate);
    
    console.log(`[ItineraryTimeline] Found ${bookings.length} bookings`);
    
    if (bookings.length === 0) {
      return [];
    }
    
    const spans: LocationSpan[] = [];
    
    // Separate flights from other bookings
    const flights = bookings.filter(b => b.type === 'flight');
    const nonFlights = bookings.filter(b => b.type !== 'flight');
    
    console.log(`[ItineraryTimeline] ${flights.length} flights, ${nonFlights.length} other bookings`);
    
    // Sort all bookings by actual start time (using UTC timestamps if available)
    const sortedBookings = this.sortBookingsChronologically(bookings);
    
    // Process bookings to create location spans
    for (let i = 0; i < sortedBookings.length; i++) {
      const booking = sortedBookings[i];
      const nextBooking = sortedBookings[i + 1];
      
      if (booking.type === 'flight') {
        // Add flight spans (in-flight + pre-arrival switch)
        const flightSpans = await this.createFlightSpans(booking, nextBooking);
        spans.push(...flightSpans);
      } else if (booking.type === 'hotel') {
        // Add hotel stay span
        const hotelSpan = await this.createHotelSpan(booking, nextBooking);
        if (hotelSpan) spans.push(hotelSpan);
      } else if (booking.type === 'activity') {
        // Add activity span
        const activitySpan = await this.createActivitySpan(booking, nextBooking);
        if (activitySpan) spans.push(activitySpan);
      }
    }
    
    // Add pre-departure span (before first booking)
    if (sortedBookings.length > 0) {
      const firstBooking = sortedBookings[0];
      const preDepartureSpan = await this.createPreDepartureSpan(firstBooking);
      if (preDepartureSpan) {
        spans.unshift(preDepartureSpan); // Add to beginning
      }
    }
    
    // Sort all spans chronologically
    spans.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    
    console.log(`[ItineraryTimeline] ✅ Created ${spans.length} location spans`);
    
    return spans;
  }
  
  /**
   * Get the current location span for a given timestamp
   */
  static async getCurrentLocationSpan(tripId: number, timestamp: Date = new Date()): Promise<LocationSpan | null> {
    const timeline = await this.buildTimeline(tripId);
    
    // Find the span that contains this timestamp
    const currentSpan = timeline.find(span => {
      if (span.endTime === null) {
        // Open-ended span (extends indefinitely)
        return timestamp >= span.startTime;
      }
      return timestamp >= span.startTime && timestamp < span.endTime;
    });
    
    if (currentSpan) {
      console.log(`[ItineraryTimeline] 📍 Current location: ${currentSpan.location} (${currentSpan.timezone})`);
    } else {
      console.log(`[ItineraryTimeline] ⚠️  No current location span found for timestamp ${timestamp.toISOString()}`);
    }
    
    return currentSpan || null;
  }
  
  /**
   * Get effective timezone for a user at a given timestamp
   */
  static async getEffectiveTimezone(tripId: number, timestamp: Date = new Date()): Promise<string> {
    const currentSpan = await this.getCurrentLocationSpan(tripId, timestamp);
    
    if (currentSpan) {
      console.log(`[ItineraryTimeline] ⏰ Effective timezone: ${currentSpan.timezone} (${currentSpan.type} at ${currentSpan.location})`);
      return currentSpan.timezone;
    }
    
    // Fallback to UTC if no span found
    console.log(`[ItineraryTimeline] ⚠️  No location span found, defaulting to UTC`);
    return 'UTC';
  }
  
  /**
   * Sort bookings chronologically using all available timing information
   */
  private static sortBookingsChronologically(bookings: any[]): any[] {
    return bookings.sort((a, b) => {
      const timeA = this.getBookingStartTimestamp(a);
      const timeB = this.getBookingStartTimestamp(b);
      return timeA.getTime() - timeB.getTime();
    });
  }
  
  /**
   * Get the actual start timestamp for a booking (preferring UTC timestamps)
   */
  private static getBookingStartTimestamp(booking: any): Date {
    // For flights, use departureUtc if available
    if (booking.type === 'flight' && booking.departureUtc) {
      return new Date(booking.departureUtc);
    }
    
    // For flights, try details.departure.scheduledTime (ISO format)
    if (booking.type === 'flight' && booking.details?.departure?.scheduledTime) {
      return new Date(booking.details.departure.scheduledTime);
    }
    
    // For other bookings, properly parse start date/time
    if (booking.startDate && booking.startTime) {
      // Convert 12-hour format to 24-hour format
      const time24 = this.convertTo24Hour(booking.startTime);
      if (time24) {
        return new Date(`${booking.startDate}T${time24}`);
      }
    }
    
    // Fallback to startDate only
    return new Date(booking.startDate);
  }
  
  /**
   * Convert 12-hour time format (e.g., "07:33 PM") to 24-hour format (e.g., "19:33:00")
   */
  private static convertTo24Hour(time12h: string): string | null {
    const match = time12h.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return null;
    
    let [_, hours, minutes, period] = match;
    let hour = parseInt(hours);
    
    if (period.toUpperCase() === 'PM' && hour !== 12) {
      hour += 12;
    } else if (period.toUpperCase() === 'AM' && hour === 12) {
      hour = 0;
    }
    
    return `${hour.toString().padStart(2, '0')}:${minutes}:00`;
  }
  
  /**
   * Create pre-departure span (user is at origin before trip starts)
   */
  private static async createPreDepartureSpan(firstBooking: any): Promise<LocationSpan | null> {
    if (firstBooking.type !== 'flight') {
      // If first booking is not a flight, we can't determine origin
      return null;
    }
    
    const details = firstBooking.details || {};
    // Extract airport from details.departure.airport or details.departureAirport or location string
    const departureAirport = details.departure?.airport || details.departureAirport || firstBooking.location?.split(' → ')[0];
    
    if (!departureAirport) {
      return null;
    }
    
    const timezoneData = await getAirportTimezoneOffset(departureAirport);
    const departureTime = new Date(this.getBookingStartTimestamp(firstBooking));
    
    return {
      type: 'pre_departure',
      location: departureAirport,
      timezone: timezoneData?.timezone || 'UTC',
      startTime: new Date(0), // Beginning of time (trip hasn't started yet)
      endTime: departureTime, // Ends when first flight departs
      bookingId: firstBooking.id,
      bookingType: 'flight',
      details: {
        departureAirport,
        airline: details.airline,
        flightNumber: details.flightNumber
      }
    };
  }
  
  /**
   * Create flight spans (in-flight + pre-arrival timezone switch)
   */
  private static async createFlightSpans(flight: any, nextBooking: any): Promise<LocationSpan[]> {
    const details = flight.details || {};
    // Extract airports from details.departure.airport / details.arrival.airport or fallback to location string
    const departureAirport = details.departure?.airport || details.departureAirport || flight.location?.split(' → ')[0];
    const arrivalAirport = details.arrival?.airport || details.arrivalAirport || flight.location?.split(' → ')[1];
    
    if (!departureAirport || !arrivalAirport) {
      console.log(`[ItineraryTimeline] ⚠️  Flight ${flight.id} missing airport info`);
      return [];
    }
    
    const departureTimezoneData = await getAirportTimezoneOffset(departureAirport);
    const arrivalTimezoneData = await getAirportTimezoneOffset(arrivalAirport);
    
    const departureTimezone = departureTimezoneData?.timezone || 'UTC';
    const arrivalTimezone = arrivalTimezoneData?.timezone || 'UTC';
    
    const departureTime = flight.departureUtc 
      ? new Date(flight.departureUtc)
      : new Date(this.getBookingStartTimestamp(flight));
    
    const arrivalTime = flight.arrivalUtc
      ? new Date(flight.arrivalUtc)
      : this.estimateArrivalTime(flight, departureTime);
    
    // Switch to destination timezone 5 minutes before landing
    const timezoneSwitch = addMinutes(arrivalTime, -5);
    
    const spans: LocationSpan[] = [];
    
    // Span 1: In-flight (departure timezone)
    spans.push({
      type: 'in_flight',
      location: `${departureAirport} → ${arrivalAirport}`,
      timezone: departureTimezone || 'UTC',
      startTime: departureTime,
      endTime: timezoneSwitch,
      bookingId: flight.id,
      bookingType: 'flight',
      details: {
        departureAirport,
        arrivalAirport,
        airline: details.airline,
        flightNumber: details.flightNumber
      }
    });
    
    // Span 2: Pre-arrival (destination timezone)
    // Extends until next booking starts OR indefinitely if this is the last booking
    const spanEndTime = nextBooking 
      ? new Date(this.getBookingStartTimestamp(nextBooking))
      : null; // Open-ended (stays at destination indefinitely)
    
    spans.push({
      type: 'at_destination',
      location: arrivalAirport,
      timezone: arrivalTimezone || 'UTC',
      startTime: timezoneSwitch,
      endTime: spanEndTime,
      bookingId: flight.id,
      bookingType: 'flight',
      details: {
        departureAirport,
        arrivalAirport,
        airline: details.airline,
        flightNumber: details.flightNumber
      }
    });
    
    return spans;
  }
  
  /**
   * Create hotel stay span
   */
  private static async createHotelSpan(hotel: any, nextBooking: any): Promise<LocationSpan | null> {
    const location = hotel.location;
    
    if (!location) {
      return null;
    }
    
    // Try to get timezone from hotel location (city name)
    const timezone = hotel.arrivalTimezone || hotel.departureTimezone || 'UTC';
    
    const checkInTime = new Date(this.getBookingStartTimestamp(hotel));
    const checkOutTime = hotel.endDate 
      ? new Date(hotel.endDate)
      : (nextBooking ? new Date(this.getBookingStartTimestamp(nextBooking)) : null);
    
    return {
      type: 'hotel_stay',
      location,
      timezone,
      startTime: checkInTime,
      endTime: checkOutTime,
      bookingId: hotel.id,
      bookingType: 'hotel',
      details: {
        hotelName: hotel.title
      }
    };
  }
  
  /**
   * Create activity span
   */
  private static async createActivitySpan(activity: any, nextBooking: any): Promise<LocationSpan | null> {
    const location = activity.location;
    
    if (!location) {
      return null;
    }
    
    const timezone = activity.departureTimezone || activity.arrivalTimezone || 'UTC';
    
    const startTime = new Date(this.getBookingStartTimestamp(activity));
    const endTime = activity.endDate
      ? new Date(activity.endDate)
      : (nextBooking ? new Date(this.getBookingStartTimestamp(nextBooking)) : null);
    
    return {
      type: 'activity',
      location,
      timezone,
      startTime,
      endTime,
      bookingId: activity.id,
      bookingType: 'activity',
      details: {
        activityName: activity.title
      }
    };
  }
  
  /**
   * Estimate arrival time from flight details
   */
  private static estimateArrivalTime(flight: any, departureTime: Date): Date {
    const details = flight.details || {};
    
    if (flight.endDate && flight.endTime) {
      return new Date(`${flight.endDate}T${flight.endTime}`);
    }
    
    if (details.arrival?.time) {
      // Parse arrival time from details
      const [hours, minutes] = details.arrival.time.split(':');
      const arrivalDate = new Date(departureTime);
      arrivalDate.setHours(parseInt(hours), parseInt(minutes));
      
      // If arrival is earlier than departure, assume next day
      if (arrivalDate < departureTime) {
        arrivalDate.setDate(arrivalDate.getDate() + 1);
      }
      
      return arrivalDate;
    }
    
    // Default: assume 3 hour flight
    return addMinutes(departureTime, 180);
  }
}
