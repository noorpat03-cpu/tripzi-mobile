import { db } from './db';
import { rachelAlerts } from '@shared/schema';
import { and, eq } from 'drizzle-orm';
import { log } from './vite';

/**
 * Alert Tracking Service
 * 
 * Prevents duplicate Rachel AI notifications by tracking sent alerts.
 * Each alert has a unique key (e.g., "daily_briefing_2025-11-08") that
 * prevents the same notification from being sent multiple times.
 */

export class AlertTrackingService {
  /**
   * Check if an alert has already been sent to a user
   * @param userId User ID
   * @param alertKey Unique alert identifier (e.g., "daily_briefing_2025-11-08")
   * @returns true if alert has already been sent, false otherwise
   */
  static async hasAlertBeenSent(userId: string, alertKey: string): Promise<boolean> {
    try {
      const existing = await db
        .select()
        .from(rachelAlerts)
        .where(
          and(
            eq(rachelAlerts.userId, userId),
            eq(rachelAlerts.alertKey, alertKey)
          )
        )
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      log(`[AlertTracking] Error checking alert: ${error}`);
      return false; // Fail open - allow sending if check fails
    }
  }

  /**
   * Record that an alert has been sent to a user
   * @param userId User ID
   * @param alertKey Unique alert identifier
   * @param alertType Type of alert
   * @param title Alert title
   * @param message Alert message
   * @param emailSent Whether email was sent
   * @param pushSent Whether push notification was sent
   */
  static async recordAlert(
    userId: string,
    alertKey: string,
    alertType: 'daily_briefing' | 'welcome_message' | 'departure_reminder' | 'check_in_reminder' | 'safe_travels',
    title: string,
    message: string,
    emailSent: boolean = false,
    pushSent: boolean = false
  ): Promise<void> {
    try {
      await db.insert(rachelAlerts).values({
        userId,
        alertKey,
        alertType,
        title,
        message,
        emailSent,
        pushSent
      });

      log(`[AlertTracking] ✅ Recorded alert: ${alertType} (key: ${alertKey})`);
    } catch (error) {
      // Ignore duplicate key errors (unique constraint violation)
      if (error instanceof Error && error.message.includes('unique')) {
        log(`[AlertTracking] Alert already recorded: ${alertKey}`);
      } else {
        log(`[AlertTracking] ❌ Error recording alert: ${error}`);
      }
    }
  }

  /**
   * Generate a daily briefing alert key for a specific date
   * @param userId User ID
   * @param date Date for the briefing (defaults to today)
   * @returns Unique alert key like "daily_briefing_2025-11-08_user123"
   */
  static generateDailyBriefingKey(userId: string, date: Date = new Date()): string {
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
    return `daily_briefing_${dateStr}_${userId}`;
  }

  /**
   * Check if a daily briefing has been sent today
   * @param userId User ID
   * @returns true if daily briefing already sent today, false otherwise
   */
  static async hasDailyBriefingBeenSentToday(userId: string): Promise<boolean> {
    const alertKey = this.generateDailyBriefingKey(userId);
    return await this.hasAlertBeenSent(userId, alertKey);
  }

  /**
   * Record that a daily briefing was sent
   * @param userId User ID
   * @param title Briefing title
   * @param message Briefing message
   * @param emailSent Whether email was sent
   * @param pushSent Whether push notification was sent
   */
  static async recordDailyBriefing(
    userId: string,
    title: string,
    message: string,
    emailSent: boolean = false,
    pushSent: boolean = false
  ): Promise<void> {
    const alertKey = this.generateDailyBriefingKey(userId);
    await this.recordAlert(userId, alertKey, 'daily_briefing', title, message, emailSent, pushSent);
  }

  // ============================================================================
  // TRIP-SCOPED DEDUPLICATION (for trip-centric notifications)
  // ============================================================================

  /**
   * Generate a morning briefing alert key for a specific trip and date
   * @param tripId Trip ID
   * @param date Date for the briefing (defaults to today)
   * @returns Unique alert key like "morning_briefing_trip_123_2025-11-22"
   */
  static generateMorningBriefingTripKey(tripId: number, date: Date = new Date()): string {
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
    return `morning_briefing_trip_${tripId}_${dateStr}`;
  }

  /**
   * Check if a morning briefing has been sent for a trip today
   * @param tripId Trip ID
   * @returns true if morning briefing already sent for this trip today, false otherwise
   */
  static async hasMorningBriefingBeenSentForTripToday(tripId: number): Promise<boolean> {
    const alertKey = this.generateMorningBriefingTripKey(tripId);
    
    try {
      const existing = await db
        .select()
        .from(rachelAlerts)
        .where(eq(rachelAlerts.alertKey, alertKey))
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      log(`[AlertTracking] Error checking trip morning briefing: ${error}`);
      return false; // Fail open - allow sending if check fails
    }
  }

