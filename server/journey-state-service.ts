import { db } from "./db";
import { trips, travelBookings, tripJourneys, users } from "@shared/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { toZonedTime, formatInTimeZone } from 'date-fns-tz';
import { EffectiveTimezoneService } from "./effective-timezone-service";

export type JourneyPhase = 
  | "pre_departure" // More than 24h before first booking
  | "departure_soon" // Within 24h of first booking
  | "in_transit" // Between departure and first destination arrival
  | "at_destination" // Currently at a destination
  | "between_destinations" // In transit between destinations
  | "returning_home" // On return journey
  | "post_trip"; // Trip completed

export interface JourneyState {
  phase: JourneyPhase;
  tripId?: number;
  journeyId?: number;
  currentCity?: string;
  nextBooking?: any;
  todaysBookings: any[];
  upcomingBookings: any[];
  activeFlights: any[];
  daysUntilDeparture?: number;
  daysUntilReturn?: number;
  isOnTrip: boolean;
}

export class JourneyStateService {
  /**
   * Get the current journey state for a user
   * Analyzes all trips and bookings to determine where the user is in their travel journey
   * TIMEZONE-AWARE: Uses user's local timezone for all calculations
   */
  static async getUserJourneyState(userId: string): Promise<JourneyState | null> {
    const now = new Date();
    
    console.log(`[JourneyState] 🔍 Getting journey state for user ${userId}`);
    console.log(`[JourneyState] Current time: ${now.toISOString()}`);
    
    // Get user's effective timezone (auto-switches between home and destination)
    const userTimezone = await EffectiveTimezoneService.getEffectiveTimezone(userId);
    console.log(`[JourneyState] User effective timezone: ${userTimezone}`);
    
    // Get all user trips with their bookings
    const userTrips = await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId));
    
    console.log(`[JourneyState] Found ${userTrips.length} trips for user`);
    
    if (userTrips.length === 0) {
      return null; // No trips planned
    }
    
    // Get all bookings for all trips
    const allBookings = await db
      .select()
      .from(travelBookings)
      .where(
        sql`${travelBookings.userId} = ${userId} OR ${travelBookings.tripId} IN (${sql.join(
          userTrips.map(t => sql`${t.id}`),
          sql`, `
        )})`
      );
    
    console.log(`[JourneyState] Found ${allBookings.length} total bookings`);
    
    // Find active/upcoming trips
    const activeTrip = this.findActiveTrip(userTrips, now);
    const upcomingTrip = this.findUpcomingTrip(userTrips, now);
    const currentTrip = activeTrip || upcomingTrip;
    
    console.log(`[JourneyState] Active trip: ${activeTrip?.name || 'none'} (ID: ${activeTrip?.id || 'N/A'})`);
    console.log(`[JourneyState] Upcoming trip: ${upcomingTrip?.name || 'none'} (ID: ${upcomingTrip?.id || 'N/A'})`);
    console.log(`[JourneyState] Current trip: ${currentTrip?.name || 'none'} (ID: ${currentTrip?.id || 'N/A'})`);
    
    if (!currentTrip) {
      return {
        phase: "post_trip",
        todaysBookings: [],
        upcomingBookings: [],
        activeFlights: [],
        isOnTrip: false
      };
    }
    
    // Get bookings for current trip
    const tripBookings = allBookings.filter(b => b.tripId === currentTrip.id);
    
    console.log(`[JourneyState] Trip bookings count: ${tripBookings.length}`);
    
    // Analyze booking dates to determine phase (TIMEZONE-AWARE)
    const phase = this.determinePhase(tripBookings, now);
    
    console.log(`[JourneyState] ⭐ Journey Phase: ${phase}`);
    
    // Get today's bookings (TIMEZONE-AWARE using user's local timezone)
    const todaysBookings = this.getTodaysBookings(tripBookings, now, userTimezone);
    
    console.log(`[JourneyState] Today's bookings: ${todaysBookings.length}`);
    
    // Get upcoming bookings (next 7 days, TIMEZONE-AWARE)
    const upcomingBookings = this.getUpcomingBookings(tripBookings, now, 7);
    
    // Find active flights (currently in progress)
    const activeFlights = this.getActiveFlights(tripBookings, now);
    
    // Calculate days until departure/return
    const firstBooking = this.getFirstBooking(tripBookings);
    const lastBooking = this.getLastBooking(tripBookings);
    
    const daysUntilDeparture = firstBooking
      ? Math.ceil((new Date(this.getBookingDate(firstBooking)).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : undefined;
    
    // Use END date for return calculation - trip isn't over until last booking completes
    const daysUntilReturn = lastBooking
      ? Math.ceil((new Date(this.getBookingEndDate(lastBooking)).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : undefined;
    
    console.log(`[JourneyState] Days until departure: ${daysUntilDeparture}, Days until return: ${daysUntilReturn}`);
    
    return {
      phase,
      tripId: currentTrip.id,
      journeyId: currentTrip.journeyId || undefined,
      currentCity: currentTrip.cityName || undefined,
      nextBooking: upcomingBookings[0],
      todaysBookings,
      upcomingBookings,
      activeFlights,
      daysUntilDeparture,
      daysUntilReturn,
      isOnTrip: activeTrip !== null
    };
  }
  
  private static findActiveTrip(trips: any[], now: Date) {
    return trips.find(trip => {
      if (!trip.startDate || !trip.endDate) return false;
      const start = new Date(trip.startDate);
      const end = new Date(trip.endDate);
      return now >= start && now <= end;
    });
  }
  
  private static findUpcomingTrip(trips: any[], now: Date) {
    const futureTrips = trips
      .filter(trip => trip.startDate && new Date(trip.startDate) > now)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    
    return futureTrips[0] || null;
  }
  
  private static determinePhase(bookings: any[], now: Date): JourneyPhase {
    if (bookings.length === 0) return "post_trip";
    
    // CRITICAL FIX: Use FIRST FLIGHT for pre-departure/departure_soon detection
    // Hotels/cars with date-only (no time) are parsed as midnight UTC and incorrectly trigger "at_destination"
    const flights = bookings.filter(b => b.type === 'flight');
    const firstFlight = flights.length > 0 ? this.getFirstBooking(flights) : null;
    
    // If there's a flight, use it for departure phase detection
    if (firstFlight) {
      const firstFlightDate = new Date(this.getBookingDate(firstFlight));
      const hoursUntilDeparture = (firstFlightDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      // Pre-departure or departure_soon based on FLIGHT time
      if (hoursUntilDeparture > 24) {
        return "pre_departure";
      } else if (hoursUntilDeparture > 0) {
        return "departure_soon";
      }
    }
    
    // Fall back to first booking if no flights
    const firstBooking = firstFlight || this.getFirstBooking(bookings);
    const lastBooking = this.getLastBooking(bookings);
    
    if (!firstBooking || !lastBooking) return "post_trip";
    
    const firstDate = new Date(this.getBookingDate(firstBooking));
    const lastEndDate = new Date(this.getBookingEndDate(lastBooking));
    
    // If no flight, check non-flight booking
    if (!firstFlight) {
      const hoursUntilDeparture = (firstDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (hoursUntilDeparture > 24) {
        return "pre_departure";
      } else if (hoursUntilDeparture > 0) {
        return "departure_soon";
      }
    }
    
    // Trip has started - check if it's complete by comparing to LAST booking's END date
    if (now > lastEndDate) {
      return "post_trip";
    }
    
    // Check if currently on a flight
    const activeFlights = this.getActiveFlights(bookings, now);
    if (activeFlights.length > 0) {
      return "in_transit";
    }
    
    // Check if on return journey (last leg)
    if (flights.length > 0) {
      const lastFlight = flights[flights.length - 1];
      const lastFlightStartDate = new Date(this.getBookingDate(lastFlight));
      const lastFlightEndDate = new Date(this.getBookingEndDate(lastFlight));
      
      // If we're past the start of the last flight but before its end
      if (now >= lastFlightStartDate && now <= lastFlightEndDate) {
        return "returning_home";
      }
    }
    
    return "at_destination";
  }
  
  private static getTodaysBookings(bookings: any[], now: Date, userTimezone: string) {
    // Convert current time to user's local timezone
    const userLocalTime = toZonedTime(now, userTimezone);
    
    // Get start and end of today in user's timezone
    const todayStart = new Date(userLocalTime.getFullYear(), userLocalTime.getMonth(), userLocalTime.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    
    // Convert back to UTC for comparison
    const todayStartUTC = toZonedTime(todayStart, userTimezone);
    const todayEndUTC = toZonedTime(todayEnd, userTimezone);
    
    return bookings.filter(booking => {
      const bookingDate = new Date(this.getBookingDate(booking));
      return bookingDate >= todayStartUTC && bookingDate < todayEndUTC;
    });
  }
  
  private static getUpcomingBookings(bookings: any[], now: Date, days: number) {
    const futureDate = new Date(now);
    futureDate.setDate(futureDate.getDate() + days);
    
    return bookings
      .filter(booking => {
        const bookingDate = new Date(this.getBookingDate(booking));
        return bookingDate > now && bookingDate <= futureDate;
      })
      .sort((a, b) => {
        const dateA = new Date(this.getBookingDate(a));
        const dateB = new Date(this.getBookingDate(b));
        return dateA.getTime() - dateB.getTime();
      });
  }
  
  private static getActiveFlights(bookings: any[], now: Date) {
    const flights = bookings.filter(b => b.type === 'flight');
    
    return flights.filter(flight => {
      const details = flight.details || {};
      const departureTime = details.departure?.time;
      const arrivalTime = details.arrival?.time;
      
      if (!departureTime || !arrivalTime) return false;
      
      const departureDate = new Date(this.getBookingDate(flight));
      const [depHour, depMin] = departureTime.split(':');
      departureDate.setHours(parseInt(depHour), parseInt(depMin));
      
      // Estimate arrival date (assume same day unless overnight)
      const arrivalDate = new Date(departureDate);
      const [arrHour, arrMin] = arrivalTime.split(':');
      arrivalDate.setHours(parseInt(arrHour), parseInt(arrMin));
      
      // If arrival time is earlier than departure, assume next day
      if (arrivalDate < departureDate) {
        arrivalDate.setDate(arrivalDate.getDate() + 1);
      }
      
      return now >= departureDate && now <= arrivalDate;
    });
  }
  
  private static getFirstBooking(bookings: any[]) {
    if (bookings.length === 0) return null;
    
    return bookings.sort((a, b) => {
      const dateA = new Date(this.getBookingDate(a));
      const dateB = new Date(this.getBookingDate(b));
      return dateA.getTime() - dateB.getTime();
    })[0];
  }
  
  private static getLastBooking(bookings: any[]) {
    if (bookings.length === 0) return null;
    
    return bookings.sort((a, b) => {
      const dateA = new Date(this.getBookingDate(a));
      const dateB = new Date(this.getBookingDate(b));
      return dateB.getTime() - dateA.getTime();
    })[0];
  }
  
  private static getBookingDate(booking: any): string {
    // PRIORITY 1: Use departure_utc for flights (proper UTC timestamp)
    // This is the most reliable source for flight timing
    if (booking.type === 'flight' && booking.departure_utc) {
      return booking.departure_utc;
    }
    
    // PRIORITY 2: Use details.departure.scheduledTime (ISO format with timezone)
    if (booking.type === 'flight' && booking.details?.departure?.scheduledTime) {
      return booking.details.departure.scheduledTime;
    }
    
    // PRIORITY 3: Check for departureTime in details JSON (for normalized flight data)
    // CAUTION: This may be in local time without timezone - use with care
    if (booking.details?.departureTime) {
      return booking.details.departureTime;
    }
    
    return booking.startDate || 
           booking.checkInDate || 
           booking.activityDate || 
           booking.pickupDate || 
           booking.departureDate || 
           new Date().toISOString();
  }
  
  /**
   * Get booking completion date/time (when booking ends, not starts)
   * Critical for determining if trip is truly complete
   */
  private static getBookingEndDate(booking: any): string {
    return booking.endDate || 
           booking.checkOutDate || 
           booking.activityDate || // Activities are single-day
           booking.dropoffDate || 
           booking.departureDate || // Fallback to start if no end
           booking.startDate ||
           new Date().toISOString();
  }
}
