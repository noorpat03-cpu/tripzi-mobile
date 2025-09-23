import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowRight, Star, ExternalLink, MapPin, Clock, DollarSign, X } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useWidgetTranslation } from "@/hooks/use-widget-translation";
import type { Destination } from "@shared/schema";

interface TopDestinationsProps {
  cityId: number;
}

// Contextual fallback images for different destination types - all unique, non-generic images
const CONTEXTUAL_FALLBACKS = {
  historic: 'https://images.unsplash.com/photo-1465281815618-aa76a9d0adfa?w=600&h=400', // Ancient ruins
  cultural: 'https://images.unsplash.com/photo-1580829408090-44b6ad64b7d0?w=600&h=400', // Tokyo Tower specific
  religious: 'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?w=600&h=400', // Temple architecture
  monument: 'https://images.unsplash.com/photo-1539650116574-75c0c6d73f6e?w=600&h=400', // Monument silhouette
  tower: 'https://images.unsplash.com/photo-1493707553966-283afb1dacc6?w=600&h=400', // Tower structure
  landmark: 'https://images.unsplash.com/photo-1471919743851-c4df8b6eeaff?w=600&h=400', // Unique landmark view
  observation: 'https://images.unsplash.com/photo-1583241800963-681bb80abb8b?w=600&h=400', // Observation deck
  museum: 'https://images.unsplash.com/photo-1586339124406-f00f16e0d9ff?w=600&h=400', // Museum interior
  park: 'https://images.unsplash.com/photo-1568254183919-78a4f43a2877?w=600&h=400', // Beautiful park scenery
  market: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=600&h=400', // Market stalls
  shopping: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=400', // Shopping area
  beach: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&h=400', // Beach vista
  modern: 'https://images.unsplash.com/photo-1518889584080-e8b0ccf2b64c?w=600&h=400', // Modern architecture
  generic: 'https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=600&h=400' // Travel concept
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

// Generate deterministic fallback image based on destination category and name
function getContextualFallback(destination: Destination): string {
  const category = destination.category?.toLowerCase() || '';
  
  // Try exact category match first
  if (CONTEXTUAL_FALLBACKS[category as keyof typeof CONTEXTUAL_FALLBACKS]) {
    return CONTEXTUAL_FALLBACKS[category as keyof typeof CONTEXTUAL_FALLBACKS];
  }
  
  // Use name-based hash to select from multiple fallback options for variety
  const fallbackOptions = [
    CONTEXTUAL_FALLBACKS.historic,
    CONTEXTUAL_FALLBACKS.cultural, 
    CONTEXTUAL_FALLBACKS.religious,
    CONTEXTUAL_FALLBACKS.monument,
    CONTEXTUAL_FALLBACKS.museum,
    CONTEXTUAL_FALLBACKS.park,
    CONTEXTUAL_FALLBACKS.modern,
    CONTEXTUAL_FALLBACKS.market
  ];
  
  // Simple hash function based on destination name for deterministic selection
  let hash = 0;
  const name = destination.name || '';
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash = hash & hash; // Convert to 32bit integer
  }
  
  const index = Math.abs(hash) % fallbackOptions.length;
  return fallbackOptions[index];
}

