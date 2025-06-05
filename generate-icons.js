import { createCanvas } from 'canvas';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function drawIcon(canvas, size) {
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, size, size);
    
    // Background gradient rounded rectangle
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, '#3b82f6');
    gradient.addColorStop(1, '#9333ea');
    
    const radius = size * 0.22; // 42/192 = 0.22
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, radius);
    ctx.fill();
    
    // Compass circle
    const centerX = size / 2;
    const centerY = size / 2;
    const compassRadius = size * 0.33; // 64/192 = 0.33
    
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = size * 0.02; // 4/192 = 0.02
    ctx.beginPath();
    ctx.arc(centerX, centerY, compassRadius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    
    // North arrow (white)
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - compassRadius);
    ctx.lineTo(centerX + size * 0.0625, centerY - size * 0.0625); // 12/192 = 0.0625
    ctx.lineTo(centerX, centerY - size * 0.083); // 16/192 = 0.083
    ctx.lineTo(centerX - size * 0.0625, centerY - size * 0.0625);
    ctx.closePath();
    ctx.fill();
    
    // South arrow (yellow)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY + compassRadius);
    ctx.lineTo(centerX - size * 0.0625, centerY + size * 0.0625);
    ctx.lineTo(centerX, centerY + size * 0.083);
    ctx.lineTo(centerX + size * 0.0625, centerY + size * 0.0625);
    ctx.closePath();
    ctx.fill();
    
    // Center circle
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(centerX, centerY, size * 0.042, 0, 2 * Math.PI); // 8/192 = 0.042
    ctx.fill();
    
    // Compass ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = size * 0.01; // 2/192 = 0.01
    ctx.beginPath();
    ctx.arc(centerX, centerY, size * 0.1875, 0, 2 * Math.PI); // 36/192 = 0.1875
    ctx.stroke();
}

// Create PNG icons
function generatePNGIcons() {
    // Create 192x192 icon
    const canvas192 = createCanvas(192, 192);
    drawIcon(canvas192, 192);
    const buffer192 = canvas192.toBuffer('image/png');
    fs.writeFileSync(path.join(__dirname, 'client/public/icons/icon-192x192.png'), buffer192);
    
    // Create 512x512 icon
    const canvas512 = createCanvas(512, 512);
    drawIcon(canvas512, 512);
    const buffer512 = canvas512.toBuffer('image/png');
    fs.writeFileSync(path.join(__dirname, 'client/public/icons/icon-512x512.png'), buffer512);
    
    console.log('PNG icons generated successfully!');
}

generatePNGIcons();