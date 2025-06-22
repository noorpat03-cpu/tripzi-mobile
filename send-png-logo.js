import sgMail from '@sendgrid/mail';
import fs from 'fs';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;

if (!SENDGRID_API_KEY) {
  console.error('SendGrid API key not found');
  process.exit(1);
}

sgMail.setApiKey(SENDGRID_API_KEY);

// Read the PNG file and convert to base64
const pngBuffer = fs.readFileSync('purvice-instagram-logo-256.png');
const pngBase64 = pngBuffer.toString('base64');

const instagramPngEmail = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px; }
    .logo-display { text-align: center; margin: 30px 0; padding: 30px; background: #f8f9fa; border-radius: 8px; }
    .download-info { background: #e3f2fd; padding: 15px; border-radius: 6px; margin: 20px 0; }
    .specs { background: white; padding: 15px; border: 1px solid #ddd; border-radius: 6px; margin: 15px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Purvice Instagram Logo - PNG Format</h1>
    <p>256x256 PNG - Perfect for Instagram profile</p>
  </div>

  <div class="logo-display">
    <h3>Your Instagram Logo (256x256 PNG)</h3>
    <img src="data:image/png;base64,${pngBase64}" width="256" height="256" alt="Purvice Instagram Logo" style="border: 1px solid #ddd; border-radius: 8px;"/>
    <p style="margin-top: 15px; color: #666; font-size: 14px;">See attachment for downloadable PNG file</p>
  </div>

  <div class="specs">
    <h3>Logo Specifications</h3>
    <ul>
      <li><strong>Size:</strong> 256x256 pixels</li>
      <li><strong>Format:</strong> PNG (universal compatibility)</li>
      <li><strong>Colors:</strong> Red (#dc2626), White, Gold accent (#fbbf24)</li>
      <li><strong>Design:</strong> Professional globe compass with north indicator</li>
      <li><strong>Background:</strong> White</li>
      <li><strong>File Size:</strong> Optimized for web and mobile use</li>
    </ul>
  </div>

  <div class="download-info">
    <h3>Instagram Usage Instructions</h3>
    <ol>
      <li>Download the attached PNG file</li>
      <li>Open Instagram app or website</li>
      <li>Go to your profile settings</li>
      <li>Upload the PNG file as your profile picture</li>
      <li>Instagram will automatically crop to circular format</li>
      <li>The compass design will remain clearly visible</li>
    </ol>
  </div>

  <div class="specs">
    <h3>Platform Compatibility</h3>
    <p>This PNG format works perfectly on:</p>
    <ul>
      <li><strong>Instagram:</strong> Profile pictures and posts</li>
      <li><strong>TikTok:</strong> Profile pictures</li>
      <li><strong>Twitter:</strong> Profile images</li>
      <li><strong>Facebook:</strong> Page and profile pictures</li>
      <li><strong>YouTube:</strong> Channel icons</li>
      <li><strong>LinkedIn:</strong> Business profiles</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>High-quality PNG logo attached and ready for Instagram</strong><br>
    Universal format compatible with all social media platforms<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
`;

const msg = {
  to: 'Numa.patel786@gmail.com',
  cc: ['purvicetravel@gmail.com'],
  from: 'support@purvice.com',
  subject: 'Purvice Instagram Logo - PNG Format (256x256)',
  html: instagramPngEmail,
  attachments: [
    {
      content: pngBase64,
      filename: 'purvice-instagram-logo-256.png',
      type: 'image/png',
      disposition: 'attachment'
    }
  ]
};

try {
  await sgMail.send(msg);
  console.log('PNG Instagram logo email sent successfully with attachment');
} catch (error) {
  console.error('SendGrid send error:', error);
  if (error.response) {
    console.error('Response body:', error.response.body);
  }
}