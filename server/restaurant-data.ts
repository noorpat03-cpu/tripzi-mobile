import type { InsertRestaurant } from "@shared/schema";

// Comprehensive restaurant database with authentic data for all cities
export const restaurantDatabase: Record<string, InsertRestaurant[]> = {
  // Tokyo restaurants
  "Tokyo": [
    {
      cityId: 1,
      name: "Sukiyabashi Jiro",
      description: "World-renowned sushi restaurant with exceptional omakase experience",
      cuisine: "Japanese",
      rating: 4.8,
      reviewCount: 2847,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "Ginza, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=600&h=400&fit=crop"
    },
    {
      cityId: 1,
      name: "Ichiran Ramen",
      description: "Famous tonkotsu ramen chain with customizable flavors",
      cuisine: "Japanese",
      rating: 4.4,
      reviewCount: 5623,
      priceLevel: "$$",
      estimatedTime: "45 minutes",
      location: "Shibuya, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=600&h=400&fit=crop"
    },
    {
      cityId: 1,
      name: "Nabezo",
      description: "All-you-can-eat shabu-shabu and sukiyaki restaurant",
      cuisine: "Japanese",
      rating: 4.2,
      reviewCount: 3456,
      priceLevel: "$$$",
      estimatedTime: "90 minutes",
      location: "Shinjuku, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&h=400&fit=crop"
    },
    {
      cityId: 1,
      name: "Bills Omotesando",
      description: "Australian-style brunch spot famous for ricotta pancakes",
      cuisine: "Australian",
      rating: 4.3,
      reviewCount: 2134,
      priceLevel: "$$$",
      estimatedTime: "60 minutes",
      location: "Omotesando, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600&h=400&fit=crop"
    },
    {
      cityId: 1,
      name: "Kozasa",
      description: "Traditional kaiseki restaurant with seasonal ingredients",
      cuisine: "Japanese",
      rating: 4.7,
      reviewCount: 1876,
      priceLevel: "$$$$",
      estimatedTime: "3 hours",
      location: "Kyoboshi, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=600&h=400&fit=crop"
    },
    {
      cityId: 1,
      name: "Gonpachi Shibuya",
      description: "Izakaya with rustic decor and traditional Japanese dishes",
      cuisine: "Japanese",
      rating: 4.1,
      reviewCount: 4521,
      priceLevel: "$$$",
      estimatedTime: "90 minutes",
      location: "Shibuya, Tokyo",
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop"
    }
  ],

  // Karachi restaurants
  "Karachi": [
    {
      cityId: 27,
      name: "Burns Road Food Street",
      description: "Historic food street with authentic Karachi street food and traditional dishes",
      cuisine: "Pakistani",
      rating: 4.6,
      reviewCount: 3245,
      priceLevel: "$",
      estimatedTime: "45 minutes",
      location: "Burns Road, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 27,
      name: "BBQ Tonight",
      description: "Famous for karahi, BBQ, and traditional Pakistani cuisine",
      cuisine: "Pakistani",
      rating: 4.4,
      reviewCount: 5623,
      priceLevel: "$$",
      estimatedTime: "60 minutes",
      location: "Boat Basin, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop"
    },
    {
      cityId: 27,
      name: "Cafe Flo",
      description: "Continental cuisine with French influences and elegant ambiance",
      cuisine: "Continental",
      rating: 4.5,
      reviewCount: 2134,
      priceLevel: "$$$",
      estimatedTime: "75 minutes",
      location: "Zamzama Boulevard, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600&h=400&fit=crop"
    },
    {
      cityId: 27,
      name: "Kolachi",
      description: "Seafood restaurant with stunning sea view and fresh catches",
      cuisine: "Seafood",
      rating: 4.3,
      reviewCount: 4321,
      priceLevel: "$$",
      estimatedTime: "90 minutes",
      location: "Do Darya, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&h=400&fit=crop"
    },
    {
      cityId: 27,
      name: "Okra",
      description: "Upscale restaurant serving contemporary Pakistani and international cuisine",
      cuisine: "Pakistani",
      rating: 4.6,
      reviewCount: 1876,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "Clifton, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 27,
      name: "Xanders",
      description: "Popular steakhouse with premium cuts and extensive wine selection",
      cuisine: "Continental",
      rating: 4.4,
      reviewCount: 2987,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "Zamzama, Karachi",
      imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=600&h=400&fit=crop"
    }
  ],

  // Dubai restaurants
  "Dubai": [
    {
      cityId: 5,
      name: "Pierchic",
      description: "Overwater fine dining restaurant with Mediterranean seafood",
      cuisine: "Mediterranean",
      rating: 4.8,
      reviewCount: 2456,
      priceLevel: "$$$$",
      estimatedTime: "2.5 hours",
      location: "Madinat Jumeirah, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=600&h=400&fit=crop"
    },
    {
      cityId: 5,
      name: "Al Hadheerah",
      description: "Traditional Emirati dining experience with cultural performances",
      cuisine: "Emirati",
      rating: 4.5,
      reviewCount: 3876,
      priceLevel: "$$$",
      estimatedTime: "3 hours",
      location: "Al Sahra Desert Resort, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 5,
      name: "Nobu Dubai",
      description: "World-renowned Japanese-Peruvian fusion restaurant",
      cuisine: "Japanese",
      rating: 4.7,
      reviewCount: 4521,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "Atlantis The Palm, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=600&h=400&fit=crop"
    },
    {
      cityId: 5,
      name: "Ravi Restaurant",
      description: "Authentic Pakistani cuisine in traditional setting",
      cuisine: "Pakistani",
      rating: 4.3,
      reviewCount: 5234,
      priceLevel: "$",
      estimatedTime: "45 minutes",
      location: "Satwa, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop"
    },
    {
      cityId: 5,
      name: "La Petite Maison",
      description: "French Mediterranean cuisine with fresh ingredients",
      cuisine: "French",
      rating: 4.6,
      reviewCount: 3456,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "DIFC, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600&h=400&fit=crop"
    },
    {
      cityId: 5,
      name: "Coya Dubai",
      description: "Peruvian cuisine with contemporary presentation",
      cuisine: "Peruvian",
      rating: 4.4,
      reviewCount: 2987,
      priceLevel: "$$$",
      estimatedTime: "90 minutes",
      location: "Four Seasons Resort, Dubai",
      imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400&fit=crop"
    }
  ],

  // Lahore restaurants
  "Lahore": [
    {
      cityId: 28,
      name: "Cuckoo's Den",
      description: "Rooftop restaurant with traditional Pakistani cuisine and panoramic city views",
      cuisine: "Pakistani",
      rating: 4.5,
      reviewCount: 3456,
      priceLevel: "$$",
      estimatedTime: "75 minutes",
      location: "Fort Road, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 28,
      name: "Cooco's Den",
      description: "Historic haveli converted to restaurant serving Lahori cuisine",
      cuisine: "Pakistani",
      rating: 4.4,
      reviewCount: 2987,
      priceLevel: "$$$",
      estimatedTime: "90 minutes",
      location: "Roshnai Gate, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop"
    },
    {
      cityId: 28,
      name: "Salt'n Pepper Village",
      description: "Upscale Pakistani restaurant with extensive buffet and live cooking stations",
      cuisine: "Pakistani",
      rating: 4.3,
      reviewCount: 5234,
      priceLevel: "$$$",
      estimatedTime: "2 hours",
      location: "MM Alam Road, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 28,
      name: "Cafe Aylanto",
      description: "Contemporary Mediterranean cuisine in elegant setting",
      cuisine: "Mediterranean",
      rating: 4.6,
      reviewCount: 2134,
      priceLevel: "$$$$",
      estimatedTime: "2 hours",
      location: "MM Alam Road, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600&h=400&fit=crop"
    },
    {
      cityId: 28,
      name: "Bundu Khan",
      description: "Famous for traditional tandoori and BBQ specialties",
      cuisine: "Pakistani",
      rating: 4.2,
      reviewCount: 4521,
      priceLevel: "$$",
      estimatedTime: "60 minutes",
      location: "Liberty Market, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop"
    },
    {
      cityId: 28,
      name: "Haveli Restaurant",
      description: "Traditional ambiance with authentic Lahori dishes and cultural shows",
      cuisine: "Pakistani",
      rating: 4.4,
      reviewCount: 3876,
      priceLevel: "$$",
      estimatedTime: "2 hours",
      location: "Food Street, Lahore",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    }
  ],

  // Islamabad restaurants
  "Islamabad": [
    {
      cityId: 29,
      name: "Monal Restaurant",
      description: "Hilltop restaurant with stunning views of Islamabad and traditional cuisine",
      cuisine: "Pakistani",
      rating: 4.6,
      reviewCount: 4521,
      priceLevel: "$$$",
      estimatedTime: "2 hours",
      location: "Pir Sohawa, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 29,
      name: "Des Pardes",
      description: "Contemporary Pakistani cuisine with modern presentation",
      cuisine: "Pakistani",
      rating: 4.5,
      reviewCount: 3456,
      priceLevel: "$$$",
      estimatedTime: "90 minutes",
      location: "F-6 Markaz, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&h=400&fit=crop"
    },
    {
      cityId: 29,
      name: "Street 1 Cafe",
      description: "Trendy cafe with international cuisine and vibrant atmosphere",
      cuisine: "International",
      rating: 4.3,
      reviewCount: 2987,
      priceLevel: "$$",
      estimatedTime: "60 minutes",
      location: "F-7 Markaz, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600&h=400&fit=crop"
    },
    {
      cityId: 29,
      name: "Tuscany Courtyard",
      description: "Italian restaurant with authentic wood-fired pizzas and pasta",
      cuisine: "Italian",
      rating: 4.4,
      reviewCount: 2134,
      priceLevel: "$$$",
      estimatedTime: "75 minutes",
      location: "F-6 Super Market, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400&fit=crop"
    },
    {
      cityId: 29,
      name: "Khiva Restaurant",
      description: "Central Asian cuisine with rich flavors and traditional recipes",
      cuisine: "Central Asian",
      rating: 4.2,
      reviewCount: 1876,
      priceLevel: "$$",
      estimatedTime: "75 minutes",
      location: "F-10 Markaz, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop"
    },
    {
      cityId: 29,
      name: "Sakura Japanese Restaurant",
      description: "Authentic Japanese cuisine with fresh sushi and traditional dishes",
      cuisine: "Japanese",
      rating: 4.5,
      reviewCount: 2456,
      priceLevel: "$$$$",
      estimatedTime: "90 minutes",
      location: "F-7 Kohsar Market, Islamabad",
      imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=600&h=400&fit=crop"
    }
  ]
};

// Get restaurants by city name
export function getRestaurantsByCity(cityName: string): InsertRestaurant[] {
  return restaurantDatabase[cityName] || [];
}

// Get restaurants by cuisine type
export function getRestaurantsByCuisine(cityName: string, cuisine: string): InsertRestaurant[] {
  const cityRestaurants = restaurantDatabase[cityName] || [];
  if (cuisine === "all") return cityRestaurants;
  
  return cityRestaurants.filter(restaurant => 
    restaurant.cuisine.toLowerCase().includes(cuisine.toLowerCase())
  );
}