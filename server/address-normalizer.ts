/**
 * Address Normalization
 * Intelligently extracts clean city names from complex international addresses
 */

import { getCityFromAirport, findCityByAlternateName } from './airport-city-mapping';

export interface NormalizedAddress {
  city: string;
  country: string;
  rawAddress: string;
  confidence: 'high' | 'medium' | 'low';
}

// Common address patterns to remove
const ZIP_PATTERNS = [
  /\b\d{5,6}\b/g,          // 5-6 digit ZIP codes (20070, 90000, 1360002)
  /\b\d{5}-\d{4}\b/g,      // US ZIP+4 format
];

const PROVINCE_PATTERNS = [
  /\s+Governorate\s*\d*/gi,  // "Luxor Governorate 1360002"
  /\s+Province\s*/gi,
  /\s+Region\s*/gi,
  /\s+District\s*/gi,
  /\s+County\s*/gi,
];

const STREET_PREFIXES = [
  /^(Torneo\s+)?Parque\s+Empresarial\s+/i,
  /^Avenida\s+/i,
  /^Avenue\s+/i,
  /^Calle\s+/i,
  /^Street\s+/i,
  /^Road\s+/i,
  /^Boulevard\s+/i,
  /^Place\s+(du\s+)?/i,  // "Place" or "Place du"
  /^Plaza\s+/i,
  /^Angle\s+/i,
  /^Corniche\s+/i,
  /^Av\.\s+/i,
  /^Rue\s+/i,
];

// Airport and terminal patterns to remove
const AIRPORT_PATTERNS = [
  /\bInternational\s+Airport\b/gi,
  /\bAirport\b/gi,
  /\bTerminal\s+\d+\b/gi,  // Terminal 3
  /\bTerminal\b/gi,
];

const NEIGHBORHOOD_PATTERNS = [
  /,\s*[A-Z][a-z]+\s+Mahallesi/gi,  // Turkish neighborhoods
  /,\s*San\s+Blas-Canillejas/gi,    // Spanish neighborhoods
];

/**
 * Extract country code from address (ES, MA, etc.)
 */
function extractCountryCode(address: string): string | null {
  const match = address.match(/\b([A-Z]{2})\s*$/);
  return match ? match[1] : null;
}

/**
 * Map country codes to full names
 */
const COUNTRY_CODE_MAP: Record<string, string> = {
  'US': 'United States',
  'ES': 'Spain',
  'MA': 'Morocco',
  'EG': 'Egypt',
  'TR': 'Turkey',
  'UK': 'United Kingdom',
  'FR': 'France',
  'DE': 'Germany',
  'IT': 'Italy',
  'NL': 'Netherlands',
  'BE': 'Belgium',
  'CH': 'Switzerland',
  'AT': 'Austria',
  'PT': 'Portugal',
  'GR': 'Greece',
  'AE': 'United Arab Emirates',
  'SA': 'Saudi Arabia',
  'IN': 'India',
  'CN': 'China',
  'JP': 'Japan',
  'KR': 'South Korea',
  'TH': 'Thailand',
  'SG': 'Singapore',
  'AU': 'Australia',
  'NZ': 'New Zealand',
  'BR': 'Brazil',
  'AR': 'Argentina',
  'MX': 'Mexico',
  'CA': 'Canada',
};

/**
 * Known city→country mapping for cases where ZIP codes obscure the country
 */
const CITY_TO_COUNTRY: Record<string, string> = {
  // Morocco
  'Casablanca': 'Morocco',
  'Tangier': 'Morocco',
  'Marrakech': 'Morocco',
  'Fez': 'Morocco',
  'Rabat': 'Morocco',
  // Egypt
  'Cairo': 'Egypt',
  'Luxor': 'Egypt',
  'Aswan': 'Egypt',
  'Alexandria': 'Egypt',
  // Turkey
  'Istanbul': 'Turkey',
  'Ankara': 'Turkey',
  'Antalya': 'Turkey',
  'Arnavutköy': 'Turkey',
  // Spain
  'Madrid': 'Spain',
  'Barcelona': 'Spain',
  'Seville': 'Spain',
  'Sevilla': 'Spain',
  'Valencia': 'Spain',
  'Malaga': 'Spain',
  // Add more as needed
};

/**
 * Normalize complex international address to clean city/country
 */
