import { GooglePlacesProvider, GooglePlacesRestaurant } from '../providers/google-places';

interface SearchedRestaurant {
  name: string;
  description: string;
  rating: number;
  reviewCount: number;
  priceLevel: string;
  estimatedTime: string;
  location: string;
  imageUrl: string;
  searchUrl: string;
}

export async function searchAndExtractRestaurants(
  searchQuery: string,
  cityName: string,
  cuisineType: string
): Promise<SearchedRestaurant[]> {
  try {
    console.log(`[WebSearch] 🔍 Searching for: "${searchQuery}"`);
    
    // Handle "all" cuisine type for general restaurant search
    const isAllCuisine = cuisineType.toLowerCase() === 'all' || cuisineType.toLowerCase() === 'international';
    const searchCuisineType = isAllCuisine ? '' : cuisineType;
    const displayCuisineType = isAllCuisine ? 'top' : cuisineType;
    
    console.log(`[WebSearch] ✅ Finding real ${displayCuisineType} restaurants in ${cityName}`);
    
    // Use real Google Places API for restaurant discovery
    console.log(`[WebSearch] 🔍 Using Google Places API for primary search...`);
    
    let discoveredRestaurants = await realGooglePlacesSearch(cityName, cuisineType, searchQuery);
    if (discoveredRestaurants.length > 0) {
      console.log(`[WebSearch] ✅ Found ${discoveredRestaurants.length} real restaurants via Google Places API`);
      return discoveredRestaurants;
    }
    
    // If primary search fails, log the failure but don't try fallback strategies
    // Only real Google Places API results are allowed - no simulated fallbacks
    console.log(`[WebSearch] 🔍 Google Places API found no ${cuisineType} restaurants in ${cityName}`);
    console.log(`[WebSearch] ✅ Returning empty results - only authentic establishments from Google Places allowed`);
    
    console.log(`[WebSearch] ⚠️ No authentic ${cuisineType} restaurants found for ${cityName} via any search strategy`);
    return [];
    
  } catch (error) {
    console.error(`[WebSearch] ❌ Search failed:`, error);
    
    // Return empty array instead of fake restaurants
    return [];
  }
}

async function realGooglePlacesSearch(
  cityName: string, 
  cuisineType: string, 
  searchStrategy: string
): Promise<SearchedRestaurant[]> {
  try {
    console.log(`[WebSearch] 🔍 Using Google Places API for: ${searchStrategy}`);
    
    // Get city coordinates
    const coordinates = await getCityCoordinates(cityName);
    if (!coordinates) {
      console.log(`[WebSearch] ❌ No coordinates found for ${cityName}`);
      return [];
    }
    
    console.log(`[WebSearch] 📍 Found coordinates for ${cityName}: ${coordinates.latitude}, ${coordinates.longitude}`);
    
    // Use Google Places API to search for real restaurants
    const googlePlacesProvider = GooglePlacesProvider.getInstance();
    
    let restaurants: GooglePlacesRestaurant[] = [];
    
    // Use specific cuisine search if not "all"
    if (cuisineType.toLowerCase() !== 'all' && cuisineType.toLowerCase() !== 'international') {
      restaurants = await googlePlacesProvider.searchRestaurantsByCuisine(
        coordinates.latitude,
        coordinates.longitude,
        cuisineType
      );
    } else {
      // General restaurant search
      restaurants = await googlePlacesProvider.searchRestaurants({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        radius: 5000,
        maxResultCount: 10
      });
    }
    
    console.log(`[WebSearch] ✅ Google Places API found ${restaurants.length} real restaurants for ${cuisineType} in ${cityName}`);
    
    // Convert Google Places results to SearchedRestaurant format
    return restaurants.map(convertGooglePlaceToSearchedRestaurant);
    
  } catch (error) {
    console.error(`[WebSearch] ❌ Google Places API error:`, error);
    return [];
  }
}

async function getCityCoordinates(cityName: string): Promise<{ latitude: number; longitude: number } | null> {
  try {
    // First, try the database lookup (most reliable)
    const { storage } = await import("../storage");
    const city = await storage.getCityByName(cityName);
    
    if (city && city.latitude && city.longitude) {
      return {
        latitude: city.latitude,
        longitude: city.longitude
      };
    }
    
    console.log(`[WebSearch] ⚠️ No coordinates found in database for ${cityName}`);
    return null;
    
  } catch (error) {
    console.error(`[WebSearch] ❌ Error getting coordinates for ${cityName}:`, error);
    return null;
  }
}

function convertGooglePlaceToSearchedRestaurant(place: GooglePlacesRestaurant): SearchedRestaurant {
  // Convert price level number to string
  let priceLevel = '$';
  if (place.priceLevel === 2) priceLevel = '$$';
  else if (place.priceLevel === 3) priceLevel = '$$$';
  else if (place.priceLevel === 4) priceLevel = '$$$$';
  
  // Generate search URL
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(place.name + ' ' + (place.formattedAddress || ''))}`;
  
  return {
    name: place.name,
    description: place.formattedAddress || `Restaurant serving quality cuisine with a ${place.rating || 4.0} star rating.`,
    rating: place.rating || 4.0,
    reviewCount: place.userRatingCount || 0,
    priceLevel,
    estimatedTime: '20-30 min', // Default estimate
    location: place.formattedAddress?.split(',')[0] || 'City Center',
    imageUrl: getImageForCuisine('restaurant'), // Use default restaurant image
    searchUrl
  };
}

function getImageForCuisine(cuisineType: string): string {
  const imageMap: Record<string, string> = {
    'american': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400',
    'italian': 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&h=400',
    'chinese': 'https://images.unsplash.com/photo-1555126634-323283e090fa?w=600&h=400',
    'indian': 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=600&h=400',
    'japanese': 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600&h=400',
    'mexican': 'https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=600&h=400',
    'thai': 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&h=400',
    'french': 'https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?w=600&h=400',
    'mediterranean': 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&h=400',
    'greek': 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&h=400',
    'brazilian': 'https://images.unsplash.com/photo-1574484284002-952d92456975?w=600&h=400',
    'seafood': 'https://images.unsplash.com/photo-1559847844-5315695dadae?w=600&h=400',
    'vietnamese': 'https://images.unsplash.com/photo-1559847844-d5c25b11c0f5?w=600&h=400',
    'korean': 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?w=600&h=400',
    'turkish': 'https://images.unsplash.com/photo-1577308856975-7e63f2965d29?w=600&h=400',
    'spanish': 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&h=400',
    'lebanese': 'https://images.unsplash.com/photo-1571115764595-644a1f56a55c?w=600&h=400',
    'german': 'https://images.unsplash.com/photo-1525351326368-efbb5cb6814d?w=600&h=400',
    'russian': 'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=600&h=400',
    'polish': 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&h=400',
    'pakistani': 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&h=400',
    'egyptian': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400',
    'international': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400',
    'all': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400',
    'african': 'https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400',
    'moroccan': 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600&h=400',
    'ethiopian': 'https://images.unsplash.com/photo-1598515213692-d3cbd3cbb6a4?w=600&h=400',
  };
  
  return imageMap[cuisineType.toLowerCase()] || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400';
}