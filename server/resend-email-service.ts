import { Resend } from 'resend';

let connectionSettings: any;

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

  connectionSettings = await fetch(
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
    apiKey: connectionSettings.settings.api_key, 
    fromEmail: connectionSettings.settings.from_email
  };
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  if (!fromEmail) {
    throw new Error('Resend from_email not configured. Please set up the Resend integration properly.');
  }
  
  return {
    client: new Resend(apiKey),
    fromEmail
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
      from: fromEmail,
      to: recipientEmail,
      subject: subject,
      html: emailContent,
      text: content, // Plain text fallback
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

// Send import confirmation email
export async function sendImportConfirmation(
  toEmail: string, 
  tripsCreated: number, 
  bookingsCreated: number,
  duplicatesSkipped: number = 0
): Promise<boolean> {
  const { client, fromEmail } = await getUncachableResendClient();
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; }
        .header { background: linear-gradient(135deg, #0EA5E9 0%, #22C55E 100%); color: white; padding: 30px 20px; text-align: center; }
        .content { padding: 30px 20px; max-width: 600px; margin: 0 auto; }
        .summary { background: #F0F9FF; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🎉 Import Successful!</h1>
      </div>
      <div class="content">
        <p>Your TripIt data has been successfully imported to Tripzi.</p>
        <div class="summary">
          <p style="margin: 0 0 10px 0;"><strong>Import Summary:</strong></p>
          <ul style="margin: 0;">
            <li>${tripsCreated} trip${tripsCreated !== 1 ? 's' : ''} created</li>
            <li>${bookingsCreated} booking${bookingsCreated !== 1 ? 's' : ''} added</li>
            ${duplicatesSkipped > 0 ? `<li>${duplicatesSkipped} duplicate${duplicatesSkipped !== 1 ? 's' : ''} skipped</li>` : ''}
          </ul>
        </div>
        <p>You can now view and manage your trips at <a href="https://tripzi.app" style="color: #0EA5E9;">tripzi.app</a></p>
      </div>
      <div class="footer">
        <p>Happy travels! ✈️<br>The Tripzi Team</p>
      </div>
    </body>
    </html>
  `;

  try {
    const { data, error } = await client.emails.send({
      from: fromEmail,
      to: toEmail,
      subject: '✅ TripIt Import Complete - Tripzi',
      html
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
      from: fromEmail,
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
