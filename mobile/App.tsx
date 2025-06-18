import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from 'react-query';

// Screens
import HomeScreen from './app/screens/HomeScreen';
import DestinationsScreen from './app/screens/DestinationsScreen';
import TripsScreen from './app/screens/TripsScreen';
import AIAssistantScreen from './app/screens/AIAssistantScreen';
import ProfileScreen from './app/screens/ProfileScreen';
import AuthScreen from './app/screens/AuthScreen';
import CityDetailScreen from './app/screens/CityDetailScreen';
import TripDetailScreen from './app/screens/TripDetailScreen';
import PricingScreen from './app/screens/PricingScreen';

// Providers
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LocationProvider } from './hooks/useLocation';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Create React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
    },
  },
});

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Destinations') {
            iconName = focused ? 'earth' : 'earth-outline';
          } else if (route.name === 'Trips') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'AI Assistant') {
            iconName = focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          } else {
            iconName = 'help-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1e40af',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopWidth: 1,
          borderTopColor: '#e5e7eb',
          paddingBottom: 5,
          paddingTop: 5,
          height: 60,
        },
        headerStyle: {
          backgroundColor: '#1e40af',
        },
        headerTintColor: 'white',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Purvice' }}
      />
      <Tab.Screen 
        name="Destinations" 
        component={DestinationsScreen}
        options={{ title: 'Explore' }}
      />
      <Tab.Screen 
        name="Trips" 
        component={TripsScreen}
        options={{ title: 'My Trips' }}
      />
      <Tab.Screen 
        name="AI Assistant" 
        component={AIAssistantScreen}
        options={{ title: 'AI Companion' }}
      />
      <Tab.Screen 
        name="Profile" 
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return <View style={styles.loadingContainer} />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {isAuthenticated ? (
          <>
            <Stack.Screen 
              name="MainTabs" 
              component={MainTabs} 
              options={{ headerShown: false }}
            />
            <Stack.Screen 
              name="CityDetail" 
              component={CityDetailScreen}
              options={{ 
                title: 'City Details',
                headerStyle: { backgroundColor: '#1e40af' },
                headerTintColor: 'white'
              }}
            />
            <Stack.Screen 
              name="TripDetail" 
              component={TripDetailScreen}
              options={{ 
                title: 'Trip Details',
                headerStyle: { backgroundColor: '#1e40af' },
                headerTintColor: 'white'
              }}
            />
            <Stack.Screen 
              name="Pricing" 
              component={PricingScreen}
              options={{ 
                title: 'Subscription Plans',
                headerStyle: { backgroundColor: '#1e40af' },
                headerTintColor: 'white'
              }}
            />
          </>
        ) : (
          <Stack.Screen 
            name="Auth" 
            component={AuthScreen} 
            options={{ headerShown: false }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LocationProvider>
          <View style={styles.container}>
            <AppNavigator />
            <StatusBar style="light" backgroundColor="#1e40af" />
          </View>
        </LocationProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1e40af',
  },
});