import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;

if (!SENDGRID_API_KEY) {
  console.error('SendGrid API key not found');
  process.exit(1);
}

sgMail.setApiKey(SENDGRID_API_KEY);

// Create a high-quality logo as SVG embedded in email
const logoSvg = `<svg width="256" height="256" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- White background circle for visibility -->
  <circle cx="20" cy="20" r="19" fill="white" stroke="#e5e7eb" stroke-width="0.5"/>
  
  <!-- Main red circle background -->
  <circle cx="20" cy="20" r="18" fill="#dc2626"/>
  
  <!-- Compass rings -->
  <circle cx="20" cy="20" r="15" stroke="white" stroke-width="0.5" fill="none" opacity="0.4"/>
  <circle cx="20" cy="20" r="12" stroke="white" stroke-width="0.3" fill="none" opacity="0.3"/>
  
  <!-- North arrow (white) -->
  <path d="M20 4 L23 16 L20 13 L17 16 Z" fill="white" stroke="rgba(220,38,38,0.3)" stroke-width="0.2"/>
  
  <!-- South arrow (gold) -->
  <path d="M20 36 L17 24 L20 27 L23 24 Z" fill="#fbbf24" stroke="rgba(255,255,255,0.2)" stroke-width="0.2"/>
  
  <!-- East arrow -->
  <path d="M36 20 L24 17 L27 20 L24 23 Z" fill="rgba(255, 255, 255, 0.8)"/>
  
  <!-- West arrow -->
  <path d="M4 20 L16 23 L13 20 L16 17 Z" fill="rgba(255, 255, 255, 0.8)"/>
  
  <!-- Diagonal compass lines -->
  <path d="M30.5 9.5 L19 18 L21 21 L32.5 11.5 Z" fill="rgba(255, 255, 255, 0.6)"/>
  <path d="M9.5 30.5 L21 19 L19 21 L7.5 32.5 Z" fill="rgba(255, 255, 255, 0.6)"/>
  
  <!-- Center compass point -->
  <circle cx="20" cy="20" r="3" fill="white" stroke="#dc2626" stroke-width="0.3"/>
  <circle cx="20" cy="20" r="1.5" fill="#dc2626"/>
  
  <!-- North indicator -->
  <text x="20" y="2.5" text-anchor="middle" fill="white" font-size="3" font-weight="bold" stroke="#dc2626" stroke-width="0.1">N</text>
</svg>`;

