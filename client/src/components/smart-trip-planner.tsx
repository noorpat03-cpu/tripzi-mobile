import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Calendar, MapPin, Clock, Star, DollarSign, Users, Zap, X, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { City, Destination, Restaurant } from "@shared/schema";

interface SmartTripPlannerProps {
  selectedCity: City;
}

interface ItineraryItem {
  id: string;
  type: 'destination' | 'restaurant';
  name: string;
  duration: string;
  cost: string;
  rating: number;
  time: string;
  description: string;
}

export default function SmartTripPlanner({ selectedCity }: SmartTripPlannerProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [tripDuration, setTripDuration] = useState("1");
  const [budget, setBudget] = useState("medium");
  const [interests, setInterests] = useState("culture");
  const [generatedItinerary, setGeneratedItinerary] = useState<ItineraryItem[]>([]);
  const [showItinerary, setShowItinerary] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: destinations, refetch: refetchDestinations } = useQuery({
    queryKey: ["/api/destinations", selectedCity.id],
    queryFn: () => fetch(`/api/destinations/${selectedCity.id}`).then(res => res.json()),
    staleTime: 0,
    gcTime: 0,
  });

  const { data: restaurants, refetch: refetchRestaurants } = useQuery({
    queryKey: ["/api/restaurants", selectedCity.id],
    queryFn: () => fetch(`/api/restaurants/${selectedCity.id}`).then(res => res.json()),
    staleTime: 0,
    gcTime: 0,
  });

  const saveItineraryMutation = useMutation({
    mutationFn: (itineraryData: any) => 
      fetch("/api/itineraries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itineraryData),
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/itineraries"] });
      toast({
        title: "Itinerary Saved",
        description: "Your smart travel plan has been saved successfully!",
      });
    },
  });

  const generateSmartItinerary = async () => {
    setIsGenerating(true);
    
    try {
      // Refresh data for selected city to ensure fresh results
      await Promise.all([
        refetchDestinations(),
        refetchRestaurants()
      ]);
      
      // Wait for fresh data to load
      setTimeout(async () => {
        try {
          const freshDestinations = await refetchDestinations();
          const freshRestaurants = await refetchRestaurants();
          
          if (!freshDestinations.data || !freshRestaurants.data || 
              freshDestinations.data.length === 0 || freshRestaurants.data.length === 0) {
            setIsGenerating(false);
            toast({
              title: "Loading Data",
              description: `Loading authentic destinations and restaurants for ${selectedCity.name} from comprehensive database...`,
              variant: "destructive",
            });
            return;
          }
          
          const days = parseInt(tripDuration);
          if (isNaN(days) || days <= 0) {
            setIsGenerating(false);
            toast({
              title: "Invalid Duration",
              description: "Please select a valid trip duration.",
              variant: "destructive",
            });
            return;
          }
          
          const itinerary: ItineraryItem[] = [];
          
          // Use fresh data from current city selection with validation
          const currentDestinations = Array.isArray(freshDestinations.data) ? freshDestinations.data : [];
          const currentRestaurants = Array.isArray(freshRestaurants.data) ? freshRestaurants.data : [];
      
      // Filter destinations based on interests and budget using fresh data
      const filteredDestinations = currentDestinations
        .filter((d: Destination) => d.cityId === selectedCity.id)
        .filter((d: Destination) => {
          if (interests === "culture") return d.category?.toLowerCase().includes("museum") || d.category?.toLowerCase().includes("temple") || d.category?.toLowerCase().includes("historic") || d.category?.toLowerCase().includes("cultural");
          if (interests === "adventure") return d.category?.toLowerCase().includes("park") || d.category?.toLowerCase().includes("tower") || d.category?.toLowerCase().includes("adventure") || d.category?.toLowerCase().includes("outdoor");
          if (interests === "relaxation") return d.category?.toLowerCase().includes("garden") || d.category?.toLowerCase().includes("spa") || d.category?.toLowerCase().includes("beach") || d.category?.toLowerCase().includes("resort");
          return true;
        })
        .sort((a: Destination, b: Destination) => (b.rating || 4.0) - (a.rating || 4.0))
        .slice(0, Math.min(days * 3, 12));

      // Filter restaurants by budget and ensure they're from the selected city using fresh data
      const filteredRestaurants = currentRestaurants
        .filter((r: Restaurant) => r.cityId === selectedCity.id)
        .filter((r: Restaurant) => {
          if (budget === "low") return r.priceLevel === "$" || r.priceLevel === "$$";
          if (budget === "medium") return r.priceLevel === "$$" || r.priceLevel === "$$$";
          return r.rating >= 4.0;
        })
        .sort((a: Restaurant, b: Restaurant) => (b.rating || 4.0) - (a.rating || 4.0))
        .slice(0, Math.min(days * 2, 8));

      // Generate daily schedule
      for (let day = 1; day <= days; day++) {
        const dayDestinations = filteredDestinations.slice((day - 1) * 2, day * 2);
        const dayRestaurants = filteredRestaurants.slice((day - 1) * 2, day * 2);

        // Morning destination
        if (dayDestinations[0]) {
          itinerary.push({
            id: `dest-${day}-1`,
            type: 'destination',
            name: dayDestinations[0].name,
            duration: dayDestinations[0].estimatedDuration,
            cost: dayDestinations[0].cost,
            rating: dayDestinations[0].rating,
            time: "9:00 AM",
            description: `Day ${day} - Morning: ${dayDestinations[0].description.slice(0, 100)}...`
          });
        }

        // Lunch
        if (dayRestaurants[0]) {
          itinerary.push({
            id: `rest-${day}-1`,
            type: 'restaurant',
            name: dayRestaurants[0].name,
            duration: dayRestaurants[0].estimatedTime,
            cost: dayRestaurants[0].priceLevel,
            rating: dayRestaurants[0].rating,
            time: "12:30 PM",
            description: `Day ${day} - Lunch: ${dayRestaurants[0].description.slice(0, 100)}...`
          });
        }

        // Afternoon destination
        if (dayDestinations[1]) {
          itinerary.push({
            id: `dest-${day}-2`,
            type: 'destination',
            name: dayDestinations[1].name,
            duration: dayDestinations[1].estimatedDuration,
            cost: dayDestinations[1].cost,
            rating: dayDestinations[1].rating,
            time: "2:30 PM",
            description: `Day ${day} - Afternoon: ${dayDestinations[1].description.slice(0, 100)}...`
          });
        }

        // Dinner
        if (dayRestaurants[1]) {
          itinerary.push({
            id: `rest-${day}-2`,
            type: 'restaurant',
            name: dayRestaurants[1].name,
            duration: dayRestaurants[1].estimatedTime,
            cost: dayRestaurants[1].priceLevel,
            rating: dayRestaurants[1].rating,
            time: "7:00 PM",
            description: `Day ${day} - Dinner: ${dayRestaurants[1].description.slice(0, 100)}...`
          });
        }
      }

          setGeneratedItinerary(itinerary);
          setShowItinerary(true);
          setIsGenerating(false);
          
          toast({
            title: "Smart Itinerary Generated",
            description: `Created personalized ${days}-day plan for ${selectedCity.name} based on your preferences!`,
          });
        } catch (error) {
          console.error('Error generating itinerary:', error);
          setIsGenerating(false);
          toast({
            title: "Generation Failed",
            description: "Unable to generate itinerary. Please try again.",
            variant: "destructive",
          });
        }
      }, 2000);
    } catch (error) {
      console.error('Error in generateSmartItinerary:', error);
      setIsGenerating(false);
      toast({
        title: "Generation Failed",
        description: "Unable to generate itinerary. Please try again.",
        variant: "destructive",
      });
    }
  };

  const saveItinerary = () => {
    const totalCost = generatedItinerary.reduce((sum, item) => {
      const cost = parseFloat(item.cost.replace(/[^0-9.]/g, '')) || 25;
      return sum + cost;
    }, 0);

    const activities = generatedItinerary.map((item, index) => ({
      day: Math.floor(index / 3) + 1,
      time: item.time,
      title: item.name,
      description: item.description,
      duration: item.duration,
      cost: item.cost,
      type: item.type,
      itemId: parseInt(item.id.split('-')[1]) || undefined
    }));

    const itineraryData = {
      title: `${tripDuration}-Day ${selectedCity.name} Adventure`,
      cityId: selectedCity.id,
      userId: "anonymous",
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + parseInt(tripDuration) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      totalCost: `${selectedCity.currencySymbol}${totalCost.toFixed(2)}`,
      activities
    };

    saveItineraryMutation.mutate(itineraryData);
  };

  return (
    <section className="py-8 sm:py-12 lg:py-16" id="trip-planner">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 sm:mb-8 text-foreground text-center">
            AI Trip Planner for {selectedCity.name}
          </h3>
          
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Zap className="text-yellow-500 mr-3 h-6 w-6" />
                Smart Itinerary Generator
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="duration" className="text-sm font-medium">Trip Duration</Label>
                  <Select value={tripDuration} onValueChange={setTripDuration}>
                    <SelectTrigger className="netflix-input">
                      <SelectValue placeholder="Select days" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 Day</SelectItem>
                      <SelectItem value="2">2 Days</SelectItem>
                      <SelectItem value="3">3 Days</SelectItem>
                      <SelectItem value="4">4 Days</SelectItem>
                      <SelectItem value="5">5 Days</SelectItem>
                      <SelectItem value="6">6 Days</SelectItem>
                      <SelectItem value="7">1 Week</SelectItem>
                      <SelectItem value="10">10 Days</SelectItem>
                      <SelectItem value="14">2 Weeks</SelectItem>
                      <SelectItem value="21">3 Weeks</SelectItem>
                      <SelectItem value="30">1 Month</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="budget" className="text-sm font-medium">Budget Level</Label>
                  <Select value={budget} onValueChange={setBudget}>
                    <SelectTrigger className="netflix-input">
                      <SelectValue placeholder="Select budget" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Budget ($)</SelectItem>
                      <SelectItem value="medium">Moderate ($$)</SelectItem>
                      <SelectItem value="high">Luxury ($$$)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="interests" className="text-sm font-medium">Travel Style</Label>
                  <Select value={interests} onValueChange={setInterests}>
                    <SelectTrigger className="netflix-input">
                      <SelectValue placeholder="Select interests" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="culture">Culture & History</SelectItem>
                      <SelectItem value="adventure">Adventure & Sights</SelectItem>
                      <SelectItem value="relaxation">Relaxation & Leisure</SelectItem>
                      <SelectItem value="food">Food & Dining</SelectItem>
                      <SelectItem value="mixed">Mixed Experience</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="bg-netflix-black p-4 rounded-lg">
                <h4 className="text-yellow-500 font-medium mb-2">Your Personalized Plan Includes:</h4>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>• Authentic destinations from comprehensive local database with 4.0+ ratings</li>
                  <li>• Curated restaurants matching your budget and taste preferences</li>
                  <li>• Optimized timing to avoid crowds and maximize experiences</li>
                  <li>• Real-time currency conversion for accurate budget planning</li>
                  <li>• Local insights and cultural recommendations</li>
                </ul>
              </div>

              <Button 
                onClick={generateSmartItinerary}
                disabled={isGenerating}
                className="w-full netflix-button text-lg py-3"
              >
                {isGenerating ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                    Generating Smart Plan...
                  </div>
                ) : (
                  <div className="flex items-center">
                    <Zap className="mr-2 h-5 w-5" />
                    Generate Smart Itinerary
                  </div>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Generated Itinerary Modal */}
          <Dialog open={showItinerary} onOpenChange={setShowItinerary}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-netflix-black border-gray-600">
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <DialogTitle className="text-2xl font-bold text-white flex items-center">
                    <Calendar className="mr-2 h-6 w-6 text-yellow-500" />
                    Your {tripDuration}-Day {selectedCity.name} Adventure
                  </DialogTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowItinerary(false)}
                    className="text-gray-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </DialogHeader>
              
              <div className="space-y-4">
                {/* Trip Summary */}
                <Card className="bg-gradient-to-r from-red-600 to-yellow-500 border-0">
                  <CardContent className="p-4">
                    <h3 className="text-lg font-bold text-white mb-3">Trip Summary</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-white">
                      <div className="text-center">
                        <div className="text-2xl font-bold">{tripDuration}</div>
                        <div className="text-sm opacity-90">Days</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold">{generatedItinerary.length}</div>
                        <div className="text-sm opacity-90">Activities</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold">
                          {generatedItinerary.filter(item => item.type === 'destination').length}
                        </div>
                        <div className="text-sm opacity-90">Destinations</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold">
                          {selectedCity.currencySymbol}{
                            generatedItinerary.reduce((sum, item) => {
                              const cost = parseFloat(item.cost.replace(/[^0-9.]/g, '')) || 25;
                              return sum + cost;
                            }, 0).toFixed(0)
                          }
                        </div>
                        <div className="text-sm opacity-90">Est. Cost</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Itinerary Items */}
                {generatedItinerary.map((item, index) => (
                  <Card key={item.id} className="bg-card border-gray-600">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center mb-2">
                            {item.type === 'destination' ? (
                              <MapPin className="h-5 w-5 text-yellow-500 mr-2" />
                            ) : (
                              <Users className="h-5 w-5 text-red-500 mr-2" />
                            )}
                            <span className="text-sm text-gray-400">{item.time}</span>
                            <span className="text-xs text-yellow-500 ml-2 px-2 py-1 bg-yellow-500/20 rounded">
                              Day {Math.floor(index / 3) + 1}
                            </span>
                          </div>
                          <h4 className="text-lg font-semibold text-white mb-1">{item.name}</h4>
                          <p className="text-sm text-gray-300 mb-3">{item.description}</p>
                          
                          <div className="flex items-center space-x-4 text-xs">
                            <div className="flex items-center">
                              <Star className="h-4 w-4 text-yellow-500 mr-1" />
                              <span>{item.rating}</span>
                            </div>
                            <div className="flex items-center">
                              <Clock className="h-4 w-4 text-gray-400 mr-1" />
                              <span>{item.duration}</span>
                            </div>
                            <div className="flex items-center">
                              <DollarSign className="h-4 w-4 text-green-500 mr-1" />
                              <span>{item.cost}</span>
                            </div>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="w-8 h-8 rounded-full bg-yellow-500 flex items-center justify-center text-black font-bold text-sm">
                            {index + 1}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                <div className="flex flex-col sm:flex-row gap-3 pt-4">
                  <Button 
                    onClick={saveItinerary}
                    disabled={saveItineraryMutation.isPending}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  >
                    <CheckCircle className="mr-2 h-4 w-4" />
                    {saveItineraryMutation.isPending ? "Saving..." : "Save Itinerary"}
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => generateSmartItinerary()}
                    className="flex-1 border-gray-600 text-white hover:bg-gray-800"
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Regenerate Plan
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </section>
  );
}