import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Star, Clock, MapPin, ExternalLink, DollarSign, Utensils, Globe, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Restaurant } from "@shared/schema";

interface RestaurantRecommendationsProps {
  cityId: number;
}

export default function RestaurantRecommendations({ cityId }: RestaurantRecommendationsProps) {
  const [selectedCuisine, setSelectedCuisine] = useState("all");
  const [showAll, setShowAll] = useState(false);
  
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ["/api/restaurants", cityId, selectedCuisine],
    queryFn: () => {
      const url = selectedCuisine === "all" 
        ? `/api/restaurants/${cityId}` 
        : `/api/restaurants/${cityId}?cuisine=${selectedCuisine}`;
      return fetch(url).then(res => res.json());
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep cached for 10 minutes
  });

  const cuisineTypes = [
    "all", "egyptian", "mediterranean", "lebanese", "japanese", "italian", "chinese", 
    "korean", "thai", "french", "indian", "pakistani", "mexican", "american"
  ];

  if (isLoading) {
    return (
      <section className="py-8 sm:py-12 lg:py-16 bg-netflix-gray">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:gap-6 mb-6 sm:mb-8">
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Top Restaurants</h3>
            <div className="flex flex-wrap gap-2">
              {cuisineTypes.map((type) => (
                <Skeleton key={type} className="h-8 w-20" />
              ))}
            </div>
          </div>
          
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-card border border-gray-600 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Skeleton className="h-5 w-48 mb-2" />
                    <Skeleton className="h-4 w-96 mb-2" />
                    <div className="flex items-center space-x-4">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-12" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const displayedRestaurants = Array.isArray(restaurants) ? (showAll ? restaurants : restaurants.slice(0, 5)) : [];
  const filteredRestaurants = selectedCuisine === "all" ? displayedRestaurants : displayedRestaurants.filter(r => r.cuisine?.toLowerCase() === selectedCuisine);

  return (
    <section className="py-8 sm:py-12 lg:py-16 bg-netflix-gray">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
              Top Restaurants {showAll && Array.isArray(restaurants) && `(${restaurants.length})`}
            </h3>
            {Array.isArray(restaurants) && restaurants.length > 5 && (
              <Button 
                variant="link" 
                className="text-red-600 hover:text-red-400 text-sm sm:text-base self-start sm:self-auto"
                onClick={() => setShowAll(!showAll)}
                data-testid="button-show-all-restaurants"
              >
                {showAll ? 'Show Top 5' : 'Show All'} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2">
            {cuisineTypes.map((type) => (
              <Button
                key={type}
                data-testid={`button-cuisine-${type}`}
                onClick={() => setSelectedCuisine(type)}
                variant={selectedCuisine === type ? "default" : "outline"}
                className={
                  selectedCuisine === type 
                    ? "bg-red-600 hover:bg-red-700 text-xs sm:text-sm px-3 py-2 h-auto" 
                    : "bg-card hover:bg-gray-600 border-gray-600 text-xs sm:text-sm px-3 py-2 h-auto"
                }
                size="sm"
              >
                {type === "all" ? "All Cuisine" : type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div>
        
        <div className="bg-card border border-gray-600 rounded-lg overflow-hidden">
          <div className="bg-gray-800/50 px-6 py-4 border-b border-gray-600">
            <h4 className="text-lg font-semibold text-white flex items-center">
              <Utensils className="mr-2 h-5 w-5 text-yellow-500" />
              {selectedCuisine === "all" ? "Must-Try Restaurants" : `Best ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants`}
            </h4>
          </div>
          
          <div className="divide-y divide-gray-600">
            {filteredRestaurants.length === 0 ? (
              <div className="p-8 text-center">
                <Utensils className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h4 className="text-lg font-semibold text-white mb-2">
                  {selectedCuisine === "all" ? "No Restaurants Found" : `No ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants Found`}
                </h4>
                <p className="text-gray-400 text-sm">
                  {selectedCuisine === "all" 
                    ? "Restaurant data is being loaded. Please try refreshing the page."
                    : "Try selecting a different cuisine type or choose 'All Cuisine' to see more options."
                  }
                </p>
              </div>
            ) : (
              filteredRestaurants.map((restaurant: Restaurant, index: number) => (
                <div 
                  key={restaurant.id || `restaurant-${index}`}
                  className="p-6 hover:bg-gray-800/30 transition-colors group"
                  data-testid={`restaurant-item-${index}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="flex items-center justify-center w-8 h-8 bg-red-600 text-white rounded-full text-sm font-bold">
                          {index + 1}
                        </span>
                        <h5 className="text-lg font-semibold text-white group-hover:text-red-400 transition-colors">
                          {restaurant.name}
                        </h5>
                        <div className="flex items-center text-yellow-500">
                          <Star className="h-4 w-4 fill-current mr-1" />
                          <span className="text-sm font-medium">{restaurant.rating}</span>
                        </div>
                      </div>
                      
                      <p className="text-gray-300 text-sm mb-3 leading-relaxed">
                        {restaurant.description}
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
                        <div className="flex items-center">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>{restaurant.estimatedTime}</span>
                        </div>
                        <div className="flex items-center">
                          <DollarSign className="h-3 w-3 mr-1" />
                          <span>{restaurant.priceLevel}</span>
                        </div>
                        <span className="bg-yellow-500/10 text-yellow-500 px-2 py-1 rounded-full">
                          {restaurant.cuisine}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => {
                          const searchQuery = encodeURIComponent(`${restaurant.name} restaurant menu`);
                          window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                        }}
                        variant="outline"
                        className="border-gray-600 text-white hover:bg-gray-700 text-xs px-3 py-2 h-auto"
                        data-testid={`button-search-${index}`}
                      >
                        <ExternalLink className="mr-1 h-3 w-3" />
                        Search
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
