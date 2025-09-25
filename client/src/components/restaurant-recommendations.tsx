import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Star, Clock, MapPin, ExternalLink, DollarSign, Utensils, Globe, ArrowRight, Search, Loader2, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import type { Restaurant } from "@shared/schema";

interface RestaurantRecommendationsProps {
  cityId: number;
}

export default function RestaurantRecommendations({ cityId }: RestaurantRecommendationsProps) {
  const [selectedCuisine, setSelectedCuisine] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ["/api/restaurants", cityId, selectedCuisine],
    queryFn: () => {
      const url = selectedCuisine === "all" 
        ? `/api/restaurants/${cityId}` 
        : `/api/restaurants/${cityId}/cuisine/${selectedCuisine}`;
      return fetch(url).then(res => res.json());
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep cached for 10 minutes
  });

  const cuisineTypes = [
    "all", "egyptian", "mediterranean", "lebanese", "japanese", "italian", "chinese", 
    "korean", "thai", "french", "indian", "pakistani", "mexican", "american",
    "greek", "vietnamese", "turkish", "spanish", "brazilian"
  ];

  const discoverRestaurants = async () => {
    setIsDiscovering(true);
    try {
      // Use different endpoints for "all cuisine" vs specific cuisine
      const endpoint = selectedCuisine === "all" 
        ? `/api/restaurants/discover/${cityId}/all`
        : `/api/restaurants/discover/${cityId}/cuisine/${selectedCuisine}`;
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: 'anonymous' // In a real app, this would be the logged-in user's ID
        })
      });

      const data = await response.json();
      
      if (data.success) {
        const cuisineLabel = selectedCuisine === "all" ? "top" : selectedCuisine;
        toast({
          title: "🎉 Restaurants Discovered!",
          description: `Found ${data.restaurants.length} ${cuisineLabel} restaurants. They've been saved for everyone to see!`,
        });
        
        // Invalidate the query to refetch the restaurant data
        queryClient.invalidateQueries({ 
          queryKey: ["/api/restaurants", cityId, selectedCuisine] 
        });
      } else {
        throw new Error(data.error || 'Failed to discover restaurants');
      }
    } catch (error) {
      console.error('Error discovering restaurants:', error);
      toast({
        title: "Discovery Failed",
        description: "Unable to find restaurants right now. Please try again later.",
        variant: "destructive"
      });
    } finally {
      setIsDiscovering(false);
    }
  };

  const refreshRestaurants = async () => {
    setIsRefreshing(true);
    try {
      // Use different endpoints for "all cuisine" vs specific cuisine  
      const endpoint = selectedCuisine === "all"
        ? `/api/restaurants/refresh/${cityId}/all`
        : `/api/restaurants/refresh/${cityId}/cuisine/${selectedCuisine}`;
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const data = await response.json();
      
      if (data.success) {
        const cuisineLabel = selectedCuisine === "all" ? "top" : selectedCuisine;
        toast({
          title: "🔄 Restaurants Refreshed!",
          description: `Updated with ${data.count} fresh ${cuisineLabel} restaurants with authentic data.`,
        });
        
        // Invalidate the query to refetch the restaurant data
        queryClient.invalidateQueries({ 
          queryKey: ["/api/restaurants", cityId, selectedCuisine] 
        });
      } else {
        throw new Error(data.error || 'Failed to refresh restaurants');
      }
    } catch (error) {
      console.error('Error refreshing restaurants:', error);
      toast({
        title: "Refresh Failed",
        description: "Unable to refresh restaurants right now. Please try again later.",
        variant: "destructive"
      });
    } finally {
      setIsRefreshing(false);
    }
  };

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
    <section className="py-8 sm:py-12 lg:py-16 relative overflow-hidden">
      {/* Enhanced background with gradients */}
      <div className="absolute inset-0 bg-gradient-to-br from-netflix-gray via-gray-900 to-black"></div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent"></div>
      
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <h3 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold bg-gradient-to-r from-white via-orange-100 to-orange-300 bg-clip-text text-transparent">
                Top Restaurants
              </h3>
              {showAll && Array.isArray(restaurants) && (
                <p className="text-gray-400 text-sm font-medium">Showing all {restaurants.length} restaurants</p>
              )}
            </div>
            {Array.isArray(restaurants) && restaurants.length > 5 && (
              <Button 
                variant="outline" 
                className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 border-orange-500 text-white shadow-xl hover:shadow-orange-500/30 transition-all duration-300 transform hover:scale-105 text-sm sm:text-base self-start sm:self-auto"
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
                    ? "bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white shadow-md text-xs sm:text-sm px-4 py-2 h-auto transform transition-all duration-300" 
                    : "bg-gray-800/50 hover:bg-gray-700 border-gray-600 text-gray-300 hover:text-white hover:border-gray-500 text-xs sm:text-sm px-4 py-2 h-auto transition-all duration-300"
                }
                size="sm"
              >
                {type === "all" ? "All Cuisine" : type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-gray-800/90 via-gray-900/90 to-black/90 backdrop-blur-sm border border-gray-700/50 rounded-2xl overflow-hidden shadow-2xl">
          <div className="bg-gradient-to-r from-orange-600/20 via-red-500/15 to-transparent px-6 py-5 border-b border-gray-700/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xl font-bold text-white flex items-center">
                <Utensils className="mr-3 h-6 w-6 text-orange-400 animate-pulse" />
                {selectedCuisine === "all" ? "Must-Try Restaurants" : `Best ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants`}
              </h4>
              
              {filteredRestaurants.length > 0 && (
                <Button
                  onClick={refreshRestaurants}
                  disabled={isRefreshing || isDiscovering}
                  variant="outline"
                  className="border-orange-500/50 bg-orange-600/20 text-orange-300 hover:bg-orange-600/30 hover:border-orange-400 hover:text-orange-200 transition-all duration-300 text-sm px-4 py-2 h-auto"
                  data-testid={`button-refresh-${selectedCuisine}`}
                >
                  {isRefreshing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Refreshing...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Refresh List
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
          
          <div className="divide-y divide-gray-600">
            {filteredRestaurants.length === 0 ? (
              <div className="p-8 text-center">
                <Utensils className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h4 className="text-lg font-semibold text-white mb-2">
                  {selectedCuisine === "all" ? "No Restaurants Found" : `No ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants Found`}
                </h4>
                <p className="text-gray-400 text-sm mb-6">
                  {selectedCuisine === "all" 
                    ? "No restaurants found. Let's discover the top-rated restaurants in this city using real-time search!"
                    : `Looking for authentic ${selectedCuisine} restaurants in this area. Our system only shows verified establishments that actually exist - no fake listings!`
                  }
                </p>
                
                <Button 
                  onClick={discoverRestaurants}
                  disabled={isDiscovering}
                  className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white shadow-xl hover:shadow-orange-500/30 transition-all duration-300 transform hover:scale-105"
                  data-testid={`button-discover-${selectedCuisine}`}
                >
                  {isDiscovering ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {selectedCuisine === "all" 
                        ? "Discovering Top Restaurants..." 
                        : `Discovering ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants...`
                      }
                    </>
                  ) : (
                    <>
                      <Search className="mr-2 h-4 w-4" />
                      {selectedCuisine === "all" 
                        ? "Find me top 5 restaurants in this city" 
                        : `Find me ${selectedCuisine.charAt(0).toUpperCase() + selectedCuisine.slice(1)} Restaurants`
                      }
                    </>
                  )}
                </Button>
              </div>
            ) : (
              filteredRestaurants.map((restaurant: Restaurant, index: number) => (
                <div 
                  key={restaurant.id || `restaurant-${index}`}
                  className="p-6 hover:bg-gradient-to-r hover:from-orange-600/10 hover:via-transparent hover:to-transparent transition-all duration-300 group border-l-4 border-transparent hover:border-orange-500"
                  data-testid={`restaurant-item-${index}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-3">
                        <span className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-orange-600 to-red-600 text-white rounded-full text-sm font-bold shadow-lg transform group-hover:scale-110 transition-transform duration-300">
                          {index + 1}
                        </span>
                        <h5 className="text-xl font-bold text-white group-hover:text-orange-300 transition-colors duration-300">
                          {restaurant.name}
                        </h5>
                        <div className="flex items-center bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-full">
                          <Star className="h-4 w-4 fill-current mr-1" />
                          <span className="text-sm font-bold">{restaurant.rating}</span>
                        </div>
                      </div>
                      
                      <p className="text-gray-300 text-sm mb-4 leading-relaxed">
                        {restaurant.description}
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <div className="flex items-center bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full">
                          <Clock className="h-3 w-3 mr-1" />
                          <span className="font-medium">{restaurant.estimatedTime}</span>
                        </div>
                        <div className="flex items-center bg-green-500/20 text-green-400 px-3 py-1 rounded-full">
                          <DollarSign className="h-3 w-3 mr-1" />
                          <span className="font-medium">{restaurant.priceLevel}</span>
                        </div>
                        <span className="bg-gradient-to-r from-orange-500/20 to-red-500/20 text-orange-400 px-3 py-1 rounded-full font-medium">
                          {restaurant.cuisine}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => {
                          // Use the searchUrl from backend if available, otherwise fallback to basic search
                          const searchUrl = (restaurant as any).searchUrl || 
                            `https://www.google.com/search?q=${encodeURIComponent(`${restaurant.name} restaurant menu`)}`;
                          window.open(searchUrl, '_blank');
                        }}
                        variant="outline"
                        className="border-gray-600 bg-gray-800/50 text-white hover:bg-gray-700 hover:border-gray-500 shadow-lg transform hover:scale-105 transition-all duration-300 text-xs px-4 py-2 h-auto"
                        data-testid={`button-search-${index}`}
                      >
                        <ExternalLink className="mr-1 h-3 w-3" />
                        Explore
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
