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
import { Input } from "@/components/ui/input";
import { 
  Compass,
  Map,
  BarChart3,
  Calendar,
  Home,
  ArrowLeft,
  User,
  Search,
  TrendingUp,
  Globe,
  Star,
  MapPin,
  ChevronRight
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
      
      {/* Mobile-first layout */}
      <div className="flex flex-col h-screen">
        {/* Mobile header with city selection */}
        <div className="container-mobile py-space-4 border-b border-gray-700/50 bg-netflix-black/95 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <h1 className="text-fluid-lg font-bold text-white truncate">Explore</h1>
              {selectedCity && (
                <p className="text-fluid-xs text-gray-400 truncate">
                  <MapPin className="inline h-3 w-3 mr-1" />
                  {selectedCity.name}, {selectedCity.country}
                </p>
              )}
            </div>
            {isAuthenticated && user && (
              <Avatar className="h-8 w-8 shrink-0 ml-3">
                <AvatarImage src={user.photoURL || ''} />
                <AvatarFallback className="bg-blue-600 text-white text-fluid-xs">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>

        {/* Mobile-optimized tabbed interface */}
        <div className="flex-1 overflow-hidden">
          <Tabs value={activeView} onValueChange={(value) => setActiveView(value as any)} className="h-full flex flex-col">
            {/* Tab triggers - thumb-reach optimized */}
            <TabsList className="grid w-full grid-cols-3 bg-netflix-gray/50 rounded-none border-b border-gray-700/50 h-12">
              <TabsTrigger 
                value="discover" 
                className="flex items-center gap-2 text-fluid-sm data-[state=active]:bg-netflix-red data-[state=active]:text-white"
                data-testid="tab-discover"
              >
                <Compass className="h-4 w-4" />
                <span className="hidden sm:inline">Discover</span>
              </TabsTrigger>
              <TabsTrigger 
                value="insights" 
                className="flex items-center gap-2 text-fluid-sm data-[state=active]:bg-netflix-red data-[state=active]:text-white"
                data-testid="tab-insights"
              >
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Insights</span>
              </TabsTrigger>
              <TabsTrigger 
                value="plan" 
                className="flex items-center gap-2 text-fluid-sm data-[state=active]:bg-netflix-red data-[state=active]:text-white"
                data-testid="tab-plan"
              >
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Plan</span>
              </TabsTrigger>
            </TabsList>

            {/* Tab content - scrollable */}
            <div className="flex-1 overflow-y-auto">
              <TabsContent value="discover" className="mt-0 h-full">
                <MobileCityDiscovery 
                  cities={cities}
                  selectedCityId={selectedCityId}
                  onCitySelect={setSelectedCityId}
                />
                {selectedCityId && selectedCity && (
                  <div className="mt-space-6">
                    <TopDestinations cityId={selectedCityId} />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="insights" className="mt-0 h-full">
                <div className="container-mobile py-space-6">
                  <TravelInsightsDashboard selectedCityId={selectedCityId} />
                </div>
              </TabsContent>

              <TabsContent value="plan" className="mt-0 h-full">
                <div className="container-mobile py-space-6">
                  <ComprehensiveTripPlanner selectedCityId={selectedCityId} />
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </div>
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}

// Mobile-optimized city discovery component
interface MobileCityDiscoveryProps {
  cities: City[];
  selectedCityId?: number;
  onCitySelect: (cityId: number) => void;
}

function MobileCityDiscovery({ cities, selectedCityId, onCitySelect }: MobileCityDiscoveryProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCities = cities.filter(city =>
    city.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    city.country.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const popularCities = cities.filter(city => 
    ["Tokyo", "Paris", "London", "New York", "Dubai", "Singapore", "Barcelona", "Rome"].includes(city.name)
  );

  return (
    <div className="flex flex-col h-full">
      {/* Search bar */}
      <div className="container-mobile py-space-4 border-b border-gray-700/50">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search cities or countries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-netflix-gray/20 border-gray-600 text-white placeholder-gray-400 h-12 text-fluid-base rounded-xl"
            data-testid="input-search-cities"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Popular Cities - Horizontal Scrolling Carousel */}
        {!searchQuery && popularCities.length > 0 && (
          <div className="py-space-6">
            <div className="container-mobile">
              <div className="flex items-center mb-space-4">
                <TrendingUp className="h-5 w-5 text-netflix-red mr-2" />
                <h2 className="text-fluid-base font-bold text-white">Popular Destinations</h2>
              </div>
            </div>
            
            {/* Horizontal scrolling carousel */}
            <div className="overflow-x-auto scrollbar-hide">
              <div className="flex gap-4 pl-4 pr-4" style={{ width: 'max-content' }}>
                {popularCities.map((city) => (
                  <MobileCityCard
                    key={city.id}
                    city={city}
                    isSelected={selectedCityId === city.id}
                    onClick={() => onCitySelect(city.id)}
                    isCarousel={true}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* All Cities / Search Results - Vertical Cards */}
        <div className="py-space-6">
          <div className="container-mobile">
            <div className="flex items-center mb-space-4">
              <Globe className="h-5 w-5 text-blue-400 mr-2" />
              <h2 className="text-fluid-base font-bold text-white">
                {searchQuery ? `Results (${filteredCities.length})` : "All Destinations"}
              </h2>
            </div>
          </div>
          
          {filteredCities.length === 0 ? (
            <div className="container-mobile">
              <div className="mobile-card text-center">
                <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-fluid-base font-semibold text-white mb-2">No cities found</h3>
                <p className="text-gray-400 text-fluid-sm">
                  Try searching with different keywords.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-space-3 container-mobile">
              {filteredCities.map((city) => (
                <MobileCityCard
                  key={city.id}
                  city={city}
                  isSelected={selectedCityId === city.id}
                  onClick={() => onCitySelect(city.id)}
                  isCarousel={false}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Mobile-optimized city card component
interface MobileCityCardProps {
  city: City;
  isSelected: boolean;
  onClick: () => void;
  isCarousel: boolean;
}

function MobileCityCard({ city, isSelected, onClick, isCarousel }: MobileCityCardProps) {
  if (isCarousel) {
    // Horizontal carousel card - more compact
    return (
      <div
        className={`flex-shrink-0 w-40 h-32 rounded-xl bg-gradient-to-br from-netflix-gray/80 to-black/60 backdrop-blur-sm border cursor-pointer transition-all duration-200 overflow-hidden ${
          isSelected 
            ? "border-netflix-red shadow-lg shadow-netflix-red/25 scale-105" 
            : "border-gray-600/50 hover:border-netflix-red/50 hover:scale-102"
        }`}
        onClick={onClick}
        data-testid={`card-city-${city.id}`}
      >
        <div className="relative h-full flex flex-col justify-between p-3">
          {/* Selection indicator */}
          {isSelected && (
            <div className="absolute top-2 right-2 w-3 h-3 bg-netflix-red rounded-full border-2 border-white" />
          )}
          
          <div className="flex-1 flex flex-col justify-center">
            <h3 className="text-fluid-sm font-bold text-white mb-1 line-clamp-1">
              {city.name}
            </h3>
            <p className="text-gray-400 text-fluid-xs flex items-center line-clamp-1">
              <MapPin className="h-2 w-2 mr-1 shrink-0" />
              {city.country}
            </p>
          </div>
          
          <div className="flex items-center justify-between text-fluid-xs text-gray-400">
            <span className="flex items-center">
              <Star className="h-2 w-2 mr-1 text-yellow-500" />
              {city.currency}
            </span>
            <ChevronRight className="h-3 w-3" />
          </div>
        </div>
      </div>
    );
  }

  // Vertical list card - more detailed
  return (
    <div
      className={`mobile-card cursor-pointer group ${
        isSelected 
          ? "border-netflix-red bg-netflix-red/10" 
          : "hover:border-netflix-red/50"
      }`}
      onClick={onClick}
      data-testid={`card-city-${city.id}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-fluid-sm font-bold ${
              isSelected ? 'bg-netflix-red text-white' : 'bg-gray-700 text-gray-300 group-hover:bg-netflix-red group-hover:text-white'
            } transition-colors`}>
              {city.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-fluid-base font-bold text-white truncate group-hover:text-netflix-red transition-colors">
                {city.name}
              </h3>
              <p className="text-gray-400 text-fluid-sm flex items-center truncate">
                <MapPin className="h-3 w-3 mr-1 shrink-0" />
                {city.country}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 text-fluid-xs text-gray-400">
            <div className="flex items-center">
              <Star className="h-3 w-3 mr-1 text-yellow-500" />
              <span>{city.currency}</span>
            </div>
            <span>{city.timezone}</span>
          </div>
        </div>
        
        <div className="flex items-center ml-3">
          {isSelected && (
            <Badge className="bg-netflix-red text-white text-fluid-xs mr-2">
              Selected
            </Badge>
          )}
          <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-netflix-red transition-colors" />
        </div>
      </div>
    </div>
  );
}