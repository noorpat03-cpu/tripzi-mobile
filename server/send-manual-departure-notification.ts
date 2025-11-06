import { db } from './db';
import { flightTracking, users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { sendRachelNotificationEmail } from './resend-email-service';
import { TSAWaitTimeService } from './tsa-wait-time-service';

/**
 * Manual script to send immediate departure notification
 */
async function sendManualDepartureNotification() {
  try {
    // Get flight UA2855
    const flight = await db.query.flightTracking.findFirst({
      where: eq(flightTracking.flightNumber, 'UA2855')
    });

    if (!flight) {
      console.error('Flight UA2855 not found');
      process.exit(1);
    }

    // Get user
    const user = await db.query.users.findFirst({
      where: eq(users.id, flight.userId)
    });

    if (!user || !user.email) {
      console.error('User or email not found');
      process.exit(1);
    }

    // Get TSA wait time
    const tsaWaitTime = await TSAWaitTimeService.getTSAWaitTime(flight.departureAirport);

    // Calculate time until departure
    const now = new Date();
    const hoursUntil = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    const minutesUntil = Math.floor(hoursUntil * 60);

    // Create notification message
    const title = `✈️ Departure Reminder: ${flight.airline} ${flight.flightNumber}`;
    
    const body = `Hey there! 👋

Your flight is departing in ${minutesUntil} minutes from ${flight.departureAirport}.

🛂 **TSA Security Wait Time at ${flight.departureAirport}:**
${tsaWaitTime}

✈️ **Flight Details:**
• ${flight.airline} ${flight.flightNumber}
• ${flight.departureAirport} → ${flight.arrivalAirport}
• Departure: ${flight.scheduledDepartureUtc.toLocaleString('en-US', { 
  timeZone: 'America/Los_Angeles',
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
✓ Check TSA security line status before leaving

Have a fantastic flight! 🌟

— Rachel, your AI travel companion`;

    // Send email
    console.log(`Sending notification to ${user.email}...`);
    await sendRachelNotificationEmail(user.email, title, body);
    
    console.log('✅ Manual departure notification sent successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error sending manual notification:', error);
    process.exit(1);
  }
}

sendManualDepartureNotification();
