// Provider abstractions for geocoding services
// Supports Mapbox (primary, 100k free) and OpenStreetMap Nominatim (fallback)

export interface GeocodingResult {
  isValid: boolean;
  suggestedData?: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    formattedAddress: string;
    placeId?: string; // Optional for API-specific identifiers
  };
  error?: string;
}

export interface GeocodingProvider {
  validateCity(cityName: string, country?: string): Promise<GeocodingResult>;
  reverseGeocode(latitude: number, longitude: number): Promise<GeocodingResult>;
  getName(): string;
}

// Simple TTL-based in-memory cache
class GeocodingCache {
  private cache = new Map<string, { data: GeocodingResult; timestamp: number }>();
  private ttl = 24 * 60 * 60 * 1000; // 24 hours TTL

  private getCacheKey(type: string, params: any[]): string {
    return `${type}:${params.join('|')}`;
  }

  get(type: string, params: any[]): GeocodingResult | null {
    const key = this.getCacheKey(type, params);
    const cached = this.cache.get(key);
    
    if (!cached) return null;
    
    if (Date.now() - cached.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return cached.data;
  }

  set(type: string, params: any[], data: GeocodingResult): void {
    const key = this.getCacheKey(type, params);
    this.cache.set(key, { data, timestamp: Date.now() });
    
    // Simple cleanup: remove expired entries when cache gets large
    if (this.cache.size > 1000) {
      const now = Date.now();
      for (const [cacheKey, entry] of Array.from(this.cache.entries())) {
        if (now - entry.timestamp > this.ttl) {
          this.cache.delete(cacheKey);
        }
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }
}

// Shared cache instance
const geocodingCache = new GeocodingCache();

// Country name normalization
function normalizeCountryName(country: string): string {
  const countryMappings: { [key: string]: string } = {
    "USA": "United States",
    "US": "United States", 
    "United States of America": "United States",
    "UK": "United Kingdom",
    "Britain": "United Kingdom",
    "Great Britain": "United Kingdom",
    "UAE": "United Arab Emirates",
    "Russia": "Russian Federation",
    "South Korea": "Republic of Korea",
    "North Korea": "Democratic People's Republic of Korea"
  };
  
  return countryMappings[country] || country;
}

// Mapbox Geocoding Provider (Primary - 100k free requests)
export class MapboxGeocoder implements GeocodingProvider {
  private apiKey: string;
  private baseUrl = 'https://api.mapbox.com/geocoding/v5/mapbox.places';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  getName(): string {
    return 'Mapbox';
  }

  async validateCity(cityName: string, country?: string): Promise<GeocodingResult> {
    // Check cache first
    const cached = geocodingCache.get('validate', [cityName, country || '']);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for city validation: ${cityName}`);
      return cached;
    }

    if (!this.apiKey) {
      return {
        isValid: false,
        error: "Mapbox API key not configured"
      };
    }

    try {
      const query = country ? `${cityName}, ${country}` : cityName;
      const url = `${this.baseUrl}/${encodeURIComponent(query)}.json?access_token=${this.apiKey}&types=place&language=en&limit=1`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (!data.features || data.features.length === 0) {
        const result: GeocodingResult = {
          isValid: false,
          error: "City not found in Mapbox database"
        };
        geocodingCache.set('validate', [cityName, country || ''], result);
        return result;
      }

      const feature = data.features[0];
      
      // Verify it's actually a city/place
      if (!feature.place_type?.includes('place')) {
        const result: GeocodingResult = {
          isValid: false,
          error: "Location is not recognized as a city"
        };
        geocodingCache.set('validate', [cityName, country || ''], result);
        return result;
      }

      // Extract country from context
      let extractedCountry = "Unknown";
      if (feature.context) {
        const countryContext = feature.context.find((ctx: any) => ctx.id.startsWith('country'));
        if (countryContext) {
          extractedCountry = countryContext.text;
        }
      }

      const result: GeocodingResult = {
        isValid: true,
        suggestedData: {
          name: feature.text,
          country: normalizeCountryName(extractedCountry),
          latitude: feature.center[1], // Mapbox uses [lng, lat]
          longitude: feature.center[0],
          formattedAddress: feature.place_name,
          placeId: feature.id
        }
      };

      geocodingCache.set('validate', [cityName, country || ''], result);
      console.log(`[${this.getName()}] Successfully validated city: ${cityName}`);
      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error validating city:`, error);
      const result: GeocodingResult = {
        isValid: false,
        error: "Failed to validate city"
      };
      geocodingCache.set('validate', [cityName, country || ''], result);
      return result;
    }
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodingResult> {
    // Check cache first
    const cached = geocodingCache.get('reverse', [latitude, longitude]);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for reverse geocoding: ${latitude},${longitude}`);
      return cached;
    }

    if (!this.apiKey) {
      return {
        isValid: false,
        error: "Mapbox API key not configured"
      };
    }

    try {
      const url = `${this.baseUrl}/${longitude},${latitude}.json?access_token=${this.apiKey}&types=place&language=en&limit=1`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (!data.features || data.features.length === 0) {
        const result: GeocodingResult = {
          isValid: false,
          error: "Location not found"
        };
        geocodingCache.set('reverse', [latitude, longitude], result);
        return result;
      }

      const feature = data.features[0];
      
      // Extract country from context
      let extractedCountry = "Unknown";
      if (feature.context) {
        const countryContext = feature.context.find((ctx: any) => ctx.id.startsWith('country'));
        if (countryContext) {
          extractedCountry = countryContext.text;
        }
      }

      const result: GeocodingResult = {
        isValid: true,
        suggestedData: {
          name: feature.text,
          country: normalizeCountryName(extractedCountry),
          latitude: feature.center[1],
          longitude: feature.center[0],
          formattedAddress: feature.place_name,
          placeId: feature.id
        }
      };

      geocodingCache.set('reverse', [latitude, longitude], result);
      console.log(`[${this.getName()}] Successfully reverse geocoded: ${latitude},${longitude}`);
      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error reverse geocoding:`, error);
      const result: GeocodingResult = {
        isValid: false,
        error: "Failed to reverse geocode location"
      };
      geocodingCache.set('reverse', [latitude, longitude], result);
      return result;
    }
  }
}

