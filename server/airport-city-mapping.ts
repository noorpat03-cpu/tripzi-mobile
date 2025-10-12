/**
 * Airport to City Mapping
 * Maps IATA codes and airport names to their canonical city/country
 */

export interface AirportCityMapping {
  iata: string;
  city: string;
  country: string;
  alternateNames?: string[];
}

export const AIRPORT_CITY_MAP: Record<string, AirportCityMapping> = {
  // North America
  'SFO': { iata: 'SFO', city: 'San Francisco', country: 'United States' },
  'LAX': { iata: 'LAX', city: 'Los Angeles', country: 'United States' },
  'JFK': { iata: 'JFK', city: 'New York', country: 'United States' },
  'BOS': { iata: 'BOS', city: 'Boston', country: 'United States' },
  'ORD': { iata: 'ORD', city: 'Chicago', country: 'United States' },
  'MIA': { iata: 'MIA', city: 'Miami', country: 'United States' },
  'SEA': { iata: 'SEA', city: 'Seattle', country: 'United States' },
  'YYZ': { iata: 'YYZ', city: 'Toronto', country: 'Canada' },
  'YVR': { iata: 'YVR', city: 'Vancouver', country: 'Canada' },
  'MEX': { iata: 'MEX', city: 'Mexico City', country: 'Mexico' },

  // Europe
  'LHR': { iata: 'LHR', city: 'London', country: 'United Kingdom' },
  'CDG': { iata: 'CDG', city: 'Paris', country: 'France' },
  'AMS': { iata: 'AMS', city: 'Amsterdam', country: 'Netherlands' },
  'FRA': { iata: 'FRA', city: 'Frankfurt', country: 'Germany' },
  'MUC': { iata: 'MUC', city: 'Munich', country: 'Germany' },
  'MAD': { iata: 'MAD', city: 'Madrid', country: 'Spain' },
  'BCN': { iata: 'BCN', city: 'Barcelona', country: 'Spain' },
  'SVQ': { iata: 'SVQ', city: 'Seville', country: 'Spain' },
  'FCO': { iata: 'FCO', city: 'Rome', country: 'Italy' },
  'MXP': { iata: 'MXP', city: 'Milan', country: 'Italy' },
  'VCE': { iata: 'VCE', city: 'Venice', country: 'Italy' },
  'ZRH': { iata: 'ZRH', city: 'Zurich', country: 'Switzerland' },
  'VIE': { iata: 'VIE', city: 'Vienna', country: 'Austria' },
  'PRG': { iata: 'PRG', city: 'Prague', country: 'Czech Republic' },
  'WAW': { iata: 'WAW', city: 'Warsaw', country: 'Poland' },
  'IST': { iata: 'IST', city: 'Istanbul', country: 'Turkey', alternateNames: ['Arnavutköy', 'Arnavutköy/İstanbul'] },
  'ESB': { iata: 'ESB', city: 'Ankara', country: 'Turkey' },
  'SAW': { iata: 'SAW', city: 'Istanbul', country: 'Turkey' },
  'AYT': { iata: 'AYT', city: 'Antalya', country: 'Turkey' },

  // Africa
  'CAI': { iata: 'CAI', city: 'Cairo', country: 'Egypt' },
  'LXR': { iata: 'LXR', city: 'Luxor', country: 'Egypt', alternateNames: ['Luxor Governorate'] },
  'ASW': { iata: 'ASW', city: 'Aswan', country: 'Egypt' },
  'CMN': { iata: 'CMN', city: 'Casablanca', country: 'Morocco' },
  'TNG': { iata: 'TNG', city: 'Tangier', country: 'Morocco' },
  'RAK': { iata: 'RAK', city: 'Marrakech', country: 'Morocco' },
  'FEZ': { iata: 'FEZ', city: 'Fez', country: 'Morocco' },
  'JNB': { iata: 'JNB', city: 'Johannesburg', country: 'South Africa' },
  'CPT': { iata: 'CPT', city: 'Cape Town', country: 'South Africa' },

  // Asia
  'DXB': { iata: 'DXB', city: 'Dubai', country: 'United Arab Emirates' },
  'DOH': { iata: 'DOH', city: 'Doha', country: 'Qatar' },
  'DEL': { iata: 'DEL', city: 'New Delhi', country: 'India' },
  'BOM': { iata: 'BOM', city: 'Mumbai', country: 'India' },
  'BLR': { iata: 'BLR', city: 'Bangalore', country: 'India' },
  'SIN': { iata: 'SIN', city: 'Singapore', country: 'Singapore' },
  'HKG': { iata: 'HKG', city: 'Hong Kong', country: 'China' },
  'PEK': { iata: 'PEK', city: 'Beijing', country: 'China' },
  'PVG': { iata: 'PVG', city: 'Shanghai', country: 'China' },
  'ICN': { iata: 'ICN', city: 'Seoul', country: 'South Korea' },
  'NRT': { iata: 'NRT', city: 'Tokyo', country: 'Japan' },
  'HND': { iata: 'HND', city: 'Tokyo', country: 'Japan' },
  'BKK': { iata: 'BKK', city: 'Bangkok', country: 'Thailand' },
  'KUL': { iata: 'KUL', city: 'Kuala Lumpur', country: 'Malaysia' },

  // South America
  'GRU': { iata: 'GRU', city: 'São Paulo', country: 'Brazil' },
  'GIG': { iata: 'GIG', city: 'Rio de Janeiro', country: 'Brazil' },
  'BSB': { iata: 'BSB', city: 'Brasília', country: 'Brazil' },
  'EZE': { iata: 'EZE', city: 'Buenos Aires', country: 'Argentina' },
  'SCL': { iata: 'SCL', city: 'Santiago', country: 'Chile' },
  'LIM': { iata: 'LIM', city: 'Lima', country: 'Peru' },
  'BOG': { iata: 'BOG', city: 'Bogotá', country: 'Colombia' },

  // Oceania
  'SYD': { iata: 'SYD', city: 'Sydney', country: 'Australia' },
  'MEL': { iata: 'MEL', city: 'Melbourne', country: 'Australia' },
  'BNE': { iata: 'BNE', city: 'Brisbane', country: 'Australia' },
  'PER': { iata: 'PER', city: 'Perth', country: 'Australia' },
  'AKL': { iata: 'AKL', city: 'Auckland', country: 'New Zealand' },
  'CHC': { iata: 'CHC', city: 'Christchurch', country: 'New Zealand' },
};

/**
 * Get city/country from IATA code
 */
export function getCityFromAirport(iata: string): AirportCityMapping | null {
  return AIRPORT_CITY_MAP[iata.toUpperCase()] || null;
}

/**
 * Find city from alternate name (e.g., "Arnavutköy/İstanbul" → Istanbul)
 */
export function findCityByAlternateName(name: string): AirportCityMapping | null {
  const normalized = name.toLowerCase().trim();
  
  for (const mapping of Object.values(AIRPORT_CITY_MAP)) {
    if (mapping.alternateNames?.some(alt => normalized.includes(alt.toLowerCase()))) {
      return mapping;
    }
  }
  
  return null;
}
