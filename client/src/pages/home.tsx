import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useCity } from "@/contexts/city-context";
import CitySelector from "@/components/city-selector";
import CityHero from "@/components/city-hero";
import HeroSection from "@/components/hero-section";
import SmartFeatures from "@/components/smart-features";

import TopDestinations from "@/components/top-destinations";
import RestaurantRecommendations from "@/components/restaurant-recommendations";

import FloatingActionButton from "@/components/floating-action-button";
import { TripziLogo } from "@/components/tripzi-logo";
import HeaderWeather from "@/components/header-weather";
import CurrencyConverter from "@/components/currency-converter";
import LiveTranslation from "@/components/live-translation";
import { WidgetMenu } from "@/components/widget-menu";
import { useWidgetPreferences } from "@/hooks/use-widget-preferences";
import { TravelBookingWidget } from "@/components/travel-booking-widget";
import CityManagement from "@/components/city-management";
import DefaultCitySelector from "@/components/default-city-selector";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { AutoAdSense } from "@/components/conditional-adsense";
import SEOHead from "@/components/seo-head";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "wouter";
import { Menu, User, LogOut, Bell, MapPin, Clock, Plane, MessageSquare, Sparkles, Globe2 } from "lucide-react";
import { RachelJourneyWidget } from "@/components/rachel-journey-widget";

