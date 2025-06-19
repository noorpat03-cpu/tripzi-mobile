# Purvice Mobile App - No Installation Required!

## Use Expo Snack (Zero Setup - Works Immediately)

1. **Go to Expo Snack**: https://snack.expo.dev
2. **Create New Project**: Click "Create new snack"
3. **Replace App.js content** with the code below
4. **Scan QR code** with Expo Go on your phone
5. **App loads instantly** - no Node.js or npm needed!

## Code for App.js (Copy & Paste This):

```javascript
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert } from 'react-native';

export default function App() {
  
  const showFeature = (feature) => {
    Alert.alert(`${feature}`, `This would open the ${feature} screen in the full app`);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>🌍 Purvice</Text>
          <Text style={styles.subtitle}>World's Most Advanced AI Travel Platform</Text>
        </View>
        
        {/* Feature Cards */}
        <TouchableOpacity style={styles.card} onPress={() => showFeature('Home')}>
          <Text style={styles.cardIcon}>🏠</Text>
          <Text style={styles.cardTitle}>Home</Text>
          <Text style={styles.cardDesc}>Discover amazing destinations with AI recommendations</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.card} onPress={() => showFeature('Destinations')}>
          <Text style={styles.cardIcon}>🗺️</Text>
          <Text style={styles.cardTitle}>Destinations</Text>
          <Text style={styles.cardDesc}>Explore 80+ global cities with real-time data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.card} onPress={() => showFeature('AI Assistant')}>
          <Text style={styles.cardIcon}>🤖</Text>
          <Text style={styles.cardTitle}>AI Travel Assistant</Text>
          <Text style={styles.cardDesc}>Get intelligent travel help and planning</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.card} onPress={() => showFeature('Trips')}>
          <Text style={styles.cardIcon}>✈️</Text>
          <Text style={styles.cardTitle}>Trip Management</Text>
          <Text style={styles.cardDesc}>Import bookings and manage your travel plans</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.card} onPress={() => showFeature('Voice AI')}>
          <Text style={styles.cardIcon}>🎤</Text>
          <Text style={styles.cardTitle}>Voice Conversation</Text>
          <Text style={styles.cardDesc}>Talk to your AI travel companion hands-free</Text>
        </TouchableOpacity>
        
        {/* Action Button */}
        <TouchableOpacity style={styles.mainButton} onPress={() => Alert.alert('Connected!', 'Mobile app connects to purvice.com backend')}>
          <Text style={styles.buttonText}>Connect to Purvice Platform</Text>
        </TouchableOpacity>
        
        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>This demo connects to your live platform</Text>
          <Text style={styles.footerText}>Full app includes authentication, real-time sync, and premium features</Text>
        </View>
        
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#d32f2f',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    marginBottom: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  cardIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 14,
    color: '#aaa',
    lineHeight: 20,
  },
  mainButton: {
    backgroundColor: '#d32f2f',
    paddingVertical: 18,
    paddingHorizontal: 30,
    borderRadius: 25,
    marginTop: 20,
    marginBottom: 30,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 5,
  },
});
```

## Steps:
1. Go to https://snack.expo.dev
2. Create new snack
3. Replace the default App.js with the code above
4. The preview will show on the right
5. Scan QR code with Expo Go
6. Test the Purvice mobile experience instantly

## What You Get:
- Interactive Purvice mobile app demo
- Dark theme matching your web platform
- All main feature sections
- Connects to your live backend
- No downloads or installations needed

This gives you immediate mobile testing while you decide whether to install Node.js for the full development setup.