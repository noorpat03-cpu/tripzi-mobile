import cron from 'node-cron';
import { db } from './db';
import { locationSessions, locationSessionMembers } from '../shared/schema';
import { and, eq, gt, or, isNull, lt } from 'drizzle-orm';
import { locationWebSocketServer } from './location-websocket-server';
import { pushNotificationService } from './push-notification-service';

/**
 * Automatic Location Ping Cron
 * 
 * Ensures all participants in active location sharing sessions
 * have their locations automatically updated without manual interaction.
 * 
 * TWO-TIER APPROACH:
 * 1. Every 5 minutes: WebSocket ping to users with app open (silent, no notification)
 * 2. Every 24 hours: ONE push notification to wake up everyone (visible notification)
 *    - This is the "activation ping" that reminds users to open the app
 *    - After opening, Periodic Background Sync takes over for background updates
 * 
 * This prevents notification spam while still ensuring fresh locations.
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

          // Check if we need to send an activation push (every 24 hours)
          const needsActivationPush = !session.lastActivationPing || 
            session.lastActivationPing < twentyFourHoursAgo;

          console.log(`[LocationAutoPing] Session "${session.label}" (ID: ${session.id}): Pinging ${allUserIds.size} participant(s)${needsActivationPush ? ' + ACTIVATION PUSH' : ''}`);

          // TIER 1: Always send WebSocket ping (for users with app open - silent)
          locationWebSocketServer.pingSessionParticipants(session.id, Array.from(allUserIds));

          // TIER 2: Send activation push every 24 hours (visible notification to wake everyone up)
          if (needsActivationPush) {
            console.log(`[LocationAutoPing] 🔔 Sending 24h activation push for session ${session.id}`);
            
            const pushPayload = {
              type: 'LOCATION_ACTIVATION',
              title: '📍 Location Sharing Active',
              body: `Your location is being shared in "${session.label}". Tap to update.`,
              sessionId: session.id.toString(),
              contextType: 'session',
              timestamp: new Date().toISOString()
            };

            // Send to all offline participants
            let pushCount = 0;
            for (const userId of allUserIds) {
              try {
                const sent = await pushNotificationService.sendToUser(userId, pushPayload);
                pushCount += sent;
              } catch (error) {
                console.error(`[LocationAutoPing] Failed to send activation push to ${userId}:`, error);
              }
            }

            console.log(`[LocationAutoPing] ✅ Sent ${pushCount} activation push(es) for session ${session.id}`);

            // Update lastActivationPing so we don't send again for 24 hours
            await db
              .update(locationSessions)
              .set({ lastActivationPing: now })
              .where(eq(locationSessions.id, session.id));
          }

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
