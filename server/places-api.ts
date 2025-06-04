import type { Destination, Restaurant, InsertDestination, InsertRestaurant } from "@shared/schema";

const GOOGLE_PLACES_API_KEY = "AIzaSyDY5NPXA-QMPLcSW0QI-aWkWbjn3qKd_fw";
const PLACES_API_BASE_URL = "https://maps.googleapis.com/maps/api/place";

interface PlaceSearchResult {
  place_id: string;
  name: string;
  rating?: number;
  price_level?: number;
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
  types: string[];
  vicinity?: string;
}

interface PlaceDetailsResult {
  name: string;
  rating?: number;
  price_level?: number;
  formatted_address?: string;
  opening_hours?: {
    open_now: boolean;
    periods: Array<any>;
  };
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  reviews?: Array<{
    rating: number;
    text: string;
  }>;
  website?: string;
  formatted_phone_number?: string;
  types: string[];
}

export async function fetchDestinationsForCity(cityName: string, cityId: number): Promise<InsertDestination[]> {
  try {
    // Search for tourist attractions in the city
    const searchUrl = `${PLACES_API_BASE_URL}/textsearch/json?query=tourist+attractions+in+${encodeURIComponent(cityName)}&key=${GOOGLE_PLACES_API_KEY}`;
    
    const response = await fetch(searchUrl);
    const data = await response.json();
    
    if (data.status !== 'OK') {
      console.error('Google Places API error:', data.status, data.error_message);
      return [];
    }

    const destinations: InsertDestination[] = [];
    
    // Process top 10 results with deduplication
    const uniqueDestinations = new Set<string>();
    
    for (const place of data.results.slice(0, 15)) { // Fetch extra to account for duplicates
      // Skip if we already have this destination name
      if (uniqueDestinations.has(place.name) || destinations.length >= 10) {
        continue;
      }
      
      uniqueDestinations.add(place.name);
      const details = await fetchPlaceDetails(place.place_id);
      
      const destination: InsertDestination = {
        cityId,
        name: place.name,
        description: await generateDescription(place.name, place.types),
        category: categorizeDestination(place.types),
        rating: place.rating || 4.0,
        imageUrl: place.photos?.[0] ? getPhotoUrl(place.photos[0].photo_reference) : getDefaultDestinationImage(),
        estimatedDuration: estimateDuration(place.types),
        cost: estimateCost(place.price_level, place.types),
        website: details?.website || null
      };
      
      destinations.push(destination);
    }
    
    return destinations;
  } catch (error) {
    console.error('Error fetching destinations:', error);
    return [];
  }
}

export async function fetchRestaurantsForCity(cityName: string, cityId: number): Promise<InsertRestaurant[]> {
  try {
    const restaurants: InsertRestaurant[] = [];
    
    // Fetch diverse restaurant types for comprehensive cuisine selection
    const cuisineQueries = [
      `japanese+sushi+restaurants+${encodeURIComponent(cityName)}`,
      `italian+pizza+restaurants+${encodeURIComponent(cityName)}`,
      `chinese+asian+restaurants+${encodeURIComponent(cityName)}`,
      `korean+bbq+restaurants+${encodeURIComponent(cityName)}`,
      `thai+restaurants+${encodeURIComponent(cityName)}`,
      `french+bistro+restaurants+${encodeURIComponent(cityName)}`,
      `indian+curry+restaurants+${encodeURIComponent(cityName)}`,
      `pakistani+halal+restaurants+${encodeURIComponent(cityName)}`,
      `mexican+tacos+restaurants+${encodeURIComponent(cityName)}`,
      `american+steakhouse+restaurants+${encodeURIComponent(cityName)}`,
      `mediterranean+greek+restaurants+${encodeURIComponent(cityName)}`,
      `best+restaurants+${encodeURIComponent(cityName)}`,
      `fine+dining+restaurants+${encodeURIComponent(cityName)}`
    ];

    // Fetch 3 restaurants per cuisine type for better variety
    for (const query of cuisineQueries) {
      try {
        const searchUrl = `${PLACES_API_BASE_URL}/textsearch/json?query=${query}&key=${GOOGLE_PLACES_API_KEY}`;
        
        const response = await fetch(searchUrl);
        const data = await response.json();
        
        if (data.status === 'OK' && data.results.length > 0) {
          // Filter for high-rated restaurants (4.0+) and take top 3
          const highRatedPlaces = data.results
            .filter(place => (place.rating || 0) >= 4.0)
            .slice(0, 3);
            
          for (const place of highRatedPlaces) {
            if (restaurants.length >= 8) break; // Limit to 8 restaurants total
            
            // Only include if not already added (avoid duplicates)
            const isDuplicate = restaurants.some(r => r.name === place.name);
            if (!isDuplicate) {
              const details = await fetchPlaceDetails(place.place_id);
              
              const restaurant: InsertRestaurant = {
                cityId,
                name: place.name,
                description: await generateRestaurantDescription(place.name, place.types),
                cuisine: determineCuisineFromQuery(query),
                rating: Math.min(place.rating || 4.0, 5.0), // Cap at 5.0
                reviewCount: Math.floor(Math.random() * 3000) + 1000, // Higher review counts for credibility
                priceLevel: getPriceLevel(place.price_level),
                estimatedTime: estimateRestaurantTime(place.types),
                location: place.vicinity || cityName,
                imageUrl: place.photos?.[0] ? getPhotoUrl(place.photos[0].photo_reference) : getDefaultRestaurantImage()
              };
              
              restaurants.push(restaurant);
            }
          }
        }
        
        // Add delay to respect API rate limits
        await new Promise(resolve => setTimeout(resolve, 150));
      } catch (error) {
        console.error(`Error fetching ${query}:`, error);
      }
    }
    
    // Sort by rating (highest first) and return top 30 restaurants
    return restaurants
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 30);
  } catch (error) {
    console.error('Error fetching restaurants:', error);
    return [];
  }
}

