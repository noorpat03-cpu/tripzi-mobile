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
function extractCityFromLocation(location: string, nearbyAirport?: string): CityInfo | null {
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

// Legacy country code mapping - no longer used but kept for reference
const OLD_countryCodeMap: Record<string, { country: string; code: string }> = {
    // North America
    'United States': { country: 'United States', code: 'US' },
    'USA': { country: 'United States', code: 'US' },
    'Canada': { country: 'Canada', code: 'CA' },
    'Mexico': { country: 'Mexico', code: 'MX' },
    // Europe
    'United Kingdom': { country: 'United Kingdom', code: 'GB' },
    'UK': { country: 'United Kingdom', code: 'GB' },
    'France': { country: 'France', code: 'FR' },
    'Germany': { country: 'Germany', code: 'DE' },
    'Italy': { country: 'Italy', code: 'IT' },
    'Spain': { country: 'Spain', code: 'ES' },
    'Portugal': { country: 'Portugal', code: 'PT' },
    'Netherlands': { country: 'Netherlands', code: 'NL' },
    'Belgium': { country: 'Belgium', code: 'BE' },
    'Switzerland': { country: 'Switzerland', code: 'CH' },
    'Austria': { country: 'Austria', code: 'AT' },
    'Greece': { country: 'Greece', code: 'GR' },
    'Ireland': { country: 'Ireland', code: 'IE' },
    'Poland': { country: 'Poland', code: 'PL' },
    'Czech Republic': { country: 'Czech Republic', code: 'CZ' },
    // Middle East & Africa
    'Turkey': { country: 'Turkey', code: 'TR' },
    'Türkiye': { country: 'Turkey', code: 'TR' },
    'Egypt': { country: 'Egypt', code: 'EG' },
    'United Arab Emirates': { country: 'United Arab Emirates', code: 'AE' },
    'UAE': { country: 'United Arab Emirates', code: 'AE' },
    'Emirates': { country: 'United Arab Emirates', code: 'AE' },
    'Morocco': { country: 'Morocco', code: 'MA' },
    'South Africa': { country: 'South Africa', code: 'ZA' },
    'Israel': { country: 'Israel', code: 'IL' },
    // Asia Pacific
    'Japan': { country: 'Japan', code: 'JP' },
    'China': { country: 'China', code: 'CN' },
    'South Korea': { country: 'South Korea', code: 'KR' },
    'India': { country: 'India', code: 'IN' },
    'Thailand': { country: 'Thailand', code: 'TH' },
    'Singapore': { country: 'Singapore', code: 'SG' },
    'Malaysia': { country: 'Malaysia', code: 'MY' },
    'Indonesia': { country: 'Indonesia', code: 'ID' },
    'Vietnam': { country: 'Vietnam', code: 'VN' },
    'Philippines': { country: 'Philippines', code: 'PH' },
    'Australia': { country: 'Australia', code: 'AU' },
    'New Zealand': { country: 'New Zealand', code: 'NZ' },
    // UK regions (map to United Kingdom)
    'England': { country: 'United Kingdom', code: 'GB' },
    'Scotland': { country: 'United Kingdom', code: 'GB' },
    'Wales': { country: 'United Kingdom', code: 'GB' },
    'Northern Ireland': { country: 'United Kingdom', code: 'GB' },
  };
  
  // Use LAST segment as country (most reliable)
  const lastPart = parts[parts.length - 1];
  const countryInfo = countryCodeMap[lastPart];
  
  if (parts.length >= 3) {
    // Work backwards from country to find city
    // Skip regions/states and get the next segment as city
    let cityIndex = parts.length - 2; // Start with segment before country
    
    // Helper function to check if a segment is a region/state to skip
    const isRegionToSkip = (segment: string, index: number): boolean => {
      // Check if it's in our known regions map
      if (countryCodeMap[segment]) {
        return true;
      }
      // Check if it's a 2-letter abbreviation (likely US state or Canadian province)
      if (segment.length === 2 && /^[A-Z]{2}$/.test(segment)) {
        return true;
      }
      // Comprehensive list of US states, Canadian provinces, and other regions
      const statesProvinces = [
        // US States
        'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
        'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
        'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan',
        'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
        'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
        'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
        'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
        'Wisconsin', 'Wyoming',
        // Canadian Provinces & Territories
        'Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador',
        'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island',
        'Quebec', 'Saskatchewan', 'Yukon',
        // European regions (common in TripIt)
        // German states
        'Bavaria', 'Baden-Württemberg', 'Berlin', 'Hamburg', 'Saxony',
        // Spanish regions
        'Catalonia', 'Andalusia', 'Madrid', 'Basque Country', 'Valencia',
        // Italian regions
        'Lombardy', 'Lazio', 'Tuscany', 'Veneto', 'Campania', 'Sicily', 'Piedmont', 'Emilia-Romagna',
        // French regions
        'Provence', 'Île-de-France', 'Brittany', 'Normandy', 'Alsace'
      ];
      if (statesProvinces.includes(segment)) {
        return true;
      }
      
      // Heuristic: Skip hyphenated segments that likely represent regional divisions
      // (e.g., "Dubrovnik-Neretva", "Marrakech-Safi", "Baden-Württemberg")
      if (segment.includes('-') && index > 0) {
        // Check if this hyphenated segment contains any previous segment (city name)
        for (let i = 0; i < index; i++) {
          const previousSegment = parts[i];
          if (segment.toLowerCase().includes(previousSegment.toLowerCase())) {
            return true; // Skip this, it's likely a regional variant of the city
          }
        }
        // Also skip if it's a long hyphenated segment (likely a region/county)
        if (segment.length > 15) {
          return true;
        }
      }
      
      return false;
    };
    
    // Skip backward over any regions/states
    while (cityIndex >= 0 && isRegionToSkip(parts[cityIndex], cityIndex)) {
      cityIndex--;
    }
    
    // Get the city name (or fall back to first valid segment)
    let cityName = cityIndex >= 0 ? parts[cityIndex] : parts[0];
    
    // Strip leading ZIP codes from city names (e.g., "34000 Arnavutköy/İstanbul" → "Arnavutköy/İstanbul")
    cityName = cityName.replace(/^\d{4,6}\s+/, '');
    
    // Extract country info from last segment
    const country = countryInfo ? countryInfo.country : lastPart;
    const countryCode = countryInfo ? countryInfo.code : lastPart.slice(0, 2).toUpperCase();
    
    return {
      name: cityName,
      country,
      countryCode
    };
  } else if (parts.length === 2) {
    // Format: "City, Country" or "Airport, Other Info"
    let cityName = parts[0];
    const lastPart = parts[1];
    
    // If first part contains "Airport" or "Terminal", extract city name from it
    if (cityName.toLowerCase().includes('airport') || cityName.toLowerCase().includes('terminal')) {
      // Try to extract city name from "City Airport" or "City International Airport"
      const cityMatch = cityName.match(/^(\w+(?:\s+\w+)?)\s+(?:International\s+)?Airport/i);
      if (cityMatch) {
        cityName = cityMatch[1];
      }
    }
    
    // Strip leading ZIP codes from city names
    cityName = cityName.replace(/^\d{4,6}\s+/, '');
    
    // Check if cityName is a hyphenated region (like "Dubrovnik-Neretva")
    // If so, return null - can't reliably extract city
    if (cityName.includes('-') && cityName.length > 15) {
      return null; // Long hyphenated segment likely a region, not a city
    }
    
    // Check if last part is a recognized country/region
    let country = lastPart;
    let countryCode = lastPart.slice(0, 2).toUpperCase();
    
    if (countryCodeMap[lastPart]) {
      country = countryCodeMap[lastPart].country;
      countryCode = countryCodeMap[lastPart].code;
    } else if (lastPart.toLowerCase().includes('terminal')) {
      // If second part looks like "Terminal X City Country", extract city from it
      const terminalMatch = lastPart.match(/Terminal\s+\d+\s+(\w+(?:\s+\w+)?)\s+(\w+(?:\s+\w+)?)/i);
      if (terminalMatch) {
        cityName = terminalMatch[1]; // City
        const extractedCountry = terminalMatch[2];
        if (countryCodeMap[extractedCountry]) {
          country = countryCodeMap[extractedCountry].country;
          countryCode = countryCodeMap[extractedCountry].code;
        } else {
          country = extractedCountry;
        }
      }
    }
    
    return {
      name: cityName,
      country,
      countryCode
    };
  } else if (parts.length === 1) {
    // Single part - treat as city name
    return null; // Can't determine country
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
      // Extract from airport codes (arrival airport is the destination)
      const toAirportMatch = booking.location.match(/→\s*([A-Z]{3})/);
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
