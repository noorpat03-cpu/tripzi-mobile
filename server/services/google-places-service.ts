import { InsertDestination, InsertRestaurant } from "@shared/schema";

interface GooglePlace {
  place_id: string;
  name: string;
  rating?: number;
  types: string[];
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  price_level?: number;
  business_status?: string;
  website?: string;
  formatted_address?: string;
}

interface GooglePlacesSearchResponse {
  results: GooglePlace[];
  status: string;
  error_message?: string;
  next_page_token?: string;
}

interface GooglePlaceDetailsResponse {
  result: GooglePlace & {
    formatted_phone_number?: string;
    opening_hours?: {
      open_now?: boolean;
      weekday_text: string[];
    };
    reviews?: Array<{
      rating: number;
      text: string;
      time: number;
    }>;
    url?: string;
  };
  status: string;
  error_message?: string;
}

export class GooglePlacesService {
  private apiKey: string;
  private baseUrl = 'https://maps.googleapis.com/maps/api/place';

  constructor() {
    this.apiKey = process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_API_KEY2 || '';
    if (!this.apiKey) {
      throw new Error('Google Places API key not found. Set GOOGLE_PLACES_API_KEY or GOOGLE_API_KEY2.');
    }
  }

  /**
   * Get photo URL from Google Places photo reference
   */
  public getPhotoUrl(photoReference: string, maxWidth = 600): string {
    return `${this.baseUrl}/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${this.apiKey}`;
  }

