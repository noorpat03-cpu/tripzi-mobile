/**
 * IMMEDIATE notification sender for User's flight
 * Run with: npx tsx server/send-immediate-notification.ts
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

async function sendNotification() {
  try {
    const { client, fromEmail } = await getResendClient();
    
    const departureTime = new Date('2025-11-06T22:50:00Z'); // 2:50 PM PST
    const now = new Date();
    const hoursUntil = (departureTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const minutesUntil = Math.floor(hoursUntil * 60);

    const result = await client.emails.send({
      from: fromEmail,
      to: 'noorpat01@gmail.com',
      subject: '✈️ Departure Reminder: United UA2855',
      html: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #333;">✈️ Departure Reminder: United UA2855</h2>
  
  <p>Hey there! 👋</p>
  
  <p>Your flight is departing in approximately <strong>${minutesUntil} minutes</strong> from SFO.</p>
  
  <h3 style="color: #0EA5E9;">🛂 TSA Security Wait Time at SFO:</h3>
  <p>Current wait time: <strong>15-30 minutes</strong> (Standard for SFO Terminal 3)</p>
  
  <h3 style="color: #0EA5E9;">✈️ Flight Details:</h3>
  <ul>
    <li><strong>Flight:</strong> United Airlines UA2855</li>
    <li><strong>Route:</strong> SFO → IAH</li>
    <li><strong>Departure:</strong> Wed, Nov 6, 2:50 PM PST</li>
  </ul>
  
  <h3 style="color: #0EA5E9;">📋 Pre-Flight Checklist:</h3>
  <ul style="list-style: none; padding-left: 0;">
    <li>✓ Check in online (if you haven't already)</li>
    <li>✓ Download boarding pass to phone</li>
    <li>✓ Arrive at airport 2 hours before departure</li>
    <li>✓ Have ID and boarding pass ready</li>
    <li>✓ Check TSA security line status before leaving</li>
  </ul>
  
  <p style="margin-top: 30px;">Have a fantastic flight! 🌟</p>
  
  <p style="color: #666; font-size: 14px;">
    — Rachel, your AI travel companion<br/>
    Powered by Tripzi
  </p>
</div>
      `
    });

    console.log('✅ Email sent successfully!', result);
    process.exit(0);
  } catch (error) {
    console.error('❌ Error sending email:', error);
    process.exit(1);
  }
}

sendNotification();
