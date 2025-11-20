import { db } from './db';
import { locationFixes, locationSessions, locationSessionMembers, users, pushSubscriptions } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { resend } from './resend';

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
          email: row.email,
          firstName: row.firstName,
          lastName: row.lastName,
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
   * Send email to user to update location (fallback when Web Push unavailable)
   */
  static async sendEmailLocationUpdateRequest(
    email: string, 
    firstName: string | null,
    sessionId: number, 
    urgency: 'normal' | 'urgent'
  ): Promise<boolean> {
    try {
      const userName = firstName || 'there';
      const appUrl = process.env.REPL_SLUG 
        ? `https://${process.env.REPL_SLUG}.${process.env.REPLIT_DEV_DOMAIN}`
        : 'https://tripzi.com';
      const sessionUrl = `${appUrl}/location-sharing?session=${sessionId}`;

      const subject = urgency === 'urgent'
        ? '⚠️ Your Location Update is Needed - Tripzi'
        : '📍 Please Update Your Location - Tripzi';

      const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f7fa;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f7fa; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); overflow: hidden; max-width: 100%;">
          
          <!-- Header with gradient -->
          <tr>
            <td style="background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
                ${urgency === 'urgent' ? '⚠️ Location Update Needed' : '📍 Update Your Location'}
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px 0; color: #1e293b; font-size: 16px; line-height: 1.6;">
                Hi ${userName},
              </p>
              
              ${urgency === 'urgent' ? `
                <p style="margin: 0 0 20px 0; color: #dc2626; font-size: 16px; line-height: 1.6; padding: 16px; background-color: #fef2f2; border-left: 4px solid #dc2626; border-radius: 4px;">
                  <strong>Your location hasn't updated in over an hour.</strong> Your group members may be unable to find you.
                </p>
              ` : `
                <p style="margin: 0 0 20px 0; color: #475569; font-size: 16px; line-height: 1.6;">
                  Your location is getting stale and needs to be refreshed.
                </p>
              `}

              <p style="margin: 0 0 30px 0; color: #475569; font-size: 16px; line-height: 1.6;">
                To continue sharing your location with your group, please open Tripzi and make sure the app stays in the foreground.
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                  <td align="center" style="border-radius: 8px; background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);">
                    <a href="${sessionUrl}" style="display: inline-block; padding: 16px 32px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 8px;">
                      Update My Location
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 30px 0 0 0; color: #64748b; font-size: 14px; line-height: 1.6;">
                <strong>💡 Tip:</strong> For continuous location sharing, keep the Tripzi app open and in the foreground. Closing the browser or switching tabs may pause location updates.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0 0 10px 0; color: #64748b; font-size: 14px;">
                You received this email because you're sharing your location in a Tripzi session.
              </p>
              <p style="margin: 0; color: #94a3b8; font-size: 12px;">
                © ${new Date().getFullYear()} Tripzi. Your AI Travel Companion.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      await resend.emails.send({
        from: 'Tripzi <noreply@tripzi.app>',
        to: email,
        subject,
        html,
      });

      console.log(`[StalenessMonitor] Sent ${urgency} email to ${email}`);
      return true;
    } catch (error) {
      console.error(`[StalenessMonitor] Failed to send email to ${email}:`, error);
      return false;
    }
  }

  /**
   * Send push notification to user to update location (tries Web Push first, then email fallback)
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

        console.log(`[StalenessMonitor] Sent ${urgency} Web Push to user ${userId}`);
        return true;
      }

      // Fallback to email if no Web Push subscriptions
      console.log(`[StalenessMonitor] No Web Push subscriptions for user ${userId}, falling back to email`);
      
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
      
      await this.sendLocationUpdateRequest(
        participant.userId,
        participant.sessionId,
        urgency,
        participant.email,
        participant.firstName
      );
    }

    console.log('[StalenessMonitor] Staleness check complete');
  }
}
