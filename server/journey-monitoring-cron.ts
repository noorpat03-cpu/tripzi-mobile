import cron from 'node-cron';
import { db } from './db';
import { users, trips } from '@shared/schema';
import { RachelProactiveService } from './rachel-proactive-service';
import { JourneyStateService } from './journey-state-service';
import { log } from './vite';
import { eq, and, lte, gte } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { sendRachelNotificationEmail } from './resend-email-service';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { addDays, subDays, format } from 'date-fns';
import { EffectiveTimezoneService } from './effective-timezone-service';
import { AlertTrackingService } from './alert-tracking-service';
import { notificationFanoutService } from './notification-fanout-service';
import { ItineraryTimelineService } from './itinerary-timeline-service';

/**
 * Journey Monitoring Cron
 * 
 * Monitors active journeys and sends proactive Rachel notifications.
 * Runs multiple times per day to provide timely engagement:
 * - Morning briefings at 8 AM local time
 * - Departure reminders 3 hours before flight
 * - Welcome messages on arrival
 * - Evening check-ins during trip
 * 
 * TIMEZONE-AWARE: All notifications respect user's local timezone.
 */

let isRunning = false;

/**
 * Check if current time in user's timezone matches target hour (with 30-min window)
 */
function isUserLocalHour(userTimezone: string, targetHour: number): boolean {
  try {
    const now = new Date();
    const userLocalTime = toZonedTime(now, userTimezone);
    const localHour = userLocalTime.getHours();
    const localMinute = userLocalTime.getMinutes();
    
    // Check if we're in the target hour window (e.g., 8:00-8:29 for hour 8)
    return localHour === targetHour && localMinute < 30;
  } catch (error) {
    log(`[Timezone] Error checking local hour for timezone ${userTimezone}: ${error}`);
    return false;
  }
}

/**
 * Check if current time in user's timezone is one of the target hours
 */
function isUserLocalHours(userTimezone: string, targetHours: number[]): boolean {
  return targetHours.some(hour => isUserLocalHour(userTimezone, hour));
}

/**
 * Check all users with active journeys and send appropriate notifications
 */
