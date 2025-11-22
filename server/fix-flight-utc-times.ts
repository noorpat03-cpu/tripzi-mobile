import { db } from './db';
import { flightTracking, travelBookings, trips } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { getAirportTimezoneOffset } from './airport-timezone-service';
import { fromZonedTime } from 'date-fns-tz';
import { format } from 'date-fns';

/**
 * Comprehensive UTC Conversion Fix for Flight Tracking Records
 * 
 * This script fixes all existing flight_tracking records that have incorrect UTC times
 * due to missing timezone conversions during initial creation.
 * 
 * Key fixes:
 * - Converts local airport times to proper UTC timestamps
 * - Handles both ISO timestamp format and nested time structure
 * - Applies correct timezone offsets for departure/arrival airports
 * - Handles next-day arrivals and date boundaries
 */

interface FlightDetails {
  departureTime?: string; // ISO timestamp with timezone
  arrivalTime?: string; // ISO timestamp with timezone
  departure?: {
    time?: string; // e.g., "1:40 PM"
    airport?: string;
  };
  arrival?: {
    time?: string; // e.g., "3:45 PM"
    airport?: string;
  };
  departureAirport?: string;
  arrivalAirport?: string;
  from?: string;
  to?: string;
}

async function parseTimeWithDate(
  timeStr: string, 
  baseDate: Date, 
  airportCode: string
): Promise<Date> {
  // Parse time like "1:40 PM" or "11:10 AM"
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  
  if (!match) {
    throw new Error(`Invalid time format: ${timeStr}`);
  }

  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  const period = match[3].toUpperCase();

  // Convert to 24-hour format
  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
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
  
  console.log(`  🕐 [parseTimeWithDate] ${timeStr} at ${airportCode} (${timezone}) → ${utcDate.toISOString()}`);
  return utcDate;
}

