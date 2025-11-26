import { db } from './db';
import { locationFixes, locationSessions, locationSessionMembers, users, pushSubscriptions } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { storage } from './storage';

interface StalenessStatus {
  userId: string;
  sessionId: number;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  lastUpdateTime: string;
  minutesSinceUpdate: number;
  staleness: 'live' | 'active' | 'stale' | 'critical';
  shouldAlert: boolean;
}

export class LocationStalenessMonitor {
  // Thresholds
  private static readonly STALE_THRESHOLD_MINUTES = 5;
  private static readonly CRITICAL_THRESHOLD_MINUTES = 60;
  private static readonly MAX_STALENESS_MINUTES = 180; // Stop notifying after 3 hours (user probably stopped sharing)
  
  // Notification cooldown: 30 minutes between alerts to avoid spam
  private static readonly NOTIFICATION_COOLDOWN_MINUTES = 30;
  
  /**
   * Get staleness status for all participants in active sessions
   */
  static async getStaleParticipants(): Promise<StalenessStatus[]> {
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    // Query all active session members with their latest location fix
    // CRITICAL FIX: Only check sessions created in last 24 hours to avoid spam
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
          eq(locationSessions.status, 'active'),
          sql`${locationSessions.createdAt} >= ${twentyFourHoursAgo}` // Only recent sessions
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
        // Never shared location - SKIP (don't spam users who haven't enabled location)
        // If they want to share, they'll open the app and enable it themselves
        console.log(`[StalenessMonitor] Skipping user ${row.userId} - never shared location (probably doesn't have GPS enabled)`);
        continue;
      }

      const lastUpdate = new Date(row.lastUpdate);
      const minutesSince = (now.getTime() - lastUpdate.getTime()) / 1000 / 60;

      // Skip if location is TOO old (>3 hours) - user probably stopped sharing
      if (minutesSince > this.MAX_STALENESS_MINUTES) {
        console.log(`[StalenessMonitor] Skipping user ${row.userId} - location too old (${Math.round(minutesSince)}min, probably stopped sharing)`);
        continue;
      }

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
          email: row.email,
          firstName: row.firstName,
          lastName: row.lastName,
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
   * Check if notification cooldown has expired for a user/session/level
   */
  private static async canSendNotification(userId: string, sessionId: number, urgency: 'normal' | 'urgent'): Promise<boolean> {
    const lastNotification = await storage.getLastStalenessNotification(userId, sessionId, urgency);
    
    if (!lastNotification) {
      return true; // Never notified before
    }
    
    const now = Date.now();
    const lastNotifiedTime = new Date(lastNotification.sentAt).getTime();
    const minutesSince = (now - lastNotifiedTime) / 1000 / 60;
    
    return minutesSince >= this.NOTIFICATION_COOLDOWN_MINUTES;
  }

  /**
   * Mark notification as sent (for cooldown tracking)
   */
  private static async markNotificationSent(userId: string, sessionId: number, urgency: 'normal' | 'urgent', notificationType: 'email' | 'push'): Promise<void> {
    await storage.addStalenessNotification({
      userId,
      sessionId,
      urgencyLevel: urgency,
      notificationType
    });
  }

  /**
   * Send email to user to update location (fallback when Web Push unavailable)
   */
  static async sendEmailLocationUpdateRequest(
    email: string, 
    firstName: string | null,
    sessionId: number, 
    urgency: 'normal' | 'urgent'
  ): Promise<boolean> {
    try {
      const { sendLocationUpdateEmail } = await import('./resend-email-service');
      return await sendLocationUpdateEmail(email, firstName, sessionId, urgency);
    } catch (error) {
      console.error(`[StalenessMonitor] Failed to send email to ${email}:`, error);
      return false;
    }
  }

  /**
   * Send push notification to user to update location (tries Web Push first, then email fallback)
   * Uses LOCATION_PING type for better PWA background handling
   */
  static async sendLocationUpdateRequest(
    userId: string, 
    sessionId: number, 
    urgency: 'normal' | 'urgent',
    email: string | null,
    firstName: string | null
  ): Promise<boolean> {
    try {
      // Try Web Push first
      const subscriptions = await db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId));

      if (subscriptions.length > 0) {
        const title = urgency === 'urgent' 
          ? '⚠️ Location Update Needed'
          : '📍 Share Your Location';
        
        const body = urgency === 'urgent'
          ? 'Your location hasn\'t updated in over an hour. Please open Tripzi to update.'
          : 'Your location is getting stale. Open Tripzi to refresh.';

        // Use LOCATION_PING type for better PWA handling (matches SW handler)
        const payload = {
          type: 'LOCATION_PING',
          title,
          body,
          sessionId: sessionId.toString(),
          contextType: 'session',
          urgency,
          timestamp: new Date().toISOString(),
          severity: urgency === 'urgent' ? 'critical' : 'warning',
          tag: `location-update-${sessionId}`,
          triggerUserName: 'Tripzi',
        };

        // Try each subscription with per-subscription error handling
        let anySucceeded = false;
        for (const sub of subscriptions) {
          try {
            await pushNotificationService.sendPushNotification(
              sub.subscription as any,
              payload
            );
            anySucceeded = true;
            console.log(`[StalenessMonitor] Sent ${urgency} Web Push to subscription ${sub.id}`);
          } catch (subError: any) {
            console.error(`[StalenessMonitor] Failed to send to subscription ${sub.id}:`, subError.message);
            // Continue trying other subscriptions
          }
        }

        // If at least one push succeeded, don't send email
        if (anySucceeded) {
          console.log(`[StalenessMonitor] Successfully sent Web Push to user ${userId}`);
          return true;
        }
        
        // All Web Push attempts failed, fall back to email
        console.log(`[StalenessMonitor] All Web Push attempts failed for user ${userId}, falling back to email`);
      } else {
        // No Web Push subscriptions
        console.log(`[StalenessMonitor] No Web Push subscriptions for user ${userId}, falling back to email`);
      }
      
      // Fallback to email
      if (!email) {
        console.log(`[StalenessMonitor] No email available for user ${userId}, cannot send notification`);
        return false;
      }

      return await this.sendEmailLocationUpdateRequest(email, firstName, sessionId, urgency);

    } catch (error) {
      console.error(`[StalenessMonitor] Failed to send notification to user ${userId}:`, error);
      
      // Try email as emergency fallback
      if (email) {
        console.log(`[StalenessMonitor] Attempting email fallback after Web Push error`);
        try {
          return await this.sendEmailLocationUpdateRequest(email, firstName, sessionId, urgency);
        } catch (emailError) {
          console.error(`[StalenessMonitor] Email fallback also failed:`, emailError);
          return false;
        }
      }
      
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
      
      // Check notification cooldown to avoid spam
      if (!(await this.canSendNotification(participant.userId, participant.sessionId, urgency))) {
        console.log(`[StalenessMonitor] Skipping notification (cooldown active for ${urgency} level)`);
        continue;
      }
      
      const success = await this.sendLocationUpdateRequest(
        participant.userId,
        participant.sessionId,
        urgency,
        participant.email,
        participant.firstName
      );
      
      // Mark notification as sent only if successful
      // Note: We track as 'email' since that's the primary/fallback method
      if (success) {
        await this.markNotificationSent(participant.userId, participant.sessionId, urgency, 'email');
      }
    }

    console.log('[StalenessMonitor] Staleness check complete');
  }
}
