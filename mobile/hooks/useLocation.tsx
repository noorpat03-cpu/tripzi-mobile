import React, { createContext, useContext, useEffect, useState, useRef, ReactNode, useCallback } from 'react';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, AppStateStatus, Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { locationAPI } from '../services/api';

const LOCATION_TASK_NAME = 'tripzi-background-location';
const LOCATION_UPDATE_INTERVAL = 30000; // 30 seconds
const LOCATION_DISTANCE_THRESHOLD = 50; // 50 meters

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
  heading?: number;
  timestamp: number;
  address?: string;
  city?: string;
  country?: string;
}

interface LocationContextType {
  location: LocationData | null;
  isLoading: boolean;
  error: string | null;
  hasPermission: boolean;
  hasBackgroundPermission: boolean;
  isTracking: boolean;
  isSharing: boolean;
  activeSessionId: string | null;
  permissionStatus: 'unknown' | 'granted' | 'denied' | 'restricted';
  startSharing: (sessionId: string) => Promise<boolean>;
  stopSharing: () => Promise<void>;
  getCurrentLocation: () => Promise<LocationData | null>;
  requestPermissions: () => Promise<boolean>;
  batteryLevel: number | null;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

interface LocationProviderProps {
  children: ReactNode;
}

// Define the background location task BEFORE any component renders
// This task runs even when the app is killed
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error('[BackgroundLocation] Task error:', error);
    return;
  }
  
  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const latestLocation = locations[locations.length - 1];
    
    if (latestLocation) {
      try {
        const sessionId = await AsyncStorage.getItem('activeLocationSessionId');
        const authToken = await AsyncStorage.getItem('authToken');
        
        if (sessionId && authToken) {
          // Direct fetch call for background task (avoid complex apiRequest)
          const response = await fetch('https://tripzi.app/api/location/update', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              sessionId,
              latitude: latestLocation.coords.latitude,
              longitude: latestLocation.coords.longitude,
              accuracy: latestLocation.coords.accuracy,
              altitude: latestLocation.coords.altitude,
              speed: latestLocation.coords.speed,
              heading: latestLocation.coords.heading,
              timestamp: latestLocation.timestamp,
              source: 'background',
            }),
          });
          
          if (!response.ok) {
            console.warn('[BackgroundLocation] API error:', response.status);
          }
        }
      } catch (err) {
        console.error('[BackgroundLocation] Failed to send update:', err);
      }
    }
  }
});