  /**
   * Record that a morning briefing was sent for a trip
   * @param tripId Trip ID
   * @param title Briefing title
   * @param body Briefing message
   */
  static async recordMorningBriefingForTrip(
    tripId: number,
    title: string,
    body: string
  ): Promise<void> {
    const alertKey = this.generateMorningBriefingTripKey(tripId);
    
    try {
      await db.insert(rachelAlerts).values({
        userId: `trip_${tripId}`,
        alertKey,
        alertType: 'daily_briefing',
        title,
        message: body,
        emailSent: true,
        pushSent: true
      });

      log(`[AlertTracking] ✅ Recorded trip morning briefing (trip ${tripId})`);
    } catch (error) {
      if (error instanceof Error && error.message.includes('unique')) {
        log(`[AlertTracking] Trip morning briefing already recorded: ${alertKey}`);
      } else {
        log(`[AlertTracking] ❌ Error recording trip morning briefing: ${error}`);
      }
    }
  }

  /**
   * Generate a departure reminder alert key for a specific trip and date
   * @param tripId Trip ID
   * @param date Date for the reminder (defaults to today)
   * @returns Unique alert key like "departure_reminder_trip_123_2025-11-22"
   */
  static generateDepartureReminderTripKey(tripId: number, date: Date = new Date()): string {
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
    return `departure_reminder_trip_${tripId}_${dateStr}`;
  }

  /**
   * Check if a departure reminder has been sent for a trip today
   * @param tripId Trip ID
   * @returns true if departure reminder already sent for this trip today, false otherwise
   */
  static async hasDepartureReminderBeenSentForTripToday(tripId: number): Promise<boolean> {
    const alertKey = this.generateDepartureReminderTripKey(tripId);
    
    try {
      const existing = await db
        .select()
        .from(rachelAlerts)
        .where(eq(rachelAlerts.alertKey, alertKey))
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      log(`[AlertTracking] Error checking trip departure reminder: ${error}`);
      return false; // Fail open - allow sending if check fails
    }
  }

  /**
   * Record that a departure reminder was sent for a trip
   * @param tripId Trip ID
   * @param title Reminder title
   * @param body Reminder message
   */
  static async recordDepartureReminderForTrip(
    tripId: number,
    title: string,
    body: string
  ): Promise<void> {
    const alertKey = this.generateDepartureReminderTripKey(tripId);
    
    try {
      await db.insert(rachelAlerts).values({
        userId: `trip_${tripId}`,
        alertKey,
        alertType: 'departure_reminder',
        title,
        message: body,
        emailSent: true,
        pushSent: true
      });

      log(`[AlertTracking] ✅ Recorded trip departure reminder (trip ${tripId})`);
    } catch (error) {
      if (error instanceof Error && error.message.includes('unique')) {
        log(`[AlertTracking] Trip departure reminder already recorded: ${alertKey}`);
      } else {
        log(`[AlertTracking] ❌ Error recording trip departure reminder: ${error}`);
      }
    }
  }

  // ============================================================================
  // FLIGHT-SCOPED DEDUPLICATION (for 24h check-in reminders)
  // ============================================================================

  /**
   * Generate a 24h check-in alert key for a specific flight
   * @param bookingId Flight booking ID
   * @returns Unique alert key like "checkin_24h_booking_123"
   */
  static generateCheckIn24hKey(bookingId: number): string {
    return `checkin_24h_booking_${bookingId}`;
  }

  /**
   * Check if 24h check-in reminder has been sent for a flight
   * @param bookingId Flight booking ID
   * @returns true if reminder already sent, false otherwise
   */
  static async hasCheckIn24hBeenSentForFlight(bookingId: number): Promise<boolean> {
    const alertKey = this.generateCheckIn24hKey(bookingId);
    
    try {
      const existing = await db
        .select()
        .from(rachelAlerts)
        .where(eq(rachelAlerts.alertKey, alertKey))
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      log(`[AlertTracking] Error checking 24h check-in reminder: ${error}`);
      return false;
    }
  }

  /**
   * Record that 24h check-in reminder was sent for a flight
   * @param tripId Trip ID
   * @param bookingId Flight booking ID
   * @param title Reminder title
   * @param body Reminder message
   */
  static async recordCheckIn24hForFlight(
    tripId: number,
    bookingId: number,
    title: string,
    body: string
  ): Promise<void> {
    const alertKey = this.generateCheckIn24hKey(bookingId);
    
    try {
      await db.insert(rachelAlerts).values({
        userId: `trip_${tripId}`,
        alertKey,
        alertType: 'check_in_reminder',
        title,
        message: body,
        emailSent: true,
        pushSent: true
      });

      log(`[AlertTracking] ✅ Recorded 24h check-in reminder (booking ${bookingId})`);
    } catch (error) {
      if (error instanceof Error && error.message.includes('unique')) {
        log(`[AlertTracking] 24h check-in reminder already recorded: ${alertKey}`);
      } else {
        log(`[AlertTracking] ❌ Error recording 24h check-in reminder: ${error}`);
      }
    }
  }
}
