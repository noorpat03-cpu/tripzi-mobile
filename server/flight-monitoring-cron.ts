import cron from 'node-cron';
import { flightTrackingService } from './flight-tracking-service';
import { pushNotificationService } from './push-notification-service';
import { db } from './db';
import { flightAlerts, users } from '../shared/schema';
import { eq, and, lte } from 'drizzle-orm';
import { sendFlightAlertEmail } from './resend-flight-alerts';
import { sendRachelPreFlightBriefing } from './rachel-preflight-briefing';
import { send48HourExecutiveSummary } from './rachel-48h-executive-summary';
import { sendRachelNotificationEmail } from './resend-email-service';
import { notificationFanoutService } from './notification-fanout-service';
import { AlertTrackingService } from './alert-tracking-service';

class FlightMonitoringCron {
  private isActive: boolean = false;
  
  // Common US airports for domestic flight detection
  private readonly usAirports = new Set([
    'ATL', 'LAX', 'ORD', 'DFW', 'DEN', 'JFK', 'SFO', 'SEA', 'LAS', 'MCO',
    'EWR', 'CLT', 'PHX', 'IAH', 'MIA', 'BOS', 'MSP', 'FLL', 'DTW', 'PHL',
    'LGA', 'BWI', 'SLC', 'SAN', 'IAD', 'DCA', 'MDW', 'TPA', 'PDX', 'HNL',
    'STL', 'BNA', 'AUS', 'OAK', 'MSY', 'RDU', 'SJC', 'SMF', 'SNA', 'DAL',
    'HOU', 'SAT', 'CLE', 'IND', 'CMH', 'PIT', 'CVG', 'MCI', 'OGG', 'ABQ',
    'ANC', 'BUF', 'BUR', 'JAX', 'OKC', 'MEM', 'RNO', 'ONT', 'ORF', 'TUS',
    'ELP', 'OMA', 'BOI', 'SDF', 'RIC', 'PBI', 'RSW', 'CHS', 'GRR', 'LIT'
  ]);
  
  private isDomesticFlight(departureAirport: string, arrivalAirport: string): boolean {
    const depCode = departureAirport?.toUpperCase() || '';
    const arrCode = arrivalAirport?.toUpperCase() || '';
    return this.usAirports.has(depCode) && this.usAirports.has(arrCode);
  }