export function LocationProvider({ children }: LocationProviderProps) {
  const [location, setLocation] = useState<LocationData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [hasBackgroundPermission, setHasBackgroundPermission] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'unknown' | 'granted' | 'denied' | 'restricted'>('unknown');
  const [isTracking, setIsTracking] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    checkPermissions();
    restoreActiveSession();
    
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription.remove();
      if (locationSubscription.current) {
        locationSubscription.current.remove();
      }
    };
  }, []);

  const handleAppStateChange = async (nextAppState: AppStateStatus) => {
    if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
      if (isSharing) {
        await getCurrentLocation();
      }
    }
    appState.current = nextAppState;
  };

  const restoreActiveSession = async () => {
    try {
      const sessionId = await AsyncStorage.getItem('activeLocationSessionId');
      if (sessionId) {
        setActiveSessionId(sessionId);
        setIsSharing(true);
        
        const isTaskRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
        setIsTracking(isTaskRunning);
      }
    } catch (err) {
      console.error('[Location] Restore session failed:', err);
    }
  };

  const checkPermissions = async () => {
    try {
      const { status: foreground } = await Location.getForegroundPermissionsAsync();
      setHasPermission(foreground === 'granted');
      
      if (foreground === 'granted') {
        const { status: background } = await Location.getBackgroundPermissionsAsync();
        setHasBackgroundPermission(background === 'granted');
        setPermissionStatus(background === 'granted' ? 'granted' : 'denied');
        
        await getCurrentLocation();
      } else {
        setPermissionStatus(foreground === 'denied' ? 'denied' : 'unknown');
      }
    } catch (err) {
      console.error('[Location] Permission check failed:', err);
      setPermissionStatus('unknown');
    }
  };

  const requestPermissions = async (): Promise<boolean> => {
    try {
      setIsLoading(true);
      
      // Step 1: Request foreground permission
      const { status: foreground } = await Location.requestForegroundPermissionsAsync();
      setHasPermission(foreground === 'granted');
      
      if (foreground !== 'granted') {
        setPermissionStatus('denied');
        setError('Location permission is required to share your location');
        Alert.alert(
          'Location Permission Required',
          'Please enable location access in Settings to share your location with travel companions.',
          [{ text: 'OK' }]
        );
        return false;
      }
      
      // Step 2: Request background permission (critical for continuous sharing)
      const { status: background } = await Location.requestBackgroundPermissionsAsync();
      setHasBackgroundPermission(background === 'granted');
      
      if (background !== 'granted') {
        setPermissionStatus('denied');
        
        // Show specific message for background permission
        Alert.alert(
          'Background Location Required',
          Platform.OS === 'ios' 
            ? 'For continuous location sharing, please select "Always Allow" in Settings > Tripzi > Location.'
            : 'For continuous location sharing, please enable "Allow all the time" in Settings > Apps > Tripzi > Permissions > Location.',
          [{ text: 'OK' }]
        );
        return false;
      }
      
      setPermissionStatus('granted');
      return true;
    } catch (err) {
      console.error('[Location] Permission request failed:', err);
      setError('Failed to request location permissions');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const getCurrentLocation = useCallback(async (): Promise<LocationData | null> => {
    if (!hasPermission) {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission not granted');
        return null;
      }
      setHasPermission(true);
    }

    try {
      setIsLoading(true);
      setError(null);

      const locationResult = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude, accuracy, altitude, speed, heading } = locationResult.coords;

      let address: string | undefined;
      let city: string | undefined;
      let country: string | undefined;

      try {
        const addressResult = await Location.reverseGeocodeAsync({ latitude, longitude });
        const addr = addressResult[0];
        if (addr) {
          address = [addr.street, addr.city, addr.region].filter(Boolean).join(', ');
          city = addr.city || undefined;
          country = addr.country || undefined;
        }
      } catch (geoErr) {
        console.warn('[Location] Geocoding failed:', geoErr);
      }

      const locationData: LocationData = {
        latitude,
        longitude,
        accuracy: accuracy || undefined,
        altitude: altitude || undefined,
        speed: speed || undefined,
        heading: heading || undefined,
        timestamp: locationResult.timestamp,
        address,
        city,
        country,
      };

      setLocation(locationData);
      return locationData;
    } catch (err) {
      setError('Failed to get current location');
      console.error('[Location] Get current failed:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [hasPermission]);

  const startBackgroundTracking = async () => {
    try {
      const isTaskRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
      
      if (!isTaskRunning) {
        await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: LOCATION_UPDATE_INTERVAL,
          distanceInterval: LOCATION_DISTANCE_THRESHOLD,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Tripzi Location Sharing',
            notificationBody: 'Sharing your location with travel companions',
            notificationColor: '#3b82f6',
          },
          activityType: Location.ActivityType.OtherNavigation,
        });
        
        console.log('[Location] Background tracking started');
      }
      
      setIsTracking(true);
    } catch (err) {
      console.error('[Location] Failed to start background tracking:', err);
      throw err;
    }
  };

  const stopBackgroundTracking = async () => {
    try {
      const isTaskRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
      
      if (isTaskRunning) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
        console.log('[Location] Background tracking stopped');
      }
      
      setIsTracking(false);
    } catch (err) {
      console.error('[Location] Failed to stop background tracking:', err);
    }
  };

  const startForegroundTracking = async () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
    }

    locationSubscription.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: LOCATION_UPDATE_INTERVAL,
        distanceInterval: LOCATION_DISTANCE_THRESHOLD,
      },
      async (newLocation) => {
        const { latitude, longitude, accuracy, altitude, speed, heading } = newLocation.coords;
        
        const locationData: LocationData = {
          latitude,
          longitude,
          accuracy: accuracy || undefined,
          altitude: altitude || undefined,
          speed: speed || undefined,
          heading: heading || undefined,
          timestamp: newLocation.timestamp,
        };
        
        setLocation(locationData);
        
        if (activeSessionId) {
          try {
            await locationAPI.updateLocation(activeSessionId, {
              ...locationData,
              source: 'foreground',
            });
          } catch (err) {
            console.warn('[Location] Foreground update failed:', err);
          }
        }
      }
    );
  };

  const startSharing = async (sessionId: string): Promise<boolean> => {
    try {
      // Check permissions first
      if (!hasBackgroundPermission) {
        const granted = await requestPermissions();
        if (!granted) {
          return false;
        }
      }
      
      // Store session ID for background task
      await AsyncStorage.setItem('activeLocationSessionId', sessionId);
      setActiveSessionId(sessionId);
      setIsSharing(true);
      
      // Get and send initial location
      const currentLocation = await getCurrentLocation();
      if (currentLocation) {
        try {
          await locationAPI.updateLocation(sessionId, {
            ...currentLocation,
            source: 'initial',
          });
        } catch (err) {
          console.warn('[Location] Initial update failed:', err);
        }
      }
      
      // Start both foreground and background tracking
      await startForegroundTracking();
      await startBackgroundTracking();
      
      return true;
    } catch (err) {
      console.error('[Location] Start sharing failed:', err);
      setError('Failed to start location sharing');
      return false;
    }
  };

  const stopSharing = async () => {
    try {
      // Stop background tracking first
      await stopBackgroundTracking();
      
      // Stop foreground tracking
      if (locationSubscription.current) {
        locationSubscription.current.remove();
        locationSubscription.current = null;
      }
      
      // Clear session
      await AsyncStorage.removeItem('activeLocationSessionId');
      
      setActiveSessionId(null);
      setIsSharing(false);
      setIsTracking(false);
    } catch (err) {
      console.error('[Location] Stop sharing failed:', err);
    }
  };

  const value: LocationContextType = {
    location,
    isLoading,
    error,
    hasPermission,
    hasBackgroundPermission,
    isTracking,
    isSharing,
    activeSessionId,
    permissionStatus,
    startSharing,
    stopSharing,
    getCurrentLocation,
    requestPermissions,
    batteryLevel,
  };

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}

export default useLocation;
