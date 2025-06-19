# Purvice Mobile App Setup Guide

## Prerequisites
- Expo Go app installed on your mobile device
- Node.js installed on your computer

## Quick Setup Instructions

### 1. Download Mobile App Files
Download the entire `mobile` folder from this Replit project to your local computer.

### 2. Install Expo CLI
```bash
npm install -g @expo/cli
```

### 3. Navigate to Mobile Directory
```bash
cd mobile
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Start Development Server
```bash
npx expo start --tunnel
```

### 6. Connect Your Device
- **iPhone**: Open Camera app, scan QR code, tap notification to open in Expo Go
- **Android**: Open Expo Go app, tap "Scan QR Code", scan the QR code

## Mobile App Features
- 6 core screens: Auth, Home, Destinations, Trips, AI Assistant, Profile
- Voice AI capabilities
- Location-based recommendations
- Trip management and booking import
- Real-time sync with web platform
- Subscription integration

## Troubleshooting
- Ensure computer and phone are on same WiFi network
- If QR scan fails, manually enter the URL shown in terminal
- Use `--tunnel` flag for cross-network connectivity
- Check firewall settings if connection issues persist

## App Configuration
The mobile app connects to the same backend API as the web platform:
- Firebase authentication
- PostgreSQL database sync
- Real-time destination data
- AI travel assistant integration
- Subscription status synchronization

Once running, you'll have the complete Purvice travel experience on mobile with full feature parity to the web platform.