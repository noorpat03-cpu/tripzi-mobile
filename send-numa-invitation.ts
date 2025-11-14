import { Resend } from 'resend';

const RACHEL_EMAIL = 'rachel@tripzi.app';
const RACHEL_NAME = 'Rachel from Tripzi';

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

  const connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key
  };
}

async function sendTripInvitation() {
  const { apiKey } = await getCredentials();
  const client = new Resend(apiKey);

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
        <p>Noor Patel wants to share their trip with you</p>
      </div>
      <div class="content">
        <h2>Hi Numa! 👋</h2>
        <p><strong>Noor Patel</strong> has invited you to collaborate and edit their trip: <strong>Numa's trip back home to San Francisco</strong></p>
        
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
          <a href="https://tripzi.app/profile" class="cta-button">Sign In to View Your Trip →</a>
        </p>

        <h3>Getting Started with Tripzi</h3>
        <ol>
          <li><strong>Click the button above</strong> to sign in to Tripzi</li>
          <li><strong>Sign in with Google</strong> using your invited email (numa.patel786@gmail.com)</li>
          <li><strong>Accept the trip invitation</strong> and you'll see Noor's shared trip</li>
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
      from: `${RACHEL_NAME} <${RACHEL_EMAIL}>`,
      to: 'numa.patel786@gmail.com',
      subject: `✈️ Noor Patel invited you to Numa's trip back home to San Francisco - Meet Rachel!`,
      html,
      replyTo: RACHEL_EMAIL
    });

    if (error) {
      console.error('❌ Resend error:', error);
      return false;
    }

    console.log(`✅ Trip invitation sent to numa.patel786@gmail.com:`, data?.id);
    return true;
  } catch (error: any) {
    console.error('❌ Error sending invitation:', error);
    return false;
  }
}

sendTripInvitation()
  .then(() => {
    console.log('✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Failed:', error);
    process.exit(1);
  });
