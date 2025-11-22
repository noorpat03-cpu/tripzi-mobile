import cron from 'node-cron';
import { flightTrackingService } from './flight-tracking-service';
import { pushNotificationService } from './push-notification-service';
import { db } from './db';
import { flightAlerts, users } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { sendFlightAlertEmail } from './resend-flight-alerts';
import { sendRachelPreFlightBriefing } from './rachel-preflight-briefing';
import { send48HourExecutiveSummary } from './rachel-48h-executive-summary';
import { sendRachelNotificationEmail } from './resend-email-service';
import { notificationFanoutService } from './notification-fanout-service';

class FlightMonitoringCron {
  private isActive: boolean = false;

  start(): void {
    if (this.isActive) {
      console.log('✈️ Flight monitoring cron already active');
      return;
    }

    cron.schedule('*/30 * * * *', async () => {
      await this.checkActiveFlights();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log('✈️ Flight monitoring cron scheduled - runs every 30 minutes');
  }

  async checkActiveFlights(): Promise<void> {
    try {
      console.log('🔍 Starting flight monitoring check...');
      
      const flights = await flightTrackingService.getFlightsNeedingCheck();
      
      if (flights.length === 0) {
        console.log('✅ No flights currently need checking');
        return;
      }

      console.log(`📋 Checking ${flights.length} flights...`);

      let successCount = 0;
      let errorCount = 0;

      for (const flight of flights) {
        try {
          const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - Date.now()) / (1000 * 60 * 60);
          
          // Send Rachel's 48-hour executive summary email
          if (hoursUntilDeparture > 47.5 && hoursUntilDeparture < 48.5) {
            const summaryKey = 'rachel_executive_summary_48h';
            if (!(flight.alertsSent || []).includes(summaryKey)) {
              const summarySent = await send48HourExecutiveSummary(flight.id);
              
              if (summarySent) {
                await db.update(require('../shared/schema').flightTracking)
                  .set({
                    alertsSent: [...(flight.alertsSent || []), summaryKey],
                    lastAlertSentAt: new Date()
                  })
                  .where(eq(require('../shared/schema').flightTracking.id, flight.id));
                
                console.log(`✅ Rachel's 48-hour executive summary sent for ${flight.airline}${flight.flightNumber}`);
              }
            }
          }
          
          // Send Rachel's comprehensive pre-flight briefing at 24 hours before departure
          if (hoursUntilDeparture > 24 && hoursUntilDeparture < 26) {
            // Check if briefing already sent
            const briefingKey = 'rachel_briefing_24h';
            if (!(flight.alertsSent || []).includes(briefingKey)) {
              const briefingSent = await sendRachelPreFlightBriefing(flight.id);
              
              if (briefingSent) {
                // Mark briefing as sent
                await db.update(require('../shared/schema').flightTracking)
                  .set({
                    alertsSent: [...(flight.alertsSent || []), briefingKey],
                    lastAlertSentAt: new Date()
                  })
                  .where(eq(require('../shared/schema').flightTracking.id, flight.id));
                
                console.log(`✅ Rachel's pre-flight briefing sent for ${flight.airline}${flight.flightNumber}`);
              }
            }
            
            // Also send simple check-in reminder push notification
            await flightTrackingService.createCheckInReminder(flight.id);
          }
          
          // Send 90-minute departure reminder with TSA wait times
          if (hoursUntilDeparture > 1 && hoursUntilDeparture < 2) {
            const departureReminderKey = 'rachel_departure_90min';
            if (!(flight.alertsSent || []).includes(departureReminderKey)) {
              try {
                // Get user email
                const user = await db.query.users.findFirst({
                  where: eq(users.id, flight.userId)
                });

                if (user?.email) {
                  // Get departure airport timezone
                  const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
                  const airportTz = await getAirportTimezoneOffset(flight.departureAirport);
                  
                  // Validate timezone is IANA-compliant (not "UTC±X" format from static map)
                  let departureTimezone = 'UTC';
                  if (airportTz?.timezone) {
                    if (airportTz.source === 'database') {
                      // Database returns valid IANA timezones like "America/Chicago"
                      departureTimezone = airportTz.timezone;
                      console.log(`[90min Reminder] Using ${departureTimezone} for ${flight.departureAirport}`);
                    } else if (airportTz.source === 'static') {
                      // Static map returns invalid "UTC±X" - fall back to UTC
                      console.warn(`[90min Reminder] ⚠️ ${flight.departureAirport} timezone from static map (${airportTz.timezone}) is not IANA-compliant, falling back to UTC`);
                      departureTimezone = 'UTC';
                    }
                  } else {
                    console.warn(`[90min Reminder] ⚠️ No timezone found for ${flight.departureAirport}, using UTC`);
                  }
                  
                  // Get travel time to airport
                  const { TravelTimeService } = await import('./travel-time-service');
                  const travelTime = await TravelTimeService.getTravelTimeToAirport(
                    flight.userId,
                    flight.departureAirport,
                    flight.scheduledDepartureUtc
                  );
                  
                  let travelTimeSection = '';
                  if (travelTime) {
                    const formattedTime = TravelTimeService.formatTravelTime(travelTime);
                    travelTimeSection = `\n🚗 **Travel Time to ${flight.departureAirport}:**\n${formattedTime}\n`;
                  }
                  
                  // Get TSA wait time
                  const { TSAWaitTimeService } = await import('./tsa-wait-time-service');
                  const tsaData = await TSAWaitTimeService.getWaitTime(
                    flight.departureAirport, 
                    flight.scheduledDepartureUtc
                  );
                  const tsaWaitTime = tsaData.currentWaitTime;
                  const tsaRecommendation = tsaData.recommendation;
                  
                  const minutesUntil = Math.floor(hoursUntilDeparture * 60);
                  
                  const title = `✈️ Departure Reminder: ${flight.airline} ${flight.flightNumber}`;
                  const body = `Hey there! 👋

Your flight is departing in ${minutesUntil} minutes from ${flight.departureAirport}.
${travelTimeSection}
🛂 **TSA Security Wait Time at ${flight.departureAirport}:**
${tsaWaitTime}

${tsaRecommendation}

✈️ **Flight Details:**
• ${flight.airline} ${flight.flightNumber}
• ${flight.departureAirport} → ${flight.arrivalAirport}
• Departure: ${flight.scheduledDepartureUtc.toLocaleString('en-US', { 
  timeZone: departureTimezone,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short'
})}

📋 **Pre-Flight Checklist:**
✓ Check in online (if you haven't already)
✓ Download boarding pass to phone
✓ Arrive at airport 2 hours before departure
✓ Have ID and boarding pass ready
✓ Check TSA security line status

Have a fantastic flight! 🌟

— Rachel, your AI travel companion`;

                  // Send to ALL trip recipients (owner + accepted guests)
                  if (flight.tripId) {
                    await notificationFanoutService.sendNotificationToTripRecipients(
                      flight.tripId,
                      {
                        title,
                        body: `Your flight departs in ${minutesUntil} min from ${flight.departureAirport}. TSA wait: ${tsaWaitTime}`,
                        data: {
                          tag: 'departure-90min',
                          severity: 'critical',
                          bookingId: flight.bookingId.toString()
                        }
                      },
                      {
                        subject: title,
                        htmlContent: body.replace(/\n/g, '<br>')
                      }
                    );
                    
                    console.log(`✅ Rachel's 90-minute departure reminder sent to all trip ${flight.tripId} recipients for ${flight.airline}${flight.flightNumber}`);
                  } else {
                    // Fallback: flight not assigned to trip, send to owner only
                    await sendRachelNotificationEmail(user.email, title, body);
                    await pushNotificationService.sendToUser(flight.userId, {
                      title,
                      body: `Your flight departs in ${minutesUntil} min from ${flight.departureAirport}. TSA wait: ${tsaWaitTime}`,
                      tag: 'departure-90min',
                      severity: 'critical'
                    });
                    console.log(`✅ Rachel's 90-minute departure reminder sent to ${user.email} (no trip assigned)`);
                  }

                  await db.update(require('../shared/schema').flightTracking)
                    .set({
                      alertsSent: [...(flight.alertsSent || []), departureReminderKey],
                      lastAlertSentAt: new Date()
                    })
                    .where(eq(require('../shared/schema').flightTracking.id, flight.id));
                }
              } catch (error) {
                console.error(`❌ Error sending 90-min reminder:`, error);
              }
            }
          }
          
          if (hoursUntilDeparture < 0 && hoursUntilDeparture > -6) {
            // Flight in progress - use OpenSky for real-time position tracking
            await flightTrackingService.updateFlightPositionFromOpenSky(flight.id);
            successCount++;
          } else if (hoursUntilDeparture >= 0 && hoursUntilDeparture < 24) {
            // Pre-departure - try AviationStack for status, fallback to OpenSky
            const status = await flightTrackingService.updateFlightStatusFromAviationStack(flight.id);
            
            // NEW: Check inbound aircraft during 90-minute critical window
            if (hoursUntilDeparture < 1.5) {
              const inboundStatus = await flightTrackingService.checkInboundAircraftStatus(flight.id);
              if (inboundStatus?.willAffectDeparture) {
                console.warn(`⚠️ ${flight.airline}${flight.flightNumber}: Inbound aircraft delayed ${inboundStatus.inboundDelay}min`);
              }
            }
            
            if (!status) {
              // AviationStack failed (no API key), try OpenSky as fallback
              console.log(`ℹ️  Falling back to OpenSky for ${flight.airline}${flight.flightNumber}`);
              await flightTrackingService.updateFlightPositionFromOpenSky(flight.id);
            } else if (status.delayMinutes && status.delayMinutes >= 30) {
              await flightTrackingService.createDelayAlert(flight.id, status.delayMinutes);
            }
            
            successCount++;
          }
          
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`❌ Error checking flight ${flight.airline}${flight.flightNumber}:`, error);
          errorCount++;
        }
      }

      console.log(`✅ Flight check complete: ${successCount} successful, ${errorCount} errors`);
      
      // Send notifications for unsent alerts
      await this.sendPendingNotifications();
    } catch (error) {
      console.error('❌ Error in flight monitoring cron:', error);
    }
  }

