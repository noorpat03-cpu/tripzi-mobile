#!/bin/bash

echo "🚀 Purvice Mobile App Setup"
echo "=========================="

# Check if we're in the mobile directory
if [ ! -f "app.json" ]; then
    echo "Please run this script from the mobile directory"
    exit 1
fi

echo "📦 Installing dependencies..."
npm install

echo "🔧 Starting Expo development server..."
echo "Make sure Expo Go is installed on your mobile device"
echo "Scan the QR code that appears with Expo Go"

npx expo start --tunnel

echo "✅ Setup complete! Your mobile app should now be running."