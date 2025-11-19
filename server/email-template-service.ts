/**
 * Email Template Service for Tripzi
 * Beautiful, marketing-focused email templates for journey invitations and itineraries
 */

interface JourneyInviteEmailParams {
  recipientEmail: string;
  inviterName: string;
  journeyName: string;
  shareUrl: string;
  shareType: 'fork_copy' | 'collaborative_edit';
  segmentCount: number;
  bookingCount: number;
}

interface ItineraryBooking {
  type: 'flight' | 'hotel' | 'activity' | 'other';
  title: string;
  date: string;
  time?: string;
  location?: string;
  confirmationNumber?: string;
  details?: string;
}

interface ItineraryEmailParams {
  recipientEmail: string;
  recipientName: string;
  journeyName: string;
  startDate: string;
  endDate: string;
  cities: string[];
  bookings: ItineraryBooking[];
  totalDays: number;
  includeRachelTips?: boolean;
}

export class EmailTemplateService {
  /**
   * Generate a beautiful HTML email for journey invitations
   */
  generateJourneyInviteEmail(params: JourneyInviteEmailParams): { subject: string; html: string } {
    const { recipientEmail, inviterName, journeyName, shareUrl, shareType, segmentCount, bookingCount } = params;
    
    const isFork = shareType === 'fork_copy';
    const actionText = isFork ? 'shared their trip template with you' : 'invited you to collaborate on their trip';
    const ctaText = isFork ? 'Get Your Copy' : 'Join the Trip';
    const descriptionText = isFork 
      ? 'Get a personal copy of this amazing itinerary and customize it to your heart\'s content!' 
      : 'Join the planning process and help create the perfect trip together!';

    const subject = `${inviterName} ${isFork ? 'shared' : 'invited you to'} "${journeyName}" on Tripzi`;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #0f0f0f;
      color: #ffffff;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%);
    }
    .header {
      text-align: center;
      padding: 40px 20px 20px;
      background: linear-gradient(135deg, #e50914 0%, #b20710 100%);
      position: relative;
      overflow: hidden;
    }
    .header::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: url('data:image/svg+xml,<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)" /></svg>');
      opacity: 0.3;
    }
    .logo {
      font-size: 42px;
      font-weight: 900;
      color: #ffffff;
      margin: 0;
      letter-spacing: -1px;
      text-shadow: 0 2px 10px rgba(0,0,0,0.3);
      position: relative;
      z-index: 1;
    }
    .logo-tagline {
      font-size: 14px;
      color: rgba(255,255,255,0.9);
      margin-top: 5px;
      font-weight: 500;
      letter-spacing: 2px;
      text-transform: uppercase;
      position: relative;
      z-index: 1;
    }
    .hero {
      padding: 40px 30px;
      text-align: center;
      background: #1a1a1a;
      border-bottom: 3px solid #e50914;
    }
    .hero-icon {
      font-size: 64px;
      margin-bottom: 20px;
    }
    .hero-title {
      font-size: 28px;
      font-weight: 700;
      margin: 0 0 15px;
      color: #ffffff;
      line-height: 1.3;
    }
    .hero-subtitle {
      font-size: 16px;
      color: #b3b3b3;
      margin: 0 0 10px;
      line-height: 1.5;
    }
    .journey-name {
      color: #e50914;
      font-weight: 700;
    }
    .content {
      padding: 30px;
      background: #0f0f0f;
    }
    .description {
      font-size: 16px;
      line-height: 1.6;
      color: #cccccc;
      margin: 0 0 30px;
      text-align: center;
    }
    .stats {
      display: table;
      width: 100%;
      margin: 30px 0;
      border-radius: 12px;
      overflow: hidden;
      background: #1a1a1a;
      border: 1px solid #333;
    }
    .stat {
      display: table-cell;
      padding: 20px;
      text-align: center;
      border-right: 1px solid #333;
    }
    .stat:last-child {
      border-right: none;
    }
    .stat-value {
      font-size: 32px;
      font-weight: 800;
      color: #e50914;
      margin: 0 0 5px;
    }
    .stat-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #808080;
      font-weight: 600;
    }
    .cta-container {
      text-align: center;
      margin: 40px 0;
    }
    .cta-button {
      display: inline-block;
      padding: 18px 50px;
      background: linear-gradient(135deg, #e50914 0%, #b20710 100%);
      color: #ffffff !important;
      text-decoration: none;
      border-radius: 50px;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.5px;
      box-shadow: 0 6px 20px rgba(229, 9, 20, 0.4);
      transition: all 0.3s ease;
      border: 2px solid transparent;
    }
    .cta-button:hover {
      box-shadow: 0 8px 25px rgba(229, 9, 20, 0.6);
      transform: translateY(-2px);
    }
    .features {
      margin: 40px 0;
      padding: 0;
      list-style: none;
    }
    .feature {
      padding: 15px 20px;
      margin: 10px 0;
      background: #1a1a1a;
      border-left: 4px solid #e50914;
      border-radius: 8px;
      display: flex;
      align-items: center;
      gap: 15px;
    }
    .feature-icon {
      font-size: 24px;
      flex-shrink: 0;
    }
    .feature-text {
      font-size: 15px;
      color: #cccccc;
      margin: 0;
      line-height: 1.5;
    }
    .footer {
      padding: 30px;
      text-align: center;
      background: #0a0a0a;
      border-top: 1px solid #222;
    }
    .footer-text {
      font-size: 13px;
      color: #666;
      margin: 5px 0;
      line-height: 1.6;
    }
    .footer-link {
      color: #e50914;
      text-decoration: none;
    }
    .footer-link:hover {
      text-decoration: underline;
    }
    .divider {
      height: 1px;
      background: linear-gradient(90deg, transparent 0%, #333 50%, transparent 100%);
      margin: 30px 0;
    }
    .badge {
      display: inline-block;
      padding: 6px 14px;
      background: rgba(229, 9, 20, 0.2);
      color: #e50914;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-top: 10px;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <h1 class="logo">Tripzi</h1>
      <p class="logo-tagline">Your AI Travel Companion</p>
    </div>

    <!-- Hero Section -->
    <div class="hero">
      <div class="hero-icon">${isFork ? '🗺️' : '🤝'}</div>
      <h2 class="hero-title">
        ${inviterName} ${actionText}
      </h2>
      <p class="hero-subtitle">
        <span class="journey-name">"${journeyName}"</span>
      </p>
      <span class="badge">${isFork ? 'Trip Template' : 'Collaborative Trip'}</span>
    </div>

    <!-- Content -->
    <div class="content">
      <p class="description">
        ${descriptionText}
      </p>

      <!-- Trip Stats -->
      <div class="stats">
        <div class="stat">
          <div class="stat-value">${segmentCount}</div>
          <div class="stat-label">${segmentCount === 1 ? 'City' : 'Cities'}</div>
        </div>
        <div class="stat">
          <div class="stat-value">${bookingCount}</div>
          <div class="stat-label">${bookingCount === 1 ? 'Booking' : 'Bookings'}</div>
        </div>
        <div class="stat">
          <div class="stat-value">✨</div>
          <div class="stat-label">AI-Powered</div>
        </div>
      </div>

      <!-- Features -->
      <ul class="features">
        ${isFork ? `
        <li class="feature">
          <span class="feature-icon">📋</span>
          <p class="feature-text"><strong>Your Personal Copy:</strong> Get a complete copy to customize as you wish</p>
        </li>
        <li class="feature">
          <span class="feature-icon">✏️</span>
          <p class="feature-text"><strong>Full Control:</strong> Modify dates, add bookings, or remove items</p>
        </li>
        <li class="feature">
          <span class="feature-icon">🤖</span>
          <p class="feature-text"><strong>Rachel AI:</strong> Get personalized recommendations and travel tips</p>
        </li>
        ` : `
        <li class="feature">
          <span class="feature-icon">🤝</span>
          <p class="feature-text"><strong>Collaborate Together:</strong> Edit the trip together in real-time</p>
        </li>
        <li class="feature">
          <span class="feature-icon">🔄</span>
          <p class="feature-text"><strong>Stay in Sync:</strong> Changes are instantly visible to all members</p>
        </li>
        <li class="feature">
          <span class="feature-icon">🤖</span>
          <p class="feature-text"><strong>Group AI Assistant:</strong> Rachel helps the whole group plan together</p>
        </li>
        `}
        <li class="feature">
          <span class="feature-icon">🔍</span>
          <p class="feature-text"><strong>Smart Booking:</strong> Find flights, hotels, cars & activities with affiliate deals</p>
        </li>
      </ul>

      <div class="divider"></div>

      <!-- Call to Action -->
      <div class="cta-container">
        <a href="${shareUrl}" class="cta-button">${ctaText}</a>
      </div>

      <p class="description" style="font-size: 14px; color: #999; margin-top: 30px;">
        ${isFork ? 
          'Click the button above to create your Tripzi account and save this amazing itinerary to your profile!' : 
          'Click the button above to join Tripzi and start collaborating on this exciting journey!'}
      </p>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p class="footer-text">
        <strong>Tripzi</strong> - Your AI-Powered Travel Companion
      </p>
      <p class="footer-text">
        Plan smarter • Book better • Travel together
      </p>
      <p class="footer-text" style="margin-top: 20px;">
        This invitation was sent to ${recipientEmail} by ${inviterName}.
      </p>
      <p class="footer-text">
        © ${new Date().getFullYear()} Tripzi. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();

    return { subject, html };
  }

  /**
   * Generate a beautiful HTML email for trip itineraries sent by Rachel AI
   */
  generateItineraryEmail(params: ItineraryEmailParams): { subject: string; html: string } {
    const { recipientEmail, recipientName, journeyName, startDate, endDate, cities, bookings, totalDays, includeRachelTips = true } = params;
    
    const subject = `✈️ Your ${journeyName} Itinerary from Rachel`;

    const bookingTypeIcons: Record<string, string> = {
      flight: '✈️',
      hotel: '🏨',
      activity: '🎯',
      other: '📍'
    };

    const formatBookings = (bookingList: ItineraryBooking[]) => {
      return bookingList.map((booking, index) => `
        <div class="booking-card" style="background: #1a1a1a; border-left: 4px solid #2563eb; border-radius: 12px; padding: 20px; margin: 15px 0;">
          <div style="display: flex; align-items: flex-start; gap: 15px;">
            <div class="booking-icon" style="font-size: 32px; flex-shrink: 0;">
              ${bookingTypeIcons[booking.type] || '📍'}
            </div>
            <div style="flex: 1;">
              <h3 style="margin: 0 0 8px; font-size: 18px; font-weight: 700; color: #ffffff;">
                ${booking.title}
              </h3>
              <div style="font-size: 14px; color: #b3b3b3; margin-bottom: 6px;">
                📅 ${booking.date}${booking.time ? ` • ⏰ ${booking.time}` : ''}
              </div>
              ${booking.location ? `
                <div style="font-size: 14px; color: #06b6d4; margin-bottom: 6px;">
                  📍 ${booking.location}
                </div>
              ` : ''}
              ${booking.confirmationNumber ? `
                <div style="font-size: 13px; color: #808080; margin-top: 8px; font-family: monospace; background: #0f0f0f; padding: 8px 12px; border-radius: 6px; display: inline-block;">
                  Confirmation: <span style="color: #2563eb; font-weight: 600;">${booking.confirmationNumber}</span>
                </div>
              ` : ''}
              ${booking.details ? `
                <div style="font-size: 14px; color: #cccccc; margin-top: 10px; line-height: 1.5;">
                  ${booking.details}
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      `).join('');
    };

    // Email-compatible SVG illustration (plane taking off)
    const planeIllustration = `
      <svg width="200" height="140" viewBox="0 0 200 140" fill="none" xmlns="http://www.w3.org/2000/svg" style="display: block; margin: 0 auto;">
        <!-- Sky gradient background -->
        <defs>
          <linearGradient id="skyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style="stop-color:#2563eb;stop-opacity:0.3" />
            <stop offset="100%" style="stop-color:#06b6d4;stop-opacity:0.1" />
          </linearGradient>
          <linearGradient id="planeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#2563eb;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#06b6d4;stop-opacity:1" />
          </linearGradient>
        </defs>
        
        <!-- Sky background -->
        <rect x="0" y="0" width="200" height="140" fill="url(#skyGradient)" rx="12"/>
        
        <!-- Clouds -->
        <ellipse cx="40" cy="30" rx="20" ry="12" fill="#ffffff" opacity="0.3"/>
        <ellipse cx="55" cy="28" rx="18" ry="10" fill="#ffffff" opacity="0.3"/>
        <ellipse cx="150" cy="45" rx="22" ry="14" fill="#ffffff" opacity="0.2"/>
        <ellipse cx="165" cy="43" rx="20" ry="12" fill="#ffffff" opacity="0.2"/>
        
        <!-- Plane -->
        <g transform="translate(60, 70) rotate(-15)">
          <!-- Plane body -->
          <path d="M 0 10 L 50 10 L 55 5 L 50 0 L 0 0 Z" fill="url(#planeGradient)"/>
          <!-- Wing -->
          <path d="M 15 10 L 10 20 L 25 20 L 30 10 Z" fill="url(#planeGradient)" opacity="0.8"/>
          <!-- Tail -->
          <path d="M 0 10 L -5 15 L 0 15 Z" fill="url(#planeGradient)"/>
          <!-- Window -->
          <circle cx="35" cy="5" r="2" fill="#ffffff" opacity="0.8"/>
        </g>
        
        <!-- Motion lines -->
        <line x1="30" y1="75" x2="50" y2="75" stroke="#06b6d4" stroke-width="2" opacity="0.5"/>
        <line x1="25" y1="85" x2="48" y2="85" stroke="#2563eb" stroke-width="2" opacity="0.4"/>
        <line x1="32" y1="95" x2="55" y2="95" stroke="#06b6d4" stroke-width="2" opacity="0.3"/>
      </svg>
    `;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #0f0f0f; color: #ffffff;">
  <div class="container" style="max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%);">
    
    <!-- Header with gradient -->
    <div class="header" style="text-align: center; padding: 40px 20px 30px; background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); position: relative; overflow: hidden;">
      <h1 style="font-size: 42px; font-weight: 900; color: #ffffff; margin: 0; letter-spacing: -1px; text-shadow: 0 2px 10px rgba(0,0,0,0.3);">
        Tripzi
      </h1>
      <p style="font-size: 14px; color: rgba(255,255,255,0.95); margin-top: 8px; font-weight: 500; letter-spacing: 1px;">
        🤖 POWERED BY RACHEL AI
      </p>
    </div>

    <!-- Hero Section with Illustration -->
    <div style="padding: 40px 30px; text-align: center; background: #1a1a1a; border-bottom: 3px solid #2563eb;">
      ${planeIllustration}
      <h2 style="font-size: 28px; font-weight: 700; margin: 25px 0 10px; color: #ffffff; line-height: 1.3;">
        Your ${journeyName} Itinerary
      </h2>
      <p style="font-size: 16px; color: #b3b3b3; margin: 10px 0;">
        Hi ${recipientName}, Rachel here! ✨ Your trip details are ready.
      </p>
    </div>

    <!-- Trip Summary -->
    <div style="padding: 30px; background: #0f0f0f;">
      <div style="background: linear-gradient(135deg, rgba(37, 99, 235, 0.15) 0%, rgba(6, 182, 212, 0.15) 100%); border: 2px solid #2563eb; border-radius: 16px; padding: 25px; margin-bottom: 30px;">
        <h3 style="margin: 0 0 20px; font-size: 20px; color: #ffffff; font-weight: 700; text-align: center;">
          📊 Trip Overview
        </h3>
        <div style="display: table; width: 100%; border-radius: 12px; overflow: hidden;">
          <div style="display: table-cell; padding: 15px; text-align: center; border-right: 1px solid rgba(255,255,255,0.1);">
            <div style="font-size: 28px; font-weight: 800; color: #06b6d4; margin: 0 0 5px;">${totalDays}</div>
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #808080; font-weight: 600;">${totalDays === 1 ? 'Day' : 'Days'}</div>
          </div>
          <div style="display: table-cell; padding: 15px; text-align: center; border-right: 1px solid rgba(255,255,255,0.1);">
            <div style="font-size: 28px; font-weight: 800; color: #2563eb; margin: 0 0 5px;">${cities.length}</div>
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #808080; font-weight: 600;">${cities.length === 1 ? 'City' : 'Cities'}</div>
          </div>
          <div style="display: table-cell; padding: 15px; text-align: center;">
            <div style="font-size: 28px; font-weight: 800; color: #06b6d4; margin: 0 0 5px;">${bookings.length}</div>
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #808080; font-weight: 600;">Bookings</div>
          </div>
        </div>
        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.1); text-align: center;">
          <div style="font-size: 14px; color: #b3b3b3; margin-bottom: 5px;">
            📅 <strong style="color: #ffffff;">${startDate}</strong> → <strong style="color: #ffffff;">${endDate}</strong>
          </div>
          <div style="font-size: 14px; color: #06b6d4; margin-top: 8px;">
            🌍 ${cities.join(' → ')}
          </div>
        </div>
      </div>

      <!-- Bookings List -->
      <h3 style="margin: 30px 0 20px; font-size: 22px; color: #ffffff; font-weight: 700;">
        📋 Your Bookings
      </h3>
      ${formatBookings(bookings)}

      ${includeRachelTips ? `
      <!-- Rachel's Tips Section -->
      <div style="margin: 40px 0; padding: 25px; background: linear-gradient(135deg, rgba(147, 51, 234, 0.15) 0%, rgba(59, 130, 246, 0.15) 100%); border: 2px solid #9333ea; border-radius: 16px;">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 15px;">
          <span style="font-size: 32px;">🤖</span>
          <h3 style="margin: 0; font-size: 20px; color: #ffffff; font-weight: 700;">
            Rachel's Travel Tips
          </h3>
        </div>
        <ul style="margin: 15px 0; padding-left: 20px; color: #cccccc; font-size: 15px; line-height: 1.8;">
          <li>Download your boarding passes 24 hours before departure ✈️</li>
          <li>Check weather forecasts and pack accordingly 🌤️</li>
          <li>Save offline maps for each destination 🗺️</li>
          <li>Keep important documents in Tripzi's secure vault 🔐</li>
          <li>Enable location sharing so your group stays connected 📍</li>
        </ul>
      </div>
      ` : ''}

      <!-- CTA Button -->
      <div style="text-align: center; margin: 40px 0;">
        <a href="${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : 'https://tripzi.app'}/trips" style="display: inline-block; padding: 18px 45px; background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%); color: #ffffff; text-decoration: none; border-radius: 50px; font-size: 18px; font-weight: 700; letter-spacing: 0.5px; box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);">
          📱 View in Tripzi App
        </a>
      </div>

      <p style="font-size: 14px; color: #999; margin-top: 30px; text-align: center; line-height: 1.6;">
        💡 <strong>Pro Tip:</strong> Reply to this email to chat with Rachel directly! I'm here to help with any questions about your trip.
      </p>
    </div>

    <!-- Footer -->
    <div style="padding: 30px; text-align: center; background: #0a0a0a; border-top: 1px solid #222;">
      <p style="font-size: 13px; color: #666; margin: 5px 0; line-height: 1.6;">
        <strong>Tripzi</strong> - Your AI-Powered Travel Companion
      </p>
      <p style="font-size: 13px; color: #666; margin: 5px 0; line-height: 1.6;">
        Plan smarter • Book better • Travel together
      </p>
      <p style="font-size: 13px; color: #666; margin-top: 20px; line-height: 1.6;">
        This itinerary was sent to ${recipientEmail} by Rachel AI.
      </p>
      <p style="font-size: 13px; color: #666; margin: 5px 0; line-height: 1.6;">
        © ${new Date().getFullYear()} Tripzi. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();

    return { subject, html };
  }
}

export const emailTemplateService = new EmailTemplateService();
