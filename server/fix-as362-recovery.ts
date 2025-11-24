/**
 * URGENT RECOVERY SCRIPT: Fix AS362 (Flight 37) Landing Data & Notifications
 * 
 * Tasks:
 * 1. Update flight status from APIs using updateFlightStatusDualSource(37)
 * 2. Send landing notifications to all trip 260 recipients
 * 3. Update alerts_sent field in database
 */

import { db } from './db';
import { flightTracking } from '../shared/schema';
import { eq } from 'drizzle-orm';

async function recoverAS362() {
  console.log('🚨 [AS362 RECOVERY] Starting urgent recovery for flight 37...\n');

  try {
    // Step 1: Import flight tracking service and update status from APIs
    console.log('📡 [STEP 1] Calling updateFlightStatusDualSource(37)...');
    const { flightTrackingService } = await import('./flight-tracking-service');
    
    const result = await flightTrackingService.updateFlightStatusDualSource(37);
    
    if (result) {
      console.log('✅ [STEP 1] Flight status updated from APIs:', {
        status: result.flightStatus,
        actualArrival: result.actualArrivalUtc,
        gate: result.arrivalGate,
        terminal: result.arrivalTerminal
      });
    } else {
      console.error('❌ [STEP 1] Failed to update flight status from APIs');
    }

    // Step 2: Get updated flight data from database
    console.log('\n📊 [STEP 2] Fetching updated flight 37 data from database...');
    const flight = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.id, 37)
    });

    if (!flight) {
      throw new Error('Flight 37 not found in database');
    }

    console.log('✅ [STEP 2] Flight data retrieved:', {
      id: flight.id,
      flightNumber: flight.flightNumber,
      status: flight.flightStatus,
      actualArrival: flight.actualArrivalUtc,
      arrivalAirport: flight.arrivalAirport,
      gate: flight.arrivalGate,
      terminal: flight.arrivalTerminal,
      tripId: flight.tripId
    });

    // Step 3: Send landing notifications to all trip recipients
    if (flight.tripId) {
      console.log(`\n📧 [STEP 3] Sending landing notifications to trip ${flight.tripId} recipients...`);
      
      const { notificationFanoutService } = await import('./notification-fanout-service');
      
      const arrivalCity = flight.arrivalAirport || 'your destination';
      const flightNum = `${flight.airline} ${flight.flightNumber}`;
      
      const notificationResults = await notificationFanoutService.sendNotificationToTripRecipients(
        flight.tripId,
        {
          title: `🛬 ${flightNum} has landed!`,
          body: `Welcome to ${arrivalCity}! Your flight has safely arrived.`,
          data: {
            type: 'flight_arrival',
            flightTrackingId: flight.id,
            tripId: flight.tripId,
            severity: 'info',
            tag: `flight-arrival-${flight.id}`
          }
        },
        {
          subject: `🛬 ${flightNum} - Welcome to ${arrivalCity}!`,
          htmlContent: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #0EA5E9;">🛬 ${flightNum} has landed!</h2>
  
  <p>Hey there! 👋</p>
  
  <p>Your flight <strong>${flightNum}</strong> has safely arrived at ${arrivalCity}.</p>
  
  ${flight.arrivalGate ? `<p>📍 <strong>Arrival Gate:</strong> ${flight.arrivalGate}${flight.arrivalTerminal ? ` (Terminal ${flight.arrivalTerminal})` : ''}</p>` : ''}
  
  <h3 style="color: #0EA5E9;">📍 Quick Tips:</h3>
  <ul>
    <li>🧳 <strong>Baggage Claim:</strong> Check airport monitors for your carousel number</li>
    <li>🚖 <strong>Ground Transportation:</strong> Follow signs to rideshare pickup areas</li>
    <li>📱 <strong>Stay Connected:</strong> Check your Tripzi itinerary for your next activities</li>
  </ul>
  
  <p style="margin-top: 30px;">Have a wonderful trip! ✈️</p>
  
  <p style="color: #666; font-size: 14px;">
    — Rachel, your AI travel companion<br/>
    Powered by Tripzi
  </p>
</div>
          `
        }
      );

      console.log('✅ [STEP 3] Notification results:', notificationResults);

      // Step 4: Update alerts_sent field
      console.log('\n💾 [STEP 4] Updating alerts_sent field...');
      
      const currentAlertsSent = flight.alertsSent || {};
      const updatedAlertsSent = {
        ...currentAlertsSent,
        arrival_notification: new Date().toISOString()
      };

      await db
        .update(flightTracking)
        .set({
          alertsSent: updatedAlertsSent,
          updatedAt: new Date()
        })
        .where(eq(flightTracking.id, 37));

      console.log('✅ [STEP 4] alerts_sent updated:', updatedAlertsSent);
    } else {
      console.warn('⚠️ [STEP 3] No tripId - cannot send notifications');
    }

    // Step 5: Verification - Query final state
    console.log('\n✅ [VERIFICATION] Final database state for flight 37:');
    const finalFlight = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.id, 37)
    });

    console.log({
      id: finalFlight?.id,
      flight_status: finalFlight?.flightStatus,
      actual_arrival_utc: finalFlight?.actualArrivalUtc,
      arrival_gate: finalFlight?.arrivalGate,
      arrival_terminal: finalFlight?.arrivalTerminal,
      alerts_sent: finalFlight?.alertsSent
    });

    console.log('\n🎉 [AS362 RECOVERY] Recovery completed successfully!\n');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ [AS362 RECOVERY] Error during recovery:', error);
    process.exit(1);
  }
}

recoverAS362();
