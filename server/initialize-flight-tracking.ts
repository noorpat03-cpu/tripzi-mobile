import { db } from './db';
import { trips, travelBookings, flightTracking } from '@shared/schema';
import { eq, and, isNull, inArray } from 'drizzle-orm';
import { FlightTrackingService } from './flight-tracking-service';
import { getAirportTimezoneOffset } from './airport-timezone-service';
import { fromZonedTime } from 'date-fns-tz';
import { format } from 'date-fns';

/**
 * Initialize flight tracking for bookings with nested time structure
 * Handles flights with departure.time/arrival.time instead of full timestamps
 */
export async function initializeFlightTrackingForBooking(bookingId: number): Promise<any> {
  try {
    // Get the booking
    const booking = await db.query.travelBookings.findFirst({
      where: eq(travelBookings.id, bookingId)
    });

    if (!booking || booking.type !== 'flight') {
      console.error(`❌ Booking ${bookingId} is not a flight booking`);
      return null;
    }

    // Check if already tracking
    const existing = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.bookingId, bookingId)
    });

    if (existing) {
      console.log(`ℹ️ Flight ${bookingId} already being tracked`);
      return existing;
    }

    const details = booking.details as any;
    
    // Flight number is optional - we can track by route if missing
    // No need to check for flight number here anymore

    // Get trip to construct full timestamps
    const trip = booking.tripId ? await db.query.trips.findFirst({
      where: eq(trips.id, booking.tripId)
    }) : null;

    if (!trip) {
      console.error(`❌ Flight booking ${bookingId} has no associated trip`);
      return null;
    }

    // Parse departure and arrival times
    const departureAirport = details.departureAirport || details.departure?.airport || details.from || '';
    const arrivalAirport = details.arrivalAirport || details.arrival?.airport || details.to || '';
    
    let scheduledDepartureUtc: Date;
    let scheduledArrivalUtc: Date;

    // Priority 1: Use ISO timestamps with timezone if available
    if (details.departureTime) {
      scheduledDepartureUtc = new Date(details.departureTime);
      
      // If arrivalTime is also available, use it
      if (details.arrivalTime) {
        scheduledArrivalUtc = new Date(details.arrivalTime);
      }
      // Otherwise, calculate arrival from nested time and departure date
      else if (details.arrival?.time) {
        const arrivalTimeStr = details.arrival.time;
        // Use the departure date as base
        scheduledArrivalUtc = await parseTimeWithDate(arrivalTimeStr, scheduledDepartureUtc, arrivalAirport);
        
        // If arrival is before departure, it's next day
        if (scheduledArrivalUtc < scheduledDepartureUtc) {
          scheduledArrivalUtc = new Date(scheduledArrivalUtc.getTime() + 24 * 60 * 60 * 1000);
        }
      } else {
        console.error(`❌ Flight booking ${bookingId} missing arrival time`);
        return null;
      }
    } 
    // Fallback to nested structure (departure.time, arrival.time)
    else if (details.departure?.time && details.arrival?.time) {
      const departureTimeStr = details.departure.time;
      const arrivalTimeStr = details.arrival.time;
      
      // FIXED: Use booking's actual start date, not trip start date
      const bookingDepartureDate = new Date(booking.startDate || trip.startDate);
      scheduledDepartureUtc = await parseTimeWithDate(departureTimeStr, bookingDepartureDate, departureAirport);
      
      // Validation: Ensure UTC date matches the local departure date
      const utcDateOnly = scheduledDepartureUtc.toISOString().split('T')[0];
      const expectedDateOnly = booking.startDate;
      if (utcDateOnly !== expectedDateOnly && booking.startDate) {
        console.warn(`⚠️ UTC conversion mismatch for booking ${bookingId}: expected ${expectedDateOnly}, got ${utcDateOnly}`);
        // Allow 1-day variance for overnight flights/timezone boundaries
        const dayDiff = Math.abs((new Date(utcDateOnly).getTime() - new Date(expectedDateOnly).getTime()) / (24 * 60 * 60 * 1000));
        if (dayDiff > 1) {
          console.error(`❌ Date mismatch exceeds 1 day - skipping flight tracking initialization`);
          return null;
        }
      }
      
      // Use booking's end date if available, otherwise use departure date
      const bookingArrivalDate = new Date(booking.endDate || booking.startDate || trip.startDate);
      scheduledArrivalUtc = await parseTimeWithDate(arrivalTimeStr, bookingArrivalDate, arrivalAirport);
      if (scheduledArrivalUtc < scheduledDepartureUtc) {
        // Arrival is next day
        scheduledArrivalUtc = new Date(scheduledArrivalUtc.getTime() + 24 * 60 * 60 * 1000);
      }
    } 
    else {
      console.error(`❌ Flight booking ${bookingId} missing departure/arrival times`);
      return null;
    }

    // Flight number is optional - if missing, still track by route
    const flightNumber = details.flightNumber 
      ? details.flightNumber.replace(/\s+/g, '') 
      : `${departureAirport}-${arrivalAirport}`;
    
    const service = new FlightTrackingService();
    const nextCheckAt = service.calculateNextCheckTime(scheduledDepartureUtc);

    // Get timezone data for departure and arrival airports
    const depTz = await getAirportTimezoneOffset(departureAirport);
    const arrTz = await getAirportTimezoneOffset(arrivalAirport);

    const [trackingRecord] = await db.insert(flightTracking).values({
      bookingId,
      userId: booking.userId,
      tripId: booking.tripId,
      airline: details.airline || 'Unknown',
      flightNumber: flightNumber,
      departureAirport,
      arrivalAirport,
      scheduledDepartureUtc,
      scheduledArrivalUtc,
      departureTimezone: depTz?.timezone || 'UTC',
      arrivalTimezone: arrTz?.timezone || 'UTC',
      flightStatus: 'scheduled',
      trackingEnabled: true,
      alertsSent: [],
      nextCheckAt,
      checkCount: 0,
      dataSourceHistory: [],
      lastApiPayload: {}
    }).returning();

    console.log(`✅ Initialized tracking: ${flightNumber} (${departureAirport}→${arrivalAirport}) on ${scheduledDepartureUtc.toISOString()}`);
    
    return trackingRecord;
  } catch (error: any) {
    console.error(`❌ Error initializing flight tracking for booking ${bookingId}:`, error.message);
    return null;
  }
}

