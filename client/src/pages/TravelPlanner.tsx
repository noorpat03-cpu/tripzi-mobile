import { Calendar, MapPin, Plus, Clock, DollarSign, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

export default function TravelPlanner() {
  const [activeTab, setActiveTab] = useState("create");
  
  const existingTrips = [
    {
      id: 1,
      title: "European Adventure",
      destination: "Paris, France",
      dates: "Jun 15-25, 2024",
      status: "Planning",
      budget: "$3,500",
      activities: 12
    },
    {
      id: 2,
      title: "Tokyo Culture Trip",
      destination: "Tokyo, Japan",
      dates: "Sep 10-20, 2024",
      status: "Draft",
      budget: "$4,200",
      activities: 8
    }
  ];

  return (
    <div className="min-h-screen text-white px-6 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Trip Planner
          </h1>
          <p className="text-xl text-gray-300">
            Create detailed itineraries and plan your perfect journey
          </p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-8 bg-white/5 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("create")}
            className={`flex-1 py-3 px-4 rounded-md font-medium transition-all duration-200 ${
              activeTab === "create"
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Create New Trip
          </button>
          <button
            onClick={() => setActiveTab("existing")}
            className={`flex-1 py-3 px-4 rounded-md font-medium transition-all duration-200 ${
              activeTab === "existing"
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            My Trips ({existingTrips.length})
          </button>
        </div>

        {activeTab === "create" ? (
          /* Create New Trip */
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <Card className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-400" />
                    Trip Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="trip-title">Trip Title</Label>
                      <Input
                        id="trip-title"
                        placeholder="e.g., European Summer Adventure"
                        className="bg-white/5 border-white/20 text-white"
                      />
                    </div>
                    <div>
                      <Label htmlFor="destination">Destination</Label>
                      <Input
                        id="destination"
                        placeholder="e.g., Paris, France"
                        className="bg-white/5 border-white/20 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="start-date">Start Date</Label>
                      <Input
                        id="start-date"
                        type="date"
                        className="bg-white/5 border-white/20 text-white"
                      />
                    </div>
                    <div>
                      <Label htmlFor="end-date">End Date</Label>
                      <Input
                        id="end-date"
                        type="date"
                        className="bg-white/5 border-white/20 text-white"
                      />
                    </div>
                    <div>
                      <Label htmlFor="travelers">Travelers</Label>
                      <Select>
                        <SelectTrigger className="bg-white/5 border-white/20 text-white">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">Solo (1 person)</SelectItem>
                          <SelectItem value="2">Couple (2 people)</SelectItem>
                          <SelectItem value="3-4">Small Group (3-4 people)</SelectItem>
                          <SelectItem value="5+">Large Group (5+ people)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="budget">Budget (USD)</Label>
                      <Input
                        id="budget"
                        placeholder="e.g., 3000"
                        type="number"
                        className="bg-white/5 border-white/20 text-white"
                      />
                    </div>
                    <div>
                      <Label htmlFor="trip-style">Trip Style</Label>
                      <Select>
                        <SelectTrigger className="bg-white/5 border-white/20 text-white">
                          <SelectValue placeholder="Select style" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cultural">Cultural & Historical</SelectItem>
                          <SelectItem value="adventure">Adventure & Outdoor</SelectItem>
                          <SelectItem value="relaxation">Relaxation & Wellness</SelectItem>
                          <SelectItem value="food">Food & Culinary</SelectItem>
                          <SelectItem value="nightlife">Nightlife & Entertainment</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="notes">Notes & Preferences</Label>
                    <textarea
                      id="notes"
                      placeholder="Any special requirements, interests, or notes for your trip..."
                      rows={4}
                      className="w-full bg-white/5 border border-white/20 rounded-md px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 py-3">
                    Create Trip Itinerary
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* AI Assistant & Tips */}
            <div className="space-y-6">
              <Card className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardTitle>AI Planning Assistant</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <p className="text-gray-400 text-sm">
                      Get personalized recommendations based on your preferences:
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="w-4 h-4 text-blue-400" />
                        <span>Top attractions & hidden gems</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-purple-400" />
                        <span>Optimal timing & schedules</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <DollarSign className="w-4 h-4 text-emerald-400" />
                        <span>Budget optimization tips</span>
                      </div>
                    </div>
                    <Button variant="outline" className="w-full border-blue-400/30 text-blue-400 hover:bg-blue-400/10">
                      Chat with AI Assistant
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardTitle>Book Your Trip</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <a 
                    href="https://www.skyscanner.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                  >
                    Search Flights
                  </a>
                  <a 
                    href="https://www.kiwi.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                  >
                    Compare Prices
                  </a>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          /* Existing Trips */
          <div className="grid gap-6">
            {existingTrips.map((trip) => (
              <Card key={trip.id} className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-semibold mb-2">{trip.title}</h3>
                      <div className="flex items-center gap-4 text-gray-400">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          <span>{trip.destination}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{trip.dates}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-3 py-1 text-sm rounded-full mb-2 ${
                        trip.status === 'Planning' 
                          ? 'bg-blue-500/20 text-blue-400' 
                          : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {trip.status}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6 text-sm text-gray-400">
                      <div className="flex items-center gap-1">
                        <DollarSign className="w-4 h-4" />
                        <span>{trip.budget}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        <span>{trip.activities} activities</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="border-blue-400/30 text-blue-400 hover:bg-blue-400/10">
                        Edit
                      </Button>
                      <Button size="sm" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                        View Details
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            
            <Card className="bg-white/5 border-white/10 border-dashed hover:bg-white/10 transition-all duration-300 cursor-pointer">
              <CardContent className="p-8 text-center">
                <Plus className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Create New Trip</h3>
                <p className="text-gray-400 mb-4">Start planning your next adventure</p>
                <Button 
                  onClick={() => setActiveTab("create")}
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                >
                  Get Started
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}