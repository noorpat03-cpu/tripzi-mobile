import type { InsertDestination, InsertRestaurant } from "@shared/schema";
import { poiManager } from './providers/poi';
import { bulletproofImageManager } from './services/bulletproof-image-manager';

// Comprehensive destination database with authentic data (fallback data)
const destinationDatabase: Record<string, InsertDestination[]> = {
  "Tokyo": [
    {
      cityId: 1,
      name: "Tokyo Tower",
      description: "Iconic 333-meter tower offering panoramic city views and broadcasting facilities",
      category: "Tower",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free-$15",
      website: "https://www.tokyotower.co.jp"
    },
    {
      cityId: 1,
      name: "Senso-ji Temple",
      description: "Tokyo's oldest temple with traditional architecture and cultural significance",
      category: "Temple",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 1,
      name: "Meiji Shrine",
      description: "Peaceful Shinto shrine surrounded by forest in the heart of Tokyo",
      category: "Cultural",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free",
      website: null
    }
  ],
  "Karachi": [
    {
      cityId: 27,
      name: "Mohatta Palace",
      description: "Stunning palace showcasing Pakistani culture and history with beautiful architecture",
      category: "Museum",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1591825729269-caeb344f6df2?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$2-5",
      website: null
    },
    {
      cityId: 27,
      name: "Clifton Beach",
      description: "Popular beachfront destination with camel rides and seaside activities",
      category: "Beach",
      rating: 4.1,
      imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "Free-$10",
      website: null
    },
    {
      cityId: 27,
      name: "Quaid-e-Azam Mausoleum",
      description: "Marble mausoleum of Pakistan's founder with national significance",
      category: "Historic",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1591825729269-caeb344f6df2?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "Dubai": [
    {
      cityId: 5,
      name: "Al Fahidi Historic District",
      description: "Traditional quarter showcasing Dubai's heritage with museums and galleries",
      category: "Historic",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free-$10",
      website: null
    },
    {
      cityId: 5,
      name: "Dubai Mall",
      description: "World's largest shopping mall with aquarium, ice rink, and entertainment",
      category: "Shopping",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=600&h=400&fit=crop",
      estimatedDuration: "4 hours",
      cost: "$20-100",
      website: null
    }
  ],
  "Paris": [
    {
      cityId: 3,
      name: "Eiffel Tower",
      description: "Iconic iron tower offering panoramic views of Paris from multiple levels",
      category: "Tower",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=600&h=400&fit=crop",
      estimatedDuration: "2.5 hours",
      cost: "$15-30",
      website: "https://www.toureiffel.paris"
    },
    {
      cityId: 3,
      name: "Louvre Museum",
      description: "World's largest art museum housing the Mona Lisa and thousands of masterpieces",
      category: "Museum",
      rating: 4.7,
      imageUrl: "https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop",
      estimatedDuration: "4 hours",
      cost: "$20-25",
      website: "https://www.louvre.fr"
    },
    {
      cityId: 3,
      name: "Notre-Dame Cathedral",
      description: "Gothic masterpiece with stunning architecture and historical significance",
      category: "Cathedral",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "London": [
    {
      cityId: 4,
      name: "Tower of London",
      description: "Historic castle featuring the Crown Jewels and centuries of royal history",
      category: "Castle",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$35-40",
      website: "https://www.hrp.org.uk"
    },
    {
      cityId: 4,
      name: "British Museum",
      description: "World-renowned museum with artifacts from ancient civilizations",
      category: "Museum",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1581833971358-2c8b550f87b3?w=600&h=400&fit=crop",
      estimatedDuration: "3.5 hours",
      cost: "Free",
      website: "https://www.britishmuseum.org"
    },
    {
      cityId: 4,
      name: "Big Ben",
      description: "Iconic clock tower and symbol of London with stunning Gothic architecture",
      category: "Monument",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "45 minutes",
      cost: "Free",
      website: null
    }
  ],
  "Rome": [
    {
      cityId: 6,
      name: "Colosseum",
      description: "Ancient amphitheater showcasing Roman engineering and gladiatorial history",
      category: "Historic",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&h=400&fit=crop",
      estimatedDuration: "2.5 hours",
      cost: "$20-30",
      website: "https://www.coopculture.it"
    },
    {
      cityId: 6,
      name: "Vatican Museums",
      description: "Extraordinary collection of art and the famous Sistine Chapel",
      category: "Museum",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400&fit=crop",
      estimatedDuration: "4 hours",
      cost: "$25-35",
      website: "https://www.museivaticani.va"
    },
    {
      cityId: 6,
      name: "Trevi Fountain",
      description: "Baroque fountain where tradition says coins thrown bring return to Rome",
      category: "Fountain",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=600&h=400&fit=crop",
      estimatedDuration: "30 minutes",
      cost: "Free",
      website: null
    }
  ],
  "New York": [
    {
      cityId: 2,
      name: "Statue of Liberty",
      description: "Iconic symbol of freedom and democracy with ferry access to Liberty Island",
      category: "Monument",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$25-30",
      website: "https://www.nps.gov/stli"
    },
    {
      cityId: 2,
      name: "Central Park",
      description: "Vast urban park offering recreational activities and natural beauty",
      category: "Park",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1512979797260-2d814dc6f004?w=600&h=400&fit=crop",
      estimatedDuration: "2-4 hours",
      cost: "Free",
      website: null
    },
    {
      cityId: 2,
      name: "Empire State Building",
      description: "Art Deco skyscraper with observation decks offering panoramic city views",
      category: "Tower",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$35-60",
      website: "https://www.esbnyc.com"
    }
  ],
  "Barcelona": [
    {
      cityId: 7,
      name: "Sagrada Familia",
      description: "Gaudi's masterpiece basilica with intricate architecture and spiritual significance",
      category: "Cathedral",
      rating: 4.7,
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400&fit=crop",
      estimatedDuration: "2.5 hours",
      cost: "$25-35",
      website: "https://sagradafamilia.org"
    },
    {
      cityId: 7,
      name: "Park Güell",
      description: "Colorful mosaic park designed by Antoni Gaudi with city panoramas",
      category: "Park",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$15-20",
      website: "https://parkguell.barcelona"
    },
    {
      cityId: 7,
      name: "Las Ramblas",
      description: "Famous pedestrian street with shops, cafes, and street performers",
      category: "Street",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "Amsterdam": [
    {
      cityId: 8,
      name: "Anne Frank House",
      description: "Historic house and museum dedicated to Anne Frank's wartime diary",
      category: "Museum",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1581833971358-2c8b550f87b3?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "$18-22",
      website: "https://www.annefrank.org"
    },
    {
      cityId: 8,
      name: "Rijksmuseum",
      description: "National museum showcasing Dutch art and history including Rembrandt masterpieces",
      category: "Museum",
      rating: 4.7,
      imageUrl: "https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$25-30",
      website: "https://www.rijksmuseum.nl"
    },
    {
      cityId: 8,
      name: "Canal Ring",
      description: "Historic canal system perfect for boat tours and waterside walks",
      category: "Historic",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$15-25",
      website: null
    }
  ]
};

// Updated to use provider system instead of Google Places API
export async function fetchDestinationsForCity(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<InsertDestination[]> {
  try {
    console.log(`[DestinationsAPI] Fetching destinations for ${cityName} using provider system`);
    
    const result = await poiManager.fetchDestinations(cityName, cityId, coordinates);
    
    if (result.success) {
      console.log(`[DestinationsAPI] Successfully fetched ${result.data.length} destinations from ${result.source}`);
      return result.data;
    } else {
      console.warn(`[DestinationsAPI] Failed to fetch destinations: ${result.error}`);
      // CRITICAL: Honor user requirement - return empty array instead of template data
      console.log(`[DestinationsAPI] Returning empty results as per user requirement (Mapbox-only or remove entirely)`);
      return [];
    }
  } catch (error) {
    console.error(`[DestinationsAPI] Error fetching destinations for ${cityName}:`, error);
    
    // CRITICAL: Honor user requirement - return empty array instead of template data
    console.log(`[DestinationsAPI] Returning empty results after error as per user requirement (Mapbox-only or remove entirely)`);
    return [];
  }
}

// Updated to use provider system instead of Google Places API
export async function fetchRestaurantsForCity(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }, cuisine?: string): Promise<InsertRestaurant[]> {
  try {
    console.log(`[RestaurantsAPI] Fetching restaurants for ${cityName} using provider system`);
    
    const result = await poiManager.fetchRestaurants(cityName, cityId, coordinates);
    
    if (result.success) {
      let restaurants = result.data;
      
      // Filter by cuisine if specified
      if (cuisine && cuisine !== "all") {
        restaurants = restaurants.filter(restaurant => 
          restaurant.cuisine.toLowerCase().includes(cuisine.toLowerCase()) ||
          cuisine.toLowerCase().includes(restaurant.cuisine.toLowerCase())
        );
        console.log(`[RestaurantsAPI] Filtered to ${restaurants.length} restaurants for cuisine: ${cuisine}`);
      }
      
      console.log(`[RestaurantsAPI] Successfully fetched ${restaurants.length} restaurants from ${result.source}`);
      return restaurants;
    } else {
      console.warn(`[RestaurantsAPI] Failed to fetch restaurants: ${result.error}`);
      // CRITICAL: Honor user requirement - return empty array instead of template data
      console.log(`[RestaurantsAPI] Returning empty results as per user requirement (Mapbox-only or remove entirely)`);
      return [];
    }
  } catch (error) {
    console.error(`[RestaurantsAPI] Error fetching restaurants for ${cityName}:`, error);
    // CRITICAL: Honor user requirement - return empty array instead of template data
    console.log(`[RestaurantsAPI] Returning empty results after error as per user requirement (Mapbox-only or remove entirely)`);
    return [];
  }
}

// Helper function to get city coordinates (needed for backward compatibility)
async function getCityCoordinates(cityName: string): Promise<{ name: string; country: string; latitude: number; longitude: number } | null> {
  // This would typically use the geocoding provider, but for simplicity using static data
  const cityCoordinates: Record<string, { name: string; country: string; latitude: number; longitude: number }> = {
    "Tokyo": { name: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503 },
    "Paris": { name: "Paris", country: "France", latitude: 48.8566, longitude: 2.3522 },
    "London": { name: "London", country: "United Kingdom", latitude: 51.5074, longitude: -0.1278 },
    "New York": { name: "New York", country: "United States", latitude: 40.7128, longitude: -74.0060 },
    "Dubai": { name: "Dubai", country: "United Arab Emirates", latitude: 25.2048, longitude: 55.2708 },
    "Rome": { name: "Rome", country: "Italy", latitude: 41.9028, longitude: 12.4964 },
    "Barcelona": { name: "Barcelona", country: "Spain", latitude: 41.3851, longitude: 2.1734 },
    "Amsterdam": { name: "Amsterdam", country: "Netherlands", latitude: 52.3676, longitude: 4.9041 },
    "Karachi": { name: "Karachi", country: "Pakistan", latitude: 24.8607, longitude: 67.0011 }
  };

  return cityCoordinates[cityName] || null;
}

// Template data functions removed per user requirement: "Mapbox-only or remove entirely"

// Fallback restaurant generation function
function generateFallbackRestaurants(cityName: string, cityId: number, cuisine?: string): InsertRestaurant[] {
  const fallbackRestaurants: InsertRestaurant[] = [
    {
      cityId,
      name: `${cityName} Local Kitchen`,
      description: `Authentic local cuisine restaurant in the heart of ${cityName}`,
      cuisine: cuisine || "Local",
      rating: 4.3,
      reviewCount: 234,
      priceLevel: "$$",
      estimatedTime: "30 min",
      location: "City Center",
      imageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop"
    },
    {
      cityId,
      name: `Cafe Central ${cityName}`,
      description: `Cozy cafe serving coffee and light meals in ${cityName}`,
      cuisine: "Cafe",
      rating: 4.1,
      reviewCount: 156,
      priceLevel: "$",
      estimatedTime: "15 min",
      location: "Downtown",
      imageUrl: "https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400&fit=crop"
    }
  ];

  // Filter by cuisine if specified
  if (cuisine && cuisine !== "all") {
    return fallbackRestaurants.filter(restaurant => 
      restaurant.cuisine.toLowerCase().includes(cuisine.toLowerCase()) ||
      cuisine.toLowerCase().includes(restaurant.cuisine.toLowerCase())
    );
  }

  console.log(`[RestaurantsAPI] Generated ${fallbackRestaurants.length} fallback restaurants for ${cityName}`);
  return fallbackRestaurants;
}

// Legacy support functions that are no longer Google-dependent
function getPriceLevel(level?: number): string {
  if (level === undefined) return "$$";
  const priceLevels = ["$", "$$", "$$$", "$$$$", "$$$$$"];
  return priceLevels[level] || "$$";
}

function estimateRestaurantTime(types: string[]): string {
  if (types.includes('fast_food')) return "10 min";
  if (types.includes('cafe')) return "15 min";
  if (types.includes('fine_dining')) return "60 min";
  return "30 min";
}

async function getDefaultRestaurantImage(): Promise<string> {
  return await bulletproofImageManager.getBulletproofImage(
    'restaurant', 9993, 'Local Restaurant', 'Unknown', 'restaurant', 'generic restaurant dining'
  );
}

// Legacy fallback function - now uses static data instead of generating from API types
async function generateFallbackDestinations(cityName: string, cityId: number): Promise<InsertDestination[]> {
  // Try to use static data first
  if (destinationDatabase[cityName]) {
    return destinationDatabase[cityName];
  }

  // Generate basic fallback destinations if city not in database
  return [
    {
      cityId,
      name: `${cityName} City Center`,
      description: `Historic city center of ${cityName} with shops, cafes, and cultural attractions`,
      category: "Historic",
      rating: 4.2,
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'destination', 9995, `${cityName} Central District`, cityName, 'historic', `${cityName} historic central district area`
      ),
      estimatedDuration: "2 hours",
      cost: "Free",
      website: null
    },
    {
      cityId,
      name: `${cityName} Main Square`,
      description: `Central square and meeting point in ${cityName}`,
      category: "Cultural", 
      rating: 4.0,
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'destination', 9994, `${cityName} Main Square`, cityName, 'cultural', `${cityName} main square central area`
      ),
      estimatedDuration: "1 hour",
      cost: "Free",
      website: null
    }
  ];
}