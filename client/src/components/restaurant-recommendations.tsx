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
  const [showAll, setShowAll] = useState(true);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ["/api/restaurants", cityId],
    queryFn: () => {
      return fetch(`/api/restaurants/${cityId}`).then(res => res.json());
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep cached for 10 minutes
  });


  const discoverRestaurants = async () => {
    setIsDiscovering(true);
    try {
      // Use the general discovery endpoint for top restaurants
      const endpoint = `/api/restaurants/discover/${cityId}/all`;
      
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
        toast({
          title: "🎉 Top 10 Restaurants Discovered!",
          description: `Found ${data.restaurants.length} top restaurants. They've been saved for everyone to see!`,
        });
        
        // Invalidate the query to refetch the restaurant data
        queryClient.invalidateQueries({ 
          queryKey: ["/api/restaurants", cityId] 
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
      // Use the general refresh endpoint for top restaurants
      const endpoint = `/api/restaurants/refresh/${cityId}/all`;
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const data = await response.json();
      
      if (data.success) {
        toast({
          title: "🔄 Top 10 Restaurants Refreshed!",
          description: `Updated with ${data.count} fresh top restaurants with authentic data.`,
        });
        
        // Invalidate the query to refetch the restaurant data
        queryClient.invalidateQueries({ 
          queryKey: ["/api/restaurants", cityId] 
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
      <section className="mobile-section">
        <div className="container-mobile">
          <div className="flex items-center justify-between mb-space-6">
            <h3 className="text-fluid-xl font-bold text-white">Top Restaurants</h3>
            <Skeleton className="h-8 w-16 rounded-md" />
          </div>
          
          <div className="space-y-space-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="mobile-card">
                <div className="flex items-center gap-3 mb-space-3">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-32 mb-1" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-3 w-full mb-2" />
                <Skeleton className="h-3 w-3/4 mb-space-3" />
                <div className="flex gap-2 mb-space-4">
                  <Skeleton className="h-6 w-16 rounded-full" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const displayedRestaurants = Array.isArray(restaurants) ? (showAll ? restaurants : restaurants.slice(0, 5)) : [];

  return (
    <section className="mobile-section">
      <div className="container-mobile">
        {/* Mobile-first header with actions */}
        <div className="flex items-center justify-between mb-space-4">
          <div className="space-y-1">
            <h3 className="text-fluid-xl font-bold text-white">Top Restaurants</h3>
            {showAll && Array.isArray(restaurants) && (
              <p className="text-gray-400 text-fluid-xs">All {restaurants.length} restaurants</p>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {displayedRestaurants.length > 0 && (
              <Button
                onClick={refreshRestaurants}
                disabled={isRefreshing || isDiscovering}
                variant="outline"
                size="sm"
                className="border-orange-500/50 text-orange-400 hover:bg-orange-500/20 btn-mobile text-fluid-xs"
                data-testid="button-refresh-restaurants"
              >
                {isRefreshing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </Button>
            )}
            
            {Array.isArray(restaurants) && restaurants.length > 5 && (
              <Button 
                variant="outline" 
                size="sm"
                className="bg-orange-500/20 border-orange-500 text-orange-400 hover:bg-orange-500 hover:text-white btn-mobile text-fluid-xs"
                onClick={() => setShowAll(!showAll)}
                data-testid="button-show-all-restaurants"
              >
                {showAll ? '5' : 'All'} <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
        
        {/* Discovery button */}
        {displayedRestaurants.length === 0 && (
          <div className="mb-space-6">
            <Button
              onClick={discoverRestaurants}
              disabled={isDiscovering || isRefreshing}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white btn-mobile text-fluid-sm w-full"
              data-testid="button-discover-restaurants"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Finding Top 10...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Find Top 10 Restaurants
                </>
              )}
            </Button>
          </div>
        )}
        
        {/* Mobile-optimized restaurant cards */}
        {displayedRestaurants.length === 0 ? (
          <div className="mobile-card text-center">
            <Utensils className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h4 className="text-fluid-base font-semibold text-white mb-2">
              No Restaurants Found
            </h4>
            <p className="text-gray-400 text-fluid-sm mb-space-6">
              Let's discover the top 10 restaurants in this city using real-time search!
            </p>
            
            <Button 
              onClick={discoverRestaurants}
              disabled={isDiscovering}
              className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white btn-mobile text-fluid-sm w-full"
              data-testid="button-discover-no-restaurants"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Discovering...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Find Restaurants
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-space-3">
            {displayedRestaurants.map((restaurant: Restaurant, index: number) => (
              <div 
                key={restaurant.id || `restaurant-${index}`}
                className="mobile-card group"
                data-testid={`restaurant-item-${index}`}
              >
                {/* Card header with ranking and title */}
                <div className="flex items-center gap-3 mb-space-3">
                  <span className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-orange-600 to-red-600 text-white rounded-full text-fluid-sm font-bold shrink-0">
                    {index + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h5 className="text-fluid-base font-bold text-white truncate group-hover:text-orange-400 transition-colors">
                      {restaurant.name}
                    </h5>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex items-center text-yellow-400">
                        <Star className="h-3 w-3 fill-current mr-1" />
                        <span className="text-fluid-xs font-medium">{restaurant.rating}</span>
                      </div>
                      <span className="text-orange-400 text-fluid-xs">{restaurant.cuisine}</span>
                    </div>
                  </div>
                </div>
                
                {/* Description */}
                <p className="text-gray-300 text-fluid-sm mb-space-3 leading-relaxed line-clamp-2">
                  {restaurant.description}
                </p>
                
                {/* Tags and info */}
                <div className="flex flex-wrap gap-2 mb-space-4">
                  <div className="flex items-center bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full">
                    <Clock className="h-3 w-3 mr-1" />
                    <span className="text-fluid-xs font-medium">{restaurant.estimatedTime}</span>
                  </div>
                  <div className="flex items-center bg-green-500/20 text-green-400 px-2 py-1 rounded-full">
                    <DollarSign className="h-3 w-3 mr-1" />
                    <span className="text-fluid-xs font-medium">{restaurant.priceLevel}</span>
                  </div>
                </div>
                
                {/* Action button */}
                <div className="flex">
                  <Button
                    onClick={() => {
                      // Use the searchUrl from backend if available, otherwise fallback to basic search
                      const searchUrl = (restaurant as any).searchUrl || 
                        `https://www.google.com/search?q=${encodeURIComponent(`${restaurant.name} restaurant menu`)}`;
                      window.open(searchUrl, '_blank');
                    }}
                    variant="outline"
                    className="border-gray-600 text-white hover:bg-white/10 btn-mobile text-fluid-sm flex-1"
                    data-testid={`button-search-${index}`}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View Menu & Reviews
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
