import { useState } from "react";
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
import AITravelGuru from "@/components/ai-travel-guru";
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

  const selectedCity = cities.find((c: City) => c.id === selectedCityId);

  const userInitials = user?.firstName && user?.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}`
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      {/* Navigation Header */}
      <nav className="bg-netflix-gray/90 backdrop-blur-sm border-b border-gray-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <PurviceLogo size="sm" />
              <span className="text-xl font-bold text-red-600">Purvice</span>
            </div>
            <div className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto">
              <div className="flex items-center space-x-1 sm:space-x-2 min-w-0">
                <Link href="/" className="text-xs px-1.5 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors whitespace-nowrap">
                  Home
                </Link>
                <Link href="/destinations" className="text-xs px-1.5 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors whitespace-nowrap">
                  Destinations
                </Link>
                <Link href="/ai-travel-agent" className="text-xs px-1.5 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors whitespace-nowrap">
                  AI Assistant
                </Link>
                <Link href="/itinerary" className="text-xs px-1.5 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors whitespace-nowrap">
                  Trips
                </Link>
                {isAuthenticated && (
                  <Link href="/memories" className="text-xs px-1.5 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors whitespace-nowrap">
                    Memories
                  </Link>
                )}
              </div>
              {isAuthenticated && user ? (
                <div className="flex items-center ml-2 flex-shrink-0">
                  <Link href="/memories" className="flex items-center space-x-1 text-text-secondary hover:text-white transition-colors">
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
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs ml-2 flex-shrink-0"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="container mx-auto px-2 sm:px-4 py-4">
        {/* Personalized Welcome for Authenticated Users */}
        {isAuthenticated && user && (
          <div className="mb-6 sm:mb-8 bg-gradient-to-r from-blue-900/30 to-purple-900/30 rounded-lg p-4 sm:p-6 border border-blue-800/30">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
              Welcome back, {user.firstName || 'Traveler'}!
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
                <span className="hidden sm:inline">AI Travel Guru</span>
                <span className="sm:hidden">AI Guru</span>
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
        {isWidgetEnabled("currency") && selectedCity && <CurrencyConverter selectedCity={selectedCity} />}
        {isWidgetEnabled("translation") && <LiveTranslation />}
        {isWidgetEnabled("smart-features") && selectedCity && <SmartFeatures selectedCity={selectedCity} />}
        {isWidgetEnabled("destinations") && <TopDestinations cityId={selectedCityId} />}
        {isWidgetEnabled("restaurants") && <RestaurantRecommendations cityId={selectedCityId} />}


        
        {/* Travel Booking Integration */}
        {selectedCity && (
          <div className="my-8">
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
                <PurviceLogo size="sm" />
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
      
      {/* AI Travel Guru Modal */}
      {showAIGuru && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-lg border border-slate-700 w-full max-w-4xl h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-700">
              <h2 className="text-xl font-bold text-white flex items-center">
                <Bot className="h-5 w-5 mr-2 text-green-400" />
                AI Travel Guru
              </h2>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setShowAIGuru(false)}
                className="text-slate-400 hover:text-white"
              >
                ×
              </Button>
            </div>
            <div className="flex-1 overflow-hidden">
              <AITravelGuru />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
