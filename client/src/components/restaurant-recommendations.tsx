import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Star, Clock, MapPin, ExternalLink, X, DollarSign, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Restaurant } from "@shared/schema";

interface RestaurantRecommendationsProps {
  cityId: number;
}

// Contextual fallback images for different restaurant types - all unique, non-generic images
const RESTAURANT_FALLBACKS = {
  japanese: 'https://images.unsplash.com/photo-1579952363873-27d3bfad9c0d?w=600&h=400', // Sushi
  italian: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&h=400', // Pasta
  chinese: 'https://images.unsplash.com/photo-1582731247741-b5e3007fce97?w=600&h=400', // Ramen/Asian
  french: 'https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400', // French cuisine
  mexican: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&h=400', // Tacos
  indian: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&h=400', // Indian curry
  thai: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?w=600&h=400', // Thai food
  mediterranean: 'https://images.unsplash.com/photo-1544467187-018d47e40078?w=600&h=400', // Mediterranean
  american: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=600&h=400', // American food
  korean: 'https://images.unsplash.com/photo-1571067394207-b36ce2938e42?w=600&h=400', // Korean BBQ
  generic: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400' // Restaurant ambiance
};

// Check if an image URL is a known generic placeholder
function isGenericUrl(url: string): boolean {
  const genericPatterns = [
    'photo-1488646953014-85cb44e25828', // Travel/notebook image
    'photo-1566073771259-6a8506099945', // Generic landmark image  
    'photo-1544160758-d9b18fb1df7c',   // Generic food image
    'photo-1555396273-367ea4eb4db5',   // Generic restaurant image
    'photo-1594736797933-d0c2d17b1e06', // Generic museum image
    'photo-1570115449715-c52effe24e6f'  // Generic park image
  ];
  
  return genericPatterns.some(pattern => url.includes(pattern));
}

// Generate deterministic fallback image based on restaurant cuisine and name
function getRestaurantFallback(restaurant: Restaurant): string {
  const cuisine = restaurant.cuisine?.toLowerCase() || '';
  
  // Try exact cuisine match first
  if (RESTAURANT_FALLBACKS[cuisine as keyof typeof RESTAURANT_FALLBACKS]) {
    return RESTAURANT_FALLBACKS[cuisine as keyof typeof RESTAURANT_FALLBACKS];
  }
  
  // Use name-based hash to select from multiple fallback options for variety
  const fallbackOptions = [
    RESTAURANT_FALLBACKS.japanese,
    RESTAURANT_FALLBACKS.italian,
    RESTAURANT_FALLBACKS.chinese,
    RESTAURANT_FALLBACKS.french,
    RESTAURANT_FALLBACKS.mexican,
    RESTAURANT_FALLBACKS.indian,
    RESTAURANT_FALLBACKS.thai,
    RESTAURANT_FALLBACKS.mediterranean
  ];
  
  // Simple hash function based on restaurant name for deterministic selection
  let hash = 0;
  const name = restaurant.name || '';
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash = hash & hash; // Convert to 32bit integer
  }
  
  const index = Math.abs(hash) % fallbackOptions.length;
  return fallbackOptions[index];
}

