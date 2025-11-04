import cron from 'node-cron';
import { db } from './db';
import { userPreferences } from '@shared/schema';
import { RachelProactiveService } from './rachel-proactive-service';
import { JourneyStateService } from './journey-state-service';
import { log } from './vite';
import { eq } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';
import { sendRachelNotificationEmail } from './resend-email-service';

/**
 * Journey Monitoring Cron
 * 
 * Monitors active journeys and sends proactive Rachel notifications.
 * Runs multiple times per day to provide timely engagement:
 * - Morning briefings at 8 AM local time
 * - Departure reminders 3 hours before flight
 * - Welcome messages on arrival
 * - Evening check-ins during trip
 */

let isRunning = false;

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
    const users = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.journeyNotificationsEnabled, true));

    log(`[Journey Monitoring] Found ${users.length} users with notifications enabled`);

    let notificationsSent = 0;

    for (const user of users) {
      try {
        // Skip if user is in stand_down mode
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        // Get user's current journey state
        const journeyState = await JourneyStateService.getUserJourneyState(user.userId);
        
        if (!journeyState) {
          continue; // No active journey
        }

        // Determine what notification to send based on journey phase and time
        const message = await RachelProactiveService.determineProactiveAction(
          user.userId,
          user
        );

        if (message) {
          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.userId, {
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
        log(`[Journey Monitoring] Error processing user ${user.userId}: ${error}`);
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
 * Send morning briefings to users at their destination
 */
async function sendMorningBriefings() {
  try {
    log('[Journey Monitoring] Sending morning briefings...');
    
    const users = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.journeyNotificationsEnabled, true));

    let briefingsSent = 0;

    for (const user of users) {
      try {
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        const journeyState = await JourneyStateService.getUserJourneyState(user.userId);
        
        if (!journeyState || journeyState.phase !== 'at_destination') {
          continue;
        }

        // Generate daily briefing
        const briefing = await RachelProactiveService.generateDailyBriefing(
          user.userId,
          journeyState
        );

        if (briefing) {
          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.userId, {
                title: briefing.title,
                body: briefing.body,
                tag: briefing.type,
                severity: 'info'
              });
              
              if (pushCount > 0) {
                log(`[Journey Monitoring] ✅ Sent push briefing: ${briefing.title}`);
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
            } catch (error) {
              log(`[Journey Monitoring] ❌ Email briefing failed: ${error}`);
            }
          }
        }

        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        log(`[Journey Monitoring] Error sending briefing to user ${user.userId}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Sent ${briefingsSent} morning briefings.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error sending morning briefings: ${error}`);
  }
}

/**
 * Check for users with upcoming departures and send reminders
 */
async function sendDepartureReminders() {
  try {
    log('[Journey Monitoring] Checking for departure reminders...');
    
    const users = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.journeyNotificationsEnabled, true));

    let remindersSent = 0;

    for (const user of users) {
      try {
        if (user.rachelProactivityLevel === 'stand_down') {
          continue;
        }

        const journeyState = await JourneyStateService.getUserJourneyState(user.userId);
        
        if (!journeyState || journeyState.phase !== 'departure_soon') {
          continue;
        }

        // Generate departure reminder
        const reminder = await RachelProactiveService.generateDepartureReminder(
          user.userId,
          journeyState
        );

        if (reminder) {
          // Send push notification if enabled
          if (user.pushNotificationsEnabled) {
            try {
              const pushCount = await pushNotificationService.sendToUser(user.userId, {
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
        log(`[Journey Monitoring] Error sending reminder to user ${user.userId}: ${error}`);
      }
    }

    log(`[Journey Monitoring] Sent ${remindersSent} departure reminders.`);
    
  } catch (error) {
    log(`[Journey Monitoring] Error sending departure reminders: ${error}`);
  }
}

/**
 * Start the journey monitoring cron jobs
 */
export function startJourneyMonitoring() {
  // General journey check every 2 hours
  cron.schedule('0 */2 * * *', async () => {
    log('[Journey Monitoring] Running scheduled journey check...');
    await checkActiveJourneys();
  });

  // Morning briefings at 8 AM UTC (adjust for user timezone in future)
  cron.schedule('0 8 * * *', async () => {
    log('[Journey Monitoring] Running morning briefings...');
    await sendMorningBriefings();
  });

  // Departure reminders at 6 AM and 12 PM UTC
  cron.schedule('0 6,12 * * *', async () => {
    log('[Journey Monitoring] Checking for departure reminders...');
    await sendDepartureReminders();
  });

  log('🗺️ Rachel journey monitoring system initialized');
  log('   - General checks: Every 2 hours');
  log('   - Morning briefings: 8 AM UTC daily');
  log('   - Departure reminders: 6 AM & 12 PM UTC');
}