  /**
   * Autocomplete city search using Google Places Autocomplete API
   */
  async autocompleteCities(input: string): Promise<Array<{
    placeId: string;
    name: string;
    description: string;
    country: string;
    countryCode: string;
    types: string[];
  }>> {
    try {
      const url = new URL(`${this.baseUrl}/autocomplete/json`);
      url.searchParams.append('input', input);
      url.searchParams.append('types', '(cities)');  // Only return cities
      url.searchParams.append('key', this.apiKey);

      console.log(`[GooglePlaces] Autocompleting cities for: ${input}`);
      const response = await fetch(url.toString());
      const data = await response.json();

      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        console.error(`[GooglePlaces] Autocomplete failed:`, data.error_message || data.status);
        return [];
      }

      if (data.status === 'ZERO_RESULTS') {
        return [];
      }

      // Parse predictions to extract city information
      return data.predictions.map((prediction: any) => {
        const parts = prediction.description.split(', ');
        const cityName = parts[0];
        const country = parts[parts.length - 1];
        
        // Extract country code from structured_formatting if available
        const countryCode = prediction.terms?.[prediction.terms.length - 1]?.value?.substring(0, 2).toUpperCase() || 'XX';

        return {
          placeId: prediction.place_id,
          name: cityName,
          description: prediction.description,
          country: country,
          countryCode: countryCode,
          types: prediction.types || []
        };
      });
    } catch (error) {
      console.error(`[GooglePlaces] Autocomplete error:`, error);
      return [];
    }
  }

  /**
   * Get city details from Google Places using Place ID
   */
  async getCityDetails(placeId: string): Promise<{
    name: string;
    country: string;
    countryCode: string;
    latitude: number;
    longitude: number;
    formattedAddress: string;
  } | null> {
    try {
      const url = new URL(`${this.baseUrl}/details/json`);
      url.searchParams.append('place_id', placeId);
      url.searchParams.append('fields', 'name,geometry,address_components,formatted_address');
      url.searchParams.append('key', this.apiKey);

      const response = await fetch(url.toString());
      const data = await response.json();

      if (data.status !== 'OK') {
        console.error(`[GooglePlaces] City details failed:`, data.error_message || data.status);
        return null;
      }

      const result = data.result;
      
      // Extract country and country code from address components
      const countryComponent = result.address_components?.find((comp: any) => 
        comp.types.includes('country')
      );
      
      return {
        name: result.name,
        country: countryComponent?.long_name || 'Unknown',
        countryCode: countryComponent?.short_name || 'XX',
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        formattedAddress: result.formatted_address
      };
    } catch (error) {
      console.error(`[GooglePlaces] City details error:`, error);
      return null;
    }
  }

  /**
   * Search for places near a location
   */
  private async searchPlaces(
    query: string,
    location: string,
    radius = 50000,
    type?: string
  ): Promise<GooglePlace[]> {
    try {
      const url = new URL(`${this.baseUrl}/textsearch/json`);
      url.searchParams.append('query', query);
      url.searchParams.append('location', location);
      url.searchParams.append('radius', radius.toString());
      if (type) {
        url.searchParams.append('type', type);
      }
      url.searchParams.append('key', this.apiKey);

      console.log(`[GooglePlaces] Searching for: ${query} near ${location}`);
      const response = await fetch(url.toString());
      const data: GooglePlacesSearchResponse = await response.json();

      if (data.status !== 'OK') {
        console.error(`[GooglePlaces] Search failed:`, data.error_message || data.status);
        return [];
      }

      console.log(`[GooglePlaces] Found ${data.results.length} results for: ${query}`);
      return data.results.filter(place => place.business_status === 'OPERATIONAL' || !place.business_status);
    } catch (error) {
      console.error(`[GooglePlaces] Search error for ${query}:`, error);
      return [];
    }
  }

  /**
   * Get detailed information about a place
   */
  private async getPlaceDetails(placeId: string): Promise<GooglePlace | null> {
    try {
      const url = new URL(`${this.baseUrl}/details/json`);
      url.searchParams.append('place_id', placeId);
      url.searchParams.append('fields', 'name,rating,photos,geometry,price_level,website,formatted_address,url,opening_hours,formatted_phone_number');
      url.searchParams.append('key', this.apiKey);

      const response = await fetch(url.toString());
      const data: GooglePlaceDetailsResponse = await response.json();

      if (data.status !== 'OK') {
        console.error(`[GooglePlaces] Details failed for ${placeId}:`, data.error_message || data.status);
        return null;
      }

      return data.result;
    } catch (error) {
      console.error(`[GooglePlaces] Details error for ${placeId}:`, error);
      return null;
    }
  }

  /**
   * Convert Google Place to Destination format
   */
  private googlePlaceToDestination(place: GooglePlace, cityId: number): InsertDestination {
    const photo = place.photos?.[0];
    const imageUrl = photo ? this.getPhotoUrl(photo.photo_reference, 600) : '';

    // Determine category from Google place types
    let category = 'Attraction';
    if (place.types.includes('museum')) category = 'Museum';
    else if (place.types.includes('park')) category = 'Park';
    else if (place.types.includes('church') || place.types.includes('mosque') || place.types.includes('synagogue')) category = 'Religious';
    else if (place.types.includes('tourist_attraction')) category = 'Tourist Attraction';
    else if (place.types.includes('natural_feature')) category = 'Natural';
    else if (place.types.includes('establishment')) category = 'Landmark';

    // Estimate cost and duration based on category and rating
    let cost = 'Free';
    let estimatedDuration = '1-2 hours';
    
    if (place.price_level !== undefined) {
      const priceMap = ['Free', '$5-15', '$15-30', '$30-50', '$50+'];
      cost = priceMap[place.price_level] || 'Varies';
    }

    if (category === 'Museum') {
      estimatedDuration = '2-3 hours';
      if (cost === 'Free') cost = '$10-25';
    } else if (category === 'Park' || category === 'Natural') {
      estimatedDuration = '1-4 hours';
      cost = 'Free';
    }

    return {
      cityId,
      name: place.name,
      description: `Visit ${place.name}, a popular attraction offering unique experiences and memorable moments.`,
      category,
      rating: place.rating || 4.0,
      imageUrl,
      estimatedDuration,
      cost,
      website: place.website || null
    };
  }

  /**
   * Convert Google Place to Restaurant format
   */
  private googlePlaceToRestaurant(place: GooglePlace, cityId: number, cityName: string): InsertRestaurant {
    const photo = place.photos?.[0];
    const imageUrl = photo ? this.getPhotoUrl(photo.photo_reference, 600) : '';

    // Determine cuisine from Google place types
    let cuisine = 'International';
    if (place.types.includes('japanese_restaurant')) cuisine = 'Japanese';
    else if (place.types.includes('chinese_restaurant')) cuisine = 'Chinese';
    else if (place.types.includes('italian_restaurant')) cuisine = 'Italian';
    else if (place.types.includes('french_restaurant')) cuisine = 'French';
    else if (place.types.includes('indian_restaurant')) cuisine = 'Indian';
    else if (place.types.includes('mexican_restaurant')) cuisine = 'Mexican';
    else if (place.types.includes('american_restaurant')) cuisine = 'American';
    else if (place.types.includes('mediterranean_restaurant')) cuisine = 'Mediterranean';
    else if (place.types.includes('seafood_restaurant')) cuisine = 'Seafood';
    else if (place.types.includes('cafe')) cuisine = 'Cafe';
    else if (place.types.includes('bakery')) cuisine = 'Bakery';

    // Estimate price based on Google price_level
    let priceRange = '$15-30';
    if (place.price_level !== undefined) {
      const priceMap = ['$5-15', '$15-30', '$30-60', '$60-100', '$100+'];
      priceRange = priceMap[place.price_level] || '$15-30';
    }

    return {
      cityId,
      name: place.name,
      description: `Experience authentic flavors at ${place.name}, offering exceptional ${cuisine.toLowerCase()} cuisine and memorable dining experiences.`,
      cuisine,
      rating: place.rating || 4.0,
      reviewCount: 100, // Default review count - Google doesn't provide this easily in basic search
      priceLevel: priceRange,
      estimatedTime: '60-90 min', // Default dining time
      location: place.formatted_address?.split(',')[0] || cityName, // Use first part of address or city name
      imageUrl
    };
  }

  /**
   * Fetch top destinations for a city
   */
  async fetchDestinationsForCity(cityName: string, countryName: string, cityId: number, lat: number, lng: number): Promise<InsertDestination[]> {
    console.log(`[GooglePlaces] 🎯 Fetching destinations for ${cityName}, ${countryName}`);
    
    const location = `${lat},${lng}`;
    const queries = [
      `top tourist attractions ${cityName} ${countryName}`,
      `must visit places ${cityName}`,
      `best sightseeing ${cityName}`,
      `famous landmarks ${cityName}`
    ];

    const allPlaces: GooglePlace[] = [];
    
    for (const query of queries) {
      const places = await this.searchPlaces(query, location, 50000, 'tourist_attraction');
      allPlaces.push(...places);
      
      // Add small delay between requests to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Remove duplicates by place_id and limit to top 10
    const uniquePlaces = allPlaces.filter((place, index, self) => 
      index === self.findIndex(p => p.place_id === place.place_id)
    );

    // Sort by rating and select top destinations
    const topPlaces = uniquePlaces
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 10);

    console.log(`[GooglePlaces] ✅ Found ${topPlaces.length} unique destinations for ${cityName}`);
    
    return topPlaces.map(place => this.googlePlaceToDestination(place, cityId));
  }

  /**
   * Fetch top restaurants for a city
   */
  async fetchRestaurantsForCity(cityName: string, countryName: string, cityId: number, lat: number, lng: number): Promise<InsertRestaurant[]> {
    console.log(`[GooglePlaces] 🍽️ Fetching restaurants for ${cityName}, ${countryName}`);
    
    const location = `${lat},${lng}`;
    const queries = [
      `best restaurants ${cityName} ${countryName}`,
      `top rated dining ${cityName}`,
      `must try food ${cityName}`,
      `popular restaurants ${cityName}`
    ];

    const allPlaces: GooglePlace[] = [];
    
    for (const query of queries) {
      const places = await this.searchPlaces(query, location, 25000, 'restaurant');
      allPlaces.push(...places);
      
      // Add small delay between requests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Remove duplicates and limit to top 10
    const uniquePlaces = allPlaces.filter((place, index, self) => 
      index === self.findIndex(p => p.place_id === place.place_id)
    );

    // Sort by rating and select top restaurants
    const topPlaces = uniquePlaces
      .filter(place => place.rating && place.rating >= 3.5) // Only include well-rated restaurants
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 10);

    console.log(`[GooglePlaces] ✅ Found ${topPlaces.length} unique restaurants for ${cityName}`);
    
    return topPlaces.map(place => this.googlePlaceToRestaurant(place, cityId, cityName));
  }
}

// Export singleton instance
export const googlePlacesService = new GooglePlacesService();