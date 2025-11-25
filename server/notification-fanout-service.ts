import { db } from './db';
import { users, tripGuests, trips } from '../shared/schema';
import { eq, and, isNotNull } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { sendRachelNotificationEmail } from './resend-email-service';

/**
 * Notification Fan-Out Service
 * 
 * Centralized service for sending notifications to ALL users who have access to a trip:
 * - Trip owner (primary user)
 * - All accepted guests (admin, can_edit, view_only)
 * 
 * Respects individual notification preferences:
 * - Push notifications (primary)
 * - Email notifications (fallback/secondary)
 */

export interface NotificationRecipient {
  userId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
}

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
}

export interface EmailPayload {
  subject: string;
  htmlContent: string;
}

class NotificationFanoutService {
  
  /**
   * Get all users who should receive notifications for a trip
   * Returns owner + all accepted guests
   */
  async getTripRecipients(tripId: number): Promise<NotificationRecipient[]> {
    // Get the trip to find the owner
    const trip = await db.query.trips.findFirst({
      where: eq(trips.id, tripId)
    });

    if (!trip) {
      console.error(`[NotificationFanout] Trip ${tripId} not found`);
      return [];
    }

    // Get trip owner
    const owner = await db.query.users.findFirst({
      where: eq(users.id, trip.userId)
    });

    if (!owner) {
      console.error(`[NotificationFanout] Trip owner ${trip.userId} not found`);
      return [];
    }

    const recipients: NotificationRecipient[] = [];

    // Add owner first
    recipients.push({
      userId: owner.id,
      email: owner.email,
      firstName: owner.firstName || undefined,
      lastName: owner.lastName || undefined,
      pushEnabled: owner.pushNotificationsEnabled || false,
      emailEnabled: owner.emailNotificationsEnabled || false
    });

    // Get ALL trip participants (admin, can_edit, view_only, pending, etc.)
    // User feedback: Anyone who is part of the trip is assumed to be traveling on that trip
    // Therefore, send notifications to ALL participants regardless of acceptance status
    const guests = await db
      .select({
        userId: tripGuests.userId,
        email: tripGuests.email,
        acceptedAt: tripGuests.acceptedAt,
        permission: tripGuests.permission
      })
      .from(tripGuests)
      .where(eq(tripGuests.tripId, tripId));

    console.log(`[NotificationFanout] Found ${guests.length} total participants for trip ${tripId}`);

    // For each participant (regardless of acceptance status), add to recipients
    for (const guest of guests) {
      // Skip if no email
      if (!guest.email) {
        console.log(`[NotificationFanout] Skipping guest with no email`);
        continue;
      }

      if (guest.userId) {
        // Registered guest - get full preferences
        const guestUser = await db.query.users.findFirst({
          where: eq(users.id, guest.userId)
        });

        if (guestUser) {
          // Skip if already added (owner can't be a guest of their own trip, but just in case)
          if (guestUser.id === owner.id) continue;

          recipients.push({
            userId: guestUser.id,
            email: guestUser.email,
            firstName: guestUser.firstName || undefined,
            lastName: guestUser.lastName || undefined,
            pushEnabled: guestUser.pushNotificationsEnabled || false,
            emailEnabled: guestUser.emailNotificationsEnabled || false
          });

          console.log(`[NotificationFanout] Added registered participant: ${guestUser.email} (${guest.permission}, accepted: ${guest.acceptedAt ? 'yes' : 'pending'})`);
        }
      } else {
        // Unregistered guest - only has email, no push
        // Send to ALL unregistered participants (even pending invites)
        recipients.push({
          userId: '', // No user ID
          email: guest.email,
          firstName: undefined,
          lastName: undefined,
          pushEnabled: false, // Can't send push to unregistered users
          emailEnabled: true // Always send email to unregistered guests
        });

        console.log(`[NotificationFanout] Added unregistered participant: ${guest.email} (${guest.permission}, accepted: ${guest.acceptedAt ? 'yes' : 'pending'})`);
      }
    }

    console.log(`[NotificationFanout] Found ${recipients.length} recipients for trip ${tripId}: ${recipients.map(r => r.email).join(', ')}`);
    
    return recipients;
  }

