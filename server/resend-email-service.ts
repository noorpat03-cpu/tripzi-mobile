import { Resend } from 'resend';

// Rachel's email address - gives AI travel companion a personality
const RACHEL_EMAIL = 'rachel@tripzi.app';
const RACHEL_NAME = 'Rachel from Tripzi';

/**
 * Get environment-aware base app URL
 * Returns production URL if deployed, otherwise uses Replit dev URL
 */
function getBaseAppUrl(): string {
  // Check for explicit production URL override
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL;
  }
  
  // In production deployment, use tripzi.app
  if (process.env.WEB_REPL_RENEWAL || process.env.NODE_ENV === 'production') {
    return 'https://tripzi.app';
  }
  
  // In development, use Replit dev URL
  const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;
  if (replitDevDomain) {
    return `https://${replitDevDomain}`;
  }
  
  // Fallback to tripzi.app
  return 'https://tripzi.app';
}

/**
 * Get production URL for email invitations
 * Always returns production URL regardless of environment
 * This ensures email links work even when sent from dev environment
 */
function getProductionAppUrl(): string {
  return 'https://tripzi.app';
}

let connectionSettings: any;

/**
 * Retry helper with exponential backoff
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      console.error(`[Resend] Attempt ${attempt + 1}/${maxRetries} failed:`, error.message);
      
      if (attempt < maxRetries - 1) {
        const delay = initialDelay * Math.pow(2, attempt);
        console.log(`[Resend] Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError || new Error('All retry attempts failed');
}

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  // Wrap the fetch in retry logic with timeout
  connectionSettings = await retryWithBackoff(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout
    
    try {
      const response = await fetch(
        'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
        {
          headers: {
            'Accept': 'application/json',
            'X_REPLIT_TOKEN': xReplitToken
          },
          signal: controller.signal
        }
      );
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`Connectors API returned ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data.items?.[0];
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error('Connectors API timeout after 10s');
      }
      throw error;
    }
  }, 3, 1000); // 3 retries, 1s initial delay

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key, 
    fromEmail: connectionSettings.settings.from_email
  };
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
async function getUncachableResendClient() {
  const { apiKey } = await getCredentials();
  
  return {
    client: new Resend(apiKey),
    fromEmail: RACHEL_EMAIL // Always use Rachel's email for consistency
  };
}

export async function sendTravelPlanEmail(
  recipientEmail: string, 
  content: string, 
  subject: string = "Your Travel Plan"
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();

  const emailContent = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 30px 20px; text-align: center; }
        .content { padding: 30px 20px; }
        .message { background-color: #f8f9fa; padding: 20px; margin: 15px 0; border-radius: 12px; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
        .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo">✈️ Tripzi</div>
        <h1>Your Personalized Travel Plan</h1>
        <p>AI-Powered Travel Planning</p>
    </div>
    <div class="content">
        <p>Here's your personalized travel plan:</p>
        ${formatContentForEmail(content)}
    </div>
    <div class="footer">
        <p><strong>Tripzi</strong> - Your AI Travel Companion</p>
        <p>Generated on: ${new Date().toLocaleDateString()}</p>
    </div>
</body>
</html>
`;

  try {
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: recipientEmail,
      subject: subject,
      html: emailContent,
      text: content, // Plain text fallback
      replyTo: fromEmail
    });

    if (error) {
      console.error('Resend email error:', error);
      throw error;
    }

    console.log('✅ Email sent successfully via Resend:', data?.id);
    return true;
  } catch (error: any) {
    console.error('Resend email error details:', {
      message: error.message,
      fullError: JSON.stringify(error, null, 2)
    });
    throw error;
  }
}

function formatContentForEmail(content: string): string {
  // Enhanced content formatting for long travel plans
  const lines = content.split('\n');
  let formatted = '';
  let inList = false;
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    if (!trimmed) {
      if (inList) {
        formatted += '</ul>';
        inList = false;
      }
      formatted += '<br>';
      continue;
    }
    
    // Check for list items
    if (trimmed.match(/^[-•*]\s/) || trimmed.match(/^\d+\.\s/)) {
      if (!inList) {
        formatted += '<ul style="margin: 10px 0; padding-left: 20px;">';
        inList = true;
      }
      formatted += `<li>${trimmed.replace(/^[-•*]\s/, '').replace(/^\d+\.\s/, '')}</li>`;
    }
    // Check for headers
    else if (trimmed.match(/^#{1,3}\s/)) {
      if (inList) {
        formatted += '</ul>';
        inList = false;
      }
      const level = trimmed.match(/^#{1,3}/)?.[0].length || 1;
      const text = trimmed.replace(/^#{1,3}\s/, '');
      formatted += `<h${level + 1} style="color: #0EA5E9; margin: 20px 0 10px 0;">${text}</h${level + 1}>`;
    }
    else {
      if (inList) {
        formatted += '</ul>';
        inList = false;
      }
      formatted += `<p style="margin: 10px 0;">${trimmed}</p>`;
    }
  }
  
  if (inList) {
    formatted += '</ul>';
  }
  
  return formatted;
}

// Booking detail for confirmation email
export interface BookingDetail {
  type: 'flight' | 'hotel' | 'car' | 'train' | 'activity';
  title: string;
  confirmationNumber: string;
  startDate: string;
  endDate?: string;
  location?: string;
  travelers?: number;
  totalCost?: number;
  currency?: string;
}

// Send import confirmation email with trip and booking details
export async function sendImportConfirmation(
  toEmail: string, 
  tripsCreated: number, 
  bookingsCreated: number,
  duplicatesSkipped: number = 0,
  tripName?: string,
  bookingDetails?: BookingDetail[]
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();
  
  // Format booking details into HTML
  const formatBookingCard = (booking: BookingDetail) => {
    const typeEmoji: Record<string, string> = {
      flight: '✈️',
      hotel: '🏨',
      car: '🚗',
      train: '🚆',
      activity: '🎯'
    };
    const emoji = typeEmoji[booking.type] || '📋';
    
    const costDisplay = booking.totalCost && booking.currency 
      ? `<span style="color: #059669; font-weight: 600;">${booking.currency} ${booking.totalCost.toLocaleString()}</span>`
      : '';
    
    return `
      <div style="background: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <p style="margin: 0 0 4px 0; font-weight: 600; color: #1e293b;">${emoji} ${booking.title}</p>
            <p style="margin: 0; font-size: 13px; color: #64748b;">
              ${booking.startDate}${booking.endDate && booking.endDate !== booking.startDate ? ` - ${booking.endDate}` : ''}
              ${booking.location ? ` • ${booking.location}` : ''}
            </p>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #94a3b8;">
              Confirmation: <strong>${booking.confirmationNumber}</strong>
              ${booking.travelers ? ` • ${booking.travelers} traveler${booking.travelers > 1 ? 's' : ''}` : ''}
            </p>
          </div>
          ${costDisplay ? `<div style="text-align: right;">${costDisplay}</div>` : ''}
        </div>
      </div>
    `;
  };
  
  const bookingsHtml = bookingDetails && bookingDetails.length > 0
    ? `
      <div style="margin: 24px 0;">
        <p style="margin: 0 0 12px 0; font-weight: 600; color: #1e293b;">Bookings Added:</p>
        ${bookingDetails.map(formatBookingCard).join('')}
      </div>
    `
    : '';
  
  const tripNameHtml = tripName 
    ? `<p style="font-size: 18px; color: #0EA5E9; font-weight: 600; margin: 0 0 8px 0;">📍 ${tripName}</p>`
    : '';
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 30px 20px; text-align: center; }
        .content { padding: 30px 20px; max-width: 600px; margin: 0 auto; }
        .summary { background: #F0F9FF; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🎉 Booking Imported!</h1>
      </div>
      <div class="content">
        ${tripNameHtml}
        <p>Your booking has been successfully added to Tripzi.</p>
        
        ${bookingsHtml}
        
        <div class="summary">
          <p style="margin: 0 0 10px 0;"><strong>Import Summary:</strong></p>
          <ul style="margin: 0;">
            ${tripName ? `<li>Added to trip: <strong>${tripName}</strong></li>` : `<li>${tripsCreated} trip${tripsCreated !== 1 ? 's' : ''} created</li>`}
            <li>${bookingsCreated} booking${bookingsCreated !== 1 ? 's' : ''} added</li>
            ${duplicatesSkipped > 0 ? `<li>${duplicatesSkipped} duplicate${duplicatesSkipped !== 1 ? 's' : ''} skipped</li>` : ''}
          </ul>
        </div>
        <p>You can now view and manage your trips at <a href="${getBaseAppUrl()}" style="color: #0EA5E9;">tripzi.app</a></p>
      </div>
      <div class="footer">
        <p>Happy travels! ✈️<br>The Tripzi Team</p>
      </div>
    </body>
    </html>
  `;

  try {
    const subjectLine = tripName 
      ? `✅ Booking Added to ${tripName} - Tripzi`
      : '✅ Booking Import Complete - Tripzi';
    
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: toEmail,
      subject: subjectLine,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error('Resend confirmation error:', error);
      return false;
    }

    console.log(`✅ Confirmation email sent to ${toEmail}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('Error sending confirmation email:', error);
    return false;
  }
}

// Email forwarding for trip automation (trip@tripzi.app)
export async function forwardBookingEmail(
  tripId: number,
  emailContent: string,
  fromAddress: string,
  subject: string
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();

  try {
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: 'notifications@tripzi.app', // Internal processing email
      subject: `[Trip ${tripId}] ${subject}`,
      html: `
        <div style="font-family: Arial, sans-serif;">
          <h3>Booking Email Received</h3>
          <p><strong>From:</strong> ${fromAddress}</p>
          <p><strong>Trip ID:</strong> ${tripId}</p>
          <hr/>
          <div>${emailContent}</div>
        </div>
      `,
      text: emailContent,
      replyTo: fromEmail
    });

    if (error) {
      console.error('Resend forwarding error:', error);
      throw error;
    }

    console.log('✅ Booking email forwarded via Resend:', data?.id);
    return true;
  } catch (error: any) {
    console.error('Resend forwarding error:', error);
    throw error;
  }
}

// Rachel AI: Welcome email for shared journey invites
export async function sendJourneyShareWelcome(
  recipientEmail: string,
  recipientName: string,
  journeyName: string,
  sharedByName: string,
  shareCode: string,
  permission: 'view' | 'edit' | 'copy'
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();
  
  const permissionText = permission === 'edit' 
    ? 'collaborate and edit' 
    : permission === 'copy'
    ? 'view and make your own copy'
    : 'view';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 40px 20px; text-align: center; }
        .logo { font-size: 32px; margin-bottom: 10px; }
        .content { padding: 30px 20px; max-width: 600px; margin: 0 auto; }
        .rachel-intro { background: #F0F9FF; border-left: 4px solid #0EA5E9; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .features { background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .feature-item { margin: 15px 0; padding-left: 30px; position: relative; }
        .feature-item::before { content: '✅'; position: absolute; left: 0; top: 0; }
        .cta-button { display: inline-block; background: #0EA5E9; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">✈️ Tripzi</div>
        <h1>You've Been Invited!</h1>
        <p>${sharedByName} wants to share their trip with you</p>
      </div>
      <div class="content">
        <h2>Hi ${recipientName}! 👋</h2>
        <p><strong>${sharedByName}</strong> has invited you to ${permissionText} their trip: <strong>${journeyName}</strong></p>
        
        <div class="rachel-intro">
          <h3>👩‍✈️ Meet Rachel - Your AI Travel Companion</h3>
          <p>Hi! I'm Rachel, your personal AI travel companion at Tripzi. I'm here to make your travel experience incredible! Here's what I can help with:</p>
        </div>

        <div class="features">
          <div class="feature-item"><strong>Real-Time Flight Updates</strong> - I'll monitor all your flights and alert you about delays, gate changes, and status updates</div>
          <div class="feature-item"><strong>Pre-Flight Briefings</strong> - Get personalized briefings 24 hours before each flight with terminal info, weather, and local tips</div>
          <div class="feature-item"><strong>Destination Assistance</strong> - Upon arrival, I'll welcome you and suggest transportation options (Uber, taxi, public transit)</div>
          <div class="feature-item"><strong>Local Expertise</strong> - Ask me about restaurants, activities, weather, currency, or anything about your destinations</div>
          <div class="feature-item"><strong>Booking Help</strong> - I can help you find hotels, activities, car rentals, and more</div>
          <div class="feature-item"><strong>24/7 Support</strong> - I'm always available to answer questions and help during your travels</div>
        </div>

        <p style="text-align: center;">
          <a href="${getBaseAppUrl()}/share/journey/${shareCode}" class="cta-button">View Your Trip →</a>
        </p>

        <h3>Getting Started with Tripzi</h3>
        <ol>
          <li><strong>Click the button above</strong> to access your shared trip</li>
          <li><strong>Sign in or create a free account</strong> to get the full experience</li>
          <li><strong>Chat with me anytime</strong> by clicking the "AI Companion" button</li>
          <li><strong>Add your flights</strong> and I'll automatically start monitoring them</li>
        </ol>

        <p>I'm excited to be your companion on this journey! Feel free to ask me anything - from visa requirements to restaurant recommendations. I'm here to help! 🌍✨</p>

        <p><em>Safe travels,<br>Rachel 👩‍✈️</em></p>
      </div>
      <div class="footer">
        <p><strong>Tripzi</strong> - Your AI-Powered Travel Platform</p>
        <p>Questions? Just reply to this email or chat with Rachel in the app!</p>
      </div>
    </body>
    </html>
  `;

  try {
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: recipientEmail,
      subject: `✈️ ${sharedByName} invited you to ${journeyName} - Meet Rachel!`,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error('Resend journey share welcome error:', error);
      return false;
    }

    console.log(`✅ Journey share welcome sent to ${recipientEmail}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('Error sending journey share welcome:', error);
    return false;
  }
}

interface ArrivalNotificationPayload {
  userId: string;
  cityName: string;
  airportCode: string;
  tripName: string;
  flightNumber: string;
  landedAt: Date;
  arrivalTimeFormatted: string;
  gate?: string;
  terminal?: string;
  arrivalTimezone: string;
  userEffectiveTimezone: string;
  flightStatus: string;
}

// Rachel AI: Arrival welcome notification with rich context
export async function sendArrivalWelcome(payload: ArrivalNotificationPayload): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();

  // Get user details
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.userId)
  });
  
  if (!user?.email) {
    console.error('No user email found for arrival welcome');
    return false;
  }

  const recipientName = user.displayName || 'there';
  const recipientEmail = user.email;

  // Build gate/terminal section
  let arrivalDetailsHtml = '';
  if (payload.gate || payload.terminal) {
    arrivalDetailsHtml = `
      <div style="background: #EFF6FF; border-left: 4px solid #3B82F6; padding: 20px; margin: 20px 0; border-radius: 8px;">
        <h3 style="margin-top: 0; color: #1E40AF;">✈️ Arrival Information</h3>
        <p style="margin: 8px 0;"><strong>Flight:</strong> ${payload.flightNumber}</p>
        <p style="margin: 8px 0;"><strong>Status:</strong> ${payload.flightStatus}</p>
        <p style="margin: 8px 0;"><strong>Actual Arrival:</strong> ${payload.arrivalTimeFormatted}</p>
        ${payload.terminal ? `<p style="margin: 8px 0;"><strong>Terminal:</strong> ${payload.terminal}</p>` : ''}
        ${payload.gate ? `<p style="margin: 8px 0;"><strong>Gate:</strong> ${payload.gate}</p>` : ''}
        <p style="margin: 8px 0; font-size: 14px; color: #6B7280;"><strong>Baggage Claim:</strong> Check airport monitors for carousel information</p>
      </div>
    `;
  } else {
    arrivalDetailsHtml = `
      <div style="background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 20px; margin: 20px 0; border-radius: 8px;">
        <p style="margin: 0;"><strong>✈️ Flight ${payload.flightNumber}</strong> has landed at ${payload.airportCode}</p>
        <p style="margin: 8px 0; font-size: 14px; color: #6B7280;">Gate and baggage claim info will be displayed on airport monitors</p>
      </div>
    `;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .header { background: linear-gradient(135deg, #22C55E 0%, #0EA5E9 100%); color: white; padding: 40px 20px; text-align: center; }
        .content { padding: 30px 20px; max-width: 600px; margin: 0 auto; }
        .welcome-box { background: #F0FDF4; border-left: 4px solid #22C55E; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .tip { background: #FEF3C7; padding: 15px; border-radius: 8px; margin: 10px 0; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div style="font-size: 48px; margin-bottom: 10px;">🎉</div>
        <h1>Welcome to ${payload.cityName}!</h1>
        <p>${payload.tripName}</p>
      </div>
      <div class="content">
        <div class="welcome-box">
          <h2>Hi ${recipientName}! 👋</h2>
          <p>I hope your flight went smoothly! You've just arrived in <strong>${payload.cityName}</strong>.</p>
          <p>I'm here to help you get settled and make the most of your time here! Let me know if you need anything.</p>
        </div>

        ${arrivalDetailsHtml}

        <h3>🚕 Need Transportation?</h3>
        <p>I can help you find the best way to get to your destination:</p>
        <ul>
          <li><strong>Uber/Lyft</strong> - Convenient door-to-door service</li>
          <li><strong>Taxi</strong> - Traditional airport taxis available</li>
          <li><strong>Public Transit</strong> - Often the most economical option</li>
          <li><strong>Rental Car</strong> - Perfect if you need flexibility</li>
        </ul>

        <div class="tip">
          <strong>💡 Pro Tip:</strong> Just ask me "How do I get to [your destination]?" and I'll provide specific directions and options!
        </div>

        <h3>What I Can Help With:</h3>
        <ul>
          <li>🏨 Hotel recommendations and bookings</li>
          <li>🍽️ Restaurant suggestions</li>
          <li>🎯 Things to do and activities</li>
          <li>🌤️ Local weather updates</li>
          <li>💱 Currency exchange info</li>
          <li>🗺️ Navigation and directions</li>
        </ul>

        <p style="margin-top: 30px;">Have an amazing time in ${payload.cityName}! I'm here if you need anything. 🌟</p>

        <p><em>Your AI Companion,<br>Rachel 👩‍✈️</em></p>
      </div>
      <div class="footer">
        <p><strong>Tripzi</strong> - Your AI Travel Companion</p>
        <p>Chat with me anytime at <a href="${getBaseAppUrl()}" style="color: #0EA5E9;">tripzi.app</a></p>
      </div>
    </body>
    </html>
  `;

  try {
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: recipientEmail,
      subject: `🎉 Welcome to ${payload.cityName}! - ${payload.flightNumber} Arrived`,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error('Resend arrival welcome error:', error);
      return false;
    }

    console.log(`✅ Arrival welcome sent to ${recipientEmail} for ${payload.cityName}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('Error sending arrival welcome:', error);
    return false;
  }
}

/**
 * Send Rachel AI notification email
 * Used for proactive journey notifications (briefings, reminders, etc.)
 * Supports personalization with recipient first name
 */
