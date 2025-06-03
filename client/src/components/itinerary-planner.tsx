import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Wand2, Clock, Banknote, Plus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Itinerary } from "@shared/schema";

interface ItineraryPlannerProps {
  countryId: number;
}

export default function ItineraryPlanner({ countryId }: ItineraryPlannerProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: itineraries, isLoading } = useQuery({
    queryKey: ["/api/itineraries"],
  });

  const { data: destinations } = useQuery({
    queryKey: ["/api/destinations", countryId],
    queryFn: () => fetch(`/api/destinations/${countryId}`).then(res => res.json()),
  });

  const { data: restaurants } = useQuery({
    queryKey: ["/api/restaurants", countryId],
    queryFn: () => fetch(`/api/restaurants/${countryId}`).then(res => res.json()),
  });

  const generateItineraryMutation = useMutation({
    mutationFn: async () => {
      // Generate a smart itinerary based on available destinations and restaurants
      const sampleActivities = [
        {
          day: 1,
          time: "9:00 AM",
          title: destinations?.[1]?.name || "Senso-ji Temple",
          description: destinations?.[1]?.description || "Traditional temple visit and Nakamise shopping",
          duration: "2 hours",
          cost: "Free",
          type: "destination" as const,
          itemId: destinations?.[1]?.id,
        },
        {
          day: 1,
          time: "12:00 PM",
          title: restaurants?.[2]?.name || "Tsukiji Market",
          description: "Fresh sushi and seafood tasting",
          duration: "1.5 hours",
          cost: "¥3,000",
          type: "restaurant" as const,
          itemId: restaurants?.[2]?.id,
        },
        {
          day: 1,
          time: "5:00 PM",
          title: destinations?.[2]?.name || "Tokyo Skytree",
          description: destinations?.[2]?.description || "Sunset views from observation deck",
          duration: "2 hours",
          cost: "¥2,100",
          type: "destination" as const,
          itemId: destinations?.[2]?.id,
        },
      ];

      const itineraryData = {
        countryId,
        title: "My Tokyo Adventure",
        startDate: "2024-03-15",
        endDate: "2024-03-17",
        totalCost: "¥23,800",
        activities: sampleActivities,
      };

      const response = await apiRequest("POST", "/api/itineraries", itineraryData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/itineraries"] });
      toast({
        title: "Itinerary Generated!",
        description: "Your smart travel plan is ready.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Unable to generate itinerary. Please try again.",
        variant: "destructive",
      });
    },
  });

  const currentItinerary = itineraries?.[0] as Itinerary | undefined;
  const activities = currentItinerary?.activities || [];
  const dayGroups = activities.reduce((groups: { [key: number]: any[] }, activity) => {
    if (!groups[activity.day]) groups[activity.day] = [];
    groups[activity.day].push(activity);
    return groups;
  }, {});

  if (isLoading) {
    return (
      <section className="py-16" id="itinerary">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h3 className="section-title">Your Itinerary</h3>
            <Skeleton className="h-10 w-48" />
          </div>
          
          <div className="grid lg:grid-cols-3 gap-8">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-96 rounded-xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-8 sm:py-12 lg:py-16" id="itinerary">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Your Itinerary</h3>
          <Button 
            onClick={() => generateItineraryMutation.mutate()}
            disabled={generateItineraryMutation.isPending}
            className="netflix-button text-sm sm:text-base self-start sm:self-auto"
          >
            <Wand2 className="h-4 w-4" />
            {generateItineraryMutation.isPending ? "Generating..." : "Generate Smart Plan"}
          </Button>
        </div>
        
        {currentItinerary ? (
          <>
            <div className="grid lg:grid-cols-3 gap-8">
              {Object.entries(dayGroups).map(([day, dayActivities]) => (
                <Card key={day} className="bg-card border-gray-600">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Day {day}</span>
                      <span className="text-yellow-500 text-sm">
                        {new Date(2024, 2, 14 + parseInt(day)).toLocaleDateString('en-US', { 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {dayActivities.map((activity, index) => (
                      <div key={index} className="bg-netflix-black p-4 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <h5 className="font-semibold">{activity.title}</h5>
                          <span className="text-xs text-text-secondary">{activity.time}</span>
                        </div>
                        <p className="text-sm text-text-secondary mb-2">{activity.description}</p>
                        <div className="flex items-center text-xs text-yellow-500">
                          <Clock className="mr-1 h-3 w-3" />
                          <span>{activity.duration}</span>
                          <Banknote className="ml-3 mr-1 h-3 w-3" />
                          <span>{activity.cost}</span>
                        </div>
                      </div>
                    ))}
                    
                    <div className="bg-netflix-black p-4 rounded-lg opacity-50">
                      <div className="flex items-center justify-between mb-2">
                        <h5 className="font-semibold">Add Activity</h5>
                        <Button variant="ghost" size="sm" className="text-yellow-500 hover:text-yellow-400">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="text-sm text-text-secondary">Click to add more activities</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            {/* Trip Summary */}
            <Card className="mt-8 bg-netflix-gray border-gray-600">
              <CardHeader>
                <CardTitle>Trip Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-yellow-500">3 Days</div>
                    <div className="text-sm text-text-secondary">Duration</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-yellow-500">{currentItinerary.totalCost}</div>
                    <div className="text-sm text-text-secondary">Estimated Cost</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-yellow-500">{activities.length} Activities</div>
                    <div className="text-sm text-text-secondary">Total Activities</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-yellow-500">¥1,500</div>
                    <div className="text-sm text-text-secondary">Daily Transport</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card className="bg-card border-gray-600">
            <CardContent className="p-12 text-center">
              <Wand2 className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
              <h4 className="text-xl font-semibold mb-2">No Itinerary Yet</h4>
              <p className="text-text-secondary mb-6">
                Generate a smart travel plan based on your preferences and the best attractions.
              </p>
              <Button 
                onClick={() => generateItineraryMutation.mutate()}
                disabled={generateItineraryMutation.isPending}
                className="netflix-button"
              >
                <Wand2 className="h-4 w-4" />
                {generateItineraryMutation.isPending ? "Generating..." : "Create My Itinerary"}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
}
