import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import CitySelector from "@/components/city-selector";
import CityHero from "@/components/city-hero";
import HeroSection from "@/components/hero-section";
import SmartFeatures from "@/components/smart-features";

import TopDestinations from "@/components/top-destinations";
import RestaurantRecommendations from "@/components/restaurant-recommendations";

import FloatingActionButton from "@/components/floating-action-button";
import PurviceLogo from "@/components/purvice-logo";
import HeaderWeather from "@/components/header-weather";
import CurrencyConverter from "@/components/currency-converter";
import LiveTranslation from "@/components/live-translation";
import { WidgetMenu } from "@/components/widget-menu";
import { useWidgetPreferences } from "@/hooks/use-widget-preferences";
import { TravelBookingWidget } from "@/components/travel-booking-widget";
import CityManagement from "@/components/city-management";
import DefaultCitySelector from "@/components/default-city-selector";
import AITravelGuru from "@/components/ai-travel-guru";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { AutoAdSense } from "@/components/conditional-adsense";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "wouter";
import { Menu, User, LogOut, Bot } from "lucide-react";
import type { City } from "@shared/schema";

export default function Home() {
  const [selectedCityId, setSelectedCityId] = useState<number>(1); // Default to first city
  const [showAIGuru, setShowAIGuru] = useState(false);
  const { widgets, toggleWidget, isWidgetEnabled } = useWidgetPreferences();
  const { user, isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const { data: userPreferences } = useQuery({
    queryKey: ["/api/user/preferences"],
  });

  // Get user's default city for authenticated users
  const { data: userDefaultCity } = useQuery<{ defaultCity: City | null }>({
    queryKey: ["/api/user/default-city"],
    enabled: isAuthenticated,
    retry: false,
  });

  // Initialize default city selection based on user preferences or localStorage
  useEffect(() => {
    if (isAuthenticated && userDefaultCity?.defaultCity) {
      setSelectedCityId(userDefaultCity.defaultCity.id);
    } else if (cities.length > 0) {
      // For anonymous users, check localStorage
      const lastSelected = localStorage.getItem("lastSelectedCity");
      if (lastSelected && cities.find(c => c.id === parseInt(lastSelected))) {
        setSelectedCityId(parseInt(lastSelected));
      }
    }
  }, [isAuthenticated, userDefaultCity, cities]);

  const handleDefaultCityChange = (cityId: number) => {
    setSelectedCityId(cityId);
    if (!isAuthenticated) {
      // Store in localStorage for anonymous users
      localStorage.setItem("lastSelectedCity", cityId.toString());
    }
  };

  const selectedCity = cities.find((c: City) => c.id === selectedCityId);

  // Extract first name from displayName or email
  const getFirstName = () => {
    if (user?.displayName) {
      return user.displayName.split(' ')[0];
    }
    if (user?.email) {
      return user.email.split('@')[0];
    }
    return 'Traveler';
  };

  const userInitials = user?.displayName 
    ? user.displayName.split(' ').map(n => n[0]).join('').toUpperCase()
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      {/* Main Content */}
      <div className="container mx-auto px-2 sm:px-4 py-4">
        {/* Personalized Welcome for Authenticated Users */}
        {isAuthenticated && user && (
          <div className="mb-6 sm:mb-8 bg-gradient-to-r from-blue-900/30 to-purple-900/30 rounded-lg p-4 sm:p-6 border border-blue-800/30">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
              Welcome back, {getFirstName()}!
            </h2>
            <p className="text-slate-300 mb-3 sm:mb-4 text-sm sm:text-base">
              Ready to discover your next adventure? Your personalized travel experience awaits.
            </p>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              <Link href="/profile">
                <Button variant="outline" size="sm" className="border-blue-600 text-blue-400 hover:bg-blue-900/20 text-xs sm:text-sm">
                  <User className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">View Profile</span>
                  <span className="sm:hidden">Profile</span>
                </Button>
              </Link>
              <Link href="/ai-travel-agent">
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm">
                  <span className="hidden sm:inline">AI Travel Expert</span>
                  <span className="sm:hidden">AI Expert</span>
                </Button>
              </Link>
              <Button size="sm" variant="outline" className="border-green-600 text-green-400 hover:bg-green-900/20 text-xs sm:text-sm" onClick={() => setShowAIGuru(true)}>
                <Bot className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">AI Travel Assistant</span>
                <span className="sm:hidden">AI Assistant</span>
              </Button>
            </div>
          </div>
        )}

        {/* City selection and weather */}
        <div className="mb-6">
          {selectedCity && (
            <div className="flex items-center space-x-4">
              <span className="text-lg font-medium text-white">{selectedCity.name}</span>
              <HeaderWeather cityName={selectedCity.name} timezone={selectedCity.timezone} />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mb-6">
          <div className="hidden sm:block">
            <CitySelector
              cities={cities}
              selectedCityId={selectedCityId}
              onCityChange={setSelectedCityId}
            />
          </div>
          <div className="sm:hidden">
            <CitySelector
              cities={cities || []}
              selectedCityId={selectedCityId}
              onCityChange={setSelectedCityId}
            />
          </div>
          <WidgetMenu widgets={widgets} onToggleWidget={toggleWidget} />
        </div>
      </div>

      {/* City Hero Section */}
      {selectedCity && <CityHero selectedCity={selectedCity} />}

      {/* Main Content */}
      <main>
        <HeroSection selectedCity={selectedCity} />
        {isWidgetEnabled("currency") && selectedCity && (
          <div data-widget="currency">
            <CurrencyConverter selectedCity={selectedCity} />
          </div>
        )}
        {isWidgetEnabled("translation") && (
          <div data-widget="translation">
            <LiveTranslation />
          </div>
        )}
        {isWidgetEnabled("destinations") && (
          <div data-widget="destinations">
            <TopDestinations cityId={selectedCityId} />
          </div>
        )}
        
        {/* Conditional AdSense - Only for non-subscribed users */}
        <AutoAdSense className="my-8 flex justify-center" />
        
        {/* Default City Selector - Available for all users */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 mb-8">
          <DefaultCitySelector 
            cities={cities} 
            onDefaultCityChange={handleDefaultCityChange}
          />
        </div>
        
        {isWidgetEnabled("restaurants") && (
          <div data-widget="restaurants">
            <RestaurantRecommendations cityId={selectedCityId} />
          </div>
        )}
        
        {/* Travel Booking Integration */}
        {isWidgetEnabled("booking") && selectedCity && (
          <div className="my-8" data-widget="booking">
            <TravelBookingWidget 
              cityName={selectedCity.name}
              countryName={selectedCity.country}
              countryCode={selectedCity.countryCode}
              currency={selectedCity.currency}
              compact={true}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-netflix-gray py-8 sm:py-12 border-t border-gray-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center space-x-2 mb-3 sm:mb-4">
                <PurviceLogo variant={5} size="sm" />
                <h5 className="text-lg sm:text-xl font-bold text-red-600">Purvice</h5>
              </div>
              <p className="text-text-secondary text-sm sm:text-base mb-4 max-w-sm">
                Your premium travel companion for discovering authentic experiences and creating personalized itineraries worldwide.
              </p>
            </div>
            <div>
              <h6 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Features</h6>
              <ul className="space-y-2 text-text-secondary text-sm">
                <li>AI-powered recommendations</li>
                <li>Smart trip planning</li>
                <li>Currency conversion</li>
                <li>Live translation</li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

      <FloatingActionButton />
      
      {/* AI Travel Companion Modal */}
      {showAIGuru && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-auto">
          <div className="bg-slate-900 rounded-lg border border-slate-700 w-full max-w-4xl max-h-[90vh] min-h-[600px] flex flex-col my-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-700 flex-shrink-0">
              <h2 className="text-xl font-bold text-white flex items-center">
                <Bot className="h-5 w-5 mr-2 text-green-400" />
                AI Travel Companion
              </h2>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setShowAIGuru(false)}
                className="text-slate-400 hover:text-white hover:bg-slate-700 p-2 rounded-md"
              >
                <span className="text-xl leading-none">×</span>
              </Button>
            </div>
            <div className="flex-1 overflow-hidden">
              <AITravelGuru />
            </div>
          </div>
        </div>
      )}
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}
