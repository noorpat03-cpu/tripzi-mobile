import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft, MapPin, Star, Clock, Users } from "lucide-react";
import Navigation from "@/components/Navigation";
import CitySearch from "@/components/CitySearch";

interface City {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
}

interface Destination {
  id: number;
  name: string;
  description: string;
  category: string;
  rating: number;
  estimatedTime: string;
  imageUrl: string;
}

const featuredDestinations = [
  {
    city: "Paris",
    country: "France",
    emoji: "🗼",
    description: "The City of Light awaits with its iconic landmarks, world-class museums, and romantic atmosphere. Perfect for art lovers and culture enthusiasts.",
    highlights: ["Eiffel Tower", "Louvre Museum", "Notre-Dame Cathedral", "Champs-Élysées"]
  },
  {
    city: "Tokyo",
    country: "Japan", 
    emoji: "🏔️",
    description: "Experience the perfect blend of traditional culture and cutting-edge technology in Japan's vibrant capital city.",
    highlights: ["Tokyo Tower", "Senso-ji Temple", "Shibuya Crossing", "Imperial Palace"]
  },
  {
    city: "Bali",
    country: "Indonesia",
    emoji: "🏖️", 
    description: "Tropical paradise with stunning beaches, ancient temples, and rich cultural heritage. Ideal for relaxation and adventure.",
    highlights: ["Uluwatu Temple", "Rice Terraces", "Mount Batur", "Seminyak Beach"]
  },
  {
    city: "London",
    country: "United Kingdom",
    emoji: "🏰",
    description: "Historic capital with royal palaces, world-class theaters, and charming neighborhoods blending tradition with modernity.",
    highlights: ["Big Ben", "Tower Bridge", "British Museum", "Hyde Park"]
  },
  {
    city: "New York",
    country: "United States", 
    emoji: "🗽",
    description: "The city that never sleeps offers endless entertainment, diverse cuisine, and iconic landmarks around every corner.",
    highlights: ["Statue of Liberty", "Central Park", "Times Square", "Empire State Building"]
  },
  {
    city: "Barcelona",
    country: "Spain",
    emoji: "🏛️",
    description: "Mediterranean charm meets architectural masterpieces in this vibrant Catalonian city full of culture and cuisine.",
    highlights: ["Sagrada Familia", "Park Güell", "Las Ramblas", "Gothic Quarter"]
  }
];

export default function Destinations() {
  const [selectedCity, setSelectedCity] = useState<City | null>(null);

  const { data: cityDestinations, isLoading: isLoadingDestinations } = useQuery<Destination[]>({
    queryKey: ['/api/destinations', selectedCity?.name],
    enabled: !!selectedCity,
    retry: false,
  });

  const handleCitySelect = (city: City) => {
    setSelectedCity(city);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <Link href="/">
            <Button variant="outline" className="mb-8 border-white/20 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              <span className="bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
                Explore Destinations
              </span>
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto mb-8">
              Discover amazing places around the world with AI-powered recommendations
            </p>
            
            <div className="max-w-md mx-auto">
              <CitySearch 
                onCitySelect={handleCitySelect}
                placeholder="Search for any city worldwide..."
              />
            </div>
          </div>

          {selectedCity && (
            <div className="mb-12">
              <Card className="bg-white/10 border-white/20 backdrop-blur-lg">
                <CardContent className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-3xl font-bold text-white">
                      <MapPin className="inline w-8 h-8 mr-2 text-blue-400" />
                      {selectedCity.name}, {selectedCity.country}
                    </h2>
                    <Button
                      onClick={() => setSelectedCity(null)}
                      variant="outline"
                      className="border-white/20 text-white hover:bg-white/10"
                    >
                      Clear Selection
                    </Button>
                  </div>
                  
                  {isLoadingDestinations ? (
                    <div className="text-center py-8">
                      <div className="text-white">Loading destinations for {selectedCity.name}...</div>
                    </div>
                  ) : cityDestinations && Array.isArray(cityDestinations) && cityDestinations.length > 0 ? (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {cityDestinations.slice(0, 6).map((destination: Destination) => (
                        <Card key={destination.id} className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300">
                          <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center space-x-1">
                                <Star className="w-4 h-4 text-yellow-400 fill-current" />
                                <span className="text-sm text-yellow-400">{destination.rating}</span>
                              </div>
                              <div className="flex items-center space-x-1">
                                <Clock className="w-4 h-4 text-gray-400" />
                                <span className="text-sm text-gray-400">{destination.estimatedTime}</span>
                              </div>
                            </div>
                            <h3 className="font-bold text-lg text-white mb-2">{destination.name}</h3>
                            <p className="text-gray-300 text-sm mb-4 line-clamp-3">{destination.description}</p>
                            <div className="text-xs text-blue-400 bg-blue-400/20 px-2 py-1 rounded-full inline-block">
                              {destination.category}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <div className="text-gray-300">No destinations found for {selectedCity.name}</div>
                      <p className="text-sm text-gray-400 mt-2">Try exploring our featured destinations below</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
          
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-white mb-8 text-center">Featured Destinations</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredDestinations.map((destination, index) => (
                <Card key={index} className="bg-white/10 border-white/20 backdrop-blur-lg hover:bg-white/20 transition-all duration-300">
                  <CardContent className="p-8">
                    <h3 className="text-2xl font-bold text-blue-400 mb-4">
                      {destination.emoji} {destination.city}, {destination.country}
                    </h3>
                    <p className="text-gray-300 mb-6 line-clamp-3">
                      {destination.description}
                    </p>
                    <div className="mb-6">
                      <h4 className="text-sm font-semibold text-emerald-400 mb-2">Top Attractions:</h4>
                      <div className="flex flex-wrap gap-2">
                        {destination.highlights.slice(0, 3).map((highlight, idx) => (
                          <span key={idx} className="text-xs bg-emerald-400/20 text-emerald-300 px-2 py-1 rounded-full">
                            {highlight}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Link href="/booking">
                      <Button className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white">
                        Book Travel
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
          
          <div className="text-center">
            <Link href="/ai-agent">
              <Button size="lg" className="bg-gradient-to-r from-yellow-600 to-orange-500 hover:from-yellow-700 hover:to-orange-600 text-white px-8 py-4 text-lg">
                Get AI Recommendations
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}