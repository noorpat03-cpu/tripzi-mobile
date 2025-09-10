import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  TrendingUp, 
  MapPin, 
  Clock, 
  DollarSign, 
  Star, 
  Users,
  Calendar,
  Thermometer,
  Globe,
  BarChart3,
  PieChart,
  Activity
} from "lucide-react";
import type { City, Destination, Restaurant, Itinerary } from "@shared/schema";

interface TravelInsightsDashboardProps {
  selectedCityId: number;
}

export default function TravelInsightsDashboard({ selectedCityId }: TravelInsightsDashboardProps) {
  const [activeInsight, setActiveInsight] = useState("overview");

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const { data: destinations = [] } = useQuery<Destination[]>({
    queryKey: ["/api/destinations", selectedCityId],
  });

  const { data: restaurants = [] } = useQuery<Restaurant[]>({
    queryKey: ["/api/restaurants", selectedCityId],
  });

  const { data: itineraries = [] } = useQuery<Itinerary[]>({
    queryKey: ["/api/itineraries"],
  });

  const selectedCity = cities.find(c => c.id === selectedCityId);
  const cityItineraries = itineraries.filter(i => i.cityId === selectedCityId);

  // Analytics calculations
  const averageDestinationRating = destinations.length > 0 
    ? (destinations.reduce((sum, dest) => sum + dest.rating, 0) / destinations.length).toFixed(1)
    : "0";

  const averageRestaurantRating = restaurants.length > 0
    ? (restaurants.reduce((sum, rest) => sum + rest.rating, 0) / restaurants.length).toFixed(1)
    : "0";

  const totalPossibleDuration = destinations.reduce((sum, dest) => {
    const hours = parseFloat(dest.estimatedDuration) || 2;
    return sum + hours;
  }, 0);

  const destinationCategories = destinations.reduce((acc, dest) => {
    acc[dest.category] = (acc[dest.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const restaurantCuisines = restaurants.reduce((acc, rest) => {
    acc[rest.cuisine] = (acc[rest.cuisine] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (!selectedCity) return null;

  return (
    <div className="space-y-6">
      {/* Insights Header */}
      <Card className="bg-gradient-to-r from-indigo-900/20 to-purple-900/20 border-gray-600">
        <CardHeader>
          <CardTitle className="text-2xl text-white flex items-center">
            <BarChart3 className="h-6 w-6 mr-3 text-indigo-400" />
            Travel Insights for {selectedCity.name}
          </CardTitle>
          <p className="text-gray-400">
            Comprehensive analytics and recommendations for your travel planning
          </p>
        </CardHeader>
      </Card>

      <Tabs value={activeInsight} onValueChange={setActiveInsight} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 bg-card border border-gray-600">
          <TabsTrigger value="overview" className="data-[state=active]:bg-indigo-600">
            Overview
          </TabsTrigger>
          <TabsTrigger value="destinations" className="data-[state=active]:bg-indigo-600">
            Destinations
          </TabsTrigger>
          <TabsTrigger value="dining" className="data-[state=active]:bg-indigo-600">
            Dining
          </TabsTrigger>
          <TabsTrigger value="planning" className="data-[state=active]:bg-indigo-600">
            Planning
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-card border-gray-600">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Destinations</p>
                    <p className="text-2xl font-bold text-white">{destinations.length}</p>
                  </div>
                  <MapPin className="h-8 w-8 text-blue-400" />
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                    Avg Rating: {averageDestinationRating}★
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-gray-600">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Restaurants</p>
                    <p className="text-2xl font-bold text-white">{restaurants.length}</p>
                  </div>
                  <Star className="h-8 w-8 text-yellow-400" />
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                    Avg Rating: {averageRestaurantRating}★
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-gray-600">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Planning Hours</p>
                    <p className="text-2xl font-bold text-white">{Math.round(totalPossibleDuration)}</p>
                  </div>
                  <Clock className="h-8 w-8 text-green-400" />
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                    {Math.ceil(totalPossibleDuration / 8)} Days Min
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-gray-600">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Saved Trips</p>
                    <p className="text-2xl font-bold text-white">{cityItineraries.length}</p>
                  </div>
                  <Calendar className="h-8 w-8 text-purple-400" />
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                    Personal Collection
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* City Information Card */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Globe className="h-5 w-5 mr-2 text-blue-400" />
                City Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h4 className="font-medium text-white">Location</h4>
                  <p className="text-gray-400">{selectedCity.country}</p>
                  <p className="text-sm text-gray-500">
                    Coordinates: {selectedCity.latitude}, {selectedCity.longitude}
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-medium text-white">Local Details</h4>
                  <p className="text-gray-400">Currency: {selectedCity.currency}</p>
                  <p className="text-gray-400">Timezone: {selectedCity.timezone}</p>
                  <p className="text-gray-400">Language: {selectedCity.language}</p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-medium text-white">Travel Info</h4>
                  <div className="flex items-center text-gray-400">
                    <Thermometer className="h-4 w-4 mr-1" />
                    <span>Current Weather Available</span>
                  </div>
                  <div className="flex items-center text-gray-400">
                    <DollarSign className="h-4 w-4 mr-1" />
                    <span>Currency Conversion Ready</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="destinations" className="space-y-6">
          {/* Destination Category Breakdown */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <PieChart className="h-5 w-5 mr-2 text-green-400" />
                Destination Categories
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(destinationCategories).length === 0 ? (
                <div className="text-center py-8">
                  <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">No destination data available</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(destinationCategories).map(([category, count]) => (
                    <div key={category} className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-4 h-4 bg-blue-500 rounded mr-3"></div>
                        <span className="text-white">{category}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-gray-400">{count} places</span>
                        <Badge variant="outline" className="border-gray-600 text-gray-300">
                          {Math.round((count / destinations.length) * 100)}%
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Rated Destinations */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <TrendingUp className="h-5 w-5 mr-2 text-yellow-400" />
                Highest Rated Destinations
              </CardTitle>
            </CardHeader>
            <CardContent>
              {destinations.length === 0 ? (
                <div className="text-center py-8">
                  <Star className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">No destination ratings available</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(Array.isArray(destinations) ? destinations : [])
                    .sort((a, b) => b.rating - a.rating)
                    .slice(0, 5)
                    .map((destination, index) => (
                      <div key={destination.id} className="flex items-center space-x-3 p-3 bg-netflix-gray rounded-lg">
                        <div className="text-lg font-bold text-yellow-500">#{index + 1}</div>
                        <div className="flex-1">
                          <h4 className="font-medium text-white">{destination.name}</h4>
                          <p className="text-sm text-gray-400">{destination.category}</p>
                        </div>
                        <div className="flex items-center">
                          <Star className="h-4 w-4 text-yellow-500 mr-1" />
                          <span className="text-white font-medium">{destination.rating}</span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dining" className="space-y-6">
          {/* Cuisine Distribution */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <PieChart className="h-5 w-5 mr-2 text-orange-400" />
                Cuisine Variety
              </CardTitle>
            </CardHeader>
            <CardContent>
              {restaurants.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">Restaurant data requires valid Google Places API access</p>
                  <p className="text-sm text-gray-500 mt-2">Contact administrator to enable authentic restaurant data</p>
                </div>
              ) : Object.keys(restaurantCuisines).length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">No cuisine data available</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(restaurantCuisines).map(([cuisine, count]) => (
                    <div key={cuisine} className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-4 h-4 bg-orange-500 rounded mr-3"></div>
                        <span className="text-white capitalize">{cuisine}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-gray-400">{count} restaurants</span>
                        <Badge variant="outline" className="border-gray-600 text-gray-300">
                          {Math.round((count / restaurants.length) * 100)}%
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="planning" className="space-y-6">
          {/* Trip Planning Insights */}
          <Card className="bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Calendar className="h-5 w-5 mr-2 text-purple-400" />
                Trip Planning Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-netflix-gray rounded-lg">
                  <h4 className="font-medium text-white mb-2">Recommended Duration</h4>
                  <p className="text-2xl font-bold text-purple-400">
                    {Math.ceil(totalPossibleDuration / 8)} days
                  </p>
                  <p className="text-sm text-gray-400">
                    Based on {destinations.length} destinations
                  </p>
                </div>
                <div className="p-4 bg-netflix-gray rounded-lg">
                  <h4 className="font-medium text-white mb-2">Best Activities Per Day</h4>
                  <p className="text-2xl font-bold text-green-400">
                    {Math.round(destinations.length / Math.max(1, Math.ceil(totalPossibleDuration / 8)))}
                  </p>
                  <p className="text-sm text-gray-400">
                    Optimal pace for exploration
                  </p>
                </div>
              </div>

              {cityItineraries.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Your Saved Itineraries</h4>
                  <div className="space-y-2">
                    {cityItineraries.map((itinerary) => (
                      <div key={itinerary.id} className="flex items-center justify-between p-3 bg-netflix-gray rounded-lg">
                        <div>
                          <h5 className="font-medium text-white">{itinerary.title}</h5>
                          <p className="text-sm text-gray-400">{Math.round((new Date(itinerary.endDate).getTime() - new Date(itinerary.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-green-400">{itinerary.totalCost} {selectedCity.currency}</p>
                          <p className="text-xs text-gray-400">{itinerary.activities.length} activities</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}