async function checkActiveJourneys() {
  if (isRunning) {
    log('[Journey Monitoring] Already running, skipping...');
    return;
  }

  isRunning = true;
  
  try {
    log('[Journey Monitoring] Starting journey check...');
    
    // Get all users with notification preferences enabled
    const usersWithNotifs = await db
      .select()
      .from(users)
      .where(eq(users.journeyNotificationsEnabled, true));

    log(`[Journey Monitoring] Found ${usersWithNotifs.length} users with notifications enabled`);

    let notificationsSent = 0;

    for (const user of usersWithNotifs) {
      try {
        // Skip if user is in stand_down mode
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        // Get user's current journey state (now uses effective timezone)
        const journeyState = await JourneyStateService.getUserJourneyState(user.id);
        
        if (!journeyState) {
          continue; // No active journey
        }

        // Determine what notification to send based on journey phase and time
        const message = await RachelProactiveService.determineProactiveAction(
          user.id,
          user
        );

        if (message) {
          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.id, {
                title: message.title,
                body: message.body,
                tag: message.type,
                severity: message.priority === 'high' ? 'critical' : 'info'
              });
              
              if (pushCount > 0) {
                log(`[Journey Monitoring] ✅ Sent push notification: ${message.title}`);
                notificationsSent++;
              }
            } catch (error) {
              log(`[Journey Monitoring] ❌ Push notification failed: ${error}`);
            }
          }
          
          // Send email notification if enabled
          if (user.emailNotificationsEnabled && user.email) {
            try {
              await sendRachelNotificationEmail(
                user.email,
                message.title,
                message.body
              );
              log(`[Journey Monitoring] ✅ Sent email notification: ${message.title}`);
            } catch (error) {
              log(`[Journey Monitoring] ❌ Email notification failed: ${error}`);
            }
          }
        }

        // Respect rate limits between users
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Journey Monitoring] Error processing user ${user.id}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Completed. Sent ${notificationsSent} notifications.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error in journey check: ${error}`);
  } finally {
    isRunning = false;
  }
}

/**
 * Send morning briefings - TRIP-CENTRIC (REFACTORED)
 * All trip recipients (owner + guests) receive notifications at the same time
 * based on the trip's timezone, not individual user timezones.
 * Only sends if it's 8 AM in the trip's timezone AND not already sent today for this trip.
 */
export async function sendMorningBriefings() {
  try {
    log('[Morning Briefing] Checking for trip-centric morning briefings...');
    
    // Query active trips (bookings span current time ±1 day window)
    const activeTrips = await db
      .select()
      .from(trips)
      .where(
        and(
          lte(trips.startDate, format(addDays(new Date(), 1), 'yyyy-MM-dd')),
          gte(trips.endDate || trips.startDate, format(subDays(new Date(), 1), 'yyyy-MM-dd'))
        )
      );

    log(`[Morning Briefing] Found ${activeTrips.length} active trips`);
    let briefingsSent = 0;

    for (const trip of activeTrips) {
      try {
        log(`[Morning Briefing] Checking trip ${trip.id} (${trip.name})...`);

        // Check if morning briefing already sent today for this trip (TRIP-SCOPED DEDUPLICATION)
        const alreadySent = await AlertTrackingService.hasMorningBriefingBeenSentForTripToday(trip.id);
        if (alreadySent) {
          log(`[Morning Briefing] Already sent for trip ${trip.id} today - skipping`);
          continue;
        }

        // Get trip's effective timezone using itinerary timeline
        let tripTimezone: string;
        try {
          tripTimezone = await ItineraryTimelineService.getEffectiveTimezone(trip.id, new Date());
          log(`[Morning Briefing] Trip ${trip.id} timezone: ${tripTimezone}`);
        } catch (error) {
          log(`[Morning Briefing] ⚠️  Error getting timezone for trip ${trip.id}, defaulting to UTC: ${error}`);
          tripTimezone = 'UTC';
        }

        // Check if it's 8 AM in the trip's timezone
        if (!isUserLocalHour(tripTimezone, 8)) {
          continue; // Not 8 AM in this trip's timezone
        }

        log(`[Morning Briefing] ✅ It's 8 AM in trip ${trip.id}'s timezone (${tripTimezone})`);

        // Get trip owner to check journey state
        const tripOwner = await db
          .select()
          .from(users)
          .where(eq(users.id, trip.userId))
          .limit(1);

        if (tripOwner.length === 0) {
          log(`[Morning Briefing] ⚠️  Trip owner ${trip.userId} not found for trip ${trip.id}`);
          continue;
        }

        const owner = tripOwner[0];

        // Check if owner has journey notifications enabled
        if (!owner.journeyNotificationsEnabled) {
          log(`[Morning Briefing] Owner ${owner.id} has notifications disabled - skipping trip ${trip.id}`);
          continue;
        }

        // Check if owner is in stand_down mode
        if (owner.rachelProactivityLevel === 'stand_down') {
          log(`[Morning Briefing] Owner ${owner.id} is in stand_down mode - skipping trip ${trip.id}`);
          continue;
        }

        // Get trip owner's journey state to verify they're at destination
        const journeyState = await JourneyStateService.getUserJourneyState(owner.id);
        
        // ENHANCED PHASE CHECK: Morning briefings ONLY when user is physically at destination
        // - pre_departure: User hasn't left yet (wrong time for destination briefing)
        // - departure_soon: User is about to leave (send departure reminder instead)
        // - in_transit: User is on a flight (can't receive briefing meaningfully)
        // - at_destination: ✅ User is at destination - send morning briefing!
        // - between_destinations: User is moving between places
        // - returning_home: User is heading back (not at destination)
        // - post_trip: Trip is over
        const validPhasesForBriefing = ['at_destination'];
        const invalidPhases = ['pre_departure', 'departure_soon', 'in_transit', 'returning_home', 'post_trip'];
        
        if (!journeyState) {
          log(`[Morning Briefing] No journey state for owner ${owner.id} - skipping trip ${trip.id}`);
          continue;
        }
        
        if (!validPhasesForBriefing.includes(journeyState.phase)) {
          log(`[Morning Briefing] ❌ Owner phase is "${journeyState.phase}" (not at_destination) - skipping trip ${trip.id}`);
          log(`[Morning Briefing] 💡 This is correct behavior: morning briefings only sent when user is physically at destination`);
          continue;
        }
        
        log(`[Morning Briefing] ✅ Owner is at destination (phase: ${journeyState.phase}) - proceeding with briefing`);
        log(`[Morning Briefing] 📍 Current city: ${journeyState.currentCity || 'Unknown'}, Trip: ${trip.name}`);

        // Generate base briefing for the owner first
        const briefing = await RachelProactiveService.generateDailyBriefing(
          owner.id,
          journeyState,
          owner.firstName || undefined  // Start with owner's first name
        );

        // Generate personalized briefing for each recipient
        if (briefing) {
          log(`[Morning Briefing] 📧 Sending personalized briefings to all recipients for trip ${trip.id}...`);

          // Personalization callback - generates customized content for each recipient
          const personalizeForRecipient = async (recipient: any, baseEmail: any) => {
            // Generate personalized briefing for this specific recipient
            const personalizedBriefing = await RachelProactiveService.generateDailyBriefing(
              owner.id,
              journeyState,
              recipient.firstName || undefined  // Pass recipient's first name
            );

            if (personalizedBriefing) {
              return {
                subject: personalizedBriefing.title,
                htmlContent: personalizedBriefing.body
              };
            }
            return baseEmail;
          };

          // Send to ALL trip recipients (owner + guests) using fanout service with personalization
          const results = await notificationFanoutService.sendNotificationToTripRecipients(
            trip.id,
            { 
              title: briefing.title, 
              body: briefing.body, 
              data: { tag: 'morning-briefing', severity: 'info' } 
            },
            { 
              subject: briefing.title, 
              htmlContent: briefing.body 
            },
            personalizeForRecipient  // Pass personalization callback
          );

          log(`[Morning Briefing] ✅ Sent to trip ${trip.id}: Push ${results.push.sent}/${results.push.sent + results.push.failed}, Email ${results.email.sent}/${results.email.sent + results.email.failed}`);

          // Record that briefing was sent for this trip (PREVENTS DUPLICATES)
          await AlertTrackingService.recordMorningBriefingForTrip(
            trip.id,
            briefing.title,
            briefing.body
          );

          briefingsSent++;
        }

        // Rate limiting between trips
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Morning Briefing] ❌ Error processing trip ${trip.id}: ${error}`);
      }
    }

    log(`[Morning Briefing] Completed. Sent ${briefingsSent} trip-centric briefings.`);
    
  } catch (error) {
    log(`[Morning Briefing] ❌ Error in trip-centric morning briefings: ${error}`);
  }
}