  private async sendPendingNotifications(): Promise<void> {
    try {
      // Get all unsent alerts
      const pendingAlerts = await db.select()
        .from(flightAlerts)
        .where(eq(flightAlerts.notificationSent, false))
        .limit(50);

      if (pendingAlerts.length === 0) {
        return;
      }

      console.log(`📬 Sending ${pendingAlerts.length} pending notifications...`);

      for (const alert of pendingAlerts) {
        try {
          const payload = {
            title: alert.title,
            body: alert.aiSummary || alert.message,
            message: alert.message,
            tag: `flight-alert-${alert.id}`,
            severity: alert.severity,
            data: alert.alertData
          };

          // Send push notification
          const pushSent = await pushNotificationService.sendToUser(alert.userId, payload);

          // Send email notification via Resend
          let emailSent = false;
          try {
            // Get user email from database
            const user = await db.query.users.findFirst({
              where: eq(users.id, alert.userId)
            });

            if (user?.email) {
              emailSent = await sendFlightAlertEmail(
                user.email,
                alert.title,
                alert.aiSummary || alert.message,
                alert.alertType,
                alert.severity
              );
              
              if (emailSent) {
                console.log(`📧 Email sent for alert ${alert.id} to ${user.email}`);
              }
            } else {
              console.log(`⚠️ No email found for user ${alert.userId}, skipping email notification`);
            }
          } catch (emailError) {
            console.error(`❌ Email failed for alert ${alert.id}:`, emailError);
          }

          // Update alert notification status
          await db.update(flightAlerts)
            .set({
              notificationSent: true,
              pushSent: pushSent > 0,
              emailSent
            })
            .where(eq(flightAlerts.id, alert.id));

          console.log(`✅ Notification sent for alert ${alert.id}`);
        } catch (error) {
          console.error(`❌ Failed to send notification for alert ${alert.id}:`, error);
        }
      }

      console.log(`✅ Notification sending complete`);
    } catch (error) {
      console.error('❌ Error sending pending notifications:', error);
    }
  }

  async runNow(): Promise<void> {
    await this.checkActiveFlights();
  }
}

export const flightMonitoringCron = new FlightMonitoringCron();
