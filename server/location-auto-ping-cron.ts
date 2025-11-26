import cron from 'node-cron';
import { db } from './db';
import { activeSharingSessions, locationSessionMembers } from '../shared/schema';
import { and, eq, gt, sql } from 'drizzle-orm';
import { locationWebSocketServer } from './location-websocket-server';

/**
 * Automatic Location Ping Cron
 * 
 * Ensures all participants in active 24-hour location sharing sessions
 * have their locations automatically updated without manual interaction.
 * 
 * - Runs every 5 minutes
 * - Finds sessions active within 24 hours
 * - Sends location ping to all participants
 * - Triggers automatic GPS location updates
 */
class LocationAutoPingCron {
  private isActive: boolean = false;

  start() {
    if (this.isActive) {
      console.log('⚠️ [LocationAutoPing] Cron already active');
      return;
    }

    // Run every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      await this.pingActiveSessions();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log(`📍 Location auto-ping cron scheduled - runs every 5 minutes`);
    console.log(`⏰ [LocationAutoPing] Ensures 24-hour active sessions get automatic location updates`);
  }

  private async pingActiveSessions(): Promise<void> {
    try {
      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Find all active sessions created within last 24 hours
      const activeSessions = await db
        .select()
        .from(activeSharingSessions)
        .where(
          and(
            eq(activeSharingSessions.isActive, true),
            gt(activeSharingSessions.startedAt, twentyFourHoursAgo)
          )
        );

      if (activeSessions.length === 0) {
        console.log('[LocationAutoPing] ℹ️ No active 24-hour sessions found');
        return;
      }

      console.log(`[LocationAutoPing] 📍 Found ${activeSessions.length} active session(s) - triggering auto-updates`);

      for (const session of activeSessions) {
        try {
          // Get all active members in this session
          const members = await db
            .select()
            .from(locationSessionMembers)
            .where(
              and(
                eq(locationSessionMembers.sessionId, session.id),
                eq(locationSessionMembers.inviteStatus, 'accepted')
              )
            );

          if (members.length === 0) {
            console.log(`[LocationAutoPing] Session ${session.id}: No active members`);
            continue;
          }

          console.log(`[LocationAutoPing] Session "${session.label}" (ID: ${session.id}): Pinging ${members.length} participant(s)`);

          // Send location_ping to all members via WebSocket
          // This triggers their service workers to request location updates
          locationWebSocketServer.pingSessionParticipants(session.id, members.map(m => m.userId));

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
