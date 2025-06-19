# Purvice Mobile App - Quick Start (Node.js Installed)

## Step 1: Install Expo CLI
Open your terminal/command prompt and run:
```bash
npm install -g @expo/cli
```

## Step 2: Navigate to Mobile Folder
```bash
cd path/to/your/mobile/folder
```
(Replace with your actual path where you downloaded the mobile folder)

## Step 3: Install Dependencies
```bash
npm install
```

## Step 4: Start Development Server
```bash
npx expo start --tunnel
```

## Step 5: Connect Your Phone
1. A QR code will appear in your terminal
2. Open Expo Go on your phone
3. Scan the QR code
4. The Purvice mobile app loads automatically

## What You'll Get
- Complete mobile app with 6 screens
- Home, Destinations, Trips, AI Assistant, Profile, Auth
- Voice AI capabilities
- Trip management and booking import
- Real-time sync with your web platform
- Location-based recommendations

## If You Get Errors
- Try `npm install --legacy-peer-deps` for dependency conflicts
- Use `npx expo start --tunnel --clear` to clear cache
- Make sure you're in the correct mobile folder

## Alternative Commands
- `npm start` - Standard local network
- `npx expo start --localhost` - Localhost only
- `npx expo start --tunnel` - Works across networks (recommended)

The app connects to your live backend at purvice.com automatically.