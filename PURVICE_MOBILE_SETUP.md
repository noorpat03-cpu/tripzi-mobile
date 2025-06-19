# Purvice Mobile App - Complete Setup Guide

## Quick Setup (5 minutes)

1. Create a new folder called `purvice-mobile`
2. Create these files with the exact content below
3. Run the setup commands

## File Structure
```
purvice-mobile/
├── package.json
├── app.json
├── App.tsx
├── tsconfig.json
└── expo/AppEntry.js
```

## 1. Create package.json
```json
{
  "name": "purvice-mobile",
  "version": "1.0.0",
  "main": "expo/AppEntry.js",
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "tunnel": "expo start --tunnel"
  },
  "dependencies": {
    "expo": "~50.0.0",
    "expo-status-bar": "~1.11.1",
    "react": "18.2.0",
    "react-native": "0.73.4",
    "react-native-web": "~0.19.6",
    "@expo/vector-icons": "^14.0.0",
    "@react-navigation/native": "^6.1.9",
    "@react-navigation/bottom-tabs": "^6.5.11",
    "react-native-safe-area-context": "4.8.2",
    "react-native-screens": "~3.29.0",
    "expo-location": "~16.5.5",
    "expo-speech": "~11.7.0",
    "axios": "^1.6.2"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "typescript": "^5.1.3"
  }
}
```

## 2. Create app.json
```json
{
  "expo": {
    "name": "Purvice",
    "slug": "purvice-mobile",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "light",
    "splash": {
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "assetBundlePatterns": ["**/*"],
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#FFFFFF"
      }
    }
  }
}
```

## 3. Create tsconfig.json
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true
  }
}
```

## 4. Create expo/AppEntry.js
First create the `expo` folder, then create this file:
```javascript
import { registerRootComponent } from 'expo';
import App from '../App';
registerRootComponent(App);
```

## 5. Create App.tsx
```typescript
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>🌍 Purvice</Text>
        <Text style={styles.subtitle}>AI Travel Platform</Text>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🏠 Home</Text>
          <Text style={styles.description}>Discover amazing destinations</Text>
        </View>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🗺️ Destinations</Text>
          <Text style={styles.description}>Explore global travel spots</Text>
        </View>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>✈️ Trips</Text>
          <Text style={styles.description}>Manage your travel plans</Text>
        </View>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🤖 AI Assistant</Text>
          <Text style={styles.description}>Get intelligent travel help</Text>
        </View>
        
        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>Get Started</Text>
        </TouchableOpacity>
        
        <Text style={styles.footer}>Connected to purvice.com</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#d32f2f',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 40,
  },
  section: {
    backgroundColor: '#f5f5f5',
    padding: 20,
    margin: 10,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#d32f2f',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    marginTop: 30,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    marginTop: 20,
    fontSize: 12,
    color: '#999',
  },
});
```

## Setup Commands

After creating all files:

```bash
# Install Expo CLI globally
npm install -g @expo/cli

# Navigate to your project folder
cd purvice-mobile

# Install dependencies
npm install

# Start the development server
npx expo start --tunnel
```

## Connect Your Phone

1. Make sure Expo Go is installed on your phone
2. Scan the QR code that appears in the terminal
3. The Purvice mobile app will load

## Features

This basic setup provides:
- Cross-platform React Native app
- Expo development environment
- Basic Purvice branding and structure
- Ready for expansion with full features

Once running, you can enhance it with authentication, API integration, and advanced features from the full mobile codebase.

## Troubleshooting

- If QR scan fails, manually enter the URL shown in terminal
- Use `--tunnel` flag for cross-network connectivity
- Ensure phone and computer are on same WiFi (or use tunnel mode)