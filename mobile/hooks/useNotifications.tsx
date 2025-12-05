import React, { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notificationAPI } from '../services/api';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

interface NotificationPreferences {
  flightAlerts: boolean;
  locationAlerts: boolean;
  tripReminders: boolean;
  marketingEmails: boolean;
}

interface NotificationContextType {
  expoPushToken: string | null;
  notification: Notifications.Notification | null;
  hasPermission: boolean;
  isLoading: boolean;
  preferences: NotificationPreferences;
  requestPermission: () => Promise<boolean>;
  registerForPushNotifications: () => Promise<string | null>;
  updatePreferences: (prefs: Partial<NotificationPreferences>) => Promise<void>;
  scheduleLocalNotification: (content: Notifications.NotificationContentInput, trigger?: Notifications.NotificationTriggerInput) => Promise<string>;
  cancelNotification: (id: string) => Promise<void>;
  cancelAllNotifications: () => Promise<void>;
  getBadgeCount: () => Promise<number>;
  setBadgeCount: (count: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const defaultPreferences: NotificationPreferences = {
  flightAlerts: true,
  locationAlerts: true,
  tripReminders: true,
  marketingEmails: false,
};

interface NotificationProviderProps {
  children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notification, setNotification] = useState<Notifications.Notification | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  
  const notificationListener = useRef<Notifications.Subscription>();
  const responseListener = useRef<Notifications.Subscription>();

  useEffect(() => {
    // Check existing permissions and token
    initializeNotifications();
    
    // Listen for incoming notifications
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      setNotification(notification);
    });

    // Listen for notification responses (taps)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      handleNotificationResponse(response);
    });

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, []);

  const initializeNotifications = async () => {
    try {
      // Check existing permissions
      const { status } = await Notifications.getPermissionsAsync();
      setHasPermission(status === 'granted');

      // Get stored token
      const storedToken = await AsyncStorage.getItem('pushToken');
      if (storedToken) {
        setExpoPushToken(storedToken);
      }

      // Load preferences
      const storedPrefs = await AsyncStorage.getItem('notificationPreferences');
      if (storedPrefs) {
        setPreferences(JSON.parse(storedPrefs));
      }
    } catch (error) {
      console.error('Failed to initialize notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNotificationResponse = async (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data;
    
    // Handle different notification types
    if (data?.type === 'location_sharing') {
      // Navigate to location sharing screen
      // This would be handled by the navigation ref in App.tsx
    } else if (data?.type === 'flight_update') {
      // Navigate to trip/flight details
    } else if (data?.type === 'im_here') {
      // Navigate to location sharing
    }
  };

  const requestPermission = async (): Promise<boolean> => {
    try {
      if (!Device.isDevice) {
        Alert.alert('Push notifications only work on physical devices');
        return false;
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      setHasPermission(finalStatus === 'granted');
      
      if (finalStatus !== 'granted') {
        Alert.alert(
          'Notifications Disabled',
          'To receive flight updates and location alerts, please enable notifications in your device settings.',
          [{ text: 'OK' }]
        );
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Failed to request notification permission:', error);
      return false;
    }
  };

  const registerForPushNotifications = async (): Promise<string | null> => {
    try {
      if (!Device.isDevice) {
        console.log('Push notifications only work on physical devices');
        return null;
      }

      // Request permission first
      const granted = await requestPermission();
      if (!granted) return null;

      // Get push token
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: 'tripzi-travel-app', // Match EAS project ID
      });
      
      const token = tokenData.data;
      setExpoPushToken(token);
      
      // Store token locally
      await AsyncStorage.setItem('pushToken', token);
      
      // Register with backend
      try {
        await notificationAPI.registerDevice(
          token,
          Platform.OS as 'ios' | 'android'
        );
      } catch (apiError) {
        console.warn('Failed to register token with backend:', apiError);
      }

      // Configure Android channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#3b82f6',
        });
        
        await Notifications.setNotificationChannelAsync('flight-alerts', {
          name: 'Flight Alerts',
          description: 'Real-time flight status updates',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
        
        await Notifications.setNotificationChannelAsync('location', {
          name: 'Location Sharing',
          description: 'Location sharing and alerts',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }

      return token;
    } catch (error) {
      console.error('Failed to register for push notifications:', error);
      return null;
    }
  };

  const updatePreferences = async (prefs: Partial<NotificationPreferences>) => {
    try {
      const newPreferences = { ...preferences, ...prefs };
      setPreferences(newPreferences);
      
      // Store locally
      await AsyncStorage.setItem('notificationPreferences', JSON.stringify(newPreferences));
      
      // Sync with backend
      try {
        await notificationAPI.updatePreferences(newPreferences);
      } catch (apiError) {
        console.warn('Failed to sync preferences with backend:', apiError);
      }
    } catch (error) {
      console.error('Failed to update preferences:', error);
    }
  };

  const scheduleLocalNotification = async (
    content: Notifications.NotificationContentInput,
    trigger?: Notifications.NotificationTriggerInput
  ): Promise<string> => {
    return await Notifications.scheduleNotificationAsync({
      content,
      trigger: trigger || null,
    });
  };

  const cancelNotification = async (id: string) => {
    await Notifications.cancelScheduledNotificationAsync(id);
  };

  const cancelAllNotifications = async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
  };

  const getBadgeCount = async (): Promise<number> => {
    return await Notifications.getBadgeCountAsync();
  };

  const setBadgeCount = async (count: number) => {
    await Notifications.setBadgeCountAsync(count);
  };

  const value: NotificationContextType = {
    expoPushToken,
    notification,
    hasPermission,
    isLoading,
    preferences,
    requestPermission,
    registerForPushNotifications,
    updatePreferences,
    scheduleLocalNotification,
    cancelNotification,
    cancelAllNotifications,
    getBadgeCount,
    setBadgeCount,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}

// Helper function to send local "I'm Here" notification
export async function sendImHereNotification(senderName: string) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${senderName} is here!`,
      body: 'Tap to view their location on the map.',
      data: { type: 'im_here' },
      sound: true,
    },
    trigger: null, // Immediate
  });
}

// Helper function to send flight status notification
export async function sendFlightUpdateNotification(
  flightNumber: string,
  status: 'delayed' | 'on_time' | 'cancelled' | 'gate_change',
  details: string
) {
  const titles = {
    delayed: `⚠️ ${flightNumber} Delayed`,
    on_time: `✅ ${flightNumber} On Time`,
    cancelled: `❌ ${flightNumber} Cancelled`,
    gate_change: `🚪 ${flightNumber} Gate Changed`,
  };

  await Notifications.scheduleNotificationAsync({
    content: {
      title: titles[status],
      body: details,
      data: { type: 'flight_update', flightNumber, status },
      sound: true,
      categoryIdentifier: 'flight-alerts',
    },
    trigger: null,
  });
}

export default useNotifications;
