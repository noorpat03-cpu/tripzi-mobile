/**
 * GeoContextResolver - Global location intelligence using coordinates
 * Works for ANY location worldwide without requiring database entries
 * 
 * Features:
 * - Weather data from coordinates (OpenWeather/OpenMeteo)
 * - Reverse geocoding to get city/country context
 * - Timezone resolution from coordinates
 * - Currency lookup from country
 * - Nearest major city mapping (Gilbert → Phoenix)
 */

import { geocodingManager } from './providers/geocoding';
import { getTimezoneFromCoordinates } from './timezone-lookup';

interface GeoContext {
  // Location info
  city: string;
  state?: string;
  country: string;
  countryCode: string;
  
  // Weather & time
  temperature: number | null;
  weatherDescription: string;
  localTime: string;
  timezone: string;
  
  // Financial
  currency: string;
  currencySymbol: string;
  
  // Coordinates
  latitude: number;
  longitude: number;
  
  // Fallback info (if not in cities database)
  nearestMajorCity?: string;
}

// Cache for coordinate-based lookups (1 hour TTL)
const geoContextCache = new Map<string, { data: GeoContext; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

// Currency map by country code
const currencyMap: Record<string, { code: string; symbol: string }> = {
  'US': { code: 'USD', symbol: '$' },
  'CA': { code: 'CAD', symbol: 'C$' },
  'GB': { code: 'GBP', symbol: '£' },
  'EU': { code: 'EUR', symbol: '€' },
  'DE': { code: 'EUR', symbol: '€' },
  'FR': { code: 'EUR', symbol: '€' },
  'ES': { code: 'EUR', symbol: '€' },
  'IT': { code: 'EUR', symbol: '€' },
  'JP': { code: 'JPY', symbol: '¥' },
  'CN': { code: 'CNY', symbol: '¥' },
  'IN': { code: 'INR', symbol: '₹' },
  'AU': { code: 'AUD', symbol: 'A$' },
  'MX': { code: 'MXN', symbol: '$' },
  'BR': { code: 'BRL', symbol: 'R$' },
  'ZA': { code: 'ZAR', symbol: 'R' },
  'CH': { code: 'CHF', symbol: 'Fr' },
  'AE': { code: 'AED', symbol: 'د.إ' },
  'SA': { code: 'SAR', symbol: '﷼' },
  'EG': { code: 'EGP', symbol: '£' },
  'TR': { code: 'TRY', symbol: '₺' },
  'RU': { code: 'RUB', symbol: '₽' },
  'KR': { code: 'KRW', symbol: '₩' },
  'SG': { code: 'SGD', symbol: 'S$' },
  'TH': { code: 'THB', symbol: '฿' },
  'ID': { code: 'IDR', symbol: 'Rp' },
  'MY': { code: 'MYR', symbol: 'RM' },
  'PH': { code: 'PHP', symbol: '₱' },
  'VN': { code: 'VND', symbol: '₫' },
  'NZ': { code: 'NZD', symbol: 'NZ$' },
  'AR': { code: 'ARS', symbol: '$' },
  'CL': { code: 'CLP', symbol: '$' },
  'CO': { code: 'COP', symbol: '$' },
  'PE': { code: 'PEN', symbol: 'S/' },
};

/**
 * Get complete geo-context from coordinates
 * Works globally - no database required!
 */
export async function resolveGeoContext(latitude: number, longitude: number): Promise<GeoContext | null> {
  try {
    const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    
    // Check cache
    const cached = geoContextCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log(`[GeoResolver] Using cached context for ${cacheKey}`);
      return cached.data;
    }

    console.log(`[GeoResolver] Resolving context for coordinates: ${latitude}, ${longitude}`);

    // 1. Reverse geocode to get city/country
    const locationData = await reverseGeocode(latitude, longitude);
    if (!locationData) {
      console.log(`[GeoResolver] Reverse geocoding failed`);
      return null;
    }

    // 2. Get timezone
    const timezoneData = await getTimezoneFromCoordinates(latitude, longitude);
    
    // 3. Get weather
    const weatherData = await getWeatherFromCoordinates(latitude, longitude);
    
    // 4. Calculate local time
    const now = new Date();
    const localTime = now.toLocaleString('en-US', {
      timeZone: timezoneData.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // 5. Get currency from country code
    const currencyInfo = currencyMap[locationData.countryCode] || { code: 'USD', symbol: '$' };

    const geoContext: GeoContext = {
      city: locationData.city,
      state: locationData.state,
      country: locationData.country,
      countryCode: locationData.countryCode,
      temperature: weatherData?.temperature || null,
      weatherDescription: weatherData?.description || 'N/A',
      localTime,
      timezone: timezoneData.timezone,
      currency: currencyInfo.code,
      currencySymbol: currencyInfo.symbol,
      latitude,
      longitude,
      nearestMajorCity: locationData.nearestMajorCity
    };

    // Cache the result
    geoContextCache.set(cacheKey, {
      data: geoContext,
      timestamp: Date.now()
    });

    console.log(`[GeoResolver] ✅ Resolved: ${geoContext.city}, ${geoContext.country} (${geoContext.timezone})`);
    return geoContext;

  } catch (error) {
    console.error(`[GeoResolver] Error resolving geo-context:`, error);
    return null;
  }
}

/**
 * Reverse geocode coordinates to city/country info
 */
async function reverseGeocode(lat: number, lon: number): Promise<{
  city: string;
  state?: string;
  country: string;
  countryCode: string;
  nearestMajorCity?: string;
} | null> {
  try {
    const mapboxToken = process.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!mapboxToken) {
      console.error('[GeoResolver] Mapbox token not configured');
      return null;
    }

    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lon},${lat}.json?access_token=${mapboxToken}&types=place,locality,district,region`;
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Mapbox reverse geocoding failed: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.features || data.features.length === 0) {
      console.log('[GeoResolver] No features found in reverse geocode');
      return null;
    }

    const feature = data.features[0];
    let city = feature.text;
    let state = '';
    let country = '';
    let countryCode = '';

    // Extract from context
    if (feature.context) {
      // Get state/region
      const regionContext = feature.context.find((ctx: any) => ctx.id.startsWith('region'));
      if (regionContext) {
        state = regionContext.text;
      }

      // Get country
      const countryContext = feature.context.find((ctx: any) => ctx.id.startsWith('country'));
      if (countryContext) {
        country = countryContext.text;
        countryCode = countryContext.short_code?.toUpperCase() || '';
      }
    }

    // If this is a suburb/district, try to find nearest major city
    let nearestMajorCity: string | undefined;
    if (feature.place_type?.includes('district') || feature.place_type?.includes('locality')) {
      const placeContext = feature.context?.find((ctx: any) => ctx.id.startsWith('place'));
      if (placeContext) {
        nearestMajorCity = placeContext.text;
        console.log(`[GeoResolver] ${city} is a suburb/district of ${nearestMajorCity}`);
      }
    }

    return {
      city,
      state,
      country,
      countryCode,
      nearestMajorCity
    };

  } catch (error) {
    console.error('[GeoResolver] Reverse geocoding error:', error);
    return null;
  }
}

/**
 * Get weather from coordinates using OpenWeather
 */
async function getWeatherFromCoordinates(lat: number, lon: number): Promise<{
  temperature: number;
  description: string;
} | null> {
  try {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      console.log('[GeoResolver] OpenWeather API key not configured');
      return null;
    }

    const weatherResponse = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
    );

    if (!weatherResponse.ok) {
      console.log(`[GeoResolver] Weather API returned ${weatherResponse.status}`);
      return null;
    }

    const weatherData = await weatherResponse.json();
    
    return {
      temperature: Math.round(weatherData.main.temp),
      description: weatherData.weather[0].description
    };
    
  } catch (error) {
    console.error('[GeoResolver] Weather fetch error:', error);
    return null;
  }
}

/**
 * Get geo-context from city name (existing flow, for backwards compatibility)
 */
export async function resolveGeoContextFromCity(cityName: string): Promise<GeoContext | null> {
  try {
    // Use geocoding to get coordinates
    const geocodingResult = await geocodingManager.validateCity(cityName);
    
    if (!geocodingResult.isValid || !geocodingResult.suggestedData) {
      console.log(`[GeoResolver] Could not geocode ${cityName}`);
      return null;
    }

    const { latitude, longitude } = geocodingResult.suggestedData;
    
    // Use coordinate-based resolution
    return resolveGeoContext(latitude, longitude);

  } catch (error) {
    console.error(`[GeoResolver] Error resolving city ${cityName}:`, error);
    return null;
  }
}
