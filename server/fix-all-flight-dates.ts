import { db } from './db';
import { flightTracking, flightAlerts } from '../shared/schema';
import { inArray } from 'drizzle-orm';
import { initializeFlightTrackingForBooking } from './initialize-flight-tracking.js';

async function fixAllFlightDates() {
  console.log('🔧 Starting flight date correction...\n');
  
  // IDs of flights with date mismatches
  const affectedBookings = [354, 350, 358, 348, 365, 364, 432, 410];
  const affectedTrackingIds = [28, 27, 25, 24, 23, 22, 20, 15];
  
  console.log(`📋 Found ${affectedBookings.length} flights with date mismatches\n`);
  
  // First, delete any related flight alerts
  console.log('🗑️  Deleting related flight alerts...');
  const deletedAlerts = await db.delete(flightAlerts)
    .where(inArray(flightAlerts.flightTrackingId, affectedTrackingIds))
    .returning();
  console.log(`✅ Deleted ${deletedAlerts.length} flight alerts\n`);
  
  // Now delete incorrect tracking records
  console.log('🗑️  Deleting incorrect tracking records...');
  const deleted = await db.delete(flightTracking)
    .where(inArray(flightTracking.id, affectedTrackingIds))
    .returning();
  
  console.log(`✅ Deleted ${deleted.length} incorrect tracking records\n`);
  
  // Re-initialize each flight with correct dates
  console.log('🔄 Re-initializing flights with corrected logic...\n');
  let successCount = 0;
  let errorCount = 0;
  
  for (const bookingId of affectedBookings) {
    try {
      console.log(`   Processing booking ${bookingId}...`);
      const result = await initializeFlightTrackingForBooking(bookingId);
      
      if (result) {
        console.log(`   ✅ ${result.flightNumber}: ${result.scheduledDepartureUtc.toISOString()}`);
        successCount++;
      } else {
        console.log(`   ❌ Failed to initialize booking ${bookingId}`);
        errorCount++;
      }
    } catch (error: any) {
      console.log(`   ❌ Error: ${error.message}`);
      errorCount++;
    }
  }
  
  console.log(`\n📊 Results:`);
  console.log(`   ✅ Successfully fixed: ${successCount}`);
  console.log(`   ❌ Errors: ${errorCount}`);
  console.log('\n✨ Flight date correction complete!');
  
  process.exit(0);
}

fixAllFlightDates();
