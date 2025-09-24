import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowRight, Star, ExternalLink, MapPin, Clock, DollarSign, Globe } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useWidgetTranslation } from "@/hooks/use-widget-translation";
import type { Destination } from "@shared/schema";

interface TopDestinationsProps {
  cityId: number;
}

export default function TopDestinations({ cityId }: TopDestinationsProps) {
  const [showAll, setShowAll] = useState(false);
  const { tw } = useWidgetTranslation();
  
  const { data: destinations, isLoading } = useQuery({
    queryKey: ["/api/destinations", cityId],
    queryFn: async () => {
      const response = await fetch(`/api/destinations/${cityId}`);
      const data = await response.json();
      console.log('Destinations data received:', data);
      return data;
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep cached for 10 minutes
  });

  if (isLoading) {
    return (
      <section className="py-8 sm:py-12 lg:py-16" id="discover">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">{tw('topDestinations')}</h3>
            <Button variant="link" className="text-red-600">
              {tw('exploreMore')} <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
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

  const displayedDestinations = Array.isArray(destinations) ? (showAll ? destinations : destinations.slice(0, 5)) : [];

  return (
    <section className="py-8 sm:py-12 lg:py-16 relative overflow-hidden" id="discover">
      {/* Enhanced background with gradients */}
      <div className="absolute inset-0 bg-gradient-to-br from-netflix-gray via-gray-900 to-black"></div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent"></div>
      
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
          <div className="space-y-2">
            <h3 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold bg-gradient-to-r from-white via-red-100 to-red-300 bg-clip-text text-transparent">
              {tw('topDestinations')}
            </h3>
            {showAll && Array.isArray(destinations) && (
              <p className="text-gray-400 text-sm font-medium">Showing all {destinations.length} destinations</p>
            )}
          </div>
          {Array.isArray(destinations) && destinations.length > 5 && (
            <Button 
              variant="outline" 
              className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 border-red-500 text-white shadow-xl hover:shadow-red-500/30 transition-all duration-300 transform hover:scale-105 text-sm sm:text-base self-start sm:self-auto"
              onClick={() => setShowAll(!showAll)}
              data-testid="button-show-all-destinations"
            >
              {showAll ? 'Show Top 5' : 'Show All'} <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
        
        <div className="bg-gradient-to-br from-gray-800/90 via-gray-900/90 to-black/90 backdrop-blur-sm border border-gray-700/50 rounded-2xl overflow-hidden shadow-2xl">
          <div className="bg-gradient-to-r from-red-600/20 via-red-500/15 to-transparent px-6 py-5 border-b border-gray-700/50">
            <h4 className="text-xl font-bold text-white flex items-center">
              <MapPin className="mr-3 h-6 w-6 text-red-400 animate-pulse" />
              Must-Visit Destinations
            </h4>
          </div>
          
          <div className="divide-y divide-gray-600">
            {displayedDestinations.map((destination: Destination, index: number) => (
              <div 
                key={destination.placeId || destination.id || `dest-${index}`}
                className="p-6 hover:bg-gradient-to-r hover:from-red-600/10 hover:via-transparent hover:to-transparent transition-all duration-300 group border-l-4 border-transparent hover:border-red-500"
                data-testid={`destination-item-${index}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-red-600 to-red-700 text-white rounded-full text-sm font-bold shadow-lg transform group-hover:scale-110 transition-transform duration-300">
                        {index + 1}
                      </span>
                      <h5 className="text-xl font-bold text-white group-hover:text-red-300 transition-colors duration-300">
                        {destination.name}
                      </h5>
                      <div className="flex items-center bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-full">
                        <Star className="h-4 w-4 fill-current mr-1" />
                        <span className="text-sm font-bold">{destination.rating}</span>
                      </div>
                    </div>
                    
                    <p className="text-gray-300 text-sm mb-4 leading-relaxed">
                      {destination.description}
                    </p>
                    
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div className="flex items-center bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full">
                        <Clock className="h-3 w-3 mr-1" />
                        <span className="font-medium">{destination.estimatedDuration}</span>
                      </div>
                      <div className="flex items-center bg-green-500/20 text-green-400 px-3 py-1 rounded-full">
                        <DollarSign className="h-3 w-3 mr-1" />
                        <span className="font-medium">{destination.cost}</span>
                      </div>
                      <span className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 text-yellow-400 px-3 py-1 rounded-full font-medium">
                        {destination.category}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    {destination.website ? (
                      <Button
                        onClick={() => destination.website && window.open(destination.website, '_blank')}
                        className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white shadow-lg hover:shadow-red-500/25 transform hover:scale-105 transition-all duration-300 text-xs px-4 py-2 h-auto"
                        data-testid={`button-website-${index}`}
                      >
                        <Globe className="mr-1 h-3 w-3" />
                        Visit Site
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          const searchQuery = encodeURIComponent(`${destination.name} ${destination.category}`);
                          window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                        }}
                        variant="outline"
                        className="border-gray-600 bg-gray-800/50 text-white hover:bg-gray-700 hover:border-gray-500 shadow-lg transform hover:scale-105 transition-all duration-300 text-xs px-4 py-2 h-auto"
                        data-testid={`button-search-${index}`}
                      >
                        <ExternalLink className="mr-1 h-3 w-3" />
                        Explore
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          {Array.isArray(destinations) && destinations.length === 0 && (
            <div className="p-8 text-center">
              <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold text-white mb-2">No Destinations Found</h4>
              <p className="text-gray-400 text-sm">
                Destination data is being loaded. Please try refreshing the page.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
