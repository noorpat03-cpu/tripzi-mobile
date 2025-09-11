// Type definitions for React Native environment
declare const __DEV__: boolean;

// Type-safe imports with fallback to any for missing declarations
const AsyncStorage = require('@react-native-async-storage/async-storage').default || require('@react-native-async-storage/async-storage');
const Constants = require('expo-constants').default || require('expo-constants');

// Get base URL from environment with fallback
const BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'https://purvice.com';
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
        'User-Agent': `Purvice-Mobile/${Constants.expoConfig?.version || '1.0.0'}`,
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