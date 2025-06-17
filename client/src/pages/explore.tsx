import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import CityDiscovery from "@/components/city-discovery";
import SmartNavigation from "@/components/smart-navigation";
import TravelInsightsDashboard from "@/components/travel-insights-dashboard";
import ComprehensiveTripPlanner from "@/components/comprehensive-trip-planner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Compass,
  Map,
  BarChart3,
  Calendar,
  Home,
  ArrowLeft,
  User
} from "lucide-react";
import { Link } from "wouter";
import PurviceLogo from "@/components/purvice-logo";
import type { City } from "@shared/schema";

export default function Explore() {
  const [selectedCityId, setSelectedCityId] = useState<number>(1);
  const [activeView, setActiveView] = useState<'discover' | 'insights' | 'plan'>('discover');
  const { user, isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const selectedCity = cities.find(c => c.id === selectedCityId);

  const userInitials = user?.firstName && user?.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}`
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  const viewOptions = [
    { key: 'discover', label: 'Discover Cities', icon: Compass },
    { key: 'insights', label: 'Travel Insights', icon: BarChart3 },
    { key: 'plan', label: 'Trip Planner', icon: Calendar },
  ];

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      {/* Header */}
      <header className="bg-netflix-gray/95 backdrop-blur-sm shadow-lg sticky top-0 z-50 border-b border-gray-800">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <div className="flex items-center space-x-2">
              <PurviceLogo size="md" />
              <h1 className="text-xl md:text-2xl font-bold text-red-600">Purvice</h1>
            </div>
            <Badge className="bg-purple-600 text-white">
              Destinations
            </Badge>
          </div>
          
          <div className="flex items-center space-x-2">
            {selectedCity && (
              <div className="text-xs text-gray-300 hidden sm:block">
                Exploring: <span className="text-white font-medium">{selectedCity.name}</span>
              </div>
            )}
            <Link href="/" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
              Home
            </Link>
            <Link href="/destinations" className="text-xs sm:text-sm px-2 py-1 rounded bg-purple-600 text-white">
              Destinations
            </Link>
            <Link href="/ai-travel-agent" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
              AI Expert
            </Link>
            <Link href="/ai-travel-guru" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
              AI Guru
            </Link>
            <Link href="/itinerary" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
              Trips
            </Link>
            <Link href="/memories" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
              Memories
            </Link>
            {isAuthenticated && user ? (
              <div className="flex items-center space-x-2 ml-4">
                <Link href="/memories" className="flex items-center space-x-2 text-gray-300 hover:text-white transition-colors">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={user.profileImageUrl || ''} />
                    <AvatarFallback className="bg-blue-600 text-white text-xs">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-xs">{user.firstName || 'Profile'}</span>
                </Link>
              </div>
            ) : (
              <Button 
                size="sm"
                onClick={() => window.location.href = '/api/login'}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
              >
                Sign In
              </Button>
            )}
          </div>
        </nav>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-1 space-y-6">
            {/* Smart Navigation */}
            <SmartNavigation 
              selectedCityId={selectedCityId} 
              onCityChange={setSelectedCityId} 
            />

            {/* View Selector */}
            <Card className="bg-card border-gray-600">
              <CardHeader>
                <CardTitle className="text-lg text-white flex items-center">
                  <Map className="h-5 w-5 mr-2 text-blue-400" />
                  Explore Views
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {viewOptions.map(({ key, label, icon: Icon }) => (
                  <Button
                    key={key}
                    variant={activeView === key ? "default" : "ghost"}
                    className={
                      activeView === key
                        ? "w-full justify-start bg-purple-600 hover:bg-purple-700 text-white"
                        : "w-full justify-start text-gray-400 hover:text-white hover:bg-gray-700"
                    }
                    onClick={() => setActiveView(key as any)}
                  >
                    <Icon className="h-4 w-4 mr-2" />
                    {label}
                  </Button>
                ))}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card className="bg-card border-gray-600">
              <CardHeader>
                <CardTitle className="text-lg text-white">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Cities</span>
                    <span className="text-white font-medium">{cities.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Current City</span>
                    <span className="text-white font-medium">{selectedCity?.name || 'None'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Active View</span>
                    <span className="text-purple-400 font-medium capitalize">{activeView}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {activeView === 'discover' && (
              <div className="space-y-6">
                <Card className="bg-gradient-to-r from-blue-900/20 to-indigo-900/20 border-gray-600">
                  <CardHeader>
                    <CardTitle className="text-2xl text-white flex items-center">
                      <Compass className="h-6 w-6 mr-3 text-blue-400" />
                      Discover Amazing Cities
                    </CardTitle>
                    <p className="text-gray-400">
                      Explore destinations worldwide and add new cities to your collection
                    </p>
                  </CardHeader>
                </Card>
                
                <CityDiscovery 
                  onCitySelect={setSelectedCityId}
                  selectedCityId={selectedCityId}
                />
              </div>
            )}

            {activeView === 'insights' && (
              <TravelInsightsDashboard selectedCityId={selectedCityId} />
            )}

            {activeView === 'plan' && (
              <ComprehensiveTripPlanner selectedCityId={selectedCityId} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}