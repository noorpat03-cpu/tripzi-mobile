import { MapPin, Star, Heart, Search, Filter, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

export default function Destinations() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const destinations = [
    {
      id: 1,
      name: "Tokyo, Japan",
      country: "Japan",
      image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=500",
      description: "Experience the perfect blend of traditional Japanese culture and cutting-edge modernity in the world's largest metropolitan area.",
      rating: 4.8,
      category: "Cultural",
      highlights: ["Shibuya Crossing", "Senso-ji Temple", "Tokyo Skytree", "Tsukiji Market"],
      bestTime: "Mar-May, Sep-Nov",
      currency: "JPY"
    },
    {
      id: 2,
      name: "Paris, France",
      country: "France",
      image: "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=500",
      description: "The City of Light captivates with its iconic landmarks, world-class museums, and romantic atmosphere along the Seine.",
      rating: 4.7,
      category: "Romance",
      highlights: ["Eiffel Tower", "Louvre Museum", "Notre-Dame", "Champs-Élysées"],
      bestTime: "Apr-Jun, Sep-Oct",
      currency: "EUR"
    },
    {
      id: 3,
      name: "Bali, Indonesia",
      country: "Indonesia",
      image: "https://images.unsplash.com/photo-1537953773345-d172ccf13cf1?w=500",
      description: "A tropical paradise offering stunning beaches, ancient temples, lush rice terraces, and vibrant cultural experiences.",
      rating: 4.9,
      category: "Beach",
      highlights: ["Uluwatu Temple", "Tegallalang Rice Terraces", "Seminyak Beach", "Mount Batur"],
      bestTime: "Apr-Oct",
      currency: "IDR"
    },
    {
      id: 4,
      name: "New York City, USA",
      country: "United States",
      image: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=500",
      description: "The city that never sleeps offers world-class entertainment, dining, shopping, and iconic landmarks in the heart of America.",
      rating: 4.6,
      category: "Urban",
      highlights: ["Statue of Liberty", "Central Park", "Times Square", "Brooklyn Bridge"],
      bestTime: "Apr-Jun, Sep-Nov",
      currency: "USD"
    },
    {
      id: 5,
      name: "Iceland",
      country: "Iceland",
      image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=500",
      description: "A land of fire and ice featuring dramatic landscapes, geysers, waterfalls, and the magical Northern Lights.",
      rating: 4.8,
      category: "Adventure",
      highlights: ["Blue Lagoon", "Golden Circle", "Northern Lights", "Ring Road"],
      bestTime: "Jun-Aug (summer), Oct-Mar (Northern Lights)",
      currency: "ISK"
    },
    {
      id: 6,
      name: "Barcelona, Spain",
      country: "Spain",
      image: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=500",
      description: "A vibrant Mediterranean city known for Gaudí's architecture, delicious tapas, beautiful beaches, and lively culture.",
      rating: 4.7,
      category: "Cultural",
      highlights: ["Sagrada Familia", "Park Güell", "Las Ramblas", "Gothic Quarter"],
      bestTime: "May-Jul, Sep-Oct",
      currency: "EUR"
    }
  ];

  const categories = [
    { value: "all", label: "All Destinations" },
    { value: "Cultural", label: "Cultural" },
    { value: "Beach", label: "Beach" },
    { value: "Adventure", label: "Adventure" },
    { value: "Urban", label: "Urban" },
    { value: "Romance", label: "Romance" }
  ];

  const filteredDestinations = destinations.filter(dest => {
    const matchesSearch = dest.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         dest.country.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || dest.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen text-white px-6 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Explore Destinations
          </h1>
          <p className="text-xl text-gray-300">
            Discover amazing places around the world and plan your next adventure
          </p>
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search destinations or countries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/5 border-white/20 text-white"
            />
          </div>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-full md:w-48 bg-white/5 border-white/20 text-white">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.value} value={category.value}>
                  {category.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Results Count */}
        <div className="mb-6">
          <p className="text-gray-400">
            Showing {filteredDestinations.length} of {destinations.length} destinations
          </p>
        </div>

        {/* Destinations Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
          {filteredDestinations.map((destination) => (
            <Card key={destination.id} className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300 overflow-hidden group">
              <div className="relative">
                <img 
                  src={destination.image} 
                  alt={destination.name}
                  className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-4 right-4">
                  <Button size="sm" variant="ghost" className="bg-black/50 hover:bg-black/70 text-white">
                    <Heart className="w-4 h-4" />
                  </Button>
                </div>
                <div className="absolute bottom-4 left-4">
                  <span className="inline-block px-2 py-1 bg-blue-500/80 text-white text-xs rounded-full">
                    {destination.category}
                  </span>
                </div>
              </div>
              
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-xl font-semibold mb-1">{destination.name}</h3>
                    <p className="text-gray-400 text-sm flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {destination.country}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 text-yellow-400 fill-current" />
                    <span className="text-sm font-medium">{destination.rating}</span>
                  </div>
                </div>

                <p className="text-gray-300 text-sm mb-4 line-clamp-3">
                  {destination.description}
                </p>

                <div className="mb-4">
                  <h4 className="text-sm font-medium mb-2 text-blue-400">Top Highlights:</h4>
                  <div className="flex flex-wrap gap-1">
                    {destination.highlights.slice(0, 3).map((highlight, index) => (
                      <span key={index} className="text-xs bg-white/10 text-gray-300 px-2 py-1 rounded">
                        {highlight}
                      </span>
                    ))}
                    {destination.highlights.length > 3 && (
                      <span className="text-xs text-gray-400">+{destination.highlights.length - 3} more</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-400 mb-4">
                  <span>Best time: {destination.bestTime}</span>
                  <span>Currency: {destination.currency}</span>
                </div>

                <div className="flex gap-2">
                  <Button size="sm" className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                    View Details
                  </Button>
                  <Button size="sm" variant="outline" className="border-emerald-400/30 text-emerald-400 hover:bg-emerald-400/10">
                    Plan Trip
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* No Results */}
        {filteredDestinations.length === 0 && (
          <div className="text-center py-12">
            <MapPin className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No destinations found</h3>
            <p className="text-gray-400 mb-4">Try adjusting your search or filter criteria</p>
            <Button 
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
              variant="outline"
              className="border-blue-400/30 text-blue-400 hover:bg-blue-400/10"
            >
              Clear Filters
            </Button>
          </div>
        )}

        {/* Booking Partners */}
        <Card className="bg-white/5 border-white/10 mt-12">
          <CardHeader>
            <CardTitle className="text-center">Ready to Book Your Next Adventure?</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-400 mb-6">
              Find the best deals on flights and accommodations with our trusted partners
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-md mx-auto">
              <a 
                href="https://www.skyscanner.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-6 py-3 rounded-lg font-semibold transition-all duration-300 hover:shadow-lg"
              >
                <ExternalLink className="w-4 h-4" />
                Search Skyscanner
              </a>
              <a 
                href="https://www.kiwi.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 px-6 py-3 rounded-lg font-semibold transition-all duration-300 hover:shadow-lg"
              >
                <ExternalLink className="w-4 h-4" />
                Search Kiwi.com
              </a>
            </div>
            <p className="text-xs text-gray-400 mt-4">
              Affiliate partnerships support Purvice development
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}