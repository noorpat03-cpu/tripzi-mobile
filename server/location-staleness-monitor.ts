import { db } from './db';
import { locationFixes, locationSessions, locationSessionMembers, users, pushSubscriptions } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';

interface StalenessStatus {
  userId: string;
  sessionId: number;
  lastUpdateTime: string;
  minutesSinceUpdate: number;
  staleness: 'live' | 'active' | 'stale' | 'critical';
  shouldAlert: boolean;
}

export class LocationStalenessMonitor {
  // Thresholds
  private static readonly STALE_THRESHOLD_MINUTES = 5;
  private static readonly CRITICAL_THRESHOLD_MINUTES = 60;
  
  /**
   * Get staleness status for all participants in active sessions
   */
  static async getStaleParticipants(): Promise<StalenessStatus[]> {
    const now = new Date();
    
    // Query all active session members with their latest location fix
    const result = await db
      .select({
        userId: locationSessionMembers.userId,
        sessionId: locationSessionMembers.sessionId,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        lastUpdate: sql<string>`MAX(${locationFixes.timestamp})`,
      })
      .from(locationSessionMembers)
      .innerJoin(locationSessions, eq(locationSessions.id, locationSessionMembers.sessionId))
      .leftJoin(locationFixes, and(
        eq(locationFixes.sessionId, locationSessionMembers.sessionId),
        eq(locationFixes.userId, locationSessionMembers.userId)
      ))
      .leftJoin(users, eq(users.id, locationSessionMembers.userId))
      .where(
        and(
          eq(locationSessionMembers.inviteStatus, 'accepted'),
          eq(locationSessions.status, 'active')
        )
      )
      .groupBy(
        locationSessionMembers.userId,
        locationSessionMembers.sessionId,
        users.email,
        users.firstName,
        users.lastName
      );

    const staleParticipants: StalenessStatus[] = [];

    for (const row of result) {
      // Skip if userId is null (pending invites)
      if (!row.userId) {
        continue;
      }

      if (!row.lastUpdate) {
        // Never shared location - CRITICAL
        staleParticipants.push({
          userId: row.userId,
          sessionId: row.sessionId,
          lastUpdateTime: 'never',
          minutesSinceUpdate: Infinity,
          staleness: 'critical',
          shouldAlert: true
        });
        continue;
      }

      const lastUpdate = new Date(row.lastUpdate);
      const minutesSince = (now.getTime() - lastUpdate.getTime()) / 1000 / 60;

      let staleness: 'live' | 'active' | 'stale' | 'critical';
      let shouldAlert = false;

      if (minutesSince < 0.5) {
        staleness = 'live';
      } else if (minutesSince < this.STALE_THRESHOLD_MINUTES) {
        staleness = 'active';
      } else if (minutesSince < this.CRITICAL_THRESHOLD_MINUTES) {
        staleness = 'stale';
        shouldAlert = true; // Send notification
      } else {
        staleness = 'critical';
        shouldAlert = true; // Send urgent notification
      }

      if (shouldAlert) {
        staleParticipants.push({
          userId: row.userId,
          sessionId: row.sessionId,
          lastUpdateTime: row.lastUpdate,
          minutesSinceUpdate: Math.round(minutesSince),
          staleness,
          shouldAlert
        });
      }
    }

    return staleParticipants;
  }

  /**
   * Send push notification to user to update location
   */
  static async sendLocationUpdateRequest(userId: string, sessionId: number, urgency: 'normal' | 'urgent'): Promise<boolean> {
    try {
      // Get user's push subscriptions
      const subscriptions = await db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId));

      if (subscriptions.length === 0) {
        console.log(`[StalenessMonitor] No push subscriptions for user ${userId}`);
        return false;
      }

      const title = urgency === 'urgent' 
        ? '⚠️ Location Update Needed'
        : '📍 Share Your Location';
      
      const body = urgency === 'urgent'
        ? 'Your location hasn\'t updated in over an hour. Please open Tripzi to update.'
        : 'Your location is getting stale. Open Tripzi to refresh.';

      // Send notification with data payload
      const payload = {
        type: 'location-update-request',
        title,
        body,
        sessionId: sessionId.toString(),
        urgency,
        timestamp: new Date().toISOString(),
        severity: urgency === 'urgent' ? 'critical' : 'warning',
        tag: `location-update-${sessionId}`,
      };

      // Use existing push notification service
      for (const sub of subscriptions) {
        await pushNotificationService.sendPushNotification(
          sub.subscription as any,
          payload
        );
      }

      console.log(`[StalenessMonitor] Sent ${urgency} update request to user ${userId}`);
      return true;
    } catch (error) {
      console.error(`[StalenessMonitor] Failed to send notification to user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Run staleness check and send notifications (called by cron)
   */
  static async runStalenessCheck(): Promise<void> {
    console.log('[StalenessMonitor] Running staleness check...');
    
    const staleParticipants = await this.getStaleParticipants();
    
    if (staleParticipants.length === 0) {
      console.log('[StalenessMonitor] All participants have fresh locations');
      return;
    }

    console.log(`[StalenessMonitor] Found ${staleParticipants.length} stale participants`);
    
    for (const participant of staleParticipants) {
      const urgency = participant.staleness === 'critical' ? 'urgent' : 'normal';
      
      console.log(`[StalenessMonitor] User ${participant.userId}: ${participant.minutesSinceUpdate}min old (${participant.staleness})`);
      
      await this.sendLocationUpdateRequest(
        participant.userId,
        participant.sessionId,
        urgency
      );
    }

    console.log('[StalenessMonitor] Staleness check complete');
  }
}
