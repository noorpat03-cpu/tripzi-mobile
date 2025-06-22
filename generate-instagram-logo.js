const { createCanvas } = require('canvas');
const fs = require('fs');

function generateInstagramLogo() {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  
  // Enable high-quality rendering
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  const scale = 256 / 40;
  ctx.scale(scale, scale);
  
  // White background
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 40, 40);
  
  // Main red circle
  ctx.beginPath();
  ctx.arc(20, 20, 18, 0, 2 * Math.PI);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  
  // Compass rings
  ctx.beginPath();
  ctx.arc(20, 20, 15, 0, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  
  ctx.beginPath();
  ctx.arc(20, 20, 12, 0, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 0.3;
  ctx.stroke();
  
  // North arrow (white)
  ctx.beginPath();
  ctx.moveTo(20, 5);
  ctx.lineTo(22, 15);
  ctx.lineTo(20, 13);
  ctx.lineTo(18, 15);
  ctx.closePath();
  ctx.fillStyle = 'white';
  ctx.fill();
  
  // South arrow (gold)
  ctx.beginPath();
  ctx.moveTo(20, 35);
  ctx.lineTo(18, 25);
  ctx.lineTo(20, 27);
  ctx.lineTo(22, 25);
  ctx.closePath();
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  
  // East arrow
  ctx.beginPath();
  ctx.moveTo(35, 20);
  ctx.lineTo(25, 18);
  ctx.lineTo(27, 20);
  ctx.lineTo(25, 22);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fill();
  
  // West arrow
  ctx.beginPath();
  ctx.moveTo(5, 20);
  ctx.lineTo(15, 22);
  ctx.lineTo(13, 20);
  ctx.lineTo(15, 18);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fill();
  
  // Diagonal compass lines
  ctx.beginPath();
  ctx.moveTo(29.1, 10.9);
  ctx.lineTo(19.9, 19.1);
  ctx.lineTo(21.1, 20.3);
  ctx.lineTo(30.3, 11.1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(10.9, 29.1);
  ctx.lineTo(20.1, 19.9);
  ctx.lineTo(19.9, 20.1);
  ctx.lineTo(10.7, 29.3);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
  
  // Center compass point
  ctx.beginPath();
  ctx.arc(20, 20, 2.5, 0, 2 * Math.PI);
  ctx.fillStyle = 'white';
  ctx.fill();
  
  ctx.beginPath();
  ctx.arc(20, 20, 1.2, 0, 2 * Math.PI);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  
  // North indicator
  ctx.fillStyle = 'white';
  ctx.font = 'bold 2.5px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 20, 3);
  
  // Save as PNG
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync('purvice-instagram-logo-256.png', buffer);
  console.log('Instagram logo generated: purvice-instagram-logo-256.png');
}

try {
  generateInstagramLogo();
} catch (error) {
  console.error('Error generating logo:', error);
  console.log('Canvas library may not be available. Using alternative approach...');
  
  // Fallback: copy existing SVG file
  try {
    const svgContent = fs.readFileSync('Logo/purvice-logo.svg', 'utf8');
    fs.writeFileSync('purvice-instagram-logo.svg', svgContent);
    console.log('SVG logo copied for Instagram use: purvice-instagram-logo.svg');
  } catch (svgError) {
    console.error('SVG fallback failed:', svgError);
  }
}