/**
 * Check for flights crossing 24-hour threshold and send check-in reminders
 * Runs every 30 minutes to catch flights entering the 24-hour window
 */
async function send24HourCheckInReminders() {
  try {
    log('[Journey Monitoring] Checking for 24-hour check-in opportunities...');
    
    const usersData = await db
      .select()
      .from(users)
      .where(eq(users.journeyNotificationsEnabled, true));

    let remindersSent = 0;
    const { travelBookings: travelBookingsTable } = await import('@shared/schema');

    for (const user of usersData) {
      try {
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        // Get all user's upcoming flights
        const upcomingFlights = await db
          .select()
          .from(travelBookingsTable)
          .where(
            eq(travelBookingsTable.userId, user.id)
          );

        const flights = upcomingFlights.filter(b => b.type === 'flight');

        for (const flight of flights) {
          // Check if flight has departure_utc field
          const departureUtc = flight.departure_utc;
          if (!departureUtc) continue;

          const now = new Date();
          const departure = new Date(departureUtc);
          const hoursUntil = (departure.getTime() - now.getTime()) / (1000 * 60 * 60);

          // Check if flight is in the 23.5-24.5 hour window (catches 24h mark in 30-min intervals)
          if (hoursUntil >= 23.5 && hoursUntil <= 24.5) {
            log(`[24h Check-in] Flight ${flight.id} is ${hoursUntil.toFixed(1)}h away - sending check-in reminder`);

            // Generate check-in reminder
            const reminder = await RachelProactiveService.generate24HourCheckInReminder(
              user.id,
              flight
            );

            if (reminder) {
              // Send push notification if enabled
              if (user.pushNotificationsEnabled) {
                try {
                  const pushCount = await pushNotificationService.sendToUser(user.id, {
                    title: reminder.title,
                    body: reminder.body,
                    tag: `checkin-${flight.id}`, // Unique tag to prevent duplicates
                    severity: 'critical'
                  });
                  
                  if (pushCount > 0) {
                    log(`[24h Check-in] ✅ Sent push notification for flight ${flight.id}`);
                    remindersSent++;
                  }
                } catch (error) {
                  log(`[24h Check-in] ❌ Push notification failed: ${error}`);
                }
              }
              
              // Send email notification if enabled
              if (user.emailNotificationsEnabled && user.email) {
                try {
                  await sendRachelNotificationEmail(
                    user.email,
                    reminder.title,
                    reminder.body
                  );
                  log(`[24h Check-in] ✅ Sent email for flight ${flight.id}`);
                } catch (error) {
                  log(`[24h Check-in] ❌ Email notification failed: ${error}`);
                }
              }
            }
          }
        }

        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[24h Check-in] Error processing user ${user.id}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Sent ${remindersSent} 24-hour check-in reminders.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error sending 24-hour check-in reminders: ${error}`);
  }
}

/**
 * Send departure reminders - TRIP-CENTRIC (REFACTORED)
 * All trip recipients (owner + guests) receive notifications at the same time
 * based on the trip's timezone, not individual user timezones.
 * Only sends if it's 6 AM or 12 PM in the trip's timezone AND not already sent today for this trip.
 */
async function sendDepartureReminders() {
  try {
    log('[Departure Reminder] Checking for trip-centric departure reminders...');
    
    // Query active trips (bookings span current time ±1 day window)
    const activeTrips = await db
      .select()
      .from(trips)
      .where(
        and(
          lte(trips.startDate, format(addDays(new Date(), 1), 'yyyy-MM-dd')),
          gte(trips.endDate || trips.startDate, format(subDays(new Date(), 1), 'yyyy-MM-dd'))
        )
      );

    log(`[Departure Reminder] Found ${activeTrips.length} active trips`);
    let remindersSent = 0;

    for (const trip of activeTrips) {
      try {
        log(`[Departure Reminder] Checking trip ${trip.id} (${trip.name})...`);

        // Check if departure reminder already sent today for this trip (TRIP-SCOPED DEDUPLICATION)
        const alreadySent = await AlertTrackingService.hasDepartureReminderBeenSentForTripToday(trip.id);
        if (alreadySent) {
          log(`[Departure Reminder] Already sent for trip ${trip.id} today - skipping`);
          continue;
        }

        // Get trip's effective timezone using itinerary timeline
        let tripTimezone: string;
        try {
          tripTimezone = await ItineraryTimelineService.getEffectiveTimezone(trip.id, new Date());
          log(`[Departure Reminder] Trip ${trip.id} timezone: ${tripTimezone}`);
        } catch (error) {
          log(`[Departure Reminder] ⚠️  Error getting timezone for trip ${trip.id}, defaulting to UTC: ${error}`);
          tripTimezone = 'UTC';
        }

        // Check if it's 6 AM or 12 PM in the trip's timezone
        if (!isUserLocalHours(tripTimezone, [6, 12])) {
          continue; // Not 6 AM or 12 PM in this trip's timezone
        }

        log(`[Departure Reminder] ✅ It's 6 AM or 12 PM in trip ${trip.id}'s timezone (${tripTimezone})`);

        // Get trip owner to check journey state
        const tripOwner = await db
          .select()
          .from(users)
          .where(eq(users.id, trip.userId))
          .limit(1);

        if (tripOwner.length === 0) {
          log(`[Departure Reminder] ⚠️  Trip owner ${trip.userId} not found for trip ${trip.id}`);
          continue;
        }

        const owner = tripOwner[0];

        // Check if owner has journey notifications enabled
        if (!owner.journeyNotificationsEnabled) {
          log(`[Departure Reminder] Owner ${owner.id} has notifications disabled - skipping trip ${trip.id}`);
          continue;
        }

        // Check if owner is in stand_down mode
        if (owner.rachelProactivityLevel === 'stand_down') {
          log(`[Departure Reminder] Owner ${owner.id} is in stand_down mode - skipping trip ${trip.id}`);
          continue;
        }

        // Get trip owner's journey state to verify departure is soon
        const journeyState = await JourneyStateService.getUserJourneyState(owner.id);
        
        if (!journeyState || journeyState.phase !== 'departure_soon') {
          log(`[Departure Reminder] Not departure_soon phase (phase: ${journeyState?.phase || 'none'}) - skipping trip ${trip.id}`);
          continue;
        }

        // Generate departure reminder for the trip
        const reminder = await RachelProactiveService.generateDepartureReminder(
          owner.id,
          journeyState
        );

        if (reminder) {
          log(`[Departure Reminder] 📧 Sending to all recipients for trip ${trip.id}...`);

          // Send to ALL trip recipients (owner + guests) using fanout service
          const results = await notificationFanoutService.sendNotificationToTripRecipients(
            trip.id,
            { 
              title: reminder.title, 
              body: reminder.body, 
              data: { tag: 'departure-reminder', severity: 'critical' } 
            },
            { 
              subject: reminder.title, 
              htmlContent: reminder.body 
            }
          );

          log(`[Departure Reminder] ✅ Sent to trip ${trip.id}: Push ${results.push.sent}/${results.push.sent + results.push.failed}, Email ${results.email.sent}/${results.email.sent + results.email.failed}`);

          // Record that reminder was sent for this trip (PREVENTS DUPLICATES)
          await AlertTrackingService.recordDepartureReminderForTrip(
            trip.id,
            reminder.title,
            reminder.body
          );

          remindersSent++;
        }

        // Rate limiting between trips
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Departure Reminder] ❌ Error processing trip ${trip.id}: ${error}`);
      }
    }

    log(`[Departure Reminder] Completed. Sent ${remindersSent} trip-centric reminders.`);
    
  } catch (error) {
    log(`[Departure Reminder] ❌ Error in trip-centric departure reminders: ${error}`);
  }
}

/**
 * Start the journey monitoring cron jobs (TIMEZONE-AWARE)
 */
export function startJourneyMonitoring() {
  log('[Journey Monitoring] 🔧 Setting up cron job...');
  
  // Comprehensive check every 30 minutes (timezone-aware)
  // This checks for:
  // - General journey updates
  // - 24-hour check-in reminders (immediate when flight enters 24h window)
  // - Morning briefings at 8 AM local time
  // - Departure reminders at 6 AM & 12 PM local time
  const task = cron.schedule('*/30 * * * *', async () => {
    log('[Journey Monitoring] 🔔 Running timezone-aware checks...');
    
    // Run all checks in parallel for efficiency
    await Promise.allSettled([
      checkActiveJourneys(),
      send24HourCheckInReminders(), // NEW: Immediate check-in reminders at 24h mark
      sendMorningBriefings(),
      sendDepartureReminders()
    ]);
    
    log('[Journey Monitoring] ✅ Completed checks');
  });

  // Verify the cron task was created
  if (task) {
    log('[Journey Monitoring] ✅ Cron task created successfully');
    log('[Journey Monitoring] 📋 Schedule: */30 * * * * (every 30 minutes)');
  } else {
    log('[Journey Monitoring] ❌ FAILED to create cron task!');
  }

  log('🗺️ Rachel journey monitoring system initialized');
  log('   - Timezone-aware checks: Every 30 minutes');
  log('   - 24-hour check-in reminders: When flight enters 24h window');
  log('   - Morning briefings: 8:00-8:29 AM local time');
  log('   - Departure reminders: 6:00-6:29 AM & 12:00-12:29 PM local time');
  
  // Run immediately on startup for testing
  log('[Journey Monitoring] 🚀 Running initial check...');
  setTimeout(async () => {
    await Promise.allSettled([
      checkActiveJourneys(),
      send24HourCheckInReminders(),
      sendMorningBriefings(),
      sendDepartureReminders()
    ]);
  }, 5000); // Run after 5 seconds
}
