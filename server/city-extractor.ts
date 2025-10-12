// Service to extract cities from booking information
import { db } from './db';
import { cities } from '../shared/schema';
import { eq, or } from 'drizzle-orm';

interface CityInfo {
  name: string;
  country: string;
  countryCode: string;
  airportCode?: string;
}

// Airport code to city mapping
const AIRPORT_CITIES: Record<string, CityInfo> = {
  // Major airports
  'SFO': { name: 'San Francisco', country: 'United States', countryCode: 'US' },
  'IST': { name: 'Istanbul', country: 'Turkey', countryCode: 'TR' },
  'CAI': { name: 'Cairo', country: 'Egypt', countryCode: 'EG' },
  'DXB': { name: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE' },
  'LHR': { name: 'London', country: 'United Kingdom', countryCode: 'GB' },
  'CDG': { name: 'Paris', country: 'France', countryCode: 'FR' },
  'JFK': { name: 'New York', country: 'United States', countryCode: 'US' },
  'LAX': { name: 'Los Angeles', country: 'United States', countryCode: 'US' },
  'ORD': { name: 'Chicago', country: 'United States', countryCode: 'US' },
  'BCN': { name: 'Barcelona', country: 'Spain', countryCode: 'ES' },
  'MAD': { name: 'Madrid', country: 'Spain', countryCode: 'ES' },
  'FCO': { name: 'Rome', country: 'Italy', countryCode: 'IT' },
  'HND': { name: 'Tokyo', country: 'Japan', countryCode: 'JP' },
  'SIN': { name: 'Singapore', country: 'Singapore', countryCode: 'SG' },
  'BKK': { name: 'Bangkok', country: 'Thailand', countryCode: 'TH' },
  'DEL': { name: 'Delhi', country: 'India', countryCode: 'IN' },
  'SYD': { name: 'Sydney', country: 'Australia', countryCode: 'AU' },
  'CMN': { name: 'Casablanca', country: 'Morocco', countryCode: 'MA' },
  'RAK': { name: 'Marrakech', country: 'Morocco', countryCode: 'MA' },
};

// Extract city from location text
function extractCityFromLocation(location: string): CityInfo | null {
  // Try to extract city from "City, Country" format
  const cityCountryMatch = location.match(/([^,]+),\s*([^,]+)/);
  if (cityCountryMatch) {
    const cityName = cityCountryMatch[1].trim();
    const countryName = cityCountryMatch[2].trim();
    
    // Map country name to code (simplified)
    const countryCodeMap: Record<string, string> = {
      'Turkey': 'TR', 'Türkiye': 'TR',
      'Egypt': 'EG',
      'United Arab Emirates': 'AE', 'UAE': 'AE',
      'Morocco': 'MA',
      'Spain': 'ES',
      'France': 'FR',
      'United Kingdom': 'GB', 'UK': 'GB',
      'United States': 'US', 'USA': 'US',
    };
    
    const countryCode = countryCodeMap[countryName] || 'US';
    
    return {
      name: cityName,
      country: countryName,
      countryCode
    };
  }
  
  // Try to match city names directly
  const cityNames = ['Istanbul', 'Cairo', 'Dubai', 'Marrakech', 'Barcelona', 'Madrid', 'Paris', 'London'];
  for (const cityName of cityNames) {
    if (location.toLowerCase().includes(cityName.toLowerCase())) {
      const countryMap: Record<string, CityInfo> = {
        'Istanbul': { name: 'Istanbul', country: 'Turkey', countryCode: 'TR' },
        'Cairo': { name: 'Cairo', country: 'Egypt', countryCode: 'EG' },
        'Dubai': { name: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE' },
        'Marrakech': { name: 'Marrakech', country: 'Morocco', countryCode: 'MA' },
        'Barcelona': { name: 'Barcelona', country: 'Spain', countryCode: 'ES' },
        'Madrid': { name: 'Madrid', country: 'Spain', countryCode: 'ES' },
        'Paris': { name: 'Paris', country: 'France', countryCode: 'FR' },
        'London': { name: 'London', country: 'United Kingdom', countryCode: 'GB' },
      };
      return countryMap[cityName];
    }
  }
  
  return null;
}

// Extract cities from parsed bookings
export function extractCitiesFromBookings(bookings: any[]): CityInfo[] {
  const citiesSet = new Map<string, CityInfo>();
  
  for (const booking of bookings) {
    let cityInfo: CityInfo | null = null;
    
    if (booking.type === 'flight') {
      // Extract from airport codes (arrival airport is the destination)
      const toAirportMatch = booking.location.match(/→\s*([A-Z]{3})/);
      if (toAirportMatch) {
        const airportCode = toAirportMatch[1];
        cityInfo = AIRPORT_CITIES[airportCode];
        if (cityInfo) {
          cityInfo.airportCode = airportCode;
        }
      }
    } else if (booking.type === 'hotel') {
      // Extract from hotel location
      cityInfo = extractCityFromLocation(booking.location);
    }
    
    if (cityInfo) {
      const key = `${cityInfo.name}-${cityInfo.country}`;
      if (!citiesSet.has(key)) {
        citiesSet.set(key, cityInfo);
      }
    }
  }
  
  return Array.from(citiesSet.values());
}

// Find or create city in database with Unsplash image
export async function findOrCreateCity(cityInfo: CityInfo): Promise<any> {
  // Try to find existing city
  const existing = await db.query.cities.findFirst({
    where: or(
      eq(cities.name, cityInfo.name),
    )
  });
  
  if (existing) {
    console.log(`✅ Found existing city: ${cityInfo.name}`);
    return existing;
  }
  
  // Create new city with Unsplash image
  console.log(`🆕 Creating new city: ${cityInfo.name}, ${cityInfo.country}`);
  
  // Fetch Unsplash image
  let imageUrl = `https://source.unsplash.com/800x600/?${encodeURIComponent(cityInfo.name)},landmark`;
  
  // Try to get better image from Unsplash API
  try {
    const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
    if (unsplashKey) {
      const response = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(cityInfo.name + ' landmark')}&per_page=1&orientation=landscape`,
        {
          headers: {
            Authorization: `Client-ID ${unsplashKey}`,
          },
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        if (data.results && data.results.length > 0) {
          imageUrl = data.results[0].urls.regular;
          console.log(`📸 Got Unsplash image for ${cityInfo.name}: ${imageUrl}`);
        }
      }
    }
  } catch (error) {
    console.error(`Failed to fetch Unsplash image for ${cityInfo.name}:`, error);
  }
  
  // Get currency info (simplified)
  const currencyMap: Record<string, { currency: string; symbol: string }> = {
    'TR': { currency: 'TRY', symbol: '₺' },
    'EG': { currency: 'EGP', symbol: 'E£' },
    'AE': { currency: 'AED', symbol: 'د.إ' },
    'MA': { currency: 'MAD', symbol: 'DH' },
    'ES': { currency: 'EUR', symbol: '€' },
    'FR': { currency: 'EUR', symbol: '€' },
    'GB': { currency: 'GBP', symbol: '£' },
    'US': { currency: 'USD', symbol: '$' },
  };
  
  const currencyInfo = currencyMap[cityInfo.countryCode] || { currency: 'USD', symbol: '$' };
  
  // Create city
  const [newCity] = await db.insert(cities).values({
    name: cityInfo.name,
    country: cityInfo.country,
    countryCode: cityInfo.countryCode,
    currency: currencyInfo.currency,
    currencySymbol: currencyInfo.symbol,
    language: 'en', // Default
    timezone: 'UTC', // Will be updated later
    imageUrl,
    description: `Beautiful city of ${cityInfo.name}`,
    landmarks: '',
  }).returning();
  
  console.log(`✅ Created city: ${newCity.name} (ID: ${newCity.id})`);
  return newCity;
}
