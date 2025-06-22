import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;

if (!SENDGRID_API_KEY) {
  console.error('SendGrid API key not found');
  process.exit(1);
}

sgMail.setApiKey(SENDGRID_API_KEY);

const logoEmailContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; }
    .header { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px; }
    .section { margin: 20px 0; padding: 15px; border-left: 4px solid #dc2626; background: #f8f9fa; }
    .logo-item { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .usage-guide { background: #e3f2fd; padding: 12px; border-radius: 6px; margin: 10px 0; }
    .download-section { text-align: center; padding: 20px; background: #f0f8ff; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Purvice Logo Package - High Quality</h1>
    <p>Professional brand assets for marketing campaigns</p>
    <p>Ready for all social media platforms and marketing materials</p>
  </div>

  <div class="section">
    <h2>Logo Package Contents</h2>
    <div class="logo-item">
      <h3>Primary Logo (Globe Compass Design)</h3>
      <p><strong>Available Formats:</strong> SVG (vector), PNG (high-resolution)</p>
      <p><strong>Color Scheme:</strong> Red (#dc2626), White, Gold accent (#fbbf24)</p>
      <p><strong>Design:</strong> Professional compass with globe elements, north indicator</p>
    </div>
    
    <div class="logo-item">
      <h3>Available Sizes</h3>
      <ul>
        <li><strong>1024×1024 PNG:</strong> Print materials, high-resolution displays</li>
        <li><strong>512×512 PNG:</strong> Website headers, app store icons</li>
        <li><strong>256×256 PNG:</strong> Social media profiles, web thumbnails</li>
        <li><strong>128×128 PNG:</strong> Small web elements, email signatures</li>
        <li><strong>64×64 PNG:</strong> Favicons, mobile app icons</li>
        <li><strong>SVG Vector:</strong> Infinite scalability for any size needed</li>
      </ul>
    </div>
  </div>

  <div class="section">
    <h2>Platform-Specific Usage Guide</h2>
    
    <div class="usage-guide">
      <h4>TikTok Profile:</h4>
      <p>Use 256×256 PNG - Perfect for profile picture with clear visibility at small sizes</p>
    </div>
    
    <div class="usage-guide">
      <h4>Instagram Profile:</h4>
      <p>Use 256×256 PNG - Optimal for Instagram's circular profile crop</p>
    </div>
    
    <div class="usage-guide">
      <h4>Twitter/X Profile:</h4>
      <p>Use 512×512 PNG - High quality for Twitter's profile image requirements</p>
    </div>
    
    <div class="usage-guide">
      <h4>YouTube Channel:</h4>
      <p>Use 512×512 PNG for channel icon, 1024×1024 PNG for banner elements</p>
    </div>
    
    <div class="usage-guide">
      <h4>Reddit Profile:</h4>
      <p>Use 256×256 PNG - Perfect for Reddit's profile image format</p>
    </div>
    
    <div class="usage-guide">
      <h4>Website/Blog Headers:</h4>
      <p>Use SVG for infinite scalability, or 512×512 PNG for fixed layouts</p>
    </div>
  </div>

  <div class="section">
    <h2>Brand Guidelines</h2>
    <div class="logo-item">
      <h3>Color Specifications</h3>
      <ul>
        <li><strong>Primary Red:</strong> #dc2626 (RGB: 220, 38, 38)</li>
        <li><strong>Gold Accent:</strong> #fbbf24 (RGB: 251, 191, 36)</li>
        <li><strong>White:</strong> #ffffff</li>
      </ul>
    </div>
    
    <div class="logo-item">
      <h3>Usage Rules</h3>
      <ul>
        <li>Maintain minimum 20px clear space around logo</li>
        <li>Do not distort or stretch the logo</li>
        <li>Use on light backgrounds for best visibility</li>
        <li>Ensure compass points remain clearly visible</li>
      </ul>
    </div>
  </div>

  <div class="download-section">
    <h2>Download Instructions</h2>
    <p><strong>Logo Generator Tool:</strong> <a href="https://purvice.com/create-logo-package.html" style="color: #dc2626; font-weight: bold;">Click here to download all logo sizes</a></p>
    <p>The tool allows you to download individual sizes or all formats at once with one click.</p>
    <p><strong>Files Included:</strong></p>
    <ul style="text-align: left; display: inline-block;">
      <li>purvice-logo.svg (vector format)</li>
      <li>purvice-logo-with-text.svg (logo + text)</li>
      <li>purvice-logo-1024.png (print quality)</li>
      <li>purvice-logo-512.png (web standard)</li>
      <li>purvice-logo-256.png (social media)</li>
      <li>purvice-logo-128.png (small web)</li>
      <li>purvice-logo-64.png (icons)</li>
    </ul>
  </div>

  <div class="section">
    <h2>Marketing Campaign Integration</h2>
    <p>These logo files are ready for immediate use in:</p>
    <ul>
      <li>Social media profile pictures and headers</li>
      <li>YouTube video thumbnails and channel art</li>
      <li>TikTok video overlays and profile images</li>
      <li>Instagram story highlights and posts</li>
      <li>Website headers and marketing materials</li>
      <li>Email signatures and newsletters</li>
      <li>Print materials and business cards</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>Professional logo package ready for viral marketing campaign</strong><br>
    All files optimized for maximum quality and platform compatibility<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
`;

const msg = {
  to: 'Numa.patel786@gmail.com',
  cc: ['purvicetravel@gmail.com'],
  from: 'support@purvice.com',
  subject: 'Purvice Logo Package - High Quality Files Ready for Marketing',
  html: logoEmailContent,
};

try {
  await sgMail.send(msg);
  console.log('Logo package email sent successfully to Numa.patel786@gmail.com with CC to purvicetravel@gmail.com');
} catch (error) {
  console.error('SendGrid send error:', error);
  if (error.response) {
    console.error('Response body:', error.response.body);
  }
}