async function fixFlightUtcTimes() {
  console.log('\n🛫 Starting comprehensive UTC conversion fix for all flight_tracking records...\n');
  
  try {
    // Query ALL flight_tracking records with their bookings and trips
    const allFlights = await db
      .select({
        flight: flightTracking,
        booking: travelBookings,
        trip: trips
      })
      .from(flightTracking)
      .leftJoin(travelBookings, eq(flightTracking.bookingId, travelBookings.id))
      .leftJoin(trips, eq(travelBookings.tripId, trips.id));

    console.log(`📊 Found ${allFlights.length} flight tracking records to process\n`);

    let successCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    for (const record of allFlights) {
      const { flight, booking, trip } = record;

      if (!booking) {
        console.log(`⚠️ Flight ${flight.id}: No booking found, skipping`);
        skipCount++;
        continue;
      }

      if (!trip) {
        console.log(`⚠️ Flight ${flight.id}: No trip found, skipping`);
        skipCount++;
        continue;
      }

      try {
        const details = booking.details as FlightDetails;
        const departureAirport = flight.departureAirport;
        const arrivalAirport = flight.arrivalAirport;
        
        console.log(`\n✈️  Processing: ${flight.flightNumber} (${departureAirport} → ${arrivalAirport})`);
        console.log(`   Booking ID: ${booking.id}, Trip: ${trip.name}`);

        let scheduledDepartureUtc: Date;
        let scheduledArrivalUtc: Date;

        // Priority 1: Use ISO timestamps with timezone if available
        if (details.departureTime) {
          console.log(`   ✓ Using ISO timestamp: ${details.departureTime}`);
          scheduledDepartureUtc = new Date(details.departureTime);
          
          if (details.arrivalTime) {
            scheduledArrivalUtc = new Date(details.arrivalTime);
          } else if (details.arrival?.time) {
            // Calculate arrival from nested time and departure date
            const arrivalTimeStr = details.arrival.time;
            scheduledArrivalUtc = await parseTimeWithDate(arrivalTimeStr, scheduledDepartureUtc, arrivalAirport);
            
            // If arrival is before departure, it's next day
            if (scheduledArrivalUtc < scheduledDepartureUtc) {
              console.log(`   📅 Arrival is next day, adding 24 hours`);
              scheduledArrivalUtc = new Date(scheduledArrivalUtc.getTime() + 24 * 60 * 60 * 1000);
            }
          } else {
            console.log(`   ❌ Missing arrival time, skipping`);
            skipCount++;
            continue;
          }
        } 
        // Fallback: Use nested structure (departure.time, arrival.time)
        else if (details.departure?.time && details.arrival?.time) {
          console.log(`   ✓ Using nested time structure`);
          const departureTimeStr = details.departure.time;
          const arrivalTimeStr = details.arrival.time;
          
          const tripStartDate = new Date(trip.startDate);
          console.log(`   📅 Trip start date: ${tripStartDate.toISOString()}`);
          
          scheduledDepartureUtc = await parseTimeWithDate(departureTimeStr, tripStartDate, departureAirport);
          scheduledArrivalUtc = await parseTimeWithDate(arrivalTimeStr, tripStartDate, arrivalAirport);
          
          // Check if arrival is next day
          if (scheduledArrivalUtc < scheduledDepartureUtc) {
            console.log(`   📅 Arrival is next day, adding 24 hours`);
            scheduledArrivalUtc = new Date(scheduledArrivalUtc.getTime() + 24 * 60 * 60 * 1000);
          }
        } else {
          console.log(`   ❌ Missing departure/arrival times, skipping`);
          skipCount++;
          continue;
        }

        // Log the changes
        const oldDeparture = flight.scheduledDepartureUtc;
        const oldArrival = flight.scheduledArrivalUtc;
        
        console.log(`\n   📊 BEFORE:`);
        console.log(`      Departure: ${oldDeparture.toISOString()}`);
        console.log(`      Arrival:   ${oldArrival.toISOString()}`);
        
        console.log(`\n   ✨ AFTER:`);
        console.log(`      Departure: ${scheduledDepartureUtc.toISOString()}`);
        console.log(`      Arrival:   ${scheduledArrivalUtc.toISOString()}`);

        // Before updating, validate the UTC date is not Invalid
        if (isNaN(scheduledDepartureUtc.getTime())) {
          console.error(`   ⚠️ Invalid departure UTC for flight ${flight.id}, skipping`);
          skipCount++;
          continue;
        }
        
        if (isNaN(scheduledArrivalUtc.getTime())) {
          console.error(`   ⚠️ Invalid arrival UTC for flight ${flight.id}, skipping`);
          skipCount++;
          continue;
        }

        // Check if times actually changed
        const departureChanged = oldDeparture.getTime() !== scheduledDepartureUtc.getTime();
        const arrivalChanged = oldArrival.getTime() !== scheduledArrivalUtc.getTime();

        if (!departureChanged && !arrivalChanged) {
          console.log(`   ✓ Times already correct, no update needed`);
          skipCount++;
          continue;
        }

        // Update the flight_tracking record
        await db
          .update(flightTracking)
          .set({
            scheduledDepartureUtc,
            scheduledArrivalUtc,
            updatedAt: new Date()
          })
          .where(eq(flightTracking.id, flight.id));

        console.log(`   ✅ Updated successfully!`);
        
        if (departureChanged) {
          const diffMinutes = Math.round((scheduledDepartureUtc.getTime() - oldDeparture.getTime()) / (1000 * 60));
          console.log(`      Departure adjusted by ${diffMinutes} minutes`);
        }
        
        if (arrivalChanged) {
          const diffMinutes = Math.round((scheduledArrivalUtc.getTime() - oldArrival.getTime()) / (1000 * 60));
          console.log(`      Arrival adjusted by ${diffMinutes} minutes`);
        }

        successCount++;

      } catch (error: any) {
        console.error(`   ❌ Error processing flight ${flight.id}:`, error.message);
        errorCount++;
      }
    }

    console.log(`\n${'='.repeat(80)}`);
    console.log(`\n📈 Fix Summary:`);
    console.log(`   ✅ Successfully updated: ${successCount} flights`);
    console.log(`   ⏭️  Skipped (already correct or missing data): ${skipCount} flights`);
    console.log(`   ❌ Errors: ${errorCount} flights`);
    console.log(`   📊 Total processed: ${allFlights.length} flights`);
    console.log(`\n✨ UTC conversion fix complete!\n`);

  } catch (error: any) {
    console.error('\n❌ Fatal error running fix script:', error);
    process.exit(1);
  }
}

// Run the fix
fixFlightUtcTimes().then(() => {
  process.exit(0);
}).catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