export default function RestaurantRecommendations({ cityId }: RestaurantRecommendationsProps) {
  const [selectedCuisine, setSelectedCuisine] = useState("all");
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ["/api/restaurants", cityId, selectedCuisine],
    queryFn: () => {
      const url = selectedCuisine === "all" 
        ? `/api/restaurants/${cityId}?t=${Date.now()}` 
        : `/api/restaurants/${cityId}?cuisine=${selectedCuisine}&t=${Date.now()}`;
      return fetch(url).then(res => res.json());
    },
    staleTime: 0,
    gcTime: 0,
  });

  const cuisineTypes = [
    "all", "japanese", "italian", "chinese", "korean", "thai", 
    "french", "indian", "pakistani", "mexican", "american", "mediterranean"
  ];

  if (isLoading) {
    return (
      <section className="py-16 bg-netflix-gray">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h3 className="section-title">Top Restaurants</h3>
            <div className="flex space-x-2">
              {cuisineTypes.map((type) => (
                <Skeleton key={type} className="h-10 w-20" />
              ))}
            </div>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={`skeleton-${i}`}>
                <Skeleton className="w-full h-48 rounded-t-xl" />
                <div className="bg-card p-4 rounded-b-xl">
                  <Skeleton className="h-6 mb-2" />
                  <Skeleton className="h-4 mb-3" />
                  <Skeleton className="h-4 mb-3" />
                  <Skeleton className="h-4" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-8 sm:py-12 lg:py-16 bg-netflix-gray">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:gap-6 mb-6 sm:mb-8">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Top Restaurants</h3>
          <div className="flex flex-wrap gap-2">
            {cuisineTypes.map((type) => (
              <Button
                key={type}
                data-testid={`button-cuisine-${type}`}
                onClick={() => setSelectedCuisine(type)}
                variant={selectedCuisine === type ? "default" : "outline"}
                className={
                  selectedCuisine === type 
                    ? "bg-red-600 hover:bg-red-700 text-xs sm:text-sm min-h-[44px] px-3 sm:px-4" 
                    : "bg-card hover:bg-gray-600 border-gray-600 text-xs sm:text-sm min-h-[44px] px-3 sm:px-4"
                }
                size="sm"
              >
                {type === "all" ? "All" : type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div>
        
        {restaurants?.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <div className="bg-card border border-gray-600 rounded-lg p-8 max-w-md mx-auto">
              <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold mb-2">Restaurant Data Unavailable</h4>
              <p className="text-text-secondary text-sm mb-4">
                Authentic restaurant recommendations require valid Google Places API access.
              </p>
              <p className="text-text-secondary text-xs">
                Contact administrator to enable restaurant data from authorized sources.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {restaurants?.map((restaurant: Restaurant, index: number) => (
              <Card 
                key={restaurant.id || `restaurant-${index}`} 
                data-testid={`card-restaurant-${restaurant.id || index}`}
                className="netflix-card bg-card border-gray-600 cursor-pointer hover:border-red-600 transition-colors group min-h-[280px] sm:min-h-[300px]"
                onClick={() => setSelectedRestaurant(restaurant)}
              >
                <div className="relative">
                  <img 
                    src={isGenericUrl(restaurant.imageUrl) ? getRestaurantFallback(restaurant) : restaurant.imageUrl} 
                    alt={restaurant.name}
                    data-testid={`img-restaurant-${restaurant.id || index}`}
                    className="w-full h-40 sm:h-48 object-cover"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = getRestaurantFallback(restaurant);
                    }}
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                    <div className="text-white opacity-0 group-hover:opacity-100 transition-opacity text-center">
                      <MapPin className="h-8 w-8 mx-auto mb-2" />
                      <span className="text-sm font-medium">View Details</span>
                    </div>
                  </div>
                </div>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h4 
                      className="text-base sm:text-lg font-semibold flex-1 min-h-[44px] flex items-center" 
                      data-testid={`text-restaurant-name-${restaurant.id || index}`}
                    >
                      {restaurant.name}
                    </h4>
                    <Button
                      data-testid={`button-external-${restaurant.id || index}`}
                      variant="ghost"
                      size="sm"
                      className="ml-2 p-2 min-h-[44px] min-w-[44px] opacity-70 hover:opacity-100 flex-shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        const searchQuery = encodeURIComponent(`${restaurant.name} restaurant`);
                        window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                      }}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-text-secondary text-sm mb-3 line-clamp-2">{restaurant.description}</p>
                  
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center">
                      <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                      <span className="text-sm">{restaurant.rating}</span>
                      <span className="text-text-secondary text-xs ml-2">
                        ({(restaurant.reviewCount || 0).toLocaleString()})
                      </span>
                    </div>
                    <span className="text-yellow-500 text-sm">{restaurant.priceLevel}</span>
                  </div>
                  
                  <div className="flex items-center text-xs text-text-secondary">
                    <Clock className="mr-1 h-3 w-3" />
                    <span>{restaurant.estimatedTime}</span>
                    <MapPin className="ml-3 mr-1 h-3 w-3" />
                    <span>{restaurant.location}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Restaurant Detail Modal */}
        <Dialog open={!!selectedRestaurant} onOpenChange={() => setSelectedRestaurant(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-netflix-black border-gray-600">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-2xl font-bold text-white flex items-center">
                  <MapPin className="mr-2 h-6 w-6 text-yellow-500" />
                  {selectedRestaurant?.name}
                </DialogTitle>
                <Button
                  data-testid="button-close-modal"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedRestaurant(null)}
                  className="text-gray-400 hover:text-white min-h-[44px] min-w-[44px] p-2"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </DialogHeader>
            
            {selectedRestaurant && (
              <div className="space-y-6">
                {/* Main Image */}
                <div className="relative">
                  <img 
                    src={isGenericUrl(selectedRestaurant.imageUrl) ? getRestaurantFallback(selectedRestaurant) : selectedRestaurant.imageUrl} 
                    alt={selectedRestaurant.name}
                    className="w-full h-64 object-cover rounded-lg"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = getRestaurantFallback(selectedRestaurant);
                    }}
                  />
                  <div className="absolute top-4 right-4">
                    <div className="bg-black bg-opacity-70 px-3 py-1 rounded-full flex items-center">
                      <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                      <span className="text-white text-sm font-medium">{selectedRestaurant.rating}</span>
                    </div>
                  </div>
                  <div className="absolute bottom-4 left-4">
                    <div className="bg-black bg-opacity-70 px-3 py-1 rounded-full">
                      <span className="text-yellow-500 text-sm font-medium">{selectedRestaurant.cuisine}</span>
                    </div>
                  </div>
                </div>

                {/* Quick Info */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <Star className="h-5 w-5 mr-2" />
                      <span className="font-medium">Rating</span>
                    </div>
                    <p className="text-white">{selectedRestaurant.rating}/5</p>
                    <p className="text-xs text-gray-400">({(selectedRestaurant.reviewCount || 0).toLocaleString()} reviews)</p>
                  </div>
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <DollarSign className="h-5 w-5 mr-2" />
                      <span className="font-medium">Price</span>
                    </div>
                    <p className="text-white">{selectedRestaurant.priceLevel}</p>
                  </div>
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <Clock className="h-5 w-5 mr-2" />
                      <span className="font-medium">Wait Time</span>
                    </div>
                    <p className="text-white">{selectedRestaurant.estimatedTime}</p>
                  </div>
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <MapPin className="h-5 w-5 mr-2" />
                      <span className="font-medium">Location</span>
                    </div>
                    <p className="text-white text-sm">{selectedRestaurant.location}</p>
                  </div>
                </div>

                {/* Description */}
                <div className="bg-card p-6 rounded-lg border border-gray-600">
                  <h3 className="text-xl font-semibold text-white mb-3">About This Restaurant</h3>
                  <p className="text-gray-300 leading-relaxed">{selectedRestaurant.description}</p>
                </div>

                {/* Google Embedded Info */}
                <div className="bg-card p-6 rounded-lg border border-gray-600">
                  <h3 className="text-xl font-semibold text-white mb-4">Location & Reviews</h3>
                  <div className="aspect-video bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center">
                    {import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? (
                      <iframe
                        src={`https://www.google.com/maps/embed/v1/place?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&q=${encodeURIComponent(selectedRestaurant.name + ' restaurant')}`}
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    ) : (
                      <div className="text-center p-8">
                        <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-400 text-sm">Map display requires Google Maps API configuration</p>
                        <Button 
                          onClick={() => {
                            const searchQuery = encodeURIComponent(`${selectedRestaurant.name} restaurant location`);
                            window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                          }}
                          variant="outline"
                          className="mt-3 border-gray-600 text-white hover:bg-gray-800"
                          size="sm"
                        >
                          <ExternalLink className="mr-2 h-4 w-4" />
                          View on Google
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button 
                    data-testid="button-view-menu"
                    onClick={() => {
                      const searchQuery = encodeURIComponent(`${selectedRestaurant.name} restaurant menu`);
                      window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                    }}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white min-h-[48px]"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View Menu & Hours
                  </Button>
                  <Button 
                    data-testid="button-read-reviews"
                    variant="outline"
                    onClick={() => {
                      const searchQuery = encodeURIComponent(`${selectedRestaurant.name} restaurant reviews`);
                      window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                    }}
                    className="flex-1 border-gray-600 text-white hover:bg-gray-800 min-h-[48px]"
                  >
                    Read Reviews
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
