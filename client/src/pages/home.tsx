import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import CitySelector from "@/components/city-selector";
import CityHero from "@/components/city-hero";
import HeroSection from "@/components/hero-section";
import SmartFeatures from "@/components/smart-features";
import SmartTripPlanner from "@/components/smart-trip-planner";
import TopDestinations from "@/components/top-destinations";
import RestaurantRecommendations from "@/components/restaurant-recommendations";
import ItineraryPlanner from "@/components/itinerary-planner";
import FloatingActionButton from "@/components/floating-action-button";
import PurviceLogo from "@/components/purvice-logo";
import HeaderWeather from "@/components/header-weather";
import CurrencyConverter from "@/components/currency-converter";
import LiveTranslation from "@/components/live-translation";
import { WidgetMenu } from "@/components/widget-menu";
import { useWidgetPreferences } from "@/hooks/use-widget-preferences";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Menu } from "lucide-react";
import type { City } from "@shared/schema";

export default function Home() {
  const [selectedCityId, setSelectedCityId] = useState<number>(1); // Default to first city
  const { widgets, toggleWidget, isWidgetEnabled } = useWidgetPreferences();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const { data: userPreferences } = useQuery({
    queryKey: ["/api/user/preferences"],
  });

  const selectedCity = cities.find((c: City) => c.id === selectedCityId);

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      {/* Header */}
      <header className="bg-netflix-gray/95 backdrop-blur-sm shadow-lg sticky top-0 z-50 border-b border-gray-800">
        <nav className="container mx-auto px-2 sm:px-4 py-3 sm:py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 sm:space-x-8">
            <div className="flex items-center space-x-2">
              <PurviceLogo size="md" />
              <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-red-600">Purvice</h1>
            </div>
            {selectedCity && (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-300">{selectedCity.name}</span>
                <HeaderWeather cityName={selectedCity.name} timezone={selectedCity.timezone} />
              </div>
            )}
            <div className="hidden md:flex space-x-4 xl:space-x-6">
              <Link href="/explore" className="text-sm xl:text-base text-text-primary hover:text-red-600 transition-colors">
                Explore
              </Link>
              <Link href="/ai-travel-agent" className="text-sm xl:text-base text-yellow-400 hover:text-red-600 transition-colors font-semibold">
                AI Expert
              </Link>
              <Link href="#smart-features" className="text-sm xl:text-base text-text-secondary hover:text-red-600 transition-colors">
                Tools
              </Link>
              <Link href="#itinerary" className="text-sm xl:text-base text-text-secondary hover:text-red-600 transition-colors">
                My Trip
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4">
            <div className="hidden sm:block">
              <CitySelector
                cities={cities}
                selectedCityId={selectedCityId}
                onCityChange={setSelectedCityId}
              />
            </div>
            <WidgetMenu widgets={widgets} onToggleWidget={toggleWidget} />
          </div>
        </nav>
        
        {/* Mobile City Selector */}
        <div className="sm:hidden px-2 pb-3">
          <CitySelector
            cities={cities || []}
            selectedCityId={selectedCityId}
            onCityChange={setSelectedCityId}
          />
        </div>
      </header>

      {/* City Hero Section */}
      {selectedCity && <CityHero selectedCity={selectedCity} />}

      {/* Main Content */}
      <main>
        <HeroSection selectedCity={selectedCity} />
        {isWidgetEnabled("currency") && <CurrencyConverter selectedCity={selectedCity} />}
        {isWidgetEnabled("translation") && <LiveTranslation />}
        {isWidgetEnabled("smart-features") && <SmartFeatures selectedCity={selectedCity} />}
        {isWidgetEnabled("destinations") && <TopDestinations cityId={selectedCityId} />}
        {isWidgetEnabled("restaurants") && <RestaurantRecommendations cityId={selectedCityId} />}
        {selectedCity && isWidgetEnabled("smart-features") && <SmartTripPlanner selectedCity={selectedCity} />}
        {isWidgetEnabled("itinerary") && <ItineraryPlanner cityId={selectedCityId} />}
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
              <ul className="space-y-2 text-xs sm:text-sm text-text-secondary">
                <li>Currency Converter</li>
                <li>Language Translation</li>
                <li>AI Recommendations</li>
                <li>Itinerary Planning</li>
              </ul>
            </div>

            <div>
              <h6 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Support</h6>
              <ul className="space-y-2 text-xs sm:text-sm text-text-secondary">
                <li>Help Center</li>
                <li>Contact Us</li>
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
              </ul>
            </div>

            <div>
              <h6 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Download App</h6>
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-start text-xs sm:text-sm">
                  Download on App Store
                </Button>
                <Button variant="outline" className="w-full justify-start text-xs sm:text-sm">
                  Get it on Google Play
                </Button>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-6 sm:mt-8 pt-6 sm:pt-8 text-center text-xs sm:text-sm text-text-secondary">
            <p>&copy; 2024 TravelSmart. All rights reserved. | Powered by AI technology</p>
          </div>
        </div>
      </footer>

      <FloatingActionButton />
    </div>
  );
}
