import cron from 'node-cron';
import { db } from './db';
import { locationSessions, locationSessionMembers } from '../shared/schema';
import { and, eq, gt, or } from 'drizzle-orm';
import { locationWebSocketServer } from './location-websocket-server';

/**
 * Automatic Location Ping Cron
 * 
 * Ensures all participants in active location sharing sessions
 * have their locations automatically updated without manual interaction.
 * 
 * - Runs every 5 minutes
 * - Finds sessions that are active (status='active') and updated within 24 hours
 * - Sends location ping to all participants
 * - Triggers automatic GPS location updates via forceImmediateUpdate()
 */
class LocationAutoPingCron {
  private isActive: boolean = false;

  start() {
    if (this.isActive) {
      console.log('⚠️ [LocationAutoPing] Cron already active');
      return;
    }

    // Run every 5 minutes with proper scheduling options
    const task = cron.schedule('*/5 * * * *', async () => {
      await this.pingActiveSessions();
    }, {
      scheduled: true,  // Ensure task is scheduled to run
      timezone: "UTC",
      runOnInit: false  // Don't run immediately on startup (wait for first interval)
    });

    // Explicitly start the task
    task.start();

    this.isActive = true;
    console.log(`📍 Location auto-ping cron scheduled - runs every 5 minutes`);
    console.log(`⏰ [LocationAutoPing] Ensures active sessions get automatic location updates`);
    
    // Run an initial ping after a short delay to verify setup
    setTimeout(async () => {
      console.log(`[LocationAutoPing] 🔄 Running initial ping to verify setup...`);
      await this.pingActiveSessions();
    }, 5000);
  }

  private async pingActiveSessions(): Promise<void> {
    try {
      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Find all active sessions (status='active') updated within last 24 hours
      // Uses the NEW locationSessions table (integer PK)
      const activeSessions = await db
        .select()
        .from(locationSessions)
        .where(
          and(
            eq(locationSessions.status, 'active'),
            gt(locationSessions.updatedAt, twentyFourHoursAgo)
          )
        );

      if (activeSessions.length === 0) {
        console.log('[LocationAutoPing] ℹ️ No active sessions found (within 24h activity window)');
        return;
      }

      console.log(`[LocationAutoPing] 📍 Found ${activeSessions.length} active session(s) - triggering auto-updates`);

      for (const session of activeSessions) {
        try {
          // Get all accepted members in this session
          // Also include the owner (who may have role='owner' and status='accepted')
          const members = await db
            .select()
            .from(locationSessionMembers)
            .where(
              and(
                eq(locationSessionMembers.sessionId, session.id),
                or(
                  eq(locationSessionMembers.inviteStatus, 'accepted'),
                  eq(locationSessionMembers.role, 'owner')
                )
              )
            );

          // Also include the session owner who may not be in locationSessionMembers
          const allUserIds = new Set<string>();
          
          // Add the session owner
          if (session.ownerId) {
            allUserIds.add(session.ownerId);
          }
          
          // Add all members with userId
          for (const member of members) {
            if (member.userId) {
              allUserIds.add(member.userId);
            }
          }

          if (allUserIds.size === 0) {
            console.log(`[LocationAutoPing] Session ${session.id} ("${session.label}"): No participants to ping`);
            continue;
          }

          console.log(`[LocationAutoPing] Session "${session.label}" (ID: ${session.id}): Pinging ${allUserIds.size} participant(s)`);

          // Send location_ping_request to all participants via WebSocket
          // This triggers their forceImmediateUpdate() to get fresh GPS locations
          locationWebSocketServer.pingSessionParticipants(session.id, Array.from(allUserIds));

        } catch (error) {
          console.error(`[LocationAutoPing] Error processing session ${session.id}:`, error);
        }
      }

      console.log(`[LocationAutoPing] ✅ Auto-ping cycle complete`);

    } catch (error) {
      console.error('[LocationAutoPing] Error during auto-ping cycle:', error);
      // Don't throw - let cron continue running for next scheduled execution
    }
  }
}

export const locationAutoPingCron = new LocationAutoPingCron();