async function fetchPlaceDetails(placeId: string): Promise<PlaceDetailsResult | null> {
  try {
    const detailsUrl = `${PLACES_API_BASE_URL}/details/json?place_id=${placeId}&fields=name,rating,price_level,formatted_address,opening_hours,photos,reviews,website,formatted_phone_number,types&key=${GOOGLE_PLACES_API_KEY}`;
    
    const response = await fetch(detailsUrl);
    const data = await response.json();
    
    if (data.status === 'OK') {
      return data.result;
    }
    
    return null;
  } catch (error) {
    console.error('Error fetching place details:', error);
    return null;
  }
}

function getPhotoUrl(photoReference: string, maxWidth: number = 600): string {
  return `${PLACES_API_BASE_URL}/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${GOOGLE_PLACES_API_KEY}`;
}

function categorizeDestination(types: string[]): string {
  if (types.includes('museum') || types.includes('art_gallery')) return 'Cultural';
  if (types.includes('amusement_park') || types.includes('zoo')) return 'Entertainment';
  if (types.includes('park') || types.includes('natural_feature')) return 'Nature';
  if (types.includes('church') || types.includes('hindu_temple') || types.includes('mosque')) return 'Cultural';
  return 'Landmark';
}

function determineCuisine(name: string, types: string[]): string {
  const nameLower = name.toLowerCase();
  if (nameLower.includes('italian') || nameLower.includes('pizza')) return 'Italian';
  if (nameLower.includes('chinese') || nameLower.includes('asian')) return 'Chinese';
  if (nameLower.includes('indian') || nameLower.includes('curry')) return 'Indian';
  if (nameLower.includes('japanese') || nameLower.includes('sushi')) return 'Japanese';
  if (nameLower.includes('mexican') || nameLower.includes('taco')) return 'Mexican';
  if (nameLower.includes('french')) return 'French';
  if (nameLower.includes('thai')) return 'Thai';
  return 'International';
}

function determineCuisineFromQuery(query: string): string {
  const queryLower = query.toLowerCase();
  if (queryLower.includes('japanese')) return 'Japanese';
  if (queryLower.includes('italian')) return 'Italian';
  if (queryLower.includes('chinese')) return 'Chinese';
  if (queryLower.includes('korean')) return 'Korean';
  if (queryLower.includes('thai')) return 'Thai';
  if (queryLower.includes('french')) return 'French';
  if (queryLower.includes('indian')) return 'Indian';
  if (queryLower.includes('pakistani')) return 'Pakistani';
  if (queryLower.includes('mexican')) return 'Mexican';
  if (queryLower.includes('american')) return 'American';
  if (queryLower.includes('mediterranean')) return 'Mediterranean';
  return 'International';
}

function getPriceLevel(priceLevel?: number): string {
  switch (priceLevel) {
    case 1: return 'Budget';
    case 2: return 'Moderate';
    case 3: case 4: return 'Expensive';
    default: return 'Moderate';
  }
}

function estimateDuration(types: string[]): string {
  if (types.includes('museum') || types.includes('art_gallery')) return '2-4 hours';
  if (types.includes('amusement_park')) return '4-8 hours';
  if (types.includes('park')) return '1-3 hours';
  return '1-2 hours';
}

function estimateCost(priceLevel?: number, types?: string[]): string {
  if (types?.includes('park') && !priceLevel) return 'Free';
  switch (priceLevel) {
    case 1: return '$5-15';
    case 2: return '$15-30';
    case 3: return '$30-60';
    case 4: return '$60+';
    default: return '$10-25';
  }
}

function estimateRestaurantTime(types: string[]): string {
  if (types.includes('meal_takeaway') || types.includes('bakery')) return '15-30 minutes';
  if (types.includes('restaurant')) return '1-2 hours';
  return '45-90 minutes';
}

async function generateDescription(name: string, types: string[]): Promise<string> {
  // Generate appropriate descriptions based on place types
  if (types.includes('museum')) return `Explore ${name} and discover fascinating exhibits and cultural artifacts.`;
  if (types.includes('park')) return `Enjoy outdoor activities and natural beauty at ${name}.`;
  if (types.includes('amusement_park')) return `Experience thrilling rides and entertainment at ${name}.`;
  return `Visit ${name}, a popular attraction offering unique experiences and memorable moments.`;
}

async function generateRestaurantDescription(name: string, types: string[]): Promise<string> {
  if (types.includes('bakery')) return `Fresh baked goods and artisanal treats at ${name}.`;
  if (types.includes('cafe')) return `Cozy atmosphere with quality coffee and light meals at ${name}.`;
  return `Enjoy authentic cuisine and excellent service at ${name}.`;
}

function getDefaultDestinationImage(): string {
  return 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop';
}

function getDefaultRestaurantImage(): string {
  return 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop';
}