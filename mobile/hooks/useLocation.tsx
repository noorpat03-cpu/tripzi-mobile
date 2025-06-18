import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as Location from 'expo-location';

interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  country?: string;
}

interface LocationContextType {
  location: LocationData | null;
  isLoading: boolean;
  error: string | null;
  getCurrentLocation: () => Promise<void>;
  hasPermission: boolean;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

interface LocationProviderProps {
  children: ReactNode;
}

export function LocationProvider({ children }: LocationProviderProps) {
  const [location, setLocation] = useState<LocationData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setHasPermission(status === 'granted');
      
      if (status === 'granted') {
        getCurrentLocation();
      }
    } catch (err) {
      setError('Failed to request location permissions');
    }
  };

  const getCurrentLocation = async () => {
    if (!hasPermission) {
      setError('Location permission not granted');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const locationResult = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = locationResult.coords;

      // Reverse geocoding to get address
      const addressResult = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      const address = addressResult[0];
      
      setLocation({
        latitude,
        longitude,
        address: address ? `${address.street}, ${address.city}, ${address.region}` : undefined,
        city: address?.city || undefined,
        country: address?.country || undefined,
      });
    } catch (err) {
      setError('Failed to get current location');
      console.error('Location error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const value = {
    location,
    isLoading,
    error,
    getCurrentLocation,
    hasPermission,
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