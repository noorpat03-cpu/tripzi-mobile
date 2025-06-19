# Quick Mobile App Setup - You Have the Files!

Since you already have the mobile folder downloaded, follow these simple steps:

## Step 1: Install Expo CLI (if not already installed)
Open terminal/command prompt and run:
```bash
npm install -g @expo/cli
```

## Step 2: Navigate to Mobile Folder
```bash
cd path/to/your/downloaded/mobile
```
(Replace `path/to/your/downloaded/mobile` with the actual path to your mobile folder)

## Step 3: Install Dependencies
```bash
npm install
```

## Step 4: Start the Development Server
```bash
npx expo start --tunnel
```

The `--tunnel` flag ensures it works across different networks.

## Step 5: Connect Your Phone
1. A QR code will appear in your terminal
2. Open Expo Go on your phone
3. Scan the QR code
4. The Purvice mobile app will load automatically

## What You'll See
- Full Purvice mobile app with 6 core screens
- Home, Destinations, Trips, AI Assistant, Profile, Auth
- Voice AI capabilities
- Trip management and booking import
- Real-time sync with your web platform
- Location-based recommendations

## If You Get Errors
- Make sure you're in the correct mobile folder
- Try `npm install --legacy-peer-deps` if dependency conflicts occur
- Use `npx expo start --tunnel --clear` to clear cache

## Alternative Start Commands
- `npm start` - Standard local network
- `npm run preview` - Tunnel mode (same as --tunnel)
- `npx expo start --localhost` - Localhost only

The app will connect to your existing backend at purvice.com automatically.

Ready to test? Just run the commands above!