import sgMail from '@sendgrid/mail';
import fs from 'fs';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;

if (!SENDGRID_API_KEY) {
  console.error('SendGrid API key not found');
  process.exit(1);
}

sgMail.setApiKey(SENDGRID_API_KEY);

// Read the SVG file and convert to base64
const svgContent = fs.readFileSync('purvice-instagram-logo-256.svg', 'utf8');
const svgBase64 = Buffer.from(svgContent).toString('base64');

const instagramLogoEmail = `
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
    <h1>Purvice Instagram Logo - 256x256</h1>
    <p>Perfect size for Instagram profile picture</p>
  </div>

  <div class="logo-display">
    <h3>Your Instagram Logo (256x256 SVG)</h3>
    <img src="data:image/svg+xml;base64,${svgBase64}" width="256" height="256" alt="Purvice Instagram Logo" style="border: 1px solid #ddd; border-radius: 8px;"/>
    <p style="margin-top: 15px; color: #666; font-size: 14px;">Right-click and "Save Image As" to download</p>
  </div>

  <div class="specs">
    <h3>Logo Specifications</h3>
    <ul>
      <li><strong>Size:</strong> 256x256 pixels (optimal for Instagram)</li>
      <li><strong>Format:</strong> SVG (scales perfectly to any size)</li>
      <li><strong>Colors:</strong> Red (#dc2626), White, Gold accent (#fbbf24)</li>
      <li><strong>Design:</strong> Professional globe compass with north indicator</li>
      <li><strong>Background:</strong> White (transparent in SVG)</li>
    </ul>
  </div>

  <div class="download-info">
    <h3>Instagram Usage Instructions</h3>
    <ol>
      <li>Right-click on the logo image above</li>
      <li>Select "Save Image As" or "Download Image"</li>
      <li>Save as "purvice-instagram-logo.svg"</li>
      <li>Upload to Instagram as your profile picture</li>
      <li>Instagram will automatically crop to circular format</li>
    </ol>
  </div>

  <div class="specs">
    <h3>Alternative Sizes Available</h3>
    <p>If you need different sizes for other platforms:</p>
    <ul>
      <li><strong>TikTok:</strong> Use same 256x256 size</li>
      <li><strong>Twitter:</strong> 512x512 recommended</li>
      <li><strong>YouTube:</strong> 512x512 for channel icon</li>
      <li><strong>Facebook:</strong> 256x256 works well</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>Ready for Instagram marketing campaign</strong><br>
    High-quality logo optimized for social media use<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
`;

const msg = {
  to: 'Numa.patel786@gmail.com',
  cc: ['purvicetravel@gmail.com'],
  from: 'support@purvice.com',
  subject: 'Purvice Instagram Logo - 256x256 Ready for Profile Picture',
  html: instagramLogoEmail,
  attachments: [
    {
      content: svgBase64,
      filename: 'purvice-instagram-logo-256.svg',
      type: 'image/svg+xml',
      disposition: 'attachment'
    }
  ]
};

try {
  await sgMail.send(msg);
  console.log('Instagram logo email sent successfully with attachment');
} catch (error) {
  console.error('SendGrid send error:', error);
  if (error.response) {
    console.error('Response body:', error.response.body);
  }
}