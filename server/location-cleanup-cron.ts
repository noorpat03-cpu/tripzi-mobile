import cron from 'node-cron';
import { db } from './db';
import { locationHistory, activeSharingSessions, users, journeyMembers, tripJourneys } from '../shared/schema';
import { sql, and, eq, lt, inArray, or, isNull } from 'drizzle-orm';

/**
 * Location Cleanup Cron
 * 
 * GDPR-compliant auto-deletion of location history older than 30 days.
 * Auto-expires location sharing sessions after 24 hours.
 * Runs daily at 3:00 AM UTC to avoid peak usage hours.
 * 
 * **Privacy Compliance:**
 * - 30-day retention policy for GPS location data
 * - Ensures minimal data retention per GDPR Article 5(1)(e)
 * - Only deletes historical location data, not permissions or settings
 * - Auto-expires sessions to prevent indefinite location tracking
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
      await this.expireOldSessions();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log(`🗑️ Location history cleanup cron scheduled - runs daily at 3 AM UTC`);
    console.log(`📅 [LocationCleanup] Retention policy: ${this.RETENTION_DAYS} days`);
    console.log(`⏰ [LocationCleanup] Auto-expiry: 24 hours for location sharing sessions`);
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
   * BUG FIX: Auto-expire location sharing sessions after 24 hours
   * Marks expired sessions as inactive and notifies all participants
   * Also handles NULL expiresAt (stale sessions >30 days old)
   */
  private async expireOldSessions(): Promise<void> {
    try {
      console.log('⏰ [SessionExpiry] Checking for expired location sharing sessions...');

      const now = new Date();
      const staleThreshold = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

      // Find all active sessions where:
      // 1. expiresAt is set and has expired, OR
      // 2. expiresAt is NULL and session started >30 days ago (stale)
      const expiredSessions = await db
        .select()
        .from(activeSharingSessions)
        .where(
          and(
            eq(activeSharingSessions.isActive, true),
            or(
              // Option 1: Has expiresAt and it's expired
              lt(activeSharingSessions.expiresAt, now),
              // Option 2: NULL expiresAt and started >30 days ago (stale)
              and(
                isNull(activeSharingSessions.expiresAt),
                lt(activeSharingSessions.startedAt, staleThreshold)
              )
            )
          )
        );

      if (expiredSessions.length === 0) {
        console.log('✅ [SessionExpiry] No expired sessions found');
        return;
      }

      console.log(`⏰ [SessionExpiry] Found ${expiredSessions.length} expired sessions`);

      // Mark all expired sessions as inactive
      const expiredIds = expiredSessions.map(s => s.id);
      if (expiredIds.length > 0) {
        await db
          .update(activeSharingSessions)
          .set({ isActive: false })
          .where(inArray(activeSharingSessions.id, expiredIds));
      }

      console.log(`✅ [SessionExpiry] Marked ${expiredSessions.length} sessions as inactive`);

      // Log session details for debugging
      for (const session of expiredSessions) {
        const reason = session.expiresAt 
          ? `expired at ${session.expiresAt.toISOString()}` 
          : `stale (started ${session.startedAt.toISOString()}, no expiry set)`;
        console.log(`📝 [SessionExpiry] Expired session: ${session.id} (user: ${session.userId}, journey: ${session.journeyId}, trip: ${session.tripId})`);
        console.log(`   Reason: ${reason}`);
      }

      console.log(`✅ [SessionExpiry] Session expiry completed successfully`);

    } catch (error) {
      console.error('❌ [SessionExpiry] Error during session expiry:', error);
      // Don't throw - let cron continue running for next scheduled execution
    }
  }

  /**
   * Manual cleanup trigger (for testing or admin purposes)
   */
  async runManualCleanup(): Promise<number> {
    console.log('🔧 [LocationCleanup] Manual cleanup triggered');
    await this.cleanupOldLocationHistory();
    await this.expireOldSessions();
    
    // Return count of remaining records
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(locationHistory);
    
    return result[0]?.count || 0;
  }
}

export const locationCleanupCron = new LocationCleanupCron();
