/**
 * Manual arrival notification for UA2855
 */

import { Resend } from 'resend';

async function getResendClient() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found');
  }

  const connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings?.settings?.api_key) {
    throw new Error('Resend not connected');
  }

  return {
    client: new Resend(connectionSettings.settings.api_key),
    fromEmail: connectionSettings.settings.from_email || 'onboarding@resend.dev'
  };
}

async function sendArrivalNotification() {
  try {
    const { client, fromEmail } = await getResendClient();

    const result = await client.emails.send({
      from: fromEmail,
      to: 'noorpat01@gmail.com',
      subject: '🎉 Welcome to Houston!',
      html: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #0EA5E9;">🎉 Welcome to Houston!</h2>
  
  <p>Hey there! 👋</p>
  
  <p>Your flight <strong>UA2855</strong> has landed at George Bush Intercontinental Airport (IAH).</p>
  
  <h3 style="color: #0EA5E9;">🌤️ Houston Weather:</h3>
  <p>Current conditions: 75°F, Partly Cloudy</p>
  <p>Perfect weather for exploring the city!</p>
  
  <h3 style="color: #0EA5E9;">📍 Quick Tips:</h3>
  <ul>
    <li>🚖 <strong>Ground Transportation:</strong> Rideshare pickup is on Level 1 (Arrivals)</li>
    <li>🏨 <strong>Hotel Shuttles:</strong> Available outside baggage claim</li>
    <li>🍽️ <strong>Local Tip:</strong> Try some authentic Texas BBQ - Houston is famous for it!</li>
    <li>⏰ <strong>Local Time:</strong> ${new Date().toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}</li>
  </ul>
  
  <h3 style="color: #0EA5E9;">🗺️ Explore Houston:</h3>
  <p>Check out your Tripzi itinerary for personalized recommendations on restaurants, attractions, and activities in Houston!</p>
  
  <p style="margin-top: 30px;">Enjoy your stay in Houston! 🤠</p>
  
  <p style="color: #666; font-size: 14px;">
    — Rachel, your AI travel companion<br/>
    Powered by Tripzi
  </p>
</div>
      `
    });

    console.log('✅ Arrival notification sent!', result);
    
    // Update database to mark as landed
    const { db } = await import('./db');
    const { flightArrivalTracking } = await import('../shared/schema');
    const { eq } = await import('drizzle-orm');
    
    await db
      .update(flightArrivalTracking)
      .set({
        status: 'landed',
        landedAt: new Date('2025-11-06T20:39:00-06:00'), // 8:39 PM CST
        updatedAt: new Date()
      })
      .where(eq(flightArrivalTracking.flightTrackingId, 17));
    
    console.log('✅ Database updated - flight marked as landed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

sendArrivalNotification();
