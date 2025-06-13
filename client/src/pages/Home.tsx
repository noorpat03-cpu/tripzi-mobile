import { MapPin, Calendar, Heart, TrendingUp, Clock, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

export default function Home() {
  const featuredDestinations = [
    {
      id: 1,
      name: "Tokyo, Japan",
      image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=400",
      description: "Experience the blend of traditional and modern culture",
      rating: 4.8,
      category: "Cultural"
    },
    {
      id: 2,
      name: "Paris, France", 
      image: "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=400",
      description: "The city of lights and romance",
      rating: 4.7,
      category: "Romance"
    },
    {
      id: 3,
      name: "Bali, Indonesia",
      image: "https://images.unsplash.com/photo-1537953773345-d172ccf13cf1?w=400",
      description: "Tropical paradise with stunning beaches",
      rating: 4.9,
      category: "Beach"
    }
  ];

  const recentActivities = [
    { action: "Saved destination", item: "Kyoto Temple Tour", time: "2 hours ago" },
    { action: "Created itinerary", item: "Europe Summer Trip", time: "1 day ago" },
    { action: "Bookmarked restaurant", item: "Sushi Jiro", time: "3 days ago" }
  ];

  return (
    <div className="min-h-screen text-white px-6 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Welcome Section */}
        <div className="mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Welcome back to Purvice
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl">
            Your AI travel companion is ready to help you discover amazing destinations and plan unforgettable journeys.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Link href="/destinations">
            <Card className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300 cursor-pointer group">
              <CardContent className="p-6 text-center">
                <div className="bg-blue-500/20 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <MapPin className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="font-semibold text-lg mb-2">Explore Destinations</h3>
                <p className="text-gray-400 text-sm">Discover amazing places worldwide</p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/planner">
            <Card className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300 cursor-pointer group">
              <CardContent className="p-6 text-center">
                <div className="bg-purple-500/20 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <Calendar className="w-6 h-6 text-purple-400" />
                </div>
                <h3 className="font-semibold text-lg mb-2">Plan Your Trip</h3>
                <p className="text-gray-400 text-sm">Create detailed travel itineraries</p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/ai-agent">
            <Card className="bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300 cursor-pointer group">
              <CardContent className="p-6 text-center">
                <div className="bg-emerald-500/20 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <Heart className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="font-semibold text-lg mb-2">AI Assistant</h3>
                <p className="text-gray-400 text-sm">Chat with your travel companion</p>
              </CardContent>
            </Card>
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Featured Destinations */}
          <div className="lg:col-span-2">
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-400" />
                  Featured Destinations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4">
                  {featuredDestinations.map((destination) => (
                    <div key={destination.id} className="flex gap-4 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-all duration-300 cursor-pointer">
                      <img 
                        src={destination.image} 
                        alt={destination.name}
                        className="w-20 h-20 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-semibold text-lg">{destination.name}</h3>
                          <div className="flex items-center gap-1">
                            <Star className="w-4 h-4 text-yellow-400 fill-current" />
                            <span className="text-sm text-gray-300">{destination.rating}</span>
                          </div>
                        </div>
                        <p className="text-gray-400 text-sm mb-2">{destination.description}</p>
                        <span className="inline-block px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded-full">
                          {destination.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <Button className="w-full mt-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                  Explore All Destinations
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <div>
            <Card className="bg-white/5 border-white/10 mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-400" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentActivities.map((activity, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-blue-400 rounded-full mt-2"></div>
                      <div>
                        <p className="text-sm font-medium">{activity.action}</p>
                        <p className="text-sm text-blue-400">{activity.item}</p>
                        <p className="text-xs text-gray-400">{activity.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Booking Partners */}
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="text-lg">Book Your Next Trip</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <a 
                  href="https://www.skyscanner.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                >
                  Search Skyscanner
                </a>
                <a 
                  href="https://www.kiwi.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                >
                  Search Kiwi.com
                </a>
                <p className="text-xs text-gray-400 text-center">
                  Affiliate partnerships support Purvice development
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}