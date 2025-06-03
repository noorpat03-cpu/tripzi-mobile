import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import CountrySelector from "@/components/country-selector";
import HeroSection from "@/components/hero-section";
import SmartFeatures from "@/components/smart-features";
import TopDestinations from "@/components/top-destinations";
import RestaurantRecommendations from "@/components/restaurant-recommendations";
import ItineraryPlanner from "@/components/itinerary-planner";
import FloatingActionButton from "@/components/floating-action-button";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Menu } from "lucide-react";

export default function Home() {
  const [selectedCountryId, setSelectedCountryId] = useState<number>(1); // Default to Japan

  const { data: countries } = useQuery({
    queryKey: ["/api/countries"],
  });

  const { data: userPreferences } = useQuery({
    queryKey: ["/api/user/preferences"],
  });

  const selectedCountry = countries?.find((c: any) => c.id === selectedCountryId);

  return (
    <div className="min-h-screen bg-netflix-black text-text-primary">
      {/* Header */}
      <header className="bg-netflix-gray shadow-lg sticky top-0 z-50 border-b border-gray-800">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <h1 className="text-2xl font-bold text-red-600">TravelSmart</h1>
            <div className="hidden md:flex space-x-6">
              <Link href="#discover" className="text-text-primary hover:text-red-600 transition-colors">
                Discover
              </Link>
              <Link href="#currency" className="text-text-secondary hover:text-red-600 transition-colors">
                Currency
              </Link>
              <Link href="#translate" className="text-text-secondary hover:text-red-600 transition-colors">
                Translate
              </Link>
              <Link href="#itinerary" className="text-text-secondary hover:text-red-600 transition-colors">
                My Trip
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <CountrySelector
              countries={countries || []}
              selectedCountryId={selectedCountryId}
              onCountryChange={setSelectedCountryId}
            />
            <Button className="bg-red-600 hover:bg-red-700">
              <Menu className="h-4 w-4" />
            </Button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main>
        <HeroSection selectedCountry={selectedCountry} />
        <SmartFeatures selectedCountry={selectedCountry} />
        <TopDestinations countryId={selectedCountryId} />
        <RestaurantRecommendations countryId={selectedCountryId} />
        <ItineraryPlanner countryId={selectedCountryId} />
      </main>

      {/* Footer */}
      <footer className="bg-netflix-gray py-12 border-t border-gray-800">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <h5 className="text-xl font-bold text-red-600 mb-4">TravelSmart</h5>
              <p className="text-text-secondary text-sm mb-4">
                Your intelligent travel companion for seamless adventures worldwide.
              </p>
            </div>

            <div>
              <h6 className="font-semibold mb-4">Features</h6>
              <ul className="space-y-2 text-sm text-text-secondary">
                <li>Currency Converter</li>
                <li>Language Translation</li>
                <li>AI Recommendations</li>
                <li>Itinerary Planning</li>
              </ul>
            </div>

            <div>
              <h6 className="font-semibold mb-4">Support</h6>
              <ul className="space-y-2 text-sm text-text-secondary">
                <li>Help Center</li>
                <li>Contact Us</li>
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
              </ul>
            </div>

            <div>
              <h6 className="font-semibold mb-4">Download App</h6>
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-start">
                  Download on App Store
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  Get it on Google Play
                </Button>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm text-text-secondary">
            <p>&copy; 2024 TravelSmart. All rights reserved. | Powered by AI technology</p>
          </div>
        </div>
      </footer>

      <FloatingActionButton />
    </div>
  );
}