export function normalizeAddress(rawAddress: string, nearbyAirport?: string): NormalizedAddress {
  let cleaned = rawAddress.trim();
  let confidence: 'high' | 'medium' | 'low' = 'medium';

  // Step 1: Check if this is an airport-adjacent location using alternate names
  const airportMatch = findCityByAlternateName(cleaned);
  if (airportMatch) {
    return {
      city: airportMatch.city,
      country: airportMatch.country,
      rawAddress,
      confidence: 'high'
    };
  }

  // Step 2: Don't use nearby airport as high-confidence - it can misassign hotels
  // We'll use it as fallback later if direct parsing fails

  // Step 3: Extract country code if present
  const countryCode = extractCountryCode(cleaned);
  let country = countryCode ? COUNTRY_CODE_MAP[countryCode] || countryCode : '';
  
  // Remove country code from address
  if (countryCode) {
    cleaned = cleaned.replace(/\b[A-Z]{2}\s*$/, '').trim();
  }

  // Step 4: Remove ZIP codes
  ZIP_PATTERNS.forEach(pattern => {
    cleaned = cleaned.replace(pattern, '').trim();
  });

  // Step 5: Remove provinces/governorates
  PROVINCE_PATTERNS.forEach(pattern => {
    cleaned = cleaned.replace(pattern, '').trim();
  });

  // Step 6: Remove neighborhoods
  NEIGHBORHOOD_PATTERNS.forEach(pattern => {
    cleaned = cleaned.replace(pattern, '').trim();
  });

  // Step 7: Remove airport/terminal patterns
  AIRPORT_PATTERNS.forEach(pattern => {
    cleaned = cleaned.replace(pattern, '').trim();
  });

  // Step 7.5: Remove street prefixes
  STREET_PREFIXES.forEach(pattern => {
    cleaned = cleaned.replace(pattern, '').trim();
  });
  
  // Step 7.6: Remove "Ville" suffix (French for "city")
  cleaned = cleaned.replace(/\s+Ville\s+/gi, ' ').trim();

  // Step 8: Check if a known city name appears in the address
  let cityFromKnownList: string | null = null;
  for (const [knownCity, knownCountry] of Object.entries(CITY_TO_COUNTRY)) {
    // Check if the known city appears as a standalone word
    const regex = new RegExp(`\\b${knownCity}\\b`, 'i');
    if (regex.test(cleaned)) {
      cityFromKnownList = knownCity;
      country = knownCountry;
      confidence = 'high';
      break;
    }
  }

  // Step 9: If we found a known city, use it
  let city = cityFromKnownList || '';
  
  // Step 10: Otherwise, split by comma and take the last meaningful part (usually city)
  if (!city) {
    const parts = cleaned.split(',').map(p => p.trim()).filter(Boolean);
    
    // If we have multiple parts, the city is usually the last or second-to-last
    city = parts[parts.length - 1] || cleaned;
    
    // Check if last part is a country name (common pattern)
    if (parts.length > 1) {
      const potentialCountry = parts[parts.length - 1];
      const knownCountries = Object.values(COUNTRY_CODE_MAP);
      
      if (knownCountries.includes(potentialCountry)) {
        country = potentialCountry;
        city = parts[parts.length - 2] || parts[0];
        confidence = 'high';
      }
    }
  }

  // Step 11: Clean up city name - remove leading numbers, special chars
  city = city
    .replace(/^[^a-zA-Zá-úÁ-Úà-ùÀ-Ùâ-ûÂ-Ûä-üÄ-Üç-ÿÇ-ŸœŒæÆøØåÅñÑğĞıİşŞ\u0600-\u06FF]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Step 10: Handle specific known patterns
  if (city.includes('/')) {
    // "Arnavutköy/İstanbul" → "Istanbul"
    const cityParts = city.split('/').map(p => p.trim());
    city = cityParts[cityParts.length - 1];
  }

  // Step 11: Validate we got something meaningful
  if (!city || city.length < 2) {
    confidence = 'low';
    city = parts[0] || rawAddress;
  }

  // Step 12: If no country detected, try city→country lookup
  if (!country && city) {
    country = CITY_TO_COUNTRY[city] || '';
    if (country) {
      confidence = 'medium'; // Found via city lookup
    }
  }

  // Step 13: If still no country, try to infer from address patterns
  if (!country) {
    if (cleaned.includes('Türkiye') || cleaned.includes('İstanbul')) {
      country = 'Turkey';
    } else if (cleaned.includes('Egypt')) {
      country = 'Egypt';
    } else if (cleaned.includes('Morocco')) {
      country = 'Morocco';
    } else if (cleaned.includes('Spain') || cleaned.includes('Sevilla') || cleaned.includes('Madrid')) {
      country = 'Spain';
    }
  }

  // Step 14: As final fallback, use nearby airport if we still don't have country
  if (!country && nearbyAirport) {
    const airportCity = getCityFromAirport(nearbyAirport);
    if (airportCity) {
      // Only use airport city if we couldn't determine city from address
      if (!city || city.length < 3) {
        city = airportCity.city;
        country = airportCity.country;
        confidence = 'medium';
      } else {
        // Just use the country from airport
        country = airportCity.country;
        confidence = 'medium';
      }
    }
  }

  // Step 15: Validate we have both city and country
  if (!city || !country || city.length < 2 || country.length < 2) {
    confidence = 'low';
  }

  return {
    city,
    country,
    rawAddress,
    confidence
  };
}

/**
 * Extract city from flight route (e.g., "SFO → IST" → Istanbul)
 */
export function extractCityFromFlightRoute(route: string): NormalizedAddress | null {
  // Match patterns like "SFO → IST" or "IST → CAI"
  const match = route.match(/([A-Z]{3})\s*(?:→|->|>)\s*([A-Z]{3})/);
  
  if (match) {
    const destination = match[2];
    const airportCity = getCityFromAirport(destination);
    
    if (airportCity) {
      return {
        city: airportCity.city,
        country: airportCity.country,
        rawAddress: route,
        confidence: 'high'
      };
    }
  }
  
  return null;
}
