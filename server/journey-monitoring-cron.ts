import cron from 'node-cron';
import { db } from './db';
import { userPreferences } from '@shared/schema';
import { RachelProactiveService } from './rachel-proactive-service';
import { JourneyStateService } from './journey-state-service';
import { log } from './vite';
import { eq } from 'drizzle-orm';

// TODO: Integrate with push notification service once API is refined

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

        if (message && user.pushNotificationsEnabled) {
          // TODO: Send push notification when service is integrated
          log(`[Journey Monitoring] Would send ${message.type}: ${message.title}`);
          log(`[Journey Monitoring] Message: ${message.body}`);
          
          notificationsSent++;
          log(`[Journey Monitoring] Logged ${message.type} for user ${user.userId}`);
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

        if (briefing && user.pushNotificationsEnabled) {
          // TODO: Send push notification when service is integrated
          log(`[Journey Monitoring] Would send briefing: ${briefing.title}`);
          log(`[Journey Monitoring] Message: ${briefing.body}`);
          
          briefingsSent++;
          log(`[Journey Monitoring] Sent morning briefing to user ${user.userId}`);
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

        if (reminder && user.pushNotificationsEnabled) {
          // TODO: Send push notification when service is integrated
          log(`[Journey Monitoring] Would send departure reminder: ${reminder.title}`);
          log(`[Journey Monitoring] Message: ${reminder.body}`);
          
          remindersSent++;
          log(`[Journey Monitoring] Logged departure reminder for user ${user.userId}`);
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
