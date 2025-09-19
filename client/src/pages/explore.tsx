import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import CityDiscovery from "@/components/city-discovery";
import SmartNavigation from "@/components/smart-navigation";
import TravelInsightsDashboard from "@/components/travel-insights-dashboard";
import ComprehensiveTripPlanner from "@/components/comprehensive-trip-planner";
import TopDestinations from "@/components/top-destinations";
import { SupportAIAgent } from "@/components/support-ai-agent";
import SEOHead from "@/components/seo-head";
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
import type { City } from "@shared/schema";

export default function Explore() {
  const [selectedCityId, setSelectedCityId] = useState<number>(1);
  const [activeView, setActiveView] = useState<'discover' | 'insights' | 'plan'>('discover');
  const { user, isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const selectedCity = cities.find(c => c.id === selectedCityId);

  const userInitials = user?.displayName 
    ? user.displayName.split(' ').map(n => n[0]).join('').toUpperCase()
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  const viewOptions = [
    { key: 'discover', label: 'Discover Cities', icon: Compass },
    { key: 'insights', label: 'Travel Insights', icon: BarChart3 },
    { key: 'plan', label: 'Trip Planner', icon: Calendar },
  ];

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      <SEOHead />
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl md:text-3xl font-bold text-white">Destinations</h1>
            {selectedCity && (
              <Badge className="bg-purple-600 text-white">
                Exploring: {selectedCity.name}
              </Badge>
            )}
          </div>
          {isAuthenticated && user && (
            <div className="flex items-center space-x-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user.photoURL || ''} />
                <AvatarFallback className="bg-blue-600 text-white text-sm">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline text-sm text-gray-300">{user.displayName?.split(' ')[0] || 'User'}</span>
            </div>
          )}
        </div>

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
                <CardTitle className="text-lg text-white flex items-center">
                  <BarChart3 className="h-5 w-5 mr-2 text-green-400" />
                  Quick Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400 text-sm">Total Cities</span>
                  <Badge variant="outline" className="border-gray-600 text-gray-300">
                    {cities.length}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400 text-sm">Active View</span>
                  <Badge className="bg-purple-600 text-white text-xs">
                    {viewOptions.find(v => v.key === activeView)?.label}
                  </Badge>
                </div>
                {selectedCity && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400 text-sm">Current City</span>
                    <span className="text-white text-sm font-medium">{selectedCity.name}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-3">
            {activeView === 'discover' && (
              <div className="space-y-6">
                <CityDiscovery 
                  onCitySelect={setSelectedCityId}
                  selectedCityId={selectedCityId}
                />
                {selectedCityId && selectedCity && (
                  <TopDestinations cityId={selectedCityId} />
                )}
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
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}