const directLogoEmail = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background: #f8f9fa; }
    .container { background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #dc2626, #b91c1c); color: white; padding: 25px; text-align: center; border-radius: 8px; margin-bottom: 30px; }
    .logo-display { text-align: center; margin: 30px 0; padding: 40px; background: #f8f9fa; border-radius: 12px; border: 2px solid #e5e7eb; }
    .logo-container { display: inline-block; padding: 20px; background: white; border-radius: 50%; box-shadow: 0 8px 16px rgba(0,0,0,0.1); }
    .download-info { background: linear-gradient(135deg, #e3f2fd, #bbdefb); padding: 20px; border-radius: 8px; margin: 20px 0; }
    .specs { background: white; padding: 20px; border: 2px solid #dc2626; border-radius: 8px; margin: 15px 0; }
    .feature { display: flex; align-items: center; margin: 10px 0; }
    .feature-icon { width: 20px; height: 20px; background: #dc2626; border-radius: 50%; margin-right: 10px; flex-shrink: 0; }
    .cta-button { background: #dc2626; color: white; padding: 15px 30px; border-radius: 8px; text-decoration: none; display: inline-block; font-weight: bold; margin: 10px 5px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎨 Purvice Instagram Logo</h1>
      <p>High-Quality Professional Brand Asset</p>
      <p style="margin: 0; opacity: 0.9;">Perfect for Instagram Profile Pictures</p>
    </div>

    <div class="logo-display">
      <h2 style="margin-top: 0; color: #dc2626;">Your Purvice Logo</h2>
      <div class="logo-container">
        ${logoSvg}
      </div>
      <p style="margin-bottom: 0; color: #666; font-size: 14px; margin-top: 20px;">
        <strong>Right-click and "Save Image As" to download</strong>
      </p>
    </div>

    <div class="specs">
      <h3 style="color: #dc2626; margin-top: 0;">🎯 Perfect for Instagram</h3>
      <div class="feature">
        <div class="feature-icon"></div>
        <span><strong>Size:</strong> 256×256 pixels (Instagram optimal)</span>
      </div>
      <div class="feature">
        <div class="feature-icon"></div>
        <span><strong>Format:</strong> High-quality SVG (scales perfectly)</span>
      </div>
      <div class="feature">
        <div class="feature-icon"></div>
        <span><strong>Design:</strong> Professional globe compass</span>
      </div>
      <div class="feature">
        <div class="feature-icon"></div>
        <span><strong>Colors:</strong> Red (#dc2626), White, Gold accent</span>
      </div>
      <div class="feature">
        <div class="feature-icon"></div>
        <span><strong>Background:</strong> Clean white background</span>
      </div>
    </div>

    <div class="download-info">
      <h3 style="margin-top: 0;">📱 Instagram Setup Instructions</h3>
      <ol style="margin: 0; padding-left: 20px;">
        <li><strong>Save the logo:</strong> Right-click on the logo above and select "Save Image As"</li>
        <li><strong>Open Instagram:</strong> Go to your Instagram profile</li>
        <li><strong>Upload logo:</strong> Tap "Edit Profile" → "Change Profile Photo"</li>
        <li><strong>Select file:</strong> Choose the saved Purvice logo</li>
        <li><strong>Position:</strong> Center the compass design in the circle</li>
        <li><strong>Confirm:</strong> Save your new professional profile picture</li>
      </ol>
    </div>

    <div class="specs">
      <h3 style="color: #dc2626; margin-top: 0;">🌐 Universal Compatibility</h3>
      <p style="margin: 0;">This logo works perfectly on all social media platforms:</p>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 15px;">
        <div class="feature">
          <div class="feature-icon"></div>
          <span>Instagram profiles</span>
        </div>
        <div class="feature">
          <div class="feature-icon"></div>
          <span>TikTok profiles</span>
        </div>
        <div class="feature">
          <div class="feature-icon"></div>
          <span>Twitter headers</span>
        </div>
        <div class="feature">
          <div class="feature-icon"></div>
          <span>YouTube channels</span>
        </div>
        <div class="feature">
          <div class="feature-icon"></div>
          <span>Facebook pages</span>
        </div>
        <div class="feature">
          <div class="feature-icon"></div>
          <span>LinkedIn profiles</span>
        </div>
      </div>
    </div>

    <div style="text-align: center; background: linear-gradient(135deg, #f0f9ff, #e0f2fe); padding: 25px; border-radius: 8px; margin-top: 30px;">
      <h3 style="color: #dc2626; margin-top: 0;">🚀 Ready for Marketing Campaign</h3>
      <p style="margin-bottom: 20px;">Professional logo optimized for viral social media growth</p>
      <div style="margin: 20px 0;">
        <span style="background: #dc2626; color: white; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold;">
          ✓ Instagram Ready
        </span>
        <span style="background: #16a34a; color: white; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; margin-left: 10px;">
          ✓ High Quality
        </span>
      </div>
      <p style="color: #666; margin: 0; font-size: 14px;">
        Questions? Reply to this email anytime.
      </p>
    </div>
  </div>
</body>
</html>
`;

const msg = {
  to: 'Numa.patel786@gmail.com',
  cc: ['purvicetravel@gmail.com'],
  from: 'support@purvice.com',
  subject: '🎨 Purvice Instagram Logo - Ready to Download',
  html: directLogoEmail
};

try {
  await sgMail.send(msg);
  console.log('Direct logo email sent successfully with embedded SVG');
} catch (error) {
  console.error('SendGrid send error:', error);
  if (error.response) {
    console.error('Response body:', error.response.body);
  }
}