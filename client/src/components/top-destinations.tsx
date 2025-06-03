import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Destination } from "@shared/schema";

interface TopDestinationsProps {
  countryId: number;
}

export default function TopDestinations({ countryId }: TopDestinationsProps) {
  const { data: destinations, isLoading } = useQuery({
    queryKey: ["/api/destinations", countryId],
    queryFn: () => fetch(`/api/destinations/${countryId}`).then(res => res.json()),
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
          {destinations?.map((destination: Destination) => (
            <Card key={destination.id} className="min-w-72 sm:min-w-80 netflix-card bg-card border-gray-600 flex-shrink-0">
              <img 
                src={destination.imageUrl} 
                alt={destination.name}
                className="w-full h-48 object-cover"
              />
              <CardContent className="p-4">
                <h4 className="text-lg font-semibold mb-2">{destination.name}</h4>
                <p className="text-text-secondary text-sm mb-3">{destination.description}</p>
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
