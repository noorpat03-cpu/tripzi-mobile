import { createCanvas } from 'canvas';
import fs from 'fs';

function generateHighQualityLogo(size, filename) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    
    // Enable high quality rendering
    ctx.antialias = 'subpixel';
    ctx.patternQuality = 'best';
    ctx.quality = 'best';
    
    // Scale for drawing
    const scale = size / 40;
    ctx.scale(scale, scale);
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 40, 40);
    
    // Main red circle
    ctx.beginPath();
    ctx.arc(20, 20, 18, 0, 2 * Math.PI);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    
    // Compass rings
    ctx.beginPath();
    ctx.arc(20, 20, 15, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(20, 20, 12, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    
    // North arrow (white)
    ctx.beginPath();
    ctx.moveTo(20, 4);
    ctx.lineTo(23, 16);
    ctx.lineTo(20, 13);
    ctx.lineTo(17, 16);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    
    // South arrow (gold)
    ctx.beginPath();
    ctx.moveTo(20, 36);
    ctx.lineTo(17, 24);
    ctx.lineTo(20, 27);
    ctx.lineTo(23, 24);
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    
    // East arrow
    ctx.beginPath();
    ctx.moveTo(36, 20);
    ctx.lineTo(24, 17);
    ctx.lineTo(27, 20);
    ctx.lineTo(24, 23);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
    
    // West arrow
    ctx.beginPath();
    ctx.moveTo(4, 20);
    ctx.lineTo(16, 23);
    ctx.lineTo(13, 20);
    ctx.lineTo(16, 17);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
    
    // Diagonal compass lines
    ctx.beginPath();
    ctx.moveTo(30.5, 9.5);
    ctx.lineTo(19, 18);
    ctx.lineTo(21, 21);
    ctx.lineTo(32.5, 11.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(9.5, 30.5);
    ctx.lineTo(21, 19);
    ctx.lineTo(19, 21);
    ctx.lineTo(7.5, 32.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fill();
    
    // Center compass point
    ctx.beginPath();
    ctx.arc(20, 20, 3, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    
    ctx.beginPath();
    ctx.arc(20, 20, 1.5, 0, 2 * Math.PI);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    
    // North indicator
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 3px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 20, 2.5);
    
    // Save as PNG
    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(filename, buffer);
    console.log(`Generated ${filename} (${size}x${size})`);
    
    return buffer.toString('base64');
}

// Generate Instagram logo
const instagramBase64 = generateHighQualityLogo(256, 'purvice-instagram-logo-256.png');

// Generate multiple sizes
generateHighQualityLogo(512, 'purvice-logo-512.png');
generateHighQualityLogo(128, 'purvice-logo-128.png');
generateHighQualityLogo(64, 'purvice-logo-64.png');

console.log('All logos generated successfully');
console.log('Instagram logo base64 length:', instagramBase64.length);