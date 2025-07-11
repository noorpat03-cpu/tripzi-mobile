import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import type { City } from '@shared/schema';

interface CityContextType {
  selectedCityId: number;
  selectedCity: City | undefined;
  setSelectedCityId: (cityId: number) => void;
  cities: City[];
}

const CityContext = createContext<CityContextType | undefined>(undefined);

export function CityProvider({ children }: { children: ReactNode }) {
  const [selectedCityId, setSelectedCityIdState] = useState<number>(1); // Default to Tokyo
  const { isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const { data: userDefaultCity } = useQuery<{ defaultCity: City | null }>({
    queryKey: ["/api/user/default-city"],
    enabled: isAuthenticated,
    retry: false,
  });

  // Initialize city selection based on user preferences or localStorage
  useEffect(() => {
    if (isAuthenticated && userDefaultCity?.defaultCity) {
      setSelectedCityIdState(userDefaultCity.defaultCity.id);
    } else if (cities.length > 0) {
      // For anonymous users, check localStorage
      const lastSelected = localStorage.getItem("lastSelectedCity");
      if (lastSelected && cities.find(c => c.id === parseInt(lastSelected))) {
        setSelectedCityIdState(parseInt(lastSelected));
      }
    }
  }, [isAuthenticated, userDefaultCity, cities]);

  const setSelectedCityId = (cityId: number) => {
    setSelectedCityIdState(cityId);
    if (!isAuthenticated) {
      // Store in localStorage for anonymous users
      localStorage.setItem("lastSelectedCity", cityId.toString());
    }
  };

  const selectedCity = cities.find((c: City) => c.id === selectedCityId);

  return (
    <CityContext.Provider value={{
      selectedCityId,
      selectedCity,
      setSelectedCityId,
      cities
    }}>
      {children}
    </CityContext.Provider>
  );
}

export function useCity() {
  const context = useContext(CityContext);
  if (context === undefined) {
    throw new Error('useCity must be used within a CityProvider');
  }
  return context;
}