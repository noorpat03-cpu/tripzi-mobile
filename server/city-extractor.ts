// Service to extract cities from booking information
import { db } from './db';
import { cities } from '../shared/schema';
import { eq, or } from 'drizzle-orm';
import { getCityFromAirport, findCityByAlternateName } from './airport-city-mapping';
import { normalizeAddress, extractCityFromFlightRoute } from './address-normalizer';

interface CityInfo {
  name: string;
  country: string;
  countryCode: string;
  airportCode?: string;
}

// Country to ISO code mapping for database consistency
const COUNTRY_TO_CODE: Record<string, string> = {
  'United States': 'US',
  'Turkey': 'TR',
  'Egypt': 'EG',
  'Morocco': 'MA',
  'Spain': 'ES',
  'United Kingdom': 'GB',
  'France': 'FR',
  'Germany': 'DE',
  'Italy': 'IT',
  'Netherlands': 'NL',
  'United Arab Emirates': 'AE',
  'China': 'CN',
  'Japan': 'JP',
  'Singapore': 'SG',
  'Australia': 'AU',
  'Canada': 'CA',
  'Mexico': 'MX',
  'Brazil': 'BR',
  'Argentina': 'AR',
  'India': 'IN',
  'Thailand': 'TH',
};

// Extract city from location text using intelligent address normalization
export function extractCityFromLocation(location: string, nearbyAirport?: string): CityInfo | null {
  if (!location || location.trim().length === 0) {
    return null;
  }
  
  // Use the new intelligent address normalizer
  const normalized = normalizeAddress(location, nearbyAirport);
  
  // Only return high/medium confidence results
  if (normalized.confidence === 'low') {
    console.log(`⚠️ Low confidence city extraction from: ${location}`);
    return null;
  }
  
  // Guard against empty country strings
  if (!normalized.city || !normalized.country) {
    console.log(`⚠️ Missing city or country from: ${location}`);
    return null;
  }
  
  return {
    name: normalized.city,
    country: normalized.country,
    countryCode: COUNTRY_TO_CODE[normalized.country] || (normalized.country.length >= 2 ? normalized.country.slice(0, 2).toUpperCase() : 'XX'),
  };
}


// Normalize country names to handle variations (uses same mapping as extractCityFromLocation)
function normalizeCountryName(country: string): string {
  const normalizations: Record<string, string> = {
    // Countries
    'Türkiye': 'Turkey',
    'UAE': 'United Arab Emirates',
    'Emirates': 'United Arab Emirates',
    'UK': 'United Kingdom',
    'USA': 'United States',
    // UK regions
    'England': 'United Kingdom',
    'Scotland': 'United Kingdom',
    'Wales': 'United Kingdom',
    'Northern Ireland': 'United Kingdom',
  };
  
  return normalizations[country] || country;
}

