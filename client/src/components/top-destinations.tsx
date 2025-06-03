import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Star, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Destination } from "@shared/schema";

interface TopDestinationsProps {
  cityId: number;
}

export default function TopDestinations({ cityId }: TopDestinationsProps) {
  const { data: destinations, isLoading } = useQuery({
    queryKey: ["/api/destinations", cityId],
    queryFn: () => fetch(`/api/destinations/${cityId}`).then(res => res.json()),
  });

  if (isLoading) {
    return (
      <section className="py-16" id="discover">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h3 className="section-title">Top Destinations</h3>
            <Button variant="link" className="text-red-600">
              View All <ArrowRight className="ml-2 h-4 w-4" />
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
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Top Destinations</h3>
          <Button variant="link" className="text-red-600 hover:text-red-400 text-sm sm:text-base self-start sm:self-auto">
            View All <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex space-x-4 sm:space-x-6 overflow-x-auto scroll-container pb-4">
          {destinations?.slice(0, 10).map((destination: Destination) => (
            <Card key={destination.id} className="min-w-72 sm:min-w-80 netflix-card bg-card border-gray-600 flex-shrink-0 hover:border-red-600 transition-colors cursor-pointer group">
              <div className="relative">
                <img 
                  src={destination.imageUrl} 
                  alt={destination.name}
                  className="w-full h-48 object-cover"
                />
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                  <ExternalLink className="text-white opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8" />
                </div>
              </div>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-lg font-semibold flex-1">{destination.name}</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-2 p-1 h-auto opacity-70 hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (destination.website) {
                        window.open(destination.website, '_blank');
                      } else {
                        // Fallback: Google search for the destination
                        const searchQuery = encodeURIComponent(`${destination.name} official website`);
                        window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
                      }
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-text-secondary text-sm mb-3 line-clamp-2">{destination.description}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                    <span className="text-sm">{destination.rating}</span>
                  </div>
                  <span className="text-yellow-500 text-sm">{destination.category}</span>
                </div>
                <div className="mt-2 text-xs text-text-secondary">
                  <span>{destination.estimatedDuration} • {destination.cost}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
