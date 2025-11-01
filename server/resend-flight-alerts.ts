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

async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail: fromEmail || 'onboarding@resend.dev'
  };
}

export async function sendFlightAlertEmail(
  recipientEmail: string,
  title: string,
  message: string,
  alertType: string,
  severity: 'info' | 'warning' | 'critical'
): Promise<boolean> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();

    // Choose alert emoji and color based on type and severity
    const alertConfig = getAlertConfig(alertType, severity);

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; background: white; }
    .header { background: ${alertConfig.color}; color: white; padding: 30px 20px; text-align: center; }
    .header-emoji { font-size: 48px; margin-bottom: 10px; }
    .header-title { font-size: 24px; font-weight: bold; margin: 0; }
    .content { padding: 30px 20px; }
    .alert-box { background: ${alertConfig.backgroundColor}; border-left: 4px solid ${alertConfig.color}; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; }
    .button { display: inline-block; background: #0EA5E9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 10px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-emoji">${alertConfig.emoji}</div>
      <h1 class="header-title">${title}</h1>
    </div>
    <div class="content">
      <div class="alert-box">
        <p style="margin: 0; font-size: 16px;">${message}</p>
      </div>
      <p>You can view full flight details and updates in your Tripzi dashboard.</p>
      <a href="https://tripzi.app" class="button">View in Tripzi →</a>
    </div>
    <div class="footer">
      <p><strong>Tripzi Flight Tracking</strong></p>
      <p>Real-time flight monitoring powered by AI</p>
      <p style="margin-top: 10px; color: #999;">This is an automated notification. Please do not reply to this email.</p>
    </div>
  </div>
</body>
</html>
    `;

    const { data, error } = await client.emails.send({
      from: fromEmail,
      to: recipientEmail,
      subject: title,
      html,
      text: `${title}\n\n${message}\n\nView in Tripzi: https://tripzi.app`
    });

    if (error) {
      console.error('❌ Resend flight alert error:', error);
      return false;
    }

    return true;
  } catch (error: any) {
    console.error('❌ Error sending flight alert email:', error.message);
    return false;
  }
}

function getAlertConfig(alertType: string, severity: 'info' | 'warning' | 'critical') {
  const configs: Record<string, any> = {
    delay: {
      emoji: '⏱️',
      color: severity === 'critical' ? '#DC2626' : '#F59E0B',
      backgroundColor: severity === 'critical' ? '#FEE2E2' : '#FEF3C7'
    },
    emergency: {
      emoji: '🚨',
      color: '#DC2626',
      backgroundColor: '#FEE2E2'
    },
    cancellation: {
      emoji: '❌',
      color: '#DC2626',
      backgroundColor: '#FEE2E2'
    },
    gate_change: {
      emoji: '🚪',
      color: '#0EA5E9',
      backgroundColor: '#E0F2FE'
    },
    boarding: {
      emoji: '✈️',
      color: '#22C55E',
      backgroundColor: '#DCFCE7'
    },
    departed: {
      emoji: '🛫',
      color: '#0EA5E9',
      backgroundColor: '#E0F2FE'
    },
    landed: {
      emoji: '🛬',
      color: '#22C55E',
      backgroundColor: '#DCFCE7'
    },
    check_in_reminder: {
      emoji: '📱',
      color: '#8B5CF6',
      backgroundColor: '#F3E8FF'
    }
  };

  return configs[alertType] || {
    emoji: '✈️',
    color: '#0EA5E9',
    backgroundColor: '#E0F2FE'
  };
}
