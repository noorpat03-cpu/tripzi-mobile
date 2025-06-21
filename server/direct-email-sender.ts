import sgMail from '@sendgrid/mail';

export async function sendDirectEmail(to: string, subject: string, htmlContent: string, ccEmail?: string): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    console.error('SendGrid API key not found');
    return false;
  }

  sgMail.setApiKey(process.env.SENDGRID_API_KEY);

  const msg = {
    to: to,
    cc: ccEmail ? [ccEmail] : undefined,
    from: 'support@purvice.com',
    subject: subject,
    html: htmlContent,
  };

  try {
    await sgMail.send(msg);
    console.log(`Email sent successfully to ${to}${ccEmail ? ` (CC: ${ccEmail})` : ''}`);
    return true;
  } catch (error) {
    console.error('SendGrid send error:', error);
    return false;
  }
}