export async function sendRachelNotificationEmail(
  recipientEmail: string,
  title: string,
  message: string,
  recipientFirstName?: string
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();
  const greeting = recipientFirstName ? `Hi ${recipientFirstName},` : 'Hello,';

  const emailContent = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #1f2937; margin: 0; padding: 0; background-color: #f9fafb; }
        .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
        .header { background: linear-gradient(135deg, #a855f7 0%, #8b5cf6 100%); color: white; padding: 32px 24px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
        .header p { margin: 8px 0 0 0; opacity: 0.9; font-size: 14px; }
        .content { padding: 32px 24px; }
        .greeting { color: #4b5563; font-size: 16px; margin-bottom: 16px; }
        .message { background: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%); padding: 20px; border-left: 4px solid #a855f7; border-radius: 8px; margin: 16px 0; }
        .message p { margin: 8px 0; color: #4b5563; line-height: 1.7; }
        .cta { text-align: center; margin: 24px 0; }
        .cta a { display: inline-block; background: linear-gradient(135deg, #a855f7 0%, #8b5cf6 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 500; }
        .footer { background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer p { margin: 4px 0; font-size: 12px; color: #6b7280; }
        .rachel-signature { margin-top: 24px; padding-top: 24px; border-top: 1px solid #e5e7eb; font-style: italic; color: #6b7280; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>✨ Rachel from Tripzi</h1>
            <p>Your AI Travel Companion</p>
        </div>
        <div class="content">
            <p class="greeting"><strong>${greeting}</strong></p>
            <div class="message">
                <p>${message.replace(/\n/g, '<br>')}</p>
            </div>
            <div class="rachel-signature">
                <p>✨ Rachel</p>
                <p>Your AI Travel Companion</p>
            </div>
            <div class="cta">
                <a href="${getBaseAppUrl()}" target="_blank">Open Tripzi</a>
            </div>
        </div>
        <div class="footer">
            <p><strong>Tripzi</strong> - AI-Powered Travel Planning</p>
            <p>You're receiving this because you enabled Rachel's journey notifications</p>
            <p>Manage your notification preferences in your Tripzi profile</p>
        </div>
    </div>
</body>
</html>
`;

  try {
    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: recipientEmail,
      subject: title,
      html: emailContent,
      text: message,
      replyTo: fromEmail
    });

    if (error) {
      console.error('❌ Rachel notification email error:', error);
      throw error;
    }

    console.log('✅ Rachel notification email sent:', data?.id);
    return true;
  } catch (error) {
    console.error('❌ Failed to send Rachel notification email:', error);
    throw error;
  }
}

/**
 * Send location sharing invitation email
 */
export async function sendLocationSharingInvitation(
  recipientEmail: string,
  sessionLabel: string,
  ownerName: string,
  inviteToken: string,
  recipientType: 'registered' | 'new',
  isReminder: boolean = false
): Promise<boolean> {
  console.log('📧 [Resend Email] Preparing location sharing invitation:', {
    recipientEmail,
    sessionLabel,
    ownerName,
    recipientType,
    isReminder,
    hasToken: !!inviteToken
  });

  const { client, fromEmail } = await getUncachableResendClient();
  console.log('📧 [Resend Email] Client initialized, fromEmail:', fromEmail);
  
  // Always use production URL for email invitations (even in dev)
  const inviteUrl = `${getProductionAppUrl()}/location-sharing?token=${inviteToken}`;
  console.log('📧 [Resend Email] Invite URL generated:', inviteUrl);
  
  // Conditional subject based on recipient type
  const subject = recipientType === 'registered'
    ? (isReminder 
        ? `Reminder: ${ownerName} invited you to share your location`
        : `${ownerName} invited you to share your location`)
    : (isReminder
        ? `Reminder: ${ownerName} invited you to join Tripzi`
        : `${ownerName} invited you to join Tripzi`);
  
  console.log('📧 [Resend Email] Email subject:', subject);

  const headerText = recipientType === 'registered'
    ? (isReminder
        ? "Reminder: You've been invited to share locations!"
        : "You've been invited to share locations!")
    : (isReminder
        ? "Reminder: You've been invited to join Tripzi!"
        : "You've been invited to join Tripzi!");

  const introText = recipientType === 'registered'
    ? (isReminder
        ? `${ownerName} sent you another invitation to join their location sharing session:`
        : `${ownerName} invited you to join their location sharing session:`)
    : (isReminder
        ? `${ownerName} sent you another invitation to join their travel platform and share locations in real-time:`
        : `${ownerName} invited you to join Tripzi, your AI-powered travel platform with real-time location sharing:`);

  // CTA button text based on recipient type
  const ctaButtonText = recipientType === 'registered'
    ? 'Log in to View'
    : 'Create Free Account';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 40px 20px; text-align: center; }
        .content { padding: 30px 20px; max-width: 600px; margin: 0 auto; }
        .session-info { background: #F0F9FF; border-left: 4px solid #0EA5E9; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .features { background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .feature-item { margin: 10px 0; padding-left: 25px; position: relative; }
        .feature-item::before { content: '📍'; position: absolute; left: 0; top: 0; }
        .cta-button { display: inline-block; background: #0EA5E9; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div style="font-size: 48px; margin-bottom: 10px;">📍</div>
        <h1>${headerText}</h1>
        <p>Real-time location sharing on Tripzi</p>
      </div>
      <div class="content">
        <p>${introText}</p>
        
        <div class="session-info">
          <h2 style="margin-top: 0; color: #0EA5E9;">${sessionLabel}</h2>
          <p style="margin: 0;">Share your location in real-time and stay connected with your travel companions.</p>
        </div>

        <div class="features">
          <h3 style="margin-top: 0;">What you can do:</h3>
          <div class="feature-item">See everyone's location on a live map</div>
          <div class="feature-item">Get real-time distance and route calculations</div>
          <div class="feature-item">View timezone and travel mode information</div>
          <div class="feature-item">Privacy-first with granular permissions</div>
        </div>

        <p style="text-align: center;">
          <a href="${inviteUrl}" class="cta-button">${ctaButtonText}</a>
        </p>

        <p style="color: #666; font-size: 14px; text-align: center;">This invitation expires in 7 days.</p>
        <p style="color: #666; font-size: 14px; text-align: center;">Or copy this link: <br><a href="${inviteUrl}" style="color: #0EA5E9; word-break: break-all;">${inviteUrl}</a></p>
      </div>
      <div class="footer">
        <p><strong>Tripzi</strong> - Your AI-Powered Travel Platform</p>
        <p>Location sharing is completely private and requires your explicit consent</p>
      </div>
    </body>
    </html>
  `;

  try {
    console.log('📧 [Resend Email] Sending email...', {
      from: `Tripzi <${fromEmail}>`,
      to: recipientEmail,
      subject,
      hasHtml: !!html
    });

    const { data, error } = await client.emails.send({
      from: `Tripzi <${fromEmail}>`, // Uses connector-provided authorized sender
      to: recipientEmail,
      subject,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error('❌ Location sharing invitation email error:', {
        errorMessage: error.message,
        errorCode: error.code
      });
      return false;
    }

    console.log(`✅ Location sharing invitation sent to ${recipientEmail}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('❌ Failed to send location sharing invitation:', {
      errorMessage: error.message,
      errorCode: error.code
    });
    return false;
  }
}

/**
 * Generic email sending function for system notifications
 */
export async function sendEmail(
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();

    console.log('📧 [Resend Email] Sending email...', {
      from: `Tripzi <${fromEmail}>`,
      to,
      subject
    });

    const { data, error } = await client.emails.send({
      from: `Tripzi <${fromEmail}>`,
      to,
      subject,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error('❌ Email error:', {
        errorMessage: error.message,
        errorCode: error.code
      });
      return false;
    }

    console.log(`✅ Email sent to ${to}:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('❌ Failed to send email:', {
      errorMessage: error.message,
      errorCode: error.code
    });
    return false;
  }
}

/**
 * Send itinerary email with PDF and ICS attachments
 * Used by Rachel AI's "Email my plan" feature
 */
export async function sendItineraryEmail(
  recipientEmail: string,
  subject: string,
  htmlContent: string,
  attachments?: Array<{
    filename: string;
    content: string;
    contentType?: string;
  }>
): Promise<{ success: boolean; error?: string }> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();

    const emailData: any = {
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: recipientEmail,
      subject: subject,
      html: htmlContent,
      replyTo: fromEmail
    };

    // Add attachments if provided
    if (attachments && attachments.length > 0) {
      emailData.attachments = attachments.map(att => ({
        filename: att.filename,
        content: att.content,
        type: att.contentType
      }));
    }

    const { data, error } = await client.emails.send(emailData);

    if (error) {
      console.error('Resend itinerary email error:', error);
      return { success: false, error: error.message || 'Failed to send email' };
    }

    console.log('✅ Itinerary email sent successfully via Resend:', data?.id);
    return { success: true };
  } catch (error: any) {
    console.error('Resend itinerary email error details:', {
      message: error.message,
      fullError: JSON.stringify(error, null, 2)
    });
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}

/**
 * Send location update request email (used by staleness monitor)
 */
export async function sendLocationUpdateEmail(
  email: string,
  firstName: string | null,
  sessionId: number,
  urgency: 'normal' | 'urgent'
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const userName = firstName || 'there';
    // Use production URL for stable, reliable deep links in emails
    const appUrl = getProductionAppUrl();
    const sessionUrl = `${appUrl}/location-sharing?session=${sessionId}&source=staleness_email&urgency=${urgency}`;

    const subject = urgency === 'urgent'
      ? '⚠️ Your Location Update is Needed - Tripzi'
      : '📍 Please Update Your Location - Tripzi';

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f7fa;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f7fa; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); overflow: hidden; max-width: 100%;">
          
          <!-- Header with gradient -->
          <tr>
            <td style="background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
                ${urgency === 'urgent' ? '⚠️ Location Update Needed' : '📍 Update Your Location'}
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px 0; color: #1e293b; font-size: 16px; line-height: 1.6;">
                Hi ${userName},
              </p>
              
              ${urgency === 'urgent' ? `
                <p style="margin: 0 0 20px 0; color: #dc2626; font-size: 16px; line-height: 1.6; padding: 16px; background-color: #fef2f2; border-left: 4px solid #dc2626; border-radius: 4px;">
                  <strong>Your location hasn't updated in over an hour.</strong> Your group members may be unable to find you.
                </p>
              ` : `
                <p style="margin: 0 0 20px 0; color: #475569; font-size: 16px; line-height: 1.6;">
                  Your location is getting stale and needs to be refreshed.
                </p>
              `}

              <p style="margin: 0 0 30px 0; color: #475569; font-size: 16px; line-height: 1.6;">
                To continue sharing your location with your group, please open Tripzi and make sure the app stays in the foreground.
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                  <td align="center" style="border-radius: 8px; background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);">
                    <a href="${sessionUrl}" style="display: inline-block; padding: 16px 32px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 8px;">
                      Update My Location
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 30px 0 0 0; color: #64748b; font-size: 14px; line-height: 1.6;">
                <strong>💡 Tip:</strong> For continuous location sharing, keep the Tripzi app open and in the foreground. Closing the browser or switching tabs may pause location updates.
              </p>
            </td>
          </tr>

          <!-- iOS PWA Installation Instructions -->
          <tr>
            <td style="padding: 0 30px 40px 30px;">
              <div style="background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%); border-radius: 8px; padding: 20px; border-left: 4px solid #0ea5e9;">
                <p style="margin: 0 0 12px 0; color: #1e40af; font-size: 15px; font-weight: 600;">
                  📲 iPhone Users: Stop Getting These Emails!
                </p>
                <p style="margin: 0 0 12px 0; color: #475569; font-size: 14px; line-height: 1.6;">
                  Install Tripzi on your iPhone home screen to get instant push notifications instead of emails:
                </p>
                <ol style="margin: 0; padding-left: 20px; color: #475569; font-size: 14px; line-height: 1.8;">
                  <li>Open Tripzi in Safari</li>
                  <li>Tap the Share button (box with arrow)</li>
                  <li>Select "Add to Home Screen"</li>
                  <li>Open Tripzi from your home screen (not Safari)</li>
                </ol>
                <p style="margin: 12px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                  Once installed, you'll receive real-time notifications on your lock screen instead of emails!
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0 0 10px 0; color: #64748b; font-size: 14px;">
                You received this email because you're sharing your location in a Tripzi session.
              </p>
              <p style="margin: 0; color: #94a3b8; font-size: 12px;">
                © ${new Date().getFullYear()} Tripzi. Your AI Travel Companion.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const { data, error } = await client.emails.send({
      from: `${RACHEL_NAME} <${fromEmail}>`,
      to: email,
      subject,
      html,
      replyTo: fromEmail
    });

    if (error) {
      console.error(`[StalenessMonitor] Resend email error:`, error);
      return false;
    }

    console.log(`[StalenessMonitor] Sent ${urgency} email to ${email} (${data?.id})`);
    return true;
  } catch (error: any) {
    console.error(`[StalenessMonitor] Failed to send email to ${email}:`, error);
    return false;
  }
}
