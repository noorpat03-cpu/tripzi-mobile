import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Star, Clock, MapPin } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Restaurant } from "@shared/schema";

interface RestaurantRecommendationsProps {
  countryId: number;
}

export default function RestaurantRecommendations({ countryId }: RestaurantRecommendationsProps) {
  const [selectedCuisine, setSelectedCuisine] = useState("all");
  
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ["/api/restaurants", countryId, selectedCuisine],
    queryFn: () => {
      const url = selectedCuisine === "all" 
        ? `/api/restaurants/${countryId}` 
        : `/api/restaurants/${countryId}?cuisine=${selectedCuisine}`;
      return fetch(url).then(res => res.json());
    },
  });

  const cuisineTypes = ["all", "sushi", "ramen", "tempura"];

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
              <div key={i}>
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
                onClick={() => setSelectedCuisine(type)}
                variant={selectedCuisine === type ? "default" : "outline"}
                className={
                  selectedCuisine === type 
                    ? "bg-red-600 hover:bg-red-700 text-xs sm:text-sm" 
                    : "bg-card hover:bg-gray-600 border-gray-600 text-xs sm:text-sm"
                }
                size="sm"
              >
                {type === "all" ? "All" : type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {restaurants?.map((restaurant: Restaurant) => (
            <Card key={restaurant.id} className="netflix-card bg-card border-gray-600">
              <img 
                src={restaurant.imageUrl} 
                alt={restaurant.name}
                className="w-full h-48 object-cover"
              />
              <CardContent className="p-4">
                <h4 className="text-lg font-semibold mb-2">{restaurant.name}</h4>
                <p className="text-text-secondary text-sm mb-3">{restaurant.description}</p>
                
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center">
                    <Star className="text-yellow-500 mr-1 h-4 w-4 fill-current" />
                    <span className="text-sm">{restaurant.rating}</span>
                    <span className="text-text-secondary text-xs ml-2">
                      ({restaurant.reviewCount.toLocaleString()} reviews)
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
      </div>
    </section>
  );
}