export default function Home() {
  const { widgets, toggleWidget, isWidgetEnabled } = useWidgetPreferences();
  const { user, isAuthenticated } = useAuth();
  const { selectedCityId, selectedCity, setSelectedCityId, cities } = useCity();

  const { data: userPreferences } = useQuery({
    queryKey: ["/api/user/preferences"],
  });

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
      <SEOHead />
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
              <Link href="/ai-travel-agent">
                <Button size="sm" variant="outline" className="border-purple-600 text-purple-400 hover:bg-purple-900/20 text-xs sm:text-sm">
                  <span className="hidden sm:inline">🌟 AI Travel Companion</span>
                  <span className="sm:hidden">🌟 AI Companion</span>
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Rachel Journey Widget */}
        {isAuthenticated && (
          <div className="mb-6">
            <RachelJourneyWidget />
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
            onDefaultCityChange={setSelectedCityId}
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

        {/* Rachel AI & Location Sharing Features Showcase */}
        <section className="bg-gradient-to-br from-purple-900/20 via-blue-900/20 to-indigo-900/20 py-12 sm:py-16 border-y border-purple-800/30">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10 sm:mb-12">
              <Badge className="mb-4 bg-purple-600/20 text-purple-300 border-purple-500/50 px-4 py-1.5">
                <Sparkles className="w-4 h-4 mr-2 inline" />
                AI-Powered Intelligence
              </Badge>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4">
                Your AI Travel Companion
              </h2>
              <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto">
                Meet Rachel - Your personal AI assistant that keeps you informed, connected, and stress-free throughout your journey
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-12">
              {/* Rachel AI Notifications */}
              <Card className="bg-gradient-to-br from-blue-900/40 to-purple-900/40 border-blue-700/50 hover:border-blue-600 transition-all duration-300 hover:shadow-xl hover:shadow-blue-900/50">
                <CardContent className="p-6 sm:p-8">
                  <div className="flex items-start mb-6">
                    <div className="p-3 bg-blue-600/20 rounded-lg mr-4">
                      <Bell className="w-8 h-8 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                        Smart Travel Notifications
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base">
                        Rachel monitors your journey 24/7 with timezone-aware alerts
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-blue-950/30 rounded-lg">
                      <Plane className="w-5 h-5 text-blue-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">48-Hour Executive Briefing</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Complete trip overview before departure</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-blue-950/30 rounded-lg">
                      <Clock className="w-5 h-5 text-purple-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">24-Hour Check-In Reminder</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Never miss online check-in windows</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-blue-950/30 rounded-lg">
                      <MessageSquare className="w-5 h-5 text-green-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Daily Morning Briefings</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Wake up to today's itinerary & weather</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-blue-950/30 rounded-lg">
                      <Globe2 className="w-5 h-5 text-orange-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Timezone-Aware Delivery</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Alerts sent at perfect local times</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Real-Time Location Sharing */}
              <Card className="bg-gradient-to-br from-emerald-900/40 to-teal-900/40 border-emerald-700/50 hover:border-emerald-600 transition-all duration-300 hover:shadow-xl hover:shadow-emerald-900/50">
                <CardContent className="p-6 sm:p-8">
                  <div className="flex items-start mb-6">
                    <div className="p-3 bg-emerald-600/20 rounded-lg mr-4">
                      <MapPin className="w-8 h-8 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                        Live Location Sharing
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base">
                        Zero-cost real-time tracking with intelligent features
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <User className="w-5 h-5 text-teal-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Real-Time Participant Tracking</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Battery levels, GPS accuracy, last seen time, live updates</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <MapPin className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Smart Travel Mode Detection</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Auto-detects walking, cycling, or driving via GPS velocity</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <MapPin className="w-5 h-5 text-blue-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Distance & Route Calculations</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Mapbox routing with ETAs, 24hr cache, Haversine fallback</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <MapPin className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Nearby POI Discovery</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Find cafes, restaurants, attractions with distance sorting</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <User className="w-5 h-5 text-purple-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Trusted Contacts System</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Quick-invite recurring travel companions with badges</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-3 bg-emerald-950/30 rounded-lg">
                      <Bell className="w-5 h-5 text-red-400 flex-shrink-0" />
                      <div>
                        <p className="text-white font-medium text-sm sm:text-base">Premium Safety Features</p>
                        <p className="text-slate-400 text-xs sm:text-sm">Share ETA, "I'm Here" alerts, Emergency SOS, Battery alerts</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="text-center">
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-6 text-lg shadow-lg hover:shadow-xl transition-all duration-300"
                  data-testid="button-try-rachel"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  {isAuthenticated ? "Chat with Rachel AI" : "Get Started Free"}
                </Button>
              </Link>
              <p className="text-slate-400 mt-4 text-sm">
                All features free during beta • No credit card required
              </p>
            </div>
          </div>
        </section>

        {/* Rachel AI vs Generic AI Chatbots */}
        <section className="bg-netflix-black py-12 sm:py-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10 sm:mb-12">
              <Badge className="mb-4 bg-gradient-to-r from-red-600/20 to-orange-600/20 text-orange-300 border-orange-500/50 px-4 py-1.5">
                <Sparkles className="w-4 h-4 mr-2 inline" />
                Why Rachel Beats Generic AI
              </Badge>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4">
                Beyond ChatGPT: Specialized for Travel
              </h2>
              <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto">
                While ChatGPT-5 gives generic advice, Rachel is built exclusively for travelers with integrated automation and real-time data
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 mb-12">
              {/* Left: Generic AI Limitations */}
              <div className="space-y-6">
                <h3 className="text-2xl sm:text-3xl font-bold text-white mb-6 flex items-center">
                  <span className="text-red-500 mr-3">×</span>
                  Generic AI Chatbots
                </h3>
                <div className="space-y-4">
                  <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-lg">
                    <p className="text-slate-300 text-sm sm:text-base">
                      <span className="text-red-400 font-semibold">No booking intelligence</span> - Can't access your emails or flight confirmations
                    </p>
                  </div>
                  <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-lg">
                    <p className="text-slate-300 text-sm sm:text-base">
                      <span className="text-red-400 font-semibold">Outdated flight data</span> - No real-time tracking or delay alerts
                    </p>
                  </div>
                  <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-lg">
                    <p className="text-slate-300 text-sm sm:text-base">
                      <span className="text-red-400 font-semibold">No GPS awareness</span> - Doesn't know where you are or who you're with
                    </p>
                  </div>
                  <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-lg">
                    <p className="text-slate-300 text-sm sm:text-base">
                      <span className="text-red-400 font-semibold">No proactive monitoring</span> - Won't remind you of check-ins or send briefings
                    </p>
                  </div>
                  <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-lg">
                    <p className="text-slate-300 text-sm sm:text-base">
                      <span className="text-red-400 font-semibold">Forgets context</span> - No persistent memory of your passports or travel style
                    </p>
                  </div>
                </div>
              </div>

              {/* Right: Rachel AI Advantages */}
              <div className="space-y-6">
                <h3 className="text-2xl sm:text-3xl font-bold text-white mb-6 flex items-center">
                  <span className="text-green-500 mr-3">✓</span>
                  Rachel AI
                </h3>
                <div className="space-y-4">
                  <div className="p-4 bg-gradient-to-r from-green-950/40 to-emerald-950/40 border border-green-700/50 rounded-lg">
                    <p className="text-white font-semibold mb-1 text-sm sm:text-base">📧 Auto-Parses Booking Emails</p>
                    <p className="text-slate-400 text-xs sm:text-sm">Extracts flights, hotels, confirmations - maintains chronological trip timeline</p>
                  </div>
                  <div className="p-4 bg-gradient-to-r from-blue-950/40 to-indigo-950/40 border border-blue-700/50 rounded-lg">
                    <p className="text-white font-semibold mb-1 text-sm sm:text-base">✈️ Real-Time Flight Tracking</p>
                    <p className="text-slate-400 text-xs sm:text-sm">FlightAware, OpenSky, AeroDataBox - live delays, gate changes, status updates</p>
                  </div>
                  <div className="p-4 bg-gradient-to-r from-emerald-950/40 to-teal-950/40 border border-emerald-700/50 rounded-lg">
                    <p className="text-white font-semibold mb-1 text-sm sm:text-base">📍 Full GPS Location Awareness</p>
                    <p className="text-slate-400 text-xs sm:text-sm">Knows where you are NOW, sees all shared locations, provides contextual navigation</p>
                  </div>
                  <div className="p-4 bg-gradient-to-r from-purple-950/40 to-pink-950/40 border border-purple-700/50 rounded-lg">
                    <p className="text-white font-semibold mb-1 text-sm sm:text-base">⏰ Proactive Monitoring & Alerts</p>
                    <p className="text-slate-400 text-xs sm:text-sm">48hr/24hr briefings, morning summaries, timezone-aware reminders - never reactive</p>
                  </div>
                  <div className="p-4 bg-gradient-to-r from-orange-950/40 to-red-950/40 border border-orange-700/50 rounded-lg">
                    <p className="text-white font-semibold mb-1 text-sm sm:text-base">🧠 Persistent Travel Memory</p>
                    <p className="text-slate-400 text-xs sm:text-sm">Remembers passports, visas, preferences, airport timezones - specialized context</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="text-center bg-gradient-to-r from-purple-900/20 to-blue-900/20 rounded-xl p-8 border border-purple-700/30">
              <h4 className="text-xl sm:text-2xl font-bold text-white mb-3">
                The Result: Automated Travel Intelligence
              </h4>
              <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto mb-6">
                Rachel doesn't just answer questions - she proactively manages your entire journey, from booking extraction to real-time coordination, so you can focus on the experience.
              </p>
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-8 py-6 text-lg shadow-lg hover:shadow-xl transition-all duration-300"
                  data-testid="button-try-specialized-rachel"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  {isAuthenticated ? "Experience the Difference" : "Start Free Trial"}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-netflix-gray py-8 sm:py-12 border-t border-gray-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center space-x-2 mb-3 sm:mb-4">
                <TripziLogo variant={5} size="sm" />
                <h5 className="text-lg sm:text-xl font-bold text-red-600">Tripzi</h5>
              </div>
              <p className="text-text-secondary text-sm sm:text-base mb-4 max-w-sm">
                Your premium travel companion for discovering authentic experiences and creating personalized itineraries worldwide.
              </p>
            </div>
            <div>
              <h6 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">AI Features</h6>
              <ul className="space-y-2 text-text-secondary text-sm">
                <li>Rachel AI Travel Companion</li>
                <li>Smart Notifications (5 types)</li>
                <li>Timezone-Aware Alerts</li>
                <li>Real-Time Location Sharing</li>
              </ul>
            </div>
            <div>
              <h6 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Travel Tools</h6>
              <ul className="space-y-2 text-text-secondary text-sm">
                <li>AI Trip Planning</li>
                <li>Flight Tracking & Monitoring</li>
                <li>Currency Conversion</li>
                <li>Live Translation</li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

      <FloatingActionButton />
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}
