import { InsertGooglePlacesCache, GooglePlacesCache } from '@shared/schema';

export interface GooglePlacesRestaurant {
  placeId: string;
  name: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: number;
  formattedAddress?: string;
  photos?: Array<{ name: string; widthPx: number; heightPx: number }>;
  website?: string;
  phoneNumber?: string;
  businessStatus?: string;
  primaryType?: string;
  types?: string[];
  location?: { latitude: number; longitude: number };
}

export interface GooglePlacesSearchParams {
  latitude: number;
  longitude: number;
  radius?: number;
  maxResultCount?: number;
  includedTypes?: string[];
  rankPreference?: 'POPULARITY' | 'DISTANCE';
}

export class GooglePlacesProvider {
  private static instance: GooglePlacesProvider;
  private readonly baseUrl = 'https://places.googleapis.com/v1/places:searchNearby';
  private readonly apiKey: string;

  private constructor() {
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY!;
    if (!this.apiKey) {
      throw new Error('GOOGLE_PLACES_API_KEY environment variable is required');
    }
  }

  static getInstance(): GooglePlacesProvider {
    if (!GooglePlacesProvider.instance) {
      GooglePlacesProvider.instance = new GooglePlacesProvider();
    }
    return GooglePlacesProvider.instance;
  }

  /**
   * Search for restaurants near a specific location using Google Places API (New)
   */
  async searchRestaurants(params: GooglePlacesSearchParams): Promise<GooglePlacesRestaurant[]> {
    try {
      console.log(`[GooglePlaces] 🔍 Searching for restaurants near ${params.latitude}, ${params.longitude}`);

      const payload = {
        includedTypes: params.includedTypes || ['restaurant'],
        maxResultCount: params.maxResultCount || 20,
        locationRestriction: {
          circle: {
            center: {
              latitude: params.latitude,
              longitude: params.longitude
            },
            radius: params.radius || 5000 // 5km default radius
          }
        },
        rankPreference: params.rankPreference || 'POPULARITY'
      };

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': this.apiKey,
          'X-Goog-FieldMask': [
            'places.id',
            'places.displayName',
            'places.rating',
            'places.userRatingCount',
            'places.priceLevel',
            'places.formattedAddress',
            'places.photos',
            'places.websiteUri',
            'places.nationalPhoneNumber',
            'places.businessStatus',
            'places.primaryType',
            'places.types',
            'places.location'
          ].join(',')
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Google Places API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`[GooglePlaces] ✅ Found ${data.places?.length || 0} restaurants`);

      return this.parseRestaurants(data.places || []);
    } catch (error) {
      console.error('[GooglePlaces] ❌ Error searching restaurants:', error);
      throw error;
    }
  }

  /**
   * Search for restaurants by cuisine type near a location
   */
  async searchRestaurantsByCuisine(
    latitude: number, 
    longitude: number, 
    cuisineType: string
  ): Promise<GooglePlacesRestaurant[]> {
    const cuisineMapping: Record<string, string[]> = {
      'chinese': ['chinese_restaurant'],
      'japanese': ['japanese_restaurant', 'sushi_restaurant'],
      'italian': ['italian_restaurant', 'pizza_restaurant'],
      'mexican': ['mexican_restaurant'],
      'indian': ['indian_restaurant'],
      'thai': ['thai_restaurant'],
      'french': ['french_restaurant'],
      'korean': ['korean_restaurant'],
      'vietnamese': ['vietnamese_restaurant'],
      'turkish': ['turkish_restaurant'],
      'greek': ['greek_restaurant'],
      'spanish': ['spanish_restaurant'],
      'lebanese': ['middle_eastern_restaurant'],
      'brazilian': ['brazilian_restaurant'],
      'american': ['american_restaurant'],
      'pakistani': ['pakistani_restaurant'],
      'egyptian': ['egyptian_restaurant']
    };

    const includedTypes = cuisineMapping[cuisineType.toLowerCase()] || ['restaurant'];
    
    return this.searchRestaurants({
      latitude,
      longitude,
      includedTypes,
      maxResultCount: 10
    });
  }

  /**
   * Parse Google Places API response into our restaurant format
   */
  private parseRestaurants(places: any[]): GooglePlacesRestaurant[] {
    return places.map(place => ({
      placeId: place.id,
      name: place.displayName?.text || 'Unknown Restaurant',
      rating: place.rating ? Math.round(place.rating * 10) / 10 : undefined, // Round to 1 decimal
      userRatingCount: place.userRatingCount,
      priceLevel: this.mapPriceLevel(place.priceLevel),
      formattedAddress: place.formattedAddress,
      photos: place.photos,
      website: place.websiteUri,
      phoneNumber: place.nationalPhoneNumber,
      businessStatus: place.businessStatus,
      primaryType: place.primaryType,
      types: place.types || [],
      location: place.location ? {
        latitude: place.location.latitude,
        longitude: place.location.longitude
      } : undefined
    }));
  }

  /**
   * Map Google's price level to our format
   */
  private mapPriceLevel(googlePriceLevel?: string): number | undefined {
    const mapping: Record<string, number> = {
      'PRICE_LEVEL_FREE': 0,
      'PRICE_LEVEL_INEXPENSIVE': 1,
      'PRICE_LEVEL_MODERATE': 2,
      'PRICE_LEVEL_EXPENSIVE': 3,
      'PRICE_LEVEL_VERY_EXPENSIVE': 4
    };
    return googlePriceLevel ? mapping[googlePriceLevel] : undefined;
  }

  /**
   * Convert our restaurant data to Google Places Cache format for storage
   */
  toGooglePlacesCache(
    restaurant: GooglePlacesRestaurant, 
    cityId: number
  ): InsertGooglePlacesCache {
    return {
      cityId,
      placeId: restaurant.placeId,
      name: restaurant.name,
      entityType: 'restaurant',
      rating: restaurant.rating,
      priceLevel: restaurant.priceLevel,
      photoReference: restaurant.photos?.[0]?.name,
      photoUrl: restaurant.photos?.[0] ? this.buildPhotoUrl(restaurant.photos[0].name) : null,
      address: restaurant.formattedAddress,
      website: restaurant.website,
      phoneNumber: restaurant.phoneNumber,
      businessStatus: restaurant.businessStatus,
      types: restaurant.types || [],
      geometry: restaurant.location ? {
        lat: restaurant.location.latitude,
        lng: restaurant.location.longitude
      } : { lat: 0, lng: 0 },
      lastFetched: new Date(),
      isStale: false,
      fetchAttempts: 1
    };
  }

  /**
   * Build Google Places photo URL from photo reference
   */
  private buildPhotoUrl(photoName: string, maxWidth: number = 600, maxHeight: number = 400): string {
    return `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${maxWidth}&maxHeightPx=${maxHeight}&key=${this.apiKey}`;
  }

  /**
   * Get city coordinates for major cities
   */
  getCityCoordinates(cityName: string): { latitude: number; longitude: number } | null {
    const coordinates: Record<string, { latitude: number; longitude: number }> = {
      'tokyo': { latitude: 35.6762, longitude: 139.6503 },
      'cairo': { latitude: 30.0444, longitude: 31.2357 },
      'paris': { latitude: 48.8566, longitude: 2.3522 },
      'london': { latitude: 51.5074, longitude: -0.1278 },
      'new york': { latitude: 40.7128, longitude: -74.0060 },
      'mumbai': { latitude: 19.0760, longitude: 72.8777 },
      'istanbul': { latitude: 41.0082, longitude: 28.9784 },
      'dubai': { latitude: 25.2048, longitude: 55.2708 },
      'bangkok': { latitude: 13.7563, longitude: 100.5018 },
      'singapore': { latitude: 1.3521, longitude: 103.8198 },
      'hong kong': { latitude: 22.3193, longitude: 114.1694 },
      'los angeles': { latitude: 34.0522, longitude: -118.2437 },
      'sydney': { latitude: -33.8688, longitude: 151.2093 },
      'berlin': { latitude: 52.5200, longitude: 13.4050 },
      'amsterdam': { latitude: 52.3676, longitude: 4.9041 },
      'barcelona': { latitude: 41.3851, longitude: 2.1734 },
      'casablanca': { latitude: 33.5731, longitude: -7.5898 }
    };

    return coordinates[cityName.toLowerCase()] || null;
  }
}

export const googlePlacesProvider = GooglePlacesProvider.getInstance();