async function parseTimeWithDate(timeStr: string, baseDate: Date, airportCode: string): Promise<Date> {
  let hours: number;
  let minutes: number;
  
  // Format 1: Check if it's already an ISO timestamp (e.g., "2025-11-24T19:33:00-05:00" or contains "T")
  if (timeStr.includes('T') || timeStr.match(/^\d{4}-\d{2}-\d{2}/)) {
    console.log(`[parseTimeWithDate] ISO timestamp detected: ${timeStr}`);
    return new Date(timeStr);
  }
  
  // Format 2: 12-hour format with AM/PM (e.g., "1:25 PM" or "11:10 AM")
  const match12h = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (match12h) {
    hours = parseInt(match12h[1]);
    minutes = parseInt(match12h[2]);
    const period = match12h[3].toUpperCase();

    // Convert to 24-hour format
    if (period === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period === 'AM' && hours === 12) {
      hours = 0;
    }
  }
  // Format 3: 24-hour format without AM/PM (e.g., "13:53" or "17:50")
  else {
    const match24h = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (match24h) {
      hours = parseInt(match24h[1]);
      minutes = parseInt(match24h[2]);
      
      // Validate 24-hour format
      if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
        throw new Error(`Invalid time format: ${timeStr} (hours must be 0-23, minutes 0-59)`);
      }
    } else {
      throw new Error(`Invalid time format: ${timeStr}. Expected formats: "HH:MM", "H:MM AM/PM", or ISO timestamp`);
    }
  }

  // Get airport timezone (MUST return IANA timezone string)
  const tzData = await getAirportTimezoneOffset(airportCode, baseDate);
  
  if (!tzData?.timezone) {
    throw new Error(`No timezone found for airport: ${airportCode}`);
  }
  
  // CRITICAL: Validate it's an IANA timezone, not "UTC±X" format
  let timezone = tzData.timezone;
  if (timezone.startsWith('UTC+') || timezone.startsWith('UTC-')) {
    console.warn(`⚠️ ${airportCode} has invalid static timezone "${timezone}", falling back to UTC`);
    timezone = 'UTC';
  }

  // Build local time string in airport timezone: "2025-11-23T19:33:00"
  const dateStr = format(baseDate, 'yyyy-MM-dd');
  const timeStr24 = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
  const localDateTimeStr = `${dateStr}T${timeStr24}`;
  
  // Convert from local timezone to UTC using date-fns-tz
  const utcDate = fromZonedTime(localDateTimeStr, timezone);
  
  console.log(`[parseTimeWithDate] ${timeStr} at ${airportCode} (${timezone}) → ${utcDate.toISOString()}`);
  return utcDate;
}

/**
 * Initialize tracking for all flights in a journey
 */
export async function initializeJourneyFlightTracking(journeyId: number): Promise<any[]> {
  console.log(`\n🛫 Initializing flight tracking for journey ${journeyId}...\n`);

  // Get all trips in the journey
  const journeyTrips = await db.query.trips.findMany({
    where: eq(trips.journeyId, journeyId)
  });

  console.log(`Found ${journeyTrips.length} trips in journey ${journeyId}`);

  // Get all flight bookings for these trips
  const tripIds = journeyTrips.map(t => t.id);
  
  if (tripIds.length === 0) {
    console.log('No trips found in journey');
    return [];
  }
  
  const relevantBookings = await db.query.travelBookings.findMany({
    where: and(
      eq(travelBookings.type, 'flight'),
      inArray(travelBookings.tripId, tripIds)
    )
  });

  console.log(`Found ${relevantBookings.length} flight bookings to track\n`);

  const results = [];
  
  for (const booking of relevantBookings) {
    const result = await initializeFlightTrackingForBooking(booking.id);
    if (result) {
      results.push(result);
    }
  }

  console.log(`\n✅ Initialized tracking for ${results.length}/${relevantBookings.length} flights\n`);
  
  return results;
}
