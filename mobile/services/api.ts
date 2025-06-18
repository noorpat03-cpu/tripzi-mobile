import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = 'https://purvice.com';

export async function apiRequest(endpoint: string, options: RequestInit = {}) {
  const token = await AsyncStorage.getItem('authToken');
  
  const config: RequestInit = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, config);
  
  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }
  
  return response.json();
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