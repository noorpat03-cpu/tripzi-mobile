import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar,
  MapPin,
  Clock,
  DollarSign,
  Users,
  Plane,
  Hotel,
  Utensils,
  Camera,
  Save,
  Download,
  Share
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { City, Destination, Restaurant, Itinerary, InsertItinerary } from "@shared/schema";

interface ComprehensiveTripPlannerProps {
  selectedCityId: number;
}

export default function ComprehensiveTripPlanner({ selectedCityId }: ComprehensiveTripPlannerProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const [tripTitle, setTripTitle] = useState("");
  const [tripDescription, setTripDescription] = useState("");
  const [duration, setDuration] = useState(3);
  const [budget, setBudget] = useState(1000);
  const [travelers, setTravelers] = useState(2);
  const queryClient = useQueryClient();

  const { data: city } = useQuery<City>({
    queryKey: ["/api/cities", selectedCityId],
    queryFn: () => fetch(`/api/cities/${selectedCityId}`).then(res => res.json()),
  });

  const { data: destinations = [] } = useQuery<Destination[]>({
    queryKey: ["/api/destinations", selectedCityId],
  });

  const { data: restaurants = [] } = useQuery<Restaurant[]>({
    queryKey: ["/api/restaurants", selectedCityId],
  });

  const { data: existingItineraries = [] } = useQuery<Itinerary[]>({
    queryKey: ["/api/itineraries"],
  });

  const createItineraryMutation = useMutation({
    mutationFn: (itineraryData: InsertItinerary) =>
      apiRequest("/api/itineraries", "POST", itineraryData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/itineraries"] });
    },
  });

  const cityItineraries = existingItineraries.filter(itinerary => itinerary.cityId === selectedCityId);

  const handleCreateItinerary = () => {
    if (!city || !tripTitle.trim()) return;

    const selectedDestinations = (Array.isArray(destinations) ? destinations : []).slice(0, Math.min(duration * 2, (Array.isArray(destinations) ? destinations.length : 0)));
    const selectedRestaurants = (Array.isArray(restaurants) ? restaurants : []).slice(0, Math.min(duration, (Array.isArray(restaurants) ? restaurants.length : 0)));

    // Create proper activity objects for the itinerary
    const activities = [
      ...selectedDestinations.map((dest, index) => ({
        day: Math.floor(index / 2) + 1,
        time: index % 2 === 0 ? "10:00 AM" : "2:00 PM",
        title: dest.name,
        description: dest.description,
        duration: dest.estimatedDuration,
        cost: dest.cost,
        type: "destination" as const,
        itemId: dest.id
      })),
      ...selectedRestaurants.map((rest, index) => ({
        day: index + 1,
        time: "7:00 PM",
        title: rest.name,
        description: rest.description,
        duration: rest.estimatedTime,
        cost: rest.priceLevel,
        type: "restaurant" as const,
        itemId: rest.id
      }))
    ];

    const startDate = new Date().toISOString().split('T')[0];
    const endDate = new Date(Date.now() + duration * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const itinerary: InsertItinerary = {
      userId: "anonymous",
      cityId: selectedCityId,
      title: tripTitle,
      startDate,
      endDate,
      totalCost: `${budget} ${city.currency}`,
      activities
    };

    createItineraryMutation.mutate(itinerary);
  };

  if (!city) return null;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Trip Planning Header */}
      <Card className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 border-gray-600">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl text-white flex items-center">
                <Calendar className="h-6 w-6 mr-3 text-purple-400" />
                Plan Your {city.name} Adventure
              </CardTitle>
              <p className="text-gray-400 mt-2">
                Create a personalized itinerary with destinations, dining, and experiences
              </p>
            </div>
            <Badge className="bg-purple-600 text-white">
              {city.country}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 bg-card border border-gray-600">
          <TabsTrigger value="overview" className="data-[state=active]:bg-purple-600">
            Overview
          </TabsTrigger>
          <TabsTrigger value="destinations" className="data-[state=active]:bg-purple-600">
            Destinations
          </TabsTrigger>
          <TabsTrigger value="dining" className="data-[state=active]:bg-purple-600">
            Dining
          </TabsTrigger>
          <TabsTrigger value="itinerary" className="data-[state=active]:bg-purple-600">
            Itinerary
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Trip Configuration */}
            <Card className="bg-card border-gray-600">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <Plane className="h-5 w-5 mr-2 text-blue-400" />
                  Trip Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm text-gray-400 mb-2 block">Trip Title</label>
                  <Input
                    placeholder={`Amazing ${city.name} Experience`}
                    value={tripTitle}
                    onChange={(e) => setTripTitle(e.target.value)}
                    className="bg-netflix-gray border-gray-600 text-white"
                  />
                </div>
                <div>
                  <label className="text-sm text-gray-400 mb-2 block">Description</label>
                  <Textarea
                    placeholder="Describe your perfect trip..."
                    value={tripDescription}
                    onChange={(e) => setTripDescription(e.target.value)}
                    className="bg-netflix-gray border-gray-600 text-white min-h-[80px]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Duration (days)</label>
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="bg-netflix-gray border-gray-600 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Budget ({city.currency})</label>
                    <Input
                      type="number"
                      min="100"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="bg-netflix-gray border-gray-600 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Travelers</label>
                    <Input
                      type="number"
                      min="1"
                      max="20"
                      value={travelers}
                      onChange={(e) => setTravelers(Number(e.target.value))}
                      className="bg-netflix-gray border-gray-600 text-white"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Trip Statistics */}
            <Card className="bg-card border-gray-600">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <Camera className="h-5 w-5 mr-2 text-green-400" />
                  Trip Statistics
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-netflix-gray rounded-lg">
                    <div className="text-2xl font-bold text-white">{destinations.length}</div>
                    <div className="text-sm text-gray-400">Destinations</div>
                  </div>
                  <div className="text-center p-4 bg-netflix-gray rounded-lg">
                    <div className="text-2xl font-bold text-white">{restaurants.length}</div>
                    <div className="text-sm text-gray-400">Restaurants</div>
                  </div>
                  <div className="text-center p-4 bg-netflix-gray rounded-lg">
                    <div className="text-2xl font-bold text-white">{duration * 8}</div>
                    <div className="text-sm text-gray-400">Est. Hours</div>
                  </div>
                  <div className="text-center p-4 bg-netflix-gray rounded-lg">
                    <div className="text-2xl font-bold text-white">{Math.round(budget / travelers)}</div>
                    <div className="text-sm text-gray-400">Per Person</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="destinations" className="space-y-4">
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <MapPin className="h-5 w-5 mr-2 text-red-400" />
                Top Destinations in {city.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {destinations.length === 0 ? (
                <div className="text-center py-8">
                  <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">No destinations available for this city</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {destinations.map((destination) => (
                    <Card key={destination.id} className="bg-netflix-gray border-gray-600">
                      <CardContent className="p-4">
                        <img
                          src={destination.imageUrl}
                          alt={destination.name}
                          className="w-full h-32 object-cover rounded mb-3"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=600&h=400&fit=crop";
                          }}
                        />
                        <h4 className="font-semibold text-white mb-2">{destination.name}</h4>
                        <p className="text-xs text-gray-400 mb-2">{destination.description}</p>
                        <div className="flex justify-between items-center">
                          <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                            {destination.category}
                          </Badge>
                          <span className="text-xs text-green-400">{destination.cost}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dining" className="space-y-4">
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Utensils className="h-5 w-5 mr-2 text-yellow-400" />
                Dining Experiences in {city.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {restaurants.length === 0 ? (
                <div className="text-center py-8">
                  <Utensils className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">Restaurant data requires valid API credentials</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(Array.isArray(restaurants) ? restaurants : []).slice(0, 6).map((restaurant) => (
                    <Card key={restaurant.id} className="bg-netflix-gray border-gray-600">
                      <CardContent className="p-4">
                        <img
                          src={restaurant.imageUrl}
                          alt={restaurant.name}
                          className="w-full h-32 object-cover rounded mb-3"
                        />
                        <h4 className="font-semibold text-white mb-2">{restaurant.name}</h4>
                        <p className="text-xs text-gray-400 mb-2">{restaurant.description}</p>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center">
                            <span className="text-yellow-500 text-sm">★ {restaurant.rating}</span>
                          </div>
                          <span className="text-xs text-green-400">{restaurant.priceLevel}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="itinerary" className="space-y-6">
          {/* Create New Itinerary */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Save className="h-5 w-5 mr-2 text-purple-400" />
                Create Itinerary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                onClick={handleCreateItinerary}
                disabled={createItineraryMutation.isPending || !tripTitle.trim()}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {createItineraryMutation.isPending ? "Creating..." : "Create Complete Itinerary"}
              </Button>
            </CardContent>
          </Card>

          {/* Existing Itineraries */}
          {cityItineraries.length > 0 && (
            <Card className="bg-card border-gray-600">
              <CardHeader>
                <CardTitle className="text-white">Saved Itineraries for {city.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {cityItineraries.map((itinerary) => (
                    <Card key={itinerary.id} className="bg-netflix-gray border-gray-600">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h4 className="font-semibold text-white mb-2">{itinerary.title}</h4>
                            <p className="text-sm text-gray-400 mb-3">Trip from {itinerary.startDate} to {itinerary.endDate}</p>
                            <div className="flex items-center space-x-4 text-xs text-gray-400">
                              <span className="flex items-center">
                                <Clock className="h-3 w-3 mr-1" />
                                {Math.ceil((new Date(itinerary.endDate).getTime() - new Date(itinerary.startDate).getTime()) / (1000 * 60 * 60 * 24))} days
                              </span>
                              <span className="flex items-center">
                                <DollarSign className="h-3 w-3 mr-1" />
                                {itinerary.totalCost}
                              </span>
                              <span className="flex items-center">
                                <MapPin className="h-3 w-3 mr-1" />
                                {itinerary.activities.length} activities
                              </span>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button size="sm" variant="outline" className="border-gray-600 text-gray-300">
                              <Download className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="outline" className="border-gray-600 text-gray-300">
                              <Share className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}