// Extract cities from parsed bookings
export function extractCitiesFromBookings(bookings: any[]): CityInfo[] {
  const citiesSet = new Map<string, CityInfo>();
  
  for (const booking of bookings) {
    let cityInfo: CityInfo | null = null;
    let nearbyAirport: string | undefined;
    
    if (booking.type === 'flight') {
      // Extract cities from BOTH departure and arrival airports
      const fromAirportMatch = booking.location.match(/([A-Z]{3})\s*→/);
      const toAirportMatch = booking.location.match(/→\s*([A-Z]{3})/);
      
      // Process arrival airport (destination)
      if (toAirportMatch) {
        const airportCode = toAirportMatch[1];
        const airportMapping = getCityFromAirport(airportCode);
        
        if (airportMapping) {
          cityInfo = {
            name: airportMapping.city,
            country: airportMapping.country,
            countryCode: COUNTRY_TO_CODE[airportMapping.country] || airportCode.slice(0, 2),
            airportCode: airportCode
          };
        }
      }
      
      // Also process departure airport (for cities with only departure flights)
      if (fromAirportMatch) {
        const airportCode = fromAirportMatch[1];
        const airportMapping = getCityFromAirport(airportCode);
        
        if (airportMapping) {
          const normalizedCountry = normalizeCountryName(airportMapping.country);
          const key = `${airportMapping.city}-${normalizedCountry}`;
          
          // Add departure city if not already in set
          if (!citiesSet.has(key)) {
            citiesSet.set(key, {
              name: airportMapping.city,
              country: normalizedCountry,
              countryCode: COUNTRY_TO_CODE[normalizedCountry] || airportCode.slice(0, 2),
              airportCode: airportCode
            });
          }
        }
      }
    } else if (booking.type === 'hotel') {
      // For hotels, check if there's a nearby flight to get airport context
      const nearbyFlight = bookings.find(b => 
        b.type === 'flight' && 
        Math.abs(new Date(b.startDate).getTime() - new Date(booking.startDate).getTime()) < 2 * 24 * 60 * 60 * 1000
      );
      
      if (nearbyFlight) {
        const airportMatch = nearbyFlight.location.match(/→\s*([A-Z]{3})/);
        if (airportMatch) {
          nearbyAirport = airportMatch[1];
        }
      }
      
      // Extract from hotel location with nearby airport context
      cityInfo = extractCityFromLocation(booking.location, nearbyAirport);
    }
    
    if (cityInfo) {
      // Normalize country name for consistent deduplication
      const normalizedCountry = normalizeCountryName(cityInfo.country);
      const key = `${cityInfo.name}-${normalizedCountry}`;
      if (!citiesSet.has(key)) {
        // Use normalized country name
        citiesSet.set(key, {
          ...cityInfo,
          country: normalizedCountry
        });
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
  
  // Get currency info (comprehensive coverage)
  const currencyMap: Record<string, { currency: string; symbol: string }> = {
    // North America
    'US': { currency: 'USD', symbol: '$' },
    'CA': { currency: 'CAD', symbol: 'C$' },
    'MX': { currency: 'MXN', symbol: 'MX$' },
    // Europe (EUR)
    'ES': { currency: 'EUR', symbol: '€' },
    'FR': { currency: 'EUR', symbol: '€' },
    'DE': { currency: 'EUR', symbol: '€' },
    'IT': { currency: 'EUR', symbol: '€' },
    'PT': { currency: 'EUR', symbol: '€' },
    'NL': { currency: 'EUR', symbol: '€' },
    'BE': { currency: 'EUR', symbol: '€' },
    'AT': { currency: 'EUR', symbol: '€' },
    'GR': { currency: 'EUR', symbol: '€' },
    'IE': { currency: 'EUR', symbol: '€' },
    // Europe (non-EUR)
    'GB': { currency: 'GBP', symbol: '£' },
    'CH': { currency: 'CHF', symbol: 'CHF' },
    'PL': { currency: 'PLN', symbol: 'zł' },
    'CZ': { currency: 'CZK', symbol: 'Kč' },
    // Middle East & Africa
    'TR': { currency: 'TRY', symbol: '₺' },
    'EG': { currency: 'EGP', symbol: 'E£' },
    'AE': { currency: 'AED', symbol: 'د.إ' },
    'MA': { currency: 'MAD', symbol: 'DH' },
    'ZA': { currency: 'ZAR', symbol: 'R' },
    'IL': { currency: 'ILS', symbol: '₪' },
    // Asia Pacific
    'JP': { currency: 'JPY', symbol: '¥' },
    'CN': { currency: 'CNY', symbol: '¥' },
    'KR': { currency: 'KRW', symbol: '₩' },
    'IN': { currency: 'INR', symbol: '₹' },
    'TH': { currency: 'THB', symbol: '฿' },
    'SG': { currency: 'SGD', symbol: 'S$' },
    'MY': { currency: 'MYR', symbol: 'RM' },
    'ID': { currency: 'IDR', symbol: 'Rp' },
    'VN': { currency: 'VND', symbol: '₫' },
    'PH': { currency: 'PHP', symbol: '₱' },
    'AU': { currency: 'AUD', symbol: 'A$' },
    'NZ': { currency: 'NZD', symbol: 'NZ$' },
  };
  
  const currencyInfo = currencyMap[cityInfo.countryCode] || { 
    currency: cityInfo.countryCode, 
    symbol: '' 
  };
  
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