  start(): void {
    if (this.isActive) {
      console.log('✈️ Flight monitoring cron already active');
      return;
    }

    cron.schedule('*/5 * * * *', async () => {
      await Promise.allSettled([
        this.checkActiveFlights(),
        this.checkNotificationWindows()
      ]);
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log('✈️ Flight monitoring cron scheduled - runs every 5 minutes');
    console.log('   - Flight status tracking (24h window)');
    console.log('   - Notification windows (48h/24h/180min/90min) checked every 5 min');
  }

  async checkActiveFlights(): Promise<void> {
    try {
      console.log('🔍 Starting flight monitoring check...');
      
      const flights = await flightTrackingService.getFlightsNeedingCheck();
      
      if (flights.length === 0) {
        console.log('✅ No flights currently need checking');
      } else {
        console.log(`📋 Checking ${flights.length} flights...`);

        let successCount = 0;
        let errorCount = 0;

        for (const flight of flights) {
        try {
          const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - Date.now()) / (1000 * 60 * 60);
          
          // CRITICAL FIX: Skip landed flights that are more than 60 minutes post-arrival
          // This prevents monitoring completed flights
          if (flight.flightStatus === 'landed' && flight.actualArrivalUtc) {
            const minutesSinceLanding = (Date.now() - flight.actualArrivalUtc.getTime()) / (1000 * 60);
            if (minutesSinceLanding > 60) {
              console.log(`🛬 SKIP: ${flight.airline}${flight.flightNumber} landed ${Math.round(minutesSinceLanding)}min ago (>60min post-arrival)`);
              continue;
            }
          }
          
          // Note: 48h/24h/90min notifications now handled by checkNotificationWindows()
          
          // Use appropriate post-departure window based on flight type
          // Domestic: up to 8h after departure, International: up to 20h
          const isInternational = !await this.isDomesticFlight(flight.departureAirport, flight.arrivalAirport);
          const maxPostDepartureHours = isInternational ? -20 : -8;
          
          if (hoursUntilDeparture < 0 && hoursUntilDeparture > maxPostDepartureHours) {
            // Flight in progress or recently landed - DUAL-SOURCE VALIDATION
            // Queries both AeroDataBox and Aviationstack, applies intelligent decision logic
            
            const dualSourceResult = await flightTrackingService.updateFlightStatusDualSource(flight.id);
            if (dualSourceResult) {
              console.log(`✅ In-flight update (${dualSourceResult.chosenSource}): ${flight.airline}${flight.flightNumber}`);
              
              // Re-fetch tracking to get latest status after dual-source update
              const { flightTracking: flightTrackingTable } = await import('../shared/schema');
              const updatedTracking = await db.query.flightTracking.findFirst({
                where: eq(flightTrackingTable.id, flight.id)
              });
              
              // Check for landing notification
              if (updatedTracking && updatedTracking.flightStatus === 'landed') {
                const alertsSent = Array.isArray(flight.alertsSent) ? flight.alertsSent : [];
                const landedKey = 'arrival_notification';
                
                if (!alertsSent.includes(landedKey) && flight.tripId) {
                  // CRITICAL: Don't send arrival notifications for flights that landed 12+ hours ago
                  const hoursSinceLanding = updatedTracking.actualArrivalUtc 
                    ? (Date.now() - updatedTracking.actualArrivalUtc.getTime()) / (1000 * 60 * 60)
                    : 0;
                  
                  if (hoursSinceLanding > 12) {
                    console.log(`⏭️  SKIPPED arrival notification for ${flight.airline}${flight.flightNumber}: landed ${hoursSinceLanding.toFixed(1)}h ago (old flight)`);
                  } else {
                    console.log(`🛬 FLIGHT LANDED: ${flight.airline}${flight.flightNumber} - sending arrival notification`);
                  
                  // Fetch updated flight data with arrival info
                  const { flightTracking } = await import('../shared/schema');
                  const updatedFlight = await db.query.flightTracking.findFirst({
                    where: eq(flightTracking.id, flight.id)
                  });
                  
                  if (updatedFlight) {
                    // Build arrival details message
                    const arrivalDetails: string[] = [];
                    if (updatedFlight.actualArrivalUtc) {
                      arrivalDetails.push(`Landed at ${updatedFlight.actualArrivalUtc.toLocaleTimeString()}`);
                    }
                    if (updatedFlight.arrivalGate) {
                      arrivalDetails.push(`Gate ${updatedFlight.arrivalGate}`);
                    }
                    if (updatedFlight.arrivalTerminal) {
                      arrivalDetails.push(`Terminal ${updatedFlight.arrivalTerminal}`);
                    }
                    if (updatedFlight.baggageClaim) {
                      arrivalDetails.push(`Baggage Claim ${updatedFlight.baggageClaim}`);
                    }
                    
                    const title = `🛬 Flight Arrived: ${flight.airline}${flight.flightNumber}`;
                    const body = arrivalDetails.length > 0 
                      ? arrivalDetails.join(' • ')
                      : 'Your flight has landed!';
                    
                    const htmlContent = `
                      <h2>${title}</h2>
                      <p><strong>${body}</strong></p>
                      ${updatedFlight.actualArrivalUtc ? `<p>Arrival Time: ${updatedFlight.actualArrivalUtc.toLocaleString()}</p>` : ''}
                      ${updatedFlight.arrivalGate ? `<p>🚪 Gate: ${updatedFlight.arrivalGate}</p>` : ''}
                      ${updatedFlight.arrivalTerminal ? `<p>🏢 Terminal: ${updatedFlight.arrivalTerminal}</p>` : ''}
                      ${updatedFlight.baggageClaim ? `<p>🧳 Baggage Claim: ${updatedFlight.baggageClaim}</p>` : ''}
                      <p><small>Have a great trip!</small></p>
                    `;
                    
                    await notificationFanoutService.sendNotificationToTripRecipients(
                      flight.tripId,
                      {
                        title,
                        body,
                        data: {
                          tag: 'flight-arrival',
                          bookingId: flight.bookingId.toString(),
                          arrivalGate: updatedFlight.arrivalGate || '',
                          arrivalTerminal: updatedFlight.arrivalTerminal || '',
                          baggageClaim: updatedFlight.baggageClaim || ''
                        }
                      },
                      {
                        subject: title,
                        htmlContent
                      }
                    );
                    
                    // Mark as sent
                    await db.update(flightTracking)
                      .set({ alertsSent: [...alertsSent, landedKey] })
                      .where(eq(flightTracking.id, flight.id));
                    
                    console.log(`📢 Arrival notification sent to trip ${flight.tripId} recipients`);
                  }
                  }
                }
              }
            }
            
            // Also get live position from OpenSky if available
            if (hoursUntilDeparture > -6) {
              await flightTrackingService.updateFlightPositionFromOpenSky(flight.id);
            }
            
            successCount++;
          } else if (hoursUntilDeparture >= 0 && hoursUntilDeparture < 24) {
            // DUAL-SOURCE VALIDATION: Query both APIs, apply intelligent decision logic
            // Queries AeroDataBox and Aviationstack in parallel, logs for future analysis
            let delayDetected = false;
            let delayMinutes = 0;
            let dataSource = 'unknown';
            
            const dualSourceResult = await flightTrackingService.updateFlightStatusDualSource(flight.id);
            
            if (dualSourceResult) {
              delayMinutes = dualSourceResult.delayMinutes || 0;
              dataSource = dualSourceResult.chosenSource;
              
              // CRITICAL FIX: Lower threshold from 30min to 15min for earlier passenger warnings
              if (delayMinutes >= 15) {
                console.log(`⚠️ DELAY DETECTED: ${flight.airline}${flight.flightNumber} delayed ${delayMinutes} minutes - ✅ ${dataSource} (${dualSourceResult.chosenReason})`);
                await flightTrackingService.createDelayAlert(flight.id, delayMinutes);
                
                // Send immediate notification to all trip recipients
                if (flight.tripId) {
                  const title = `✈️ Flight Delay Alert: ${flight.airline}${flight.flightNumber}`;
                  const body = `Your flight is delayed by ${delayMinutes} minutes. New departure time updated.`;
                  
                  await notificationFanoutService.sendNotificationToTripRecipients(
                    flight.tripId,
                    {
                      title,
                      body,
                      data: {
                        tag: 'flight-delay',
                        severity: delayMinutes >= 60 ? 'critical' : 'warning',
                        bookingId: flight.bookingId.toString(),
                        delayMinutes: delayMinutes.toString(),
                        dataSource
                      }
                    },
                    {
                      subject: title,
                      htmlContent: `<p>${body}</p><p>Original departure: ${flight.scheduledDepartureUtc.toLocaleString()}</p><p><small>Source: ${dataSource}</small></p>`
                    }
                  );
                  console.log(`📢 Delay notification sent to trip ${flight.tripId} recipients (source: ${dataSource})`);
                }
                
                delayDetected = true;
              } else if (delayMinutes > 0 && delayMinutes < 15) {
                console.log(`ℹ️  Minor delay detected: ${flight.airline}${flight.flightNumber} delayed ${delayMinutes} minutes (below 15min threshold) - ✅ ${dataSource}`);
              } else {
                console.log(`✅ Flight ${flight.airline}${flight.flightNumber} on time - ✅ ${dataSource}`);
              }
              
              // Re-fetch tracking to get latest status after dual-source update
              const { flightTracking: flightTrackingTable } = await import('../shared/schema');
              const updatedTracking = await db.query.flightTracking.findFirst({
                where: eq(flightTrackingTable.id, flight.id)
              });
              
              // ARRIVAL NOTIFICATION: Send when flight lands
              if (updatedTracking && updatedTracking.flightStatus === 'landed') {
                const alertsSent = Array.isArray(flight.alertsSent) ? flight.alertsSent : [];
                const landedKey = 'arrival_notification';
                
                if (!alertsSent.includes(landedKey) && flight.tripId) {
                  // CRITICAL: Don't send arrival notifications for flights that landed 12+ hours ago
                  const hoursSinceLanding = updatedTracking.actualArrivalUtc 
                    ? (Date.now() - updatedTracking.actualArrivalUtc.getTime()) / (1000 * 60 * 60)
                    : 0;
                  
                  if (hoursSinceLanding > 12) {
                    console.log(`⏭️  SKIPPED arrival notification for ${flight.airline}${flight.flightNumber}: landed ${hoursSinceLanding.toFixed(1)}h ago (old flight)`);
                  } else {
                    console.log(`🛬 FLIGHT LANDED: ${flight.airline}${flight.flightNumber} - sending arrival notification`);
                  
                  // Fetch updated flight data with arrival info
                  const { flightTracking } = await import('../shared/schema');
                  const updatedFlight = await db.query.flightTracking.findFirst({
                    where: eq(flightTracking.id, flight.id)
                  });
                  
                  if (updatedFlight) {
                    // Build arrival details message
                    const arrivalDetails: string[] = [];
                    if (updatedFlight.actualArrivalUtc) {
                      arrivalDetails.push(`Landed at ${updatedFlight.actualArrivalUtc.toLocaleTimeString()}`);
                    }
                    if (updatedFlight.arrivalGate) {
                      arrivalDetails.push(`Gate ${updatedFlight.arrivalGate}`);
                    }
                    if (updatedFlight.arrivalTerminal) {
                      arrivalDetails.push(`Terminal ${updatedFlight.arrivalTerminal}`);
                    }
                    if (updatedFlight.baggageClaim) {
                      arrivalDetails.push(`Baggage Claim ${updatedFlight.baggageClaim}`);
                    }
                    
                    const title = `🛬 Flight Arrived: ${flight.airline}${flight.flightNumber}`;
                    const body = arrivalDetails.length > 0 
                      ? arrivalDetails.join(' • ')
                      : 'Your flight has landed!';
                    
                    const htmlContent = `
                      <h2>${title}</h2>
                      <p><strong>${body}</strong></p>
                      ${updatedFlight.actualArrivalUtc ? `<p>Arrival Time: ${updatedFlight.actualArrivalUtc.toLocaleString()}</p>` : ''}
                      ${updatedFlight.arrivalGate ? `<p>🚪 Gate: ${updatedFlight.arrivalGate}</p>` : ''}
                      ${updatedFlight.arrivalTerminal ? `<p>🏢 Terminal: ${updatedFlight.arrivalTerminal}</p>` : ''}
                      ${updatedFlight.baggageClaim ? `<p>🧳 Baggage Claim: ${updatedFlight.baggageClaim}</p>` : ''}
                      <p><small>Have a great trip!</small></p>
                    `;
                    
                    await notificationFanoutService.sendNotificationToTripRecipients(
                      flight.tripId,
                      {
                        title,
                        body,
                        data: {
                          tag: 'flight-arrival',
                          severity: 'info',
                          bookingId: flight.bookingId.toString(),
                          arrivalGate: updatedFlight.arrivalGate || '',
                          arrivalTerminal: updatedFlight.arrivalTerminal || '',
                          baggageClaim: updatedFlight.baggageClaim || ''
                        }
                      },
                      {
                        subject: title,
                        htmlContent
                      }
                    );
                    
                    // Mark notification as sent
                    await db.update(flightTracking)
                      .set({
                        alertsSent: [...alertsSent, landedKey],
                        lastAlertSentAt: new Date()
                      })
                      .where(eq(flightTracking.id, flight.id));
                    
                    console.log(`📢 Arrival notification sent to trip ${flight.tripId} recipients with gate/baggage info`);
                  }
                  }
                }
              }
            } else {
              // Dual-source failed - both APIs unavailable (already handled internally by dual-source)
              console.warn(`⚠️ Dual-source tracking failed for ${flight.airline}${flight.flightNumber}`);
            }
            
            // NEW: Check inbound aircraft during 90-minute critical window
            if (hoursUntilDeparture < 1.5) {
              const inboundStatus = await flightTrackingService.checkInboundAircraftStatus(flight.id);
              if (inboundStatus?.willAffectDeparture) {
                console.warn(`⚠️ ${flight.airline}${flight.flightNumber}: Inbound aircraft delayed ${inboundStatus.inboundDelay}min`);
              }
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
      }
      
      // Send notifications for unsent alerts (runs unconditionally every cron execution)
      await this.sendPendingNotifications();
      
      // Sweep for flights stuck in 'in_air' status past arrival time
      // This runs independently of the regular flight check
      await this.sweepStuckInAirFlights();
    } catch (error) {
      console.error('❌ Error in flight monitoring cron:', error);
    }
  }

  /**
   * Sweep for flights stuck in 'in_air' status past their scheduled arrival time
   * Automatically recovers flights that may have landed but APIs didn't update status
   * Runs every 5 minutes to catch flights missed by normal tracking windows
   */
  async sweepStuckInAirFlights(): Promise<void> {
    try {
      console.log('🔍 [Recovery] Sweeping for flights stuck in "in_air" status...');
      
      const { flightTracking: flightTrackingTable } = await import('../shared/schema');
      const now = new Date();
      
      // Query for flights stuck in 'in_air' past their scheduled arrival
      const stuckFlights = await db
        .select()
        .from(flightTrackingTable)
        .where(
          and(
            eq(flightTrackingTable.flightStatus, 'in_air'),
            lte(flightTrackingTable.scheduledArrivalUtc, now),
            eq(flightTrackingTable.trackingEnabled, true)
          )
        );
      
      if (stuckFlights.length === 0) {
        console.log('✅ [Recovery] No stuck flights found');
        return;
      }
      
      console.log(`⚠️ [Recovery] Found ${stuckFlights.length} flights stuck in "in_air" status past arrival time`);
      
      let recoveredCount = 0;
      let errorCount = 0;
      
      for (const flight of stuckFlights) {
        try {
          const minutesPastArrival = Math.round((now.getTime() - flight.scheduledArrivalUtc.getTime()) / (1000 * 60));
          console.log(`🔧 [Recovery] Attempting to recover ${flight.airline}${flight.flightNumber} (${minutesPastArrival} min past scheduled arrival)`);
          
          const result = await flightTrackingService.updateFlightStatusDualSource(flight.id);
          
          if (result) {
            console.log(`✅ [Recovery] Successfully updated ${flight.airline}${flight.flightNumber} to status '${result.status}' using ${result.chosenSource}`);
            recoveredCount++;
          } else {
            console.warn(`⚠️ [Recovery] No update available for ${flight.airline}${flight.flightNumber}`);
          }
          
          // Small delay to avoid overwhelming APIs
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`❌ [Recovery] Error recovering flight ${flight.airline}${flight.flightNumber}:`, error);
          errorCount++;
        }
      }
      
      console.log(`✅ [Recovery] Sweep complete: ${recoveredCount} recovered, ${errorCount} errors`);
    } catch (error) {
      console.error('❌ [Recovery] Error in stuck flight sweep:', error);
    }
  }

  /**
   * Check notification windows for all upcoming flights
   * Handles 48h executive summary, 24h pre-flight briefing, and 90min departure reminder
   * Runs independently from flight status polling to ensure notifications are never missed
   */
  async checkNotificationWindows(): Promise<void> {
    try {
      console.log('[NotificationCheck] 🔔 Checking notification windows for all upcoming flights...');
      
      const { flightTracking: flightTrackingTable } = await import('../shared/schema');
      
      // Query ALL flights within 49h of departure (not just active tracking)
      const allFlights = await db
        .select()
        .from(flightTrackingTable);
      
      const now = new Date();
      const upcomingFlights = allFlights.filter(flight => {
        const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
        return hoursUntilDeparture <= 49 && hoursUntilDeparture >= -6;
      });
      
      console.log(`[NotificationCheck] Found ${upcomingFlights.length} flights within 49h window`);
      
      let notifications48h = 0;
      let notifications24h = 0;
      let notifications180min = 0;
      let notifications90min = 0;
      
      for (const flight of upcomingFlights) {
        try {
          // DEFENSIVE DEFAULT: Ensure alertsSent is always an array
          const alertsSent = Array.isArray(flight.alertsSent) ? flight.alertsSent : [];
          
          const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
          
          console.log(`[NotificationCheck] Checking flight ${flight.airline}${flight.flightNumber} (ID: ${flight.id}) - ${hoursUntilDeparture.toFixed(2)}h until departure`);
          
          // Check 48-hour window (47.75-48.25h) - 30-minute precision window
          if (hoursUntilDeparture >= 47.75 && hoursUntilDeparture < 48.25) {
            const summaryKey = 'rachel_executive_summary_48h';
            if (!alertsSent.includes(summaryKey)) {
              console.log(`[NotificationCheck] ⏰ Sending 48h executive summary for ${flight.airline}${flight.flightNumber} (${hoursUntilDeparture.toFixed(2)}h until departure)`);
              
              const summarySent = await send48HourExecutiveSummary(flight.id);
              
              if (summarySent) {
                // Send both push AND email to all trip recipients (only if flight has a trip)
                if (flight.tripId) {
                  const title = `✈️ 48-Hour Travel Summary: ${flight.airline}${flight.flightNumber}`;
                  const body = `Your flight departs in 2 days from ${flight.departureAirport} to ${flight.arrivalAirport}. Check your email for Rachel's complete travel briefing.`;
                  
                  // Generate HTML email content
                  const htmlContent = `
                    <h2>${title}</h2>
                    <p>${body}</p>
                    <p>Rachel has prepared a comprehensive travel briefing with:</p>
                    <ul>
                      <li>Weather forecast at destination</li>
                      <li>Pre-flight preparation checklist</li>
                      <li>Local travel tips and recommendations</li>
                      <li>Important travel documents reminder</li>
                    </ul>
                    <p>Safe travels! 🌍</p>
                  `;
                  
                  await notificationFanoutService.sendNotificationToTripRecipients(
                    flight.tripId,
                    {
                      title,
                      body,
                      data: {
                        tag: 'flight-48h-summary',
                        severity: 'info',
                        bookingId: flight.bookingId.toString()
                      }
                    },
                    {
                      subject: title,
                      htmlContent
                    }
                  );
                }
                
                // CRITICAL: Always update alert flag, even if no tripId (prevents infinite spam)
                await db.update(flightTrackingTable)
                  .set({
                    alertsSent: [...alertsSent, summaryKey],
                    lastAlertSentAt: new Date()
                  })
                  .where(eq(flightTrackingTable.id, flight.id));
                
                notifications48h++;
                console.log(`[NotificationCheck] ✅ 48h executive summary sent for ${flight.airline}${flight.flightNumber}`);
              }
            }
          }
          
          // Check 24-hour window (24.0-24.5h) - Send BEFORE or AT the 24h mark, NEVER after
          // Airlines open check-in at exactly 24h, so we MUST notify at 24h or earlier
          // Window: 24.0h to 24.5h ensures notification arrives when check-in first becomes available
          // If we miss this window, catch-up logic below ensures notification still goes out
          const is24hWindowActive = hoursUntilDeparture >= 24.0 && hoursUntilDeparture < 24.5;
          
          // CATCH-UP LOGIC: If notification wasn't sent and we're past the 24h mark but within 23h,
          // send it anyway (late is better than never for check-in reminders)
          const needsCatchUp24h = hoursUntilDeparture >= 23.0 && hoursUntilDeparture < 24.0 
            && !alertsSent.includes('rachel_briefing_24h');
          
          if (is24hWindowActive || needsCatchUp24h) {
            const briefingKey = 'rachel_briefing_24h';
            
            // CRITICAL DEDUPLICATION: Check if already sent at trip level (prevents duplicate spam)
            const alreadySent = await AlertTrackingService.hasCheckIn24hBeenSentForFlight(flight.bookingId);
            
            if (!alertsSent.includes(briefingKey) && !alreadySent) {
              console.log(`[NotificationCheck] ⏰ Sending 24h pre-flight briefing for ${flight.airline}${flight.flightNumber} (${hoursUntilDeparture.toFixed(2)}h until departure)`);
              
              // Send to ALL trip recipients (owner + guests) via fanout service
              if (flight.tripId) {
                // Generate email content for 24h check-in reminder
                const { generatePreFlightBriefingEmail } = await import('./rachel-preflight-briefing');
                const emailContent = await generatePreFlightBriefingEmail(flight.id);
                
                if (emailContent) {
                  const { getAirlineCheckInLink } = await import('./airline-checkin-links');
                  const checkInLink = await getAirlineCheckInLink(flight.airline, flight.flightNumber);
                  
                  const title = `✈️ Check-In Now: ${flight.airline}${flight.flightNumber}`;
                  const body = `Your flight departs tomorrow from ${flight.departureAirport}. Online check-in is open now!`;
                  
                  // Send BOTH push and email to ALL trip recipients (owner + guests)
                  await notificationFanoutService.sendNotificationToTripRecipients(
                    flight.tripId,
                    {
                      title,
                      body,
                      data: {
                        tag: 'flight-24h-checkin',
                        severity: 'warning',
                        bookingId: flight.bookingId.toString(),
                        checkInUrl: checkInLink
                      }
                    },
                    {
                      subject: emailContent.subject,
                      htmlContent: emailContent.html
                    }
                  );
                } else {
                  // Fallback: send push-only if email generation fails
                  const { getAirlineCheckInLink } = await import('./airline-checkin-links');
                  const checkInLink = await getAirlineCheckInLink(flight.airline, flight.flightNumber);
                  
                  const title = `✈️ Check-In Now: ${flight.airline}${flight.flightNumber}`;
                  const body = `Your flight departs tomorrow from ${flight.departureAirport}. Online check-in is open now!`;
                  
                  await notificationFanoutService.sendPushToTripRecipients(
                    flight.tripId,
                    {
                      title,
                      body,
                      data: {
                        tag: 'flight-24h-checkin',
                        severity: 'warning',
                        bookingId: flight.bookingId.toString(),
                        checkInUrl: checkInLink
                      }
                    }
                  );
                }
              } else {
                // No trip - send to flight owner only (legacy behavior)
                await sendRachelPreFlightBriefing(flight.id);
              }
              
              // CRITICAL: Always update alert flag, even if no tripId (prevents infinite spam)
              await db.update(flightTrackingTable)
                .set({
                  alertsSent: [...alertsSent, briefingKey],
                  lastAlertSentAt: new Date()
                })
                .where(eq(flightTrackingTable.id, flight.id));
              
              // Automatically set check-in status to 'available' (TripIt-style feature)
              // ONLY if not already checked in (preserve user's early check-in)
              const { travelBookings } = await import('../shared/schema');
              const { isNull, and } = await import('drizzle-orm');
              await db.update(travelBookings)
                .set({
                  checkInStatus: 'available',
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(travelBookings.id, flight.bookingId),
                    isNull(travelBookings.checkInStatus) // Only update if null (not already checked in)
                  )
                );
              
              notifications24h++;
              console.log(`[NotificationCheck] ✅ 24h pre-flight briefing sent for ${flight.airline}${flight.flightNumber}`);
              
              // Record in AlertTrackingService to prevent duplicates across app restarts
              if (flight.tripId) {
                await AlertTrackingService.recordCheckIn24hForFlight(
                  flight.tripId,
                  flight.bookingId,
                  `✈️ Check-In Now: ${flight.airline}${flight.flightNumber}`,
                  `Your flight departs tomorrow from ${flight.departureAirport}. Online check-in is open now!`
                );
              }
              
              // CRITICAL: Create check-in reminder (was accidentally removed)
              await flightTrackingService.createCheckInReminder(flight.id);
            }
          }
          
          // Check 180-minute (3h) window (2.9-3.1h) - Status update when users leave for airport
          if (hoursUntilDeparture >= 2.9 && hoursUntilDeparture < 3.1) {
            const statusUpdateKey = 'rachel_status_180min';
            if (!alertsSent.includes(statusUpdateKey)) {
              console.log(`[NotificationCheck] ⏰ Sending 180min status update for ${flight.airline}${flight.flightNumber} (${hoursUntilDeparture.toFixed(2)}h until departure)`);
              
              try {
                const user = await db.query.users.findFirst({
                  where: eq(users.id, flight.userId)
                });

                if (user?.email) {
                  const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
                  const airportTz = await getAirportTimezoneOffset(flight.departureAirport);
                  
                  // CRITICAL: Use local airport timezone for departure time
                  // Accept any valid timezone (not just from 'database' source)
                  let departureTimezone = 'UTC';
                  if (airportTz?.timezone) {
                    departureTimezone = airportTz.timezone;
                    console.log(`[NotificationCheck] Using timezone ${departureTimezone} for ${flight.departureAirport}`);
                  } else {
                    console.warn(`[NotificationCheck] No timezone found for ${flight.departureAirport}, falling back to UTC`);
                  }
                  
                  // Get flight status - could have delay info
                  const currentDelay = flight.delayMinutes || 0;
                  const statusText = currentDelay > 0 
                    ? `⚠️ Currently delayed by ${currentDelay} minutes`
                    : '✅ On time';
                  
                  const title = `🚗 Time to Leave: ${flight.airline} ${flight.flightNumber} in 3 hours`;
                  const body = `Hey there! 👋

This is your 3-hour heads up - time to start heading to the airport!

✈️ **Flight Status:** ${statusText}

📋 **Your Flight:**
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

🎒 **Don't Forget:**
✓ Passport/ID
✓ Boarding pass (downloaded or printed)
✓ Phone charger
✓ Any medications
✓ Travel documents

Safe travels! 🌟

— Rachel, your AI travel companion`;

                  if (flight.tripId) {
                    await notificationFanoutService.sendNotificationToTripRecipients(
                      flight.tripId,
                      {
                        title,
                        body: `Time to leave for the airport! Flight ${flight.airline}${flight.flightNumber} departs in 3 hours. ${statusText}`,
                        data: {
                          tag: 'status-180min',
                          severity: 'info',
                          bookingId: flight.bookingId.toString()
                        }
                      },
                      {
                        subject: title,
                        htmlContent: body.replace(/\n/g, '<br>')
                      }
                    );
                    console.log(`[NotificationCheck] ✅ 180min status update sent to trip ${flight.tripId} recipients`);
                  } else {
                    await sendRachelNotificationEmail(user.email, title, body);
                    await pushNotificationService.sendToUser(flight.userId, {
                      title,
                      body: `Time to leave for the airport! Flight ${flight.airline}${flight.flightNumber} departs in 3 hours. ${statusText}`,
                      tag: 'status-180min',
                      severity: 'info'
                    });
                    console.log(`[NotificationCheck] ✅ 180min status update sent to ${user.email}`);
                  }

                  await db.update(flightTrackingTable)
                    .set({
                      alertsSent: [...alertsSent, statusUpdateKey],
                      lastAlertSentAt: new Date()
                    })
                    .where(eq(flightTrackingTable.id, flight.id));
                  
                  notifications180min++;
                }
              } catch (error) {
                console.error(`[NotificationCheck] ❌ Error sending 180min status update:`, error);
              }
            }
          }
          
          // Check 90-minute window (1.4-1.6h) - 12-minute precision window centered on 90min
          if (hoursUntilDeparture >= 1.4 && hoursUntilDeparture < 1.6) {
            const departureReminderKey = 'rachel_departure_90min';
            if (!alertsSent.includes(departureReminderKey)) {
              console.log(`[NotificationCheck] ⏰ Sending 90min departure reminder for ${flight.airline}${flight.flightNumber} (${hoursUntilDeparture.toFixed(2)}h until departure)`);
              
              try {
                const user = await db.query.users.findFirst({
                  where: eq(users.id, flight.userId)
                });

                if (user?.email) {
                  const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
                  const airportTz = await getAirportTimezoneOffset(flight.departureAirport);
                  
                  // CRITICAL: Use local airport timezone for departure time
                  // Accept any valid timezone (not just from 'database' source)
                  let departureTimezone = 'UTC';
                  if (airportTz?.timezone) {
                    departureTimezone = airportTz.timezone;
                    console.log(`[NotificationCheck] Using timezone ${departureTimezone} for ${flight.departureAirport}`);
                  } else {
                    console.warn(`[NotificationCheck] No timezone found for ${flight.departureAirport}, falling back to UTC`);
                  }
                  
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
                    console.log(`[NotificationCheck] ✅ 90min reminder sent to trip ${flight.tripId} recipients`);
                  } else {
                    await sendRachelNotificationEmail(user.email, title, body);
                    await pushNotificationService.sendToUser(flight.userId, {
                      title,
                      body: `Your flight departs in ${minutesUntil} min from ${flight.departureAirport}. TSA wait: ${tsaWaitTime}`,
                      tag: 'departure-90min',
                      severity: 'critical'
                    });
                    console.log(`[NotificationCheck] ✅ 90min reminder sent to ${user.email}`);
                  }

                  await db.update(flightTrackingTable)
                    .set({
                      alertsSent: [...alertsSent, departureReminderKey],
                      lastAlertSentAt: new Date()
                    })
                    .where(eq(flightTrackingTable.id, flight.id));
                  
                  // Create flightAlert record for timeline tracking
                  await flightTrackingService.createDepartureReminder(flight.id);
                  
                  notifications90min++;
                }
              } catch (error) {
                console.error(`[NotificationCheck] ❌ Error sending 90min reminder:`, error);
              }
            }
          }
          
          // Rate limiting between flights
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (error) {
          console.error(`[NotificationCheck] ❌ Error processing flight ${flight.airline}${flight.flightNumber}:`, error);
        }
      }
      
      console.log(`[NotificationCheck] ✅ Complete: ${notifications48h} 48h summaries, ${notifications24h} 24h briefings, ${notifications180min} 180min updates, ${notifications90min} 90min reminders sent`);
      
    } catch (error) {
      console.error('[NotificationCheck] ❌ Error in notification windows check:', error);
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
