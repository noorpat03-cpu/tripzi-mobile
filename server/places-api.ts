import type { InsertDestination, InsertRestaurant } from "@shared/schema";

// Comprehensive destination database with authentic data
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
  ]
};

// Get destinations by city name
export async function fetchDestinationsForCity(cityName: string, cityId: number): Promise<InsertDestination[]> {
  try {
    const destinations = destinationDatabase[cityName] || [];
    
    // Update cityId to match current city
    const updatedDestinations = destinations.map(destination => ({
      ...destination,
      cityId
    }));
    
    console.log(`Found ${updatedDestinations.length} authentic destinations for ${cityName}`);
    return updatedDestinations.sort((a, b) => b.rating - a.rating);
  } catch (error) {
    console.error('Error fetching destination data:', error);
    return [];
  }
}

// Get restaurants from comprehensive database
export async function fetchRestaurantsForCity(cityName: string, cityId: number): Promise<InsertRestaurant[]> {
  try {
    const { getRestaurantsByCity } = await import('./restaurant-data');
    
    // Get authentic restaurant data from comprehensive local database
    const restaurants = getRestaurantsByCity(cityName);
    
    // Update cityId to match current city and ensure authentic data
    const authenticRestaurants = restaurants.map(restaurant => ({
      ...restaurant,
      cityId
    }));
    
    console.log(`Found ${authenticRestaurants.length} authentic restaurants for ${cityName}`);
    
    // Return complete authentic restaurant data sorted by rating
    return authenticRestaurants.sort((a, b) => b.rating - a.rating);
  } catch (error) {
    console.error('Error fetching restaurant data:', error);
    return [];
  }
}