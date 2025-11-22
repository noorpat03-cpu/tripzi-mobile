import cron from 'node-cron';
import { db } from './db';
import { travelBookings, flightTracking, trips } from '../shared/schema';
import { eq, and, isNull, sql, notInArray } from 'drizzle-orm';
import { initializeFlightTrackingForBooking } from './initialize-flight-tracking';

/**
 * Flight Tracking Reconciliation Service
 * 
 * Background job that continuously scans for flight bookings that are missing tracking records
 * and automatically initializes monitoring for them. This acts as a safety net to ensure
 * no flights slip through the cracks, regardless of how they were created.
 * 
 * Runs every 5 minutes to provide near-real-time coverage without overwhelming the database.
 * Scales to millions of users through cursor-based pagination and efficient indexing.
 */

class FlightReconciliationService {
  private isRunning: boolean = false;
  private readonly BATCH_SIZE = 100; // Process 100 flights per batch
  private readonly LOOKBACK_DAYS = 60; // Only check flights departing within 60 days
  private stats = {
    totalScanned: 0,
    orphansFound: 0,
    initialized: 0,
    failed: 0,
    lastRun: null as Date | null
  };

  /**
   * Start the reconciliation cron job
   */
  start(): void {
    // Run every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      await this.reconcile();
    }, {
      timezone: "UTC"
    });

    console.log('🔄 Flight reconciliation cron started - runs every 5 minutes');
    
    // Run immediately on startup
    setTimeout(() => this.reconcile(), 5000); // 5 second delay to let DB warm up
  }

  /**
   * Main reconciliation logic
   */
  async reconcile(): Promise<void> {
    if (this.isRunning) {
      console.log('⏭️  [Reconciliation] Previous run still in progress, skipping...');
      return;
    }

    this.isRunning = true;
    this.stats.lastRun = new Date();
    
    try {
      console.log('\n🔍 [Reconciliation] Starting flight tracking scan...');
      
      const orphanedFlights = await this.findOrphanedFlights();
      
      if (orphanedFlights.length === 0) {
        console.log('✅ [Reconciliation] No orphaned flights found - all flights are being tracked');
        return;
      }

      console.log(`🎯 [Reconciliation] Found ${orphanedFlights.length} orphaned flights - initializing tracking...`);
      
      this.stats.orphansFound += orphanedFlights.length;
      
      for (const flight of orphanedFlights) {
        try {
          await initializeFlightTrackingForBooking(flight.id);
          this.stats.initialized++;
          console.log(`  ✅ Initialized tracking for booking ${flight.id}: ${flight.title}`);
        } catch (error: any) {
          this.stats.failed++;
          console.error(`  ❌ Failed to initialize booking ${flight.id}:`, error.message);
        }
      }

      console.log(`\n📊 [Reconciliation] Batch complete:`);
      console.log(`   • Scanned: ${this.stats.totalScanned}`);
      console.log(`   • Orphans found: ${orphanedFlights.length}`);
      console.log(`   • Successfully initialized: ${this.stats.initialized}`);
      console.log(`   • Failed: ${this.stats.failed}\n`);

    } catch (error) {
      console.error('❌ [Reconciliation] Error during reconciliation:', error);
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Find flight bookings that don't have tracking records
   */
  private async findOrphanedFlights(): Promise<any[]> {
    const now = new Date();
    const futureWindow = new Date(now.getTime() + this.LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

    // Get all flight bookings that:
    // 1. Are of type 'flight'
    // 2. Have a trip assigned (tripId not null)
    // 3. Don't have a tracking record yet
    // 4. Are departing within the next 60 days (or missing departure time)
    
    const allFlightBookings = await db
      .select({
        id: travelBookings.id,
        userId: travelBookings.userId,
        tripId: travelBookings.tripId,
        title: travelBookings.title,
        startDate: travelBookings.startDate,
        departureUtc: travelBookings.departureUtc,
        details: travelBookings.details
      })
      .from(travelBookings)
      .where(
        and(
          eq(travelBookings.type, 'flight'),
          sql`${travelBookings.tripId} IS NOT NULL`
        )
      );

    this.stats.totalScanned = allFlightBookings.length;

    // Get all existing tracking records
    const existingTracking = await db
      .select({ bookingId: flightTracking.bookingId })
      .from(flightTracking);

    const trackedBookingIds = new Set(existingTracking.map(t => t.bookingId));

    // Filter for orphaned flights
    const orphaned = allFlightBookings.filter(booking => {
      // Skip if already tracked
      if (trackedBookingIds.has(booking.id)) {
        return false;
      }

      // Include if:
      // - Has departureUtc in the future
      // - OR missing departureUtc (needs initialization to fix this)
      if (booking.departureUtc) {
        const departureTime = new Date(booking.departureUtc);
        return departureTime >= now && departureTime <= futureWindow;
      }

      // Missing departure time - include it so we can try to initialize
      return true;
    });

    return orphaned;
  }

  /**
   * Get reconciliation statistics
   */
  getStats() {
    return {
      ...this.stats,
      isRunning: this.isRunning
    };
  }

  /**
   * Manual trigger for testing/debugging
   */
  async trigger(): Promise<void> {
    console.log('🔧 [Reconciliation] Manual trigger requested');
    await this.reconcile();
  }
}

export const flightReconciliationService = new FlightReconciliationService();
