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
    <section className="py-8 sm:py-12 lg:py-16" id="discover">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
            {tw('topDestinations')} {showAll && Array.isArray(destinations) && `(${destinations.length})`}
          </h3>
          {Array.isArray(destinations) && destinations.length > 5 && (
            <Button 
              variant="link" 
              className="text-red-600 hover:text-red-400 text-sm sm:text-base self-start sm:self-auto"
              onClick={() => setShowAll(!showAll)}
              data-testid="button-show-all-destinations"
            >
              {showAll ? 'Show Top 5' : 'Show All'} <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
        
        <div className="bg-card border border-gray-600 rounded-lg overflow-hidden">
          <div className="bg-gray-800/50 px-6 py-4 border-b border-gray-600">
            <h4 className="text-lg font-semibold text-white flex items-center">
              <MapPin className="mr-2 h-5 w-5 text-yellow-500" />
              Must-Visit Destinations
            </h4>
          </div>
          
          <div className="divide-y divide-gray-600">
            {displayedDestinations.map((destination: Destination, index: number) => (
              <div 
                key={destination.placeId || destination.id || `dest-${index}`}
                className="p-6 hover:bg-gray-800/30 transition-colors group"
                data-testid={`destination-item-${index}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="flex items-center justify-center w-8 h-8 bg-red-600 text-white rounded-full text-sm font-bold">
                        {index + 1}
                      </span>
                      <h5 className="text-lg font-semibold text-white group-hover:text-red-400 transition-colors">
                        {destination.name}
                      </h5>
                      <div className="flex items-center text-yellow-500">
                        <Star className="h-4 w-4 fill-current mr-1" />
                        <span className="text-sm font-medium">{destination.rating}</span>
                      </div>
                    </div>
                    
                    <p className="text-gray-300 text-sm mb-3 leading-relaxed">
                      {destination.description}
                    </p>
                    
                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
                      <div className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        <span>{destination.estimatedDuration}</span>
                      </div>
                      <div className="flex items-center">
                        <DollarSign className="h-3 w-3 mr-1" />
                        <span>{destination.cost}</span>
                      </div>
                      <span className="bg-yellow-500/10 text-yellow-500 px-2 py-1 rounded-full">
                        {destination.category}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    {destination.website ? (
                      <Button
                        onClick={() => destination.website && window.open(destination.website, '_blank')}
                        className="bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-2 h-auto"
                        data-testid={`button-website-${index}`}
                      >
                        <Globe className="mr-1 h-3 w-3" />
                        Website
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          const searchQuery = encodeURIComponent(`${destination.name} ${destination.category}`);
                          window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                        }}
                        variant="outline"
                        className="border-gray-600 text-white hover:bg-gray-700 text-xs px-3 py-2 h-auto"
                        data-testid={`button-search-${index}`}
                      >
                        <ExternalLink className="mr-1 h-3 w-3" />
                        Search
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
