import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Plus, MapPin, Users, TrendingUp, Star, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { City } from "@shared/schema";

interface CityDiscoveryProps {
  onCitySelect: (cityId: number) => void;
  selectedCityId?: number;
}

export default function CityDiscovery({ onCitySelect, selectedCityId }: CityDiscoveryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddCity, setShowAddCity] = useState(false);
  const [newCityName, setNewCityName] = useState("");
  const [newCountryName, setNewCountryName] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: cities = [], isLoading } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const addCityMutation = useMutation({
    mutationFn: (cityData: { name: string; country: string }) =>
      apiRequest("/api/cities/validate", "POST", cityData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cities"] });
      setShowAddCity(false);
      setNewCityName("");
      setNewCountryName("");
      toast({
        title: "City Added Successfully",
        description: `${newCityName}, ${newCountryName} has been added to the platform.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Cannot Add City",
        description: error.message || "Failed to add city",
        variant: "destructive",
      });
    },
  });

  const filteredCities = cities.filter(city =>
    city.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    city.country.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const popularCities = cities.filter(city => 
    ["Tokyo", "Paris", "London", "New York", "Dubai", "Singapore"].includes(city.name)
  );

  const handleAddCity = () => {
    if (newCityName.trim() && newCountryName.trim()) {
      addCityMutation.mutate({
        name: newCityName.trim(),
        country: newCountryName.trim(),
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-4">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search and Add City */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            data-testid="input-search-cities"
            placeholder="Search cities or countries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-card border-gray-600 text-white placeholder-gray-400 min-h-[48px] text-base"
          />
        </div>
        <Button
          data-testid="button-add-city"
          onClick={() => setShowAddCity(!showAddCity)}
          className="bg-red-600 hover:bg-red-700 text-white min-h-[48px] px-4"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add City
        </Button>
      </div>

      {/* Add New City Form */}
      {showAddCity && (
        <Card className="bg-card border-gray-600">
          <CardContent className="p-4">
            <h3 className="text-lg font-semibold mb-4 text-white">Add New City</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                data-testid="input-new-city-name"
                placeholder="City name"
                value={newCityName}
                onChange={(e) => setNewCityName(e.target.value)}
                className="bg-netflix-gray border-gray-600 text-white placeholder-gray-400 min-h-[48px] text-base"
              />
              <Input
                data-testid="input-new-country-name"
                placeholder="Country name"
                value={newCountryName}
                onChange={(e) => setNewCountryName(e.target.value)}
                className="bg-netflix-gray border-gray-600 text-white placeholder-gray-400 min-h-[48px] text-base"
              />
            </div>
            <div className="flex gap-2 mt-4">
              <Button
                data-testid="button-submit-city"
                onClick={handleAddCity}
                disabled={addCityMutation.isPending || !newCityName.trim() || !newCountryName.trim()}
                className="bg-green-600 hover:bg-green-700 text-white min-h-[48px] px-4"
              >
                {addCityMutation.isPending ? "Adding..." : "Add City"}
              </Button>
              <Button
                data-testid="button-cancel-add-city"
                onClick={() => setShowAddCity(false)}
                variant="outline"
                className="border-gray-600 text-gray-300 hover:bg-gray-700 min-h-[48px] px-4"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Popular Cities */}
      {!searchQuery && popularCities.length > 0 && (
        <div>
          <div className="flex items-center mb-4">
            <TrendingUp className="h-5 w-5 text-red-500 mr-2" />
            <h2 className="text-xl font-bold text-white">Popular Destinations</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {popularCities.map((city) => (
              <CityCard
                key={city.id}
                city={city}
                isSelected={selectedCityId === city.id}
                onClick={() => onCitySelect(city.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* All Cities / Search Results */}
      <div>
        <div className="flex items-center mb-4">
          <Globe className="h-5 w-5 text-blue-500 mr-2" />
          <h2 className="text-xl font-bold text-white">
            {searchQuery ? `Search Results (${filteredCities.length})` : "All Destinations"}
          </h2>
        </div>
        
        {filteredCities.length === 0 ? (
          <Card className="bg-card border-gray-600">
            <CardContent className="p-8 text-center">
              <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">No cities found</h3>
              <p className="text-gray-400 text-sm">
                Try searching with different keywords or add a new city.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCities.map((city) => (
              <CityCard
                key={city.id}
                city={city}
                isSelected={selectedCityId === city.id}
                onClick={() => onCitySelect(city.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CityCardProps {
  city: City;
  isSelected: boolean;
  onClick: () => void;
}

function CityCard({ city, isSelected, onClick }: CityCardProps) {
  return (
    <Card
      data-testid={`card-city-${city.id}`}
      className={`netflix-card cursor-pointer transition-all duration-200 min-h-[120px] ${
        isSelected 
          ? "border-red-500 bg-red-900/20" 
          : "bg-card border-gray-600 hover:border-red-600"
      }`}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 
              className="text-base sm:text-lg font-semibold text-white mb-1" 
              data-testid={`text-city-name-${city.id}`}
            >
              {city.name}
            </h3>
            <p 
              className="text-gray-400 text-sm flex items-center" 
              data-testid={`text-city-country-${city.id}`}
            >
              <MapPin className="h-3 w-3 mr-1" />
              {city.country}
            </p>
          </div>
          {isSelected && (
            <Badge className="bg-red-600 text-white">
              Selected
            </Badge>
          )}
        </div>
        
        <div className="flex items-center justify-between text-xs text-gray-400">
          <div className="flex items-center">
            <Users className="h-3 w-3 mr-1" />
            <span>{city.timezone}</span>
          </div>
          <div className="flex items-center">
            <Star className="h-3 w-3 mr-1 text-yellow-500" />
            <span>{city.currency}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}