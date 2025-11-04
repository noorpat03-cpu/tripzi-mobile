import cron from 'node-cron';
import { db } from './db';
import { locationHistory } from '../shared/schema';
import { sql } from 'drizzle-orm';

/**
 * Location Cleanup Cron
 * 
 * GDPR-compliant auto-deletion of location history older than 30 days.
 * Runs daily at 3:00 AM UTC to avoid peak usage hours.
 * 
 * **Privacy Compliance:**
 * - 30-day retention policy for GPS location data
 * - Ensures minimal data retention per GDPR Article 5(1)(e)
 * - Only deletes historical location data, not permissions or settings
 */
class LocationCleanupCron {
  private isActive: boolean = false;
  private readonly RETENTION_DAYS = 30;

  start() {
    if (this.isActive) {
      console.log('⚠️ [LocationCleanup] Cron already active');
      return;
    }

    // Run daily at 3:00 AM UTC (off-peak hours)
    cron.schedule('0 3 * * *', async () => {
      await this.cleanupOldLocationHistory();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log(`🗑️ Location history cleanup cron scheduled - runs daily at 3 AM UTC`);
    console.log(`📅 [LocationCleanup] Retention policy: ${this.RETENTION_DAYS} days`);
  }

  private async cleanupOldLocationHistory(): Promise<void> {
    try {
      console.log('🧹 [LocationCleanup] Starting automated cleanup...');

      // Calculate cutoff date (30 days ago)
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.RETENTION_DAYS);

      console.log(`📅 [LocationCleanup] Deleting records older than: ${cutoffDate.toISOString()}`);

      // Delete old location history records
      const result = await db
        .delete(locationHistory)
        .where(sql`${locationHistory.timestamp} < ${cutoffDate}`)
        .returning({ id: locationHistory.id });

      const deletedCount = result.length;

      if (deletedCount > 0) {
        console.log(`✅ [LocationCleanup] Deleted ${deletedCount} location history records`);
        console.log(`🗑️ [LocationCleanup] Records deleted were older than ${this.RETENTION_DAYS} days`);
      } else {
        console.log(`✅ [LocationCleanup] No old records to delete (all within ${this.RETENTION_DAYS} days)`);
      }

      // Log cleanup stats
      const totalRecords = await db
        .select({ count: sql<number>`count(*)` })
        .from(locationHistory);

      console.log(`📊 [LocationCleanup] Remaining location history records: ${totalRecords[0]?.count || 0}`);
      console.log(`✅ [LocationCleanup] Cleanup completed successfully`);

    } catch (error) {
      console.error('❌ [LocationCleanup] Error during cleanup:', error);
      // Don't throw - let cron continue running for next scheduled execution
    }
  }

  /**
   * Manual cleanup trigger (for testing or admin purposes)
   */
  async runManualCleanup(): Promise<number> {
    console.log('🔧 [LocationCleanup] Manual cleanup triggered');
    await this.cleanupOldLocationHistory();
    
    // Return count of remaining records
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(locationHistory);
    
    return result[0]?.count || 0;
  }
}

export const locationCleanupCron = new LocationCleanupCron();
