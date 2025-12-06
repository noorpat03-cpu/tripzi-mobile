import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet, Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
import LocationSharingScreen from './app/screens/LocationSharingScreen';

// Providers
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LocationProvider } from './hooks/useLocation';
import { NotificationProvider, useNotifications } from './hooks/useNotifications';

// Theme
import { colors } from './theme/design-tokens';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Create React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// Navigation types
export type RootStackParamList = {
  MainTabs: undefined;
  CityDetail: { cityId: number; cityName: string };
  TripDetail: { trip: any };
  Pricing: undefined;
  LocationSharing: { sessionId: string };
  Auth: undefined;
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Destinations') {
            iconName = focused ? 'compass' : 'compass-outline';
          } else if (route.name === 'Trips') {
            iconName = focused ? 'briefcase' : 'briefcase-outline';
          } else if (route.name === 'Rachel') {
            iconName = focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          } else {
            iconName = 'help-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: colors.primary[600],
        tabBarInactiveTintColor: colors.gray[400],
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopWidth: 1,
          borderTopColor: colors.gray[200],
          paddingBottom: Platform.OS === 'ios' ? 25 : 8,
          paddingTop: 8,
          height: Platform.OS === 'ios' ? 85 : 65,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '500',
        },
        headerStyle: {
          backgroundColor: colors.primary[600],
        },
        headerTintColor: 'white',
        headerTitleStyle: {
          fontWeight: '600',
        },
        headerShadowVisible: false,
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Tripzi' }}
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
        name="Rachel" 
        component={AIAssistantScreen}
        options={{ title: 'Rachel AI' }}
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
  const { registerForPushNotifications } = useNotifications();
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  // Register for push notifications when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      registerForPushNotifications();
    }
  }, [isAuthenticated]);

  if (isLoading) {
    return <View style={styles.loadingContainer} />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary[600] },
          headerTintColor: 'white',
          headerTitleStyle: { fontWeight: '600' },
          headerBackTitleVisible: false,
          animation: 'slide_from_right',
        }}
      >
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
              options={{ title: 'City Details' }}
            />
            <Stack.Screen 
              name="TripDetail" 
              component={TripDetailScreen}
              options={{ 
                title: 'Trip Details',
                headerTransparent: true,
                headerTintColor: 'white',
              }}
            />
            <Stack.Screen 
              name="Pricing" 
              component={PricingScreen}
              options={{ title: 'Subscription Plans' }}
            />
            <Stack.Screen 
              name="LocationSharing" 
              component={LocationSharingScreen}
              options={{ 
                headerShown: false,
                presentation: 'fullScreenModal',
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
        <NotificationProvider>
          <LocationProvider>
            <View style={styles.container}>
              <AppNavigator />
              <StatusBar style="light" backgroundColor={colors.primary[600]} />
            </View>
          </LocationProvider>
        </NotificationProvider>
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
    backgroundColor: colors.primary[600],
  },
});
