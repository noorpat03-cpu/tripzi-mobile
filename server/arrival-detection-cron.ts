import cron from 'node-cron';
import { db } from './db';
import { travelBookings, tripJourneys, trips } from '../shared/schema';
import { eq, and, sql, gte } from 'drizzle-orm';
import { sendArrivalWelcome } from './resend-email-service';

// Track which arrivals we've already notified about
const notifiedArrivals = new Set<string>();

async function checkForArrivals() {
  console.log('🛬 [Arrival Detection] Checking for recent arrivals...');
  
  try {
    const now = new Date();
    // Check for flights that arrived in the last 2 hours
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    
    // Query flights that have arrived recently
    const recentFlights = await db.query.travelBookings.findMany({
      where: and(
        eq(travelBookings.type, 'flight'),
        sql`${travelBookings.endDate} >= ${twoHoursAgo.toISOString().split('T')[0]}`,
        sql`${travelBookings.status} = 'confirmed' OR ${travelBookings.status} = 'Arrived'`
      ),
      with: {
        trip: {
          with: {
            journey: true
          }
        }
      }
    });

    console.log(`📊 [Arrival Detection] Found ${recentFlights.length} recent flights to check`);

    for (const flight of recentFlights) {
      // Create unique key for this arrival
      const arrivalKey = `${flight.userId}-${flight.id}-${flight.endDate}`;
      
      // Skip if already notified
      if (notifiedArrivals.has(arrivalKey)) {
        continue;
      }

      // Check if flight has actually arrived (compare current time with arrival time)
      const details = flight.details || {};
      const arrivalTime = details.arrival?.time || details.arrivalTime || flight.endTime;
      const arrivalDate = flight.endDate;
      const arrivalAirport = details.arrival?.airport || details.arrivalAirport || flight.arrivalAirport;
      const arrivalCity = details.arrival?.city || details.arrivalCity;
      
      if (!arrivalTime || !arrivalDate || !arrivalCity) {
        console.log(`⏭️ [Arrival Detection] Skipping flight ${flight.id} - missing arrival info`);
        continue;
      }

      // Parse arrival datetime
      const arrivalDateTime = new Date(`${arrivalDate}T${convertTo24Hour(arrivalTime)}`);
      const timeSinceArrival = now.getTime() - arrivalDateTime.getTime();
      
      // Only send if arrived within last 2 hours (and after the actual arrival time)
      if (timeSinceArrival >= 0 && timeSinceArrival <= 2 * 60 * 60 * 1000) {
        console.log(`✈️ [Arrival Detection] Flight ${flight.id} arrived in ${arrivalCity} ${Math.round(timeSinceArrival / 60000)} minutes ago`);
        
        // Get user email from Firebase or database
        // For now, we'll need to get this from the user's Firebase profile
        // This would require Firebase Admin SDK integration
        // For testing, we can use a placeholder or the user's stored email
        
        // Find next destination (if any)
        let nextDestination: string | undefined;
        if (flight.trip?.journey) {
          const journeySegments = await db.query.trips.findMany({
            where: eq(tripJourneys.id, flight.trip.journeyId!),
            orderBy: sql`start_date ASC`
          });
          
          const currentIndex = journeySegments.findIndex(s => s.id === flight.tripId);
          if (currentIndex >= 0 && currentIndex < journeySegments.length - 1) {
            nextDestination = journeySegments[currentIndex + 1].destination;
          }
        }

        // TODO: Get user email and name from Firebase Auth
        // For now, log that we would send the email
        console.log(`📧 [Rachel Arrival] Would send arrival welcome for ${arrivalCity} to user ${flight.userId}`);
        console.log(`   Arrival time: ${arrivalTime}`);
        console.log(`   Next destination: ${nextDestination || 'None'}`);
        
        // Mark as notified
        notifiedArrivals.add(arrivalKey);
        
        // Actual email sending would happen here once we integrate Firebase Admin SDK
        // await sendArrivalWelcome(userEmail, userName, arrivalCity, arrivalTime, nextDestination);
      }
    }
    
    console.log(`✅ [Arrival Detection] Check complete - ${notifiedArrivals.size} total arrivals tracked`);
    
    // Clean up old notifications (older than 7 days)
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oldKeys = Array.from(notifiedArrivals).filter(key => {
      const dateMatch = key.match(/(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) {
        const keyDate = new Date(dateMatch[1]);
        return keyDate < sevenDaysAgo;
      }
      return false;
    });
    
    oldKeys.forEach(key => notifiedArrivals.delete(key));
    if (oldKeys.length > 0) {
      console.log(`🧹 [Arrival Detection] Cleaned up ${oldKeys.length} old notifications`);
    }
    
  } catch (error) {
    console.error('❌ [Arrival Detection] Error checking arrivals:', error);
  }
}

// Helper function to convert 12-hour time to 24-hour format
function convertTo24Hour(time: string): string {
  try {
    const match = time.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return time; // Return as-is if not in 12-hour format
    
    let [, hours, minutes, period] = match;
    let hour = parseInt(hours);
    
    if (period.toUpperCase() === 'PM' && hour !== 12) {
      hour += 12;
    } else if (period.toUpperCase() === 'AM' && hour === 12) {
      hour = 0;
    }
    
    return `${hour.toString().padStart(2, '0')}:${minutes}:00`;
  } catch (error) {
    console.error('Error converting time:', error);
    return time;
  }
}

// Schedule arrival detection cron (runs every 30 minutes)
export function startArrivalDetectionCron() {
  // Run every 30 minutes
  cron.schedule('*/30 * * * *', () => {
    console.log('⏰ [Arrival Detection Cron] Scheduled check triggered');
    checkForArrivals();
  });
  
  console.log('✈️ [Arrival Detection] Cron scheduled - runs every 30 minutes');
  
  // Run immediately on startup
  setTimeout(() => {
    console.log('🚀 [Arrival Detection] Running initial check');
    checkForArrivals();
  }, 5000); // 5 second delay after startup
}