  /**
   * Send push notification to all trip recipients
   * Respects individual push notification preferences
   */
  async sendPushToTripRecipients(
    tripId: number,
    notification: NotificationPayload
  ): Promise<{ sent: number; failed: number }> {
    const recipients = await this.getTripRecipients(tripId);
    
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      // Skip if user has push notifications disabled
      if (!recipient.pushEnabled || !recipient.userId) {
        console.log(`[NotificationFanout] Skipping push for ${recipient.email} (push disabled or unregistered)`);
        continue;
      }

      try {
        const count = await pushNotificationService.sendToUser(
          recipient.userId,
          {
            title: notification.title,
            body: notification.body,
            data: notification.data,
            tag: notification.data?.tag,
            severity: notification.data?.severity
          }
        );
        if (count > 0) {
          sent++;
          console.log(`[NotificationFanout] ✅ Push sent to ${recipient.email}`);
        } else {
          failed++;
          console.log(`[NotificationFanout] ⚠️ No push subscriptions for ${recipient.email}`);
        }
      } catch (error) {
        failed++;
        console.error(`[NotificationFanout] ❌ Failed to send push to ${recipient.email}:`, error);
      }
    }

    console.log(`[NotificationFanout] Push summary: ${sent} sent, ${failed} failed`);
    return { sent, failed };
  }

  /**
   * Send email to all trip recipients
   * Respects individual email notification preferences
   * Supports per-recipient personalization via callback
   */
  async sendEmailToTripRecipients(
    tripId: number,
    email: EmailPayload,
    personalizeForRecipient?: (recipient: NotificationRecipient, baseEmail: EmailPayload) => EmailPayload
  ): Promise<{ sent: number; failed: number }> {
    const recipients = await this.getTripRecipients(tripId);
    
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      // Skip if user has email notifications disabled (unless unregistered guest)
      if (!recipient.emailEnabled && recipient.userId) {
        console.log(`[NotificationFanout] Skipping email for ${recipient.email} (email disabled)`);
        continue;
      }

      try {
        // Personalize email content if callback provided
        const personalizedEmail = personalizeForRecipient 
          ? personalizeForRecipient(recipient, email)
          : email;

        await sendRachelNotificationEmail(
          recipient.email,
          personalizedEmail.subject,
          personalizedEmail.htmlContent,
          recipient.firstName || undefined
        );
        sent++;
        console.log(`[NotificationFanout] ✅ Email sent to ${recipient.firstName || recipient.email}`);
      } catch (error) {
        failed++;
        console.error(`[NotificationFanout] ❌ Failed to send email to ${recipient.email}:`, error);
      }
    }

    console.log(`[NotificationFanout] Email summary: ${sent} sent, ${failed} failed`);
    return { sent, failed };
  }

  /**
   * Send both push and email to all trip recipients
   * Push is primary, email is fallback/secondary
   * Supports per-recipient personalization
   */
  async sendNotificationToTripRecipients(
    tripId: number,
    notification: NotificationPayload,
    email: EmailPayload,
    personalizeForRecipient?: (recipient: NotificationRecipient, baseEmail: EmailPayload) => EmailPayload
  ): Promise<{ push: { sent: number; failed: number }, email: { sent: number; failed: number } }> {
    console.log(`\n[NotificationFanout] Sending notification to all recipients for trip ${tripId}...`);
    
    // Send push notifications first (primary channel)
    const pushResults = await this.sendPushToTripRecipients(tripId, notification);
    
    // Send emails (secondary/fallback channel) with optional personalization
    const emailResults = await this.sendEmailToTripRecipients(tripId, email, personalizeForRecipient);
    
    console.log(`[NotificationFanout] Complete: Push ${pushResults.sent}/${pushResults.sent + pushResults.failed}, Email ${emailResults.sent}/${emailResults.sent + emailResults.failed}\n`);
    
    return {
      push: pushResults,
      email: emailResults
    };
  }
}

export const notificationFanoutService = new NotificationFanoutService();
