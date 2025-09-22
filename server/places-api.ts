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
  ],
  "Bangkok": [
    {
      cityId: 9,
      name: "Grand Palace",
      description: "Ornate royal palace complex with stunning Thai architecture and emerald Buddha temple",
      category: "Palace",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1544725121-be3bf52e2dc8?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$15-20",
      website: "https://www.royalgrandpalace.th"
    },
    {
      cityId: 9,
      name: "Wat Pho Temple",
      description: "Ancient temple housing the famous 46-meter long reclining Buddha statue",
      category: "Temple",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1604456930969-37f67bcd6b1e?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$3-5",
      website: null
    },
    {
      cityId: 9,
      name: "Chatuchak Weekend Market",
      description: "Massive weekend market with thousands of stalls selling everything imaginable",
      category: "Market",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&h=400&fit=crop",
      estimatedDuration: "4 hours",
      cost: "$10-30",
      website: null
    }
  ],
  "Singapore": [
    {
      cityId: 10,
      name: "Gardens by the Bay",
      description: "Futuristic garden with towering Supertrees and climate-controlled conservatories",
      category: "Garden",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$20-35",
      website: "https://www.gardensbythebay.com.sg"
    },
    {
      cityId: 10,
      name: "Marina Bay Sands SkyPark",
      description: "Iconic infinity pool and observation deck with panoramic city views",
      category: "Observation",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$25-30",
      website: "https://www.marinabaysands.com"
    },
    {
      cityId: 10,
      name: "Sentosa Island",
      description: "Resort island with beaches, Universal Studios, and entertainment attractions",
      category: "Island",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1565967511849-76a60a516170?w=600&h=400&fit=crop",
      estimatedDuration: "Full day",
      cost: "$50-100",
      website: "https://www.sentosa.com.sg"
    }
  ],
  "Sydney": [
    {
      cityId: 11,
      name: "Sydney Opera House",
      description: "Iconic architectural masterpiece and performing arts venue by the harbor",
      category: "Theater",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "$35-80",
      website: "https://www.sydneyoperahouse.com"
    },
    {
      cityId: 11,
      name: "Sydney Harbour Bridge",
      description: "Steel arch bridge offering harbor views and BridgeClimb experiences",
      category: "Bridge",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free-$350",
      website: "https://www.bridgeclimb.com"
    },
    {
      cityId: 11,
      name: "Bondi Beach",
      description: "World-famous beach with golden sand, surfing, and coastal walks",
      category: "Beach",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "Half day",
      cost: "Free",
      website: null
    }
  ],
  "Cairo": [
    {
      cityId: 12,
      name: "Pyramids of Giza",
      description: "Ancient wonders of the world with the Great Pyramid and mysterious Sphinx",
      category: "Historic",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1539650116574-75c0c6d3e42b?w=600&h=400&fit=crop",
      estimatedDuration: "Half day",
      cost: "$10-25",
      website: null
    },
    {
      cityId: 12,
      name: "Egyptian Museum",
      description: "World's most extensive collection of ancient Egyptian artifacts and treasures",
      category: "Museum",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1581833971358-2c8b550f87b3?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$12-20",
      website: "https://www.egyptianmuseum.gov.eg"
    },
    {
      cityId: 12,
      name: "Khan el-Khalili Bazaar",
      description: "Historic marketplace with traditional crafts, spices, and authentic Middle Eastern atmosphere",
      category: "Market",
      rating: 4.1,
      imageUrl: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free",
      website: null
    }
  ],
  "Istanbul": [
    {
      cityId: 13,
      name: "Hagia Sophia",
      description: "Magnificent Byzantine cathedral turned mosque with stunning domes and mosaics",
      category: "Historic",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 13,
      name: "Blue Mosque",
      description: "Beautiful Ottoman mosque with six minarets and intricate blue tile work",
      category: "Mosque",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400&fit=crop",
      estimatedDuration: "60 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 13,
      name: "Grand Bazaar",
      description: "Historic covered market with 4,000 shops selling carpets, jewelry, and local crafts",
      category: "Market",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free",
      website: null
    }
  ],
  "Berlin": [
    {
      cityId: 14,
      name: "Brandenburg Gate",
      description: "Iconic neoclassical monument and symbol of German unity and peace",
      category: "Monument",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "45 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 14,
      name: "Museum Island",
      description: "UNESCO World Heritage site with five world-class museums on Spree Island",
      category: "Museum",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop",
      estimatedDuration: "Full day",
      cost: "$20-35",
      website: "https://www.smb.museum"
    },
    {
      cityId: 14,
      name: "East Side Gallery",
      description: "Longest remaining section of Berlin Wall transformed into open-air art gallery",
      category: "Historic",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "Prague": [
    {
      cityId: 15,
      name: "Prague Castle",
      description: "Magnificent castle complex with Gothic cathedral and royal palaces",
      category: "Castle",
      rating: 4.5,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "$15-25",
      website: "https://www.hrad.cz"
    },
    {
      cityId: 15,
      name: "Charles Bridge",
      description: "Historic 14th-century stone bridge with baroque statues and street artists",
      category: "Bridge",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "60 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 15,
      name: "Old Town Square",
      description: "Medieval square with astronomical clock and colorful baroque buildings",
      category: "Historic",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "São Paulo": [
    {
      cityId: 16,
      name: "São Paulo Museum of Art",
      description: "Premier art museum with impressive collection of Western and Brazilian art",
      category: "Museum",
      rating: 4.4,
      imageUrl: "https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop",
      estimatedDuration: "2.5 hours",
      cost: "$8-12",
      website: "https://masp.org.br"
    },
    {
      cityId: 16,
      name: "Ibirapuera Park",
      description: "Large urban park with museums, gardens, and recreational facilities",
      category: "Park",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1512979797260-2d814dc6f004?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "Free",
      website: null
    },
    {
      cityId: 16,
      name: "Liberdade District",
      description: "Japanese neighborhood with authentic cuisine, shops, and cultural events",
      category: "Cultural",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free-$20",
      website: null
    }
  ],
  "Mumbai": [
    {
      cityId: 17,
      name: "Gateway of India",
      description: "Iconic arch monument overlooking Mumbai Harbor, symbol of the city",
      category: "Monument",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "60 minutes",
      cost: "Free",
      website: null
    },
    {
      cityId: 17,
      name: "Elephanta Caves",
      description: "Ancient rock-cut temples on Elephanta Island with intricate sculptures",
      category: "Historic",
      rating: 4.3,
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400&fit=crop",
      estimatedDuration: "Half day",
      cost: "$3-8",
      website: null
    },
    {
      cityId: 17,
      name: "Marine Drive",
      description: "Scenic waterfront promenade known as Queen's Necklace for its lights",
      category: "Waterfront",
      rating: 4.1,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "90 minutes",
      cost: "Free",
      website: null
    }
  ],
  "Los Angeles": [
    {
      cityId: 18,
      name: "Hollywood Sign",
      description: "Iconic landmark and symbol of the entertainment industry",
      category: "Monument",
      rating: 4.1,
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop",
      estimatedDuration: "2 hours",
      cost: "Free",
      website: null
    },
    {
      cityId: 18,
      name: "Getty Center",
      description: "World-class art museum with impressive architecture and garden views",
      category: "Museum",
      rating: 4.6,
      imageUrl: "https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "Free",
      website: "https://www.getty.edu"
    },
    {
      cityId: 18,
      name: "Santa Monica Pier",
      description: "Historic pier with amusement park, aquarium, and beautiful beach",
      category: "Pier",
      rating: 4.2,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
      estimatedDuration: "3 hours",
      cost: "Free-$30",
      website: "https://www.santamonicapier.org"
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
    "Karachi": { name: "Karachi", country: "Pakistan", latitude: 24.8607, longitude: 67.0011 },
    "Bangkok": { name: "Bangkok", country: "Thailand", latitude: 13.7563, longitude: 100.5018 },
    "Singapore": { name: "Singapore", country: "Singapore", latitude: 1.3521, longitude: 103.8198 },
    "Sydney": { name: "Sydney", country: "Australia", latitude: -33.8688, longitude: 151.2093 },
    "Cairo": { name: "Cairo", country: "Egypt", latitude: 30.0444, longitude: 31.2357 },
    "Istanbul": { name: "Istanbul", country: "Turkey", latitude: 41.0082, longitude: 28.9784 },
    "Berlin": { name: "Berlin", country: "Germany", latitude: 52.5200, longitude: 13.4050 },
    "Prague": { name: "Prague", country: "Czech Republic", latitude: 50.0755, longitude: 14.4378 },
    "São Paulo": { name: "São Paulo", country: "Brazil", latitude: -23.5505, longitude: -46.6333 },
    "Mumbai": { name: "Mumbai", country: "India", latitude: 19.0760, longitude: 72.8777 },
    "Los Angeles": { name: "Los Angeles", country: "United States", latitude: 34.0522, longitude: -118.2437 }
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