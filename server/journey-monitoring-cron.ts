import cron from 'node-cron';
import { db } from './db';
import { users } from '@shared/schema';
import { RachelProactiveService } from './rachel-proactive-service';
import { JourneyStateService } from './journey-state-service';
import { log } from './vite';
import { eq } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { sendRachelNotificationEmail } from './resend-email-service';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { EffectiveTimezoneService } from './effective-timezone-service';
import { AlertTrackingService } from './alert-tracking-service';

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
 * Send morning briefings to users at their destination (TIMEZONE-AWARE)
 * Only sends if it's 8 AM in the user's local timezone AND not already sent today
 */
export async function sendMorningBriefings() {
  try {
    log('[Journey Monitoring] Checking for morning briefings (timezone-aware)...');
    
    const usersData = await db
      .select()
      .from(users)
      .where(eq(users.journeyNotificationsEnabled, true));

    let briefingsSent = 0;

    for (const user of usersData) {
      try {
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        // Check if daily briefing already sent today (DEDUPLICATION)
        const alreadySent = await AlertTrackingService.hasDailyBriefingBeenSentToday(user.id);
        if (alreadySent) {
          log(`[Journey Monitoring] Daily briefing already sent to user ${user.id} today - skipping`);
          continue;
        }

        // Get effective timezone (home when at home, destination when traveling)
        const effectiveTimezone = await EffectiveTimezoneService.getEffectiveTimezone(user.id);
        
        // Check if it's 8 AM in user's effective timezone
        if (!isUserLocalHour(effectiveTimezone, 8)) {
          continue; // Not the right time for this user
        }

        const journeyState = await JourneyStateService.getUserJourneyState(user.id);
        
        if (!journeyState || journeyState.phase !== 'at_destination') {
          continue;
        }

        // Generate daily briefing
        const briefing = await RachelProactiveService.generateDailyBriefing(
          user.id,
          journeyState
        );

        if (briefing) {
          let emailSent = false;
          let pushSent = false;

          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.id, {
                title: briefing.title,
                body: briefing.body,
                tag: briefing.type,
                severity: 'info'
              });
              
              if (pushCount > 0) {
                log(`[Journey Monitoring] ✅ Sent push briefing: ${briefing.title}`);
                pushSent = true;
                briefingsSent++;
              }
            } catch (error) {
              log(`[Journey Monitoring] ❌ Push briefing failed: ${error}`);
            }
          }
          
          // Send email briefing if enabled
          if (user.emailNotificationsEnabled && user.email) {
            try {
              await sendRachelNotificationEmail(
                user.email,
                briefing.title,
                briefing.body
              );
              log(`[Journey Monitoring] ✅ Sent email briefing: ${briefing.title}`);
              emailSent = true;
            } catch (error) {
              log(`[Journey Monitoring] ❌ Email briefing failed: ${error}`);
            }
          }

          // Record that we sent this briefing (PREVENTS DUPLICATES)
          await AlertTrackingService.recordDailyBriefing(
            user.id,
            briefing.title,
            briefing.body,
            emailSent,
            pushSent
          );
        }

        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Journey Monitoring] Error sending briefing to user ${user.id}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Sent ${briefingsSent} morning briefings.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error sending morning briefings: ${error}`);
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
          // Check if flight has departureTime in details
          const departureTime = flight.details?.departureTime;
          if (!departureTime) continue;

          const now = new Date();
          const departure = new Date(departureTime);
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
 * Check for users with upcoming departures and send reminders (TIMEZONE-AWARE)
 * Only sends if it's 6 AM or 12 PM in the user's local timezone
 */
async function sendDepartureReminders() {
  try {
    log('[Journey Monitoring] Checking for departure reminders (timezone-aware)...');
    
    const usersData = await db
      .select()
      .from(users)
      .where(eq(users.journeyNotificationsEnabled, true));

    let remindersSent = 0;

    for (const user of usersData) {
      try {
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        // Get effective timezone (home when at home, destination when traveling)
        const effectiveTimezone = await EffectiveTimezoneService.getEffectiveTimezone(user.id);
        
        // Check if it's 6 AM or 12 PM in user's effective timezone
        if (!isUserLocalHours(effectiveTimezone, [6, 12])) {
          continue; // Not the right time for this user
        }

        const journeyState = await JourneyStateService.getUserJourneyState(user.id);
        
        if (!journeyState || journeyState.phase !== 'departure_soon') {
          continue;
        }

        // Generate departure reminder
        const reminder = await RachelProactiveService.generateDepartureReminder(
          user.id,
          journeyState
        );

        if (reminder) {
          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.id, {
                title: reminder.title,
                body: reminder.body,
                tag: reminder.type,
                severity: 'critical'
              });
              
              if (pushCount > 0) {
                log(`[Journey Monitoring] ✅ Sent push reminder: ${reminder.title}`);
                remindersSent++;
              }
            } catch (error) {
              log(`[Journey Monitoring] ❌ Push reminder failed: ${error}`);
            }
          }
          
          // Send email reminder if enabled
          if (user.emailNotificationsEnabled && user.email) {
            try {
              await sendRachelNotificationEmail(
                user.email,
                reminder.title,
                reminder.body
              );
              log(`[Journey Monitoring] ✅ Sent email reminder: ${reminder.title}`);
            } catch (error) {
              log(`[Journey Monitoring] ❌ Email reminder failed: ${error}`);
            }
          }
        }

        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Journey Monitoring] Error sending reminder to user ${user.id}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Sent ${remindersSent} departure reminders.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error sending departure reminders: ${error}`);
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