// OpenStreetMap Nominatim Provider (Fallback - Free but rate limited)
export class NominatimGeocoder implements GeocodingProvider {
  private baseUrl = 'https://nominatim.openstreetmap.org';
  private userAgent: string;

  constructor(userAgent: string = 'Purvice-Travel-Platform/1.0') {
    this.userAgent = userAgent;
  }

  getName(): string {
    return 'Nominatim (OpenStreetMap)';
  }

  async validateCity(cityName: string, country?: string): Promise<GeocodingResult> {
    // Check cache first
    const cached = geocodingCache.get('nominatim_validate', [cityName, country || '']);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for city validation: ${cityName}`);
      return cached;
    }

    try {
      // Rate limiting: wait 1 second between requests to respect Nominatim usage policy
      await new Promise(resolve => setTimeout(resolve, 1000));

      const query = country ? `${cityName}, ${country}` : cityName;
      const params = new URLSearchParams({
        q: query,
        format: 'json',
        limit: '1',
        addressdetails: '1',
        'accept-language': 'en'
      });

      const url = `${this.baseUrl}/search?${params}`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.userAgent
        }
      });

      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        const result: GeocodingResult = {
          isValid: false,
          error: "City not found in OpenStreetMap database"
        };
        geocodingCache.set('nominatim_validate', [cityName, country || ''], result);
        return result;
      }

      const place = data[0];
      
      // Check if it's a valid city/place
      const validTypes = ['city', 'town', 'village', 'municipality', 'administrative'];
      const placeType = place.type?.toLowerCase() || place.class?.toLowerCase() || '';
      const isValidPlace = validTypes.some(type => placeType.includes(type)) || 
                          place.addresstype === 'city' ||
                          place.addresstype === 'town';

      if (!isValidPlace) {
        const result: GeocodingResult = {
          isValid: false,
          error: "Location is not recognized as a city"
        };
        geocodingCache.set('nominatim_validate', [cityName, country || ''], result);
        return result;
      }

      // Extract country
      const extractedCountry = place.address?.country || 
                              place.display_name?.split(', ').slice(-1)[0] || 
                              "Unknown";

      const result: GeocodingResult = {
        isValid: true,
        suggestedData: {
          name: place.address?.city || place.address?.town || place.address?.village || place.name,
          country: normalizeCountryName(extractedCountry),
          latitude: parseFloat(place.lat),
          longitude: parseFloat(place.lon),
          formattedAddress: place.display_name,
          placeId: place.place_id?.toString()
        }
      };

      geocodingCache.set('nominatim_validate', [cityName, country || ''], result);
      console.log(`[${this.getName()}] Successfully validated city: ${cityName}`);
      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error validating city:`, error);
      const result: GeocodingResult = {
        isValid: false,
        error: "Failed to validate city"
      };
      geocodingCache.set('nominatim_validate', [cityName, country || ''], result);
      return result;
    }
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodingResult> {
    // Check cache first
    const cached = geocodingCache.get('nominatim_reverse', [latitude, longitude]);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for reverse geocoding: ${latitude},${longitude}`);
      return cached;
    }

    try {
      // Rate limiting: wait 1 second between requests
      await new Promise(resolve => setTimeout(resolve, 1000));

      const params = new URLSearchParams({
        lat: latitude.toString(),
        lon: longitude.toString(),
        format: 'json',
        addressdetails: '1',
        'accept-language': 'en'
      });

      const url = `${this.baseUrl}/reverse?${params}`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.userAgent
        }
      });

      const data = await response.json();

      if (!data || data.error) {
        const result: GeocodingResult = {
          isValid: false,
          error: "Location not found"
        };
        geocodingCache.set('nominatim_reverse', [latitude, longitude], result);
        return result;
      }

      const extractedCountry = data.address?.country || 
                              data.display_name?.split(', ').slice(-1)[0] || 
                              "Unknown";

      const result: GeocodingResult = {
        isValid: true,
        suggestedData: {
          name: data.address?.city || data.address?.town || data.address?.village || data.name || "Unknown",
          country: normalizeCountryName(extractedCountry),
          latitude: parseFloat(data.lat),
          longitude: parseFloat(data.lon),
          formattedAddress: data.display_name,
          placeId: data.place_id?.toString()
        }
      };

      geocodingCache.set('nominatim_reverse', [latitude, longitude], result);
      console.log(`[${this.getName()}] Successfully reverse geocoded: ${latitude},${longitude}`);
      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error reverse geocoding:`, error);
      const result: GeocodingResult = {
        isValid: false,
        error: "Failed to reverse geocode location"
      };
      geocodingCache.set('nominatim_reverse', [latitude, longitude], result);
      return result;
    }
  }
}

