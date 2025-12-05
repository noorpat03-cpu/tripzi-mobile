// Type definitions for React Native environment
declare const __DEV__: boolean;

// Type-safe imports with fallback to any for missing declarations
const AsyncStorage = require('@react-native-async-storage/async-storage').default || require('@react-native-async-storage/async-storage');
const Constants = require('expo-constants').default || require('expo-constants');

// Get base URL from environment with fallback
const BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'https://tripzi.app';
const ENVIRONMENT = Constants.expoConfig?.extra?.ENVIRONMENT || 'production';

// Console log for debugging in development
if (__DEV__) {
  console.log('Mobile API Configuration:', { BASE_URL, ENVIRONMENT });
}

// Define extended request init with timeout for React Native
interface ExtendedRequestInit extends RequestInit {
  timeout?: number;
}

export async function apiRequest(endpoint: string, options: ExtendedRequestInit = {}) {
  try {
    const token = await AsyncStorage.getItem('authToken');
    
    const config: ExtendedRequestInit = {
      timeout: 30000, // 30 second timeout
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `Tripzi-Mobile/${Constants.expoConfig?.version || '1.0.0'}`,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    };

    const url = `${BASE_URL}${endpoint}`;
    if (__DEV__) {
      console.log('API Request:', { method: options.method || 'GET', url });
    }

    const response = await fetch(url, config);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error ${response.status}: ${response.statusText} - ${errorText}`);
    }
    
    const data = await response.json();
    if (__DEV__) {
      console.log('API Response:', { endpoint, status: response.status });
    }
    
    return data;
  } catch (error) {
    if (__DEV__) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('API Request failed:', { endpoint, error: errorMessage });
    }
    throw error;
  }
}

export const citiesAPI = {
  getAll: () => apiRequest('/api/cities'),
  getDestinations: (cityId: number) => apiRequest(`/api/destinations/${cityId}`),
  getRestaurants: (cityId: number) => apiRequest(`/api/restaurants/${cityId}`),
  getWeather: (cityName: string) => apiRequest(`/api/temperature/${cityName}`),
};

export const tripsAPI = {
  getAll: () => apiRequest('/api/trips'),
  create: (trip: any) => apiRequest('/api/trips', {
    method: 'POST',
    body: JSON.stringify(trip),
  }),
  update: (id: number, trip: any) => apiRequest(`/api/trips/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(trip),
  }),
  delete: (id: number) => apiRequest(`/api/trips/${id}`, {
    method: 'DELETE',
  }),
};

export const aiAPI = {
  chat: (message: string, context?: any) => apiRequest('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message, context }),
  }),
  generateItinerary: (destination: string, preferences: any) => apiRequest('/api/ai/generate-itinerary', {
    method: 'POST',
    body: JSON.stringify({ destination, preferences }),
  }),
};

// Location sharing APIs
export const locationAPI = {
  // Get all location sharing sessions for user
  getSessions: () => apiRequest('/api/location/sessions'),
  
  // Get a specific session with all participants
  getSession: (sessionId: string) => apiRequest(`/api/location/sessions/${sessionId}`),
  
  // Get session members with their latest locations
  getSessionMembers: (sessionId: string) => apiRequest(`/api/location/sessions/${sessionId}/members`),
  
  // Create a new location sharing session
  createSession: (data: {
    name: string;
    tripId?: number;
    expiresAt?: string;
    invitees?: string[];
  }) => apiRequest('/api/location/sessions', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  
  // Join an existing session
  joinSession: (sessionId: string, inviteCode?: string) => apiRequest(`/api/location/sessions/${sessionId}/join`, {
    method: 'POST',
    body: JSON.stringify({ inviteCode }),
  }),
  
  // Leave a session
  leaveSession: (sessionId: string) => apiRequest(`/api/location/sessions/${sessionId}/leave`, {
    method: 'POST',
  }),
  
  // Update location for current session
  updateLocation: (sessionId: string, location: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number;
    speed?: number;
    heading?: number;
    timestamp: number;
    source?: string;
    batteryLevel?: number;
  }) => apiRequest('/api/location/update', {
    method: 'POST',
    body: JSON.stringify({ sessionId, ...location }),
  }),
  
  // End a session (owner only)
  endSession: (sessionId: string) => apiRequest(`/api/location/sessions/${sessionId}`, {
    method: 'DELETE',
  }),
  
  // Get location history for a session
  getLocationHistory: (sessionId: string, userId?: string) => 
    apiRequest(`/api/location/sessions/${sessionId}/history${userId ? `?userId=${userId}` : ''}`),
  
  // Send "I'm Here" alert
  sendImHereAlert: (sessionId: string, message?: string) => apiRequest('/api/location/im-here', {
    method: 'POST',
    body: JSON.stringify({ sessionId, message }),
  }),
  
  // Get ETA to a destination
  getETA: (destination: { latitude: number; longitude: number }) => 
    apiRequest('/api/location/eta', {
      method: 'POST',
      body: JSON.stringify(destination),
    }),
};

// Push notification APIs
export const notificationAPI = {
  // Register device token
  registerDevice: (token: string, platform: 'ios' | 'android') => 
    apiRequest('/api/notifications/register', {
      method: 'POST',
      body: JSON.stringify({ token, platform }),
    }),
  
  // Unregister device
  unregisterDevice: (token: string) => apiRequest('/api/notifications/unregister', {
    method: 'POST',
    body: JSON.stringify({ token }),
  }),
  
  // Get notification preferences
  getPreferences: () => apiRequest('/api/notifications/preferences'),
  
  // Update notification preferences
  updatePreferences: (preferences: {
    flightAlerts?: boolean;
    locationAlerts?: boolean;
    tripReminders?: boolean;
    marketingEmails?: boolean;
  }) => apiRequest('/api/notifications/preferences', {
    method: 'PATCH',
    body: JSON.stringify(preferences),
  }),
};

// Trip bookings API extensions
export const bookingsAPI = {
  getTripBookings: (tripId: number) => apiRequest(`/api/trips/${tripId}/bookings`),
  
  getBooking: (bookingId: number) => apiRequest(`/api/bookings/${bookingId}`),
  
  getFlightStatus: (bookingId: number) => apiRequest(`/api/bookings/${bookingId}/flight-status`),
};

// Add getById and getBookings to tripsAPI
tripsAPI.getById = (id: number) => apiRequest(`/api/trips/${id}`);
tripsAPI.getBookings = (tripId: number) => apiRequest(`/api/trips/${tripId}/bookings`);