export default function TopDestinations({ cityId }: TopDestinationsProps) {
  const [selectedDestination, setSelectedDestination] = useState<Destination | null>(null);
  const [showAll, setShowAll] = useState(false);
  const { tw } = useWidgetTranslation();

  const queryClient = useQueryClient();
  
  const { data: destinations, isLoading } = useQuery({
    queryKey: ["/api/destinations", cityId],
    queryFn: async () => {
      const response = await fetch(`/api/destinations/${cityId}?t=${Date.now()}`);
      const data = await response.json();
      console.log('Destinations data received:', data);
      return data;
    },
    staleTime: 0,
    refetchOnMount: true,
  });

  if (isLoading) {
    return (
      <section className="py-16" id="discover">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h3 className="section-title">{tw('topDestinations')}</h3>
            <Button variant="link" className="text-red-600">
              {tw('exploreMore')} <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex space-x-6 overflow-x-auto scroll-container pb-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="min-w-80">
                <Skeleton className="w-full h-48 rounded-t-xl" />
                <div className="bg-card p-4 rounded-b-xl">
                  <Skeleton className="h-6 mb-2" />
                  <Skeleton className="h-4 mb-3" />
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-8 sm:py-12 lg:py-16" id="discover">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
            {tw('topDestinations')} {showAll && Array.isArray(destinations) && `(${destinations.length} total)`}
          </h3>
          <Button 
            variant="link" 
            className="text-red-600 hover:text-red-400 text-sm sm:text-base self-start sm:self-auto"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? 'Show Less' : tw('exploreMore')} <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
        
        <div className={`${showAll ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6' : 'flex space-x-4 sm:space-x-6 overflow-x-auto scroll-container pb-4'}`}>
          {(Array.isArray(destinations) ? (showAll ? destinations : destinations.slice(0, 10)) : [])?.map((destination: Destination, index: number) => (
            <Card 
              key={destination.placeId || destination.id || `dest-${index}`} 
              className="min-w-72 sm:min-w-80 netflix-card bg-card border-gray-600 flex-shrink-0 hover:border-red-600 transition-colors cursor-pointer group"
              onClick={() => {
                if (destination.website) {
                  window.open(destination.website, '_blank');
                } else {
                  const searchQuery = encodeURIComponent(`${destination.name} ${destination.category}`);
                  window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                }
              }}
              data-testid={`card-destination-${destination.cityId}-${index}`}
            >
              <div className="relative">
                <img 
                  src={isGenericUrl(destination.imageUrl) ? getContextualFallback(destination) : destination.imageUrl} 
                  alt={destination.name}
                  data-testid={`img-destination-${destination.cityId}-${index}`}
                  className="w-full h-48 object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = getContextualFallback(destination);
                  }}
                />
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                  <div className="text-white opacity-0 group-hover:opacity-100 transition-opacity text-center">
                    <ExternalLink className="h-8 w-8 mx-auto mb-2" />
                    <span className="text-sm font-medium">Visit Website</span>
                  </div>
                </div>
              </div>
              <CardContent className="p-4">
                <div className="mb-3">
                  <h4 className="text-lg font-semibold text-white mb-2">{destination.name}</h4>
                  <p className="text-text-secondary text-sm line-clamp-2 mb-3">{destination.description}</p>
                </div>
                
                {/* Key Information Grid */}
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="bg-gray-800/50 p-2 rounded-lg">
                    <div className="flex items-center text-yellow-500 mb-1">
                      <Clock className="h-3 w-3 mr-1" />
                      <span className="text-xs font-medium">Duration</span>
                    </div>
                    <p className="text-white text-sm font-medium">{destination.estimatedDuration}</p>
                  </div>
                  <div className="bg-gray-800/50 p-2 rounded-lg">
                    <div className="flex items-center text-yellow-500 mb-1">
                      <DollarSign className="h-3 w-3 mr-1" />
                      <span className="text-xs font-medium">Cost</span>
                    </div>
                    <p className="text-white text-sm font-medium">{destination.cost}</p>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                    <span className="text-sm font-medium">{destination.rating}</span>
                  </div>
                  <span className="text-yellow-500 text-sm font-medium bg-yellow-500/10 px-2 py-1 rounded-full">{destination.category}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Destination Detail Modal */}
        <Dialog open={!!selectedDestination} onOpenChange={() => setSelectedDestination(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-netflix-black border-gray-600">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-2xl font-bold text-white flex items-center">
                  <MapPin className="mr-2 h-6 w-6 text-yellow-500" />
                  {selectedDestination?.name}
                </DialogTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDestination(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </DialogHeader>
            
            {selectedDestination && (
              <div className="space-y-6">
                {/* Main Image */}
                <div className="relative">
                  <img 
                    src={selectedDestination.imageUrl} 
                    alt={selectedDestination.name}
                    className="w-full h-64 object-cover rounded-lg"
                  />
                  <div className="absolute top-4 right-4">
                    <div className="bg-black bg-opacity-70 px-3 py-1 rounded-full flex items-center">
                      <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                      <span className="text-white text-sm font-medium">{selectedDestination.rating}</span>
                    </div>
                  </div>
                </div>

                {/* Quick Info */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <Clock className="h-5 w-5 mr-2" />
                      <span className="font-medium">Duration</span>
                    </div>
                    <p className="text-white">{selectedDestination.estimatedDuration}</p>
                  </div>
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <DollarSign className="h-5 w-5 mr-2" />
                      <span className="font-medium">Cost</span>
                    </div>
                    <p className="text-white">{selectedDestination.cost}</p>
                  </div>
                  <div className="bg-card p-4 rounded-lg border border-gray-600">
                    <div className="flex items-center text-yellow-500 mb-2">
                      <MapPin className="h-5 w-5 mr-2" />
                      <span className="font-medium">Category</span>
                    </div>
                    <p className="text-white">{selectedDestination.category}</p>
                  </div>
                </div>

                {/* Description */}
                <div className="bg-card p-6 rounded-lg border border-gray-600">
                  <h3 className="text-xl font-semibold text-white mb-3">About This Destination</h3>
                  <p className="text-gray-300 leading-relaxed">{selectedDestination.description}</p>
                </div>

                {/* Google Embedded Info */}
                <div className="bg-card p-6 rounded-lg border border-gray-600">
                  <h3 className="text-xl font-semibold text-white mb-4">Location & Reviews</h3>
                  <div className="aspect-video bg-gray-800 rounded-lg overflow-hidden">
                    {import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? (
                      <iframe
                        src={`https://www.google.com/maps/embed/v1/place?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&q=${encodeURIComponent(selectedDestination.name)}`}
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <div className="text-center">
                          <MapPin className="h-12 w-12 mx-auto mb-2 opacity-50" />
                          <p>Google Maps integration requires API key configuration</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  {selectedDestination.website && (
                    <Button 
                      onClick={() => {
                        if (selectedDestination?.website) {
                          window.open(selectedDestination.website, '_blank');
                        }
                      }}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                    >
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Visit Official Website
                    </Button>
                  )}
                  <Button 
                    variant="outline"
                    onClick={() => {
                      if (selectedDestination) {
                        const searchQuery = encodeURIComponent(`${selectedDestination.name} ${selectedDestination.category}`);
                        window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                      }
                    }}
                    className="flex-1 border-gray-600 text-white hover:bg-gray-800"
                  >
                    Search on Google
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