// Provider factory with fallback chain
export class GeocodingProviderManager {
  private providers: GeocodingProvider[] = [];

  constructor() {
    // Add Mapbox as primary provider if available
    const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
    if (mapboxToken) {
      this.providers.push(new MapboxGeocoder(mapboxToken));
      console.log('[GeocodingProviderManager] Added Mapbox as primary provider');
    }

    // Add Nominatim as fallback
    const nominatimUserAgent = process.env.NOMINATIM_USER_AGENT || 'Purvice-Travel-Platform/1.0';
    this.providers.push(new NominatimGeocoder(nominatimUserAgent));
    console.log('[GeocodingProviderManager] Added Nominatim as fallback provider');
  }

  async validateCity(cityName: string, country?: string): Promise<GeocodingResult> {
    let lastError: string = "No geocoding providers available";
    
    for (const provider of this.providers) {
      try {
        console.log(`[GeocodingProviderManager] Trying ${provider.getName()} for city validation: ${cityName}`);
        const result = await provider.validateCity(cityName, country);
        
        if (result.isValid) {
          console.log(`[GeocodingProviderManager] Successfully validated with ${provider.getName()}`);
          return result;
        }
        
        lastError = result.error || "Unknown error";
      } catch (error) {
        console.warn(`[GeocodingProviderManager] Provider ${provider.getName()} failed:`, error);
        lastError = error instanceof Error ? error.message : String(error);
        continue;
      }
    }

    return {
      isValid: false,
      error: `All geocoding providers failed. Last error: ${lastError}`
    };
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodingResult> {
    let lastError: string = "No geocoding providers available";
    
    for (const provider of this.providers) {
      try {
        console.log(`[GeocodingProviderManager] Trying ${provider.getName()} for reverse geocoding: ${latitude},${longitude}`);
        const result = await provider.reverseGeocode(latitude, longitude);
        
        if (result.isValid) {
          console.log(`[GeocodingProviderManager] Successfully reverse geocoded with ${provider.getName()}`);
          return result;
        }
        
        lastError = result.error || "Unknown error";
      } catch (error) {
        console.warn(`[GeocodingProviderManager] Provider ${provider.getName()} failed:`, error);
        lastError = error instanceof Error ? error.message : String(error);
        continue;
      }
    }

    return {
      isValid: false,
      error: `All geocoding providers failed. Last error: ${lastError}`
    };
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.getName());
  }
}

// Export default instance
export const geocodingManager = new GeocodingProviderManager();