import { Plane, MapPin, Sparkles, Users, Calendar, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen text-white">
      {/* Hero Section */}
      <div className="relative px-6 py-24">
        <div className="max-w-4xl mx-auto text-center">
          <div className="mb-8">
            <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent mb-6">
              Purvice
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 max-w-2xl mx-auto leading-relaxed">
              Your intelligent AI travel companion for discovering amazing destinations and creating unforgettable journeys
            </p>
          </div>
          
          <div className="space-y-4 mb-12">
            <Button 
              onClick={() => window.location.href = '/api/login'}
              size="lg"
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 px-8 py-4 text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300"
            >
              Start Your Journey
            </Button>
            <p className="text-sm text-gray-400">Sign in with your Replit account</p>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
              <div className="bg-blue-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                <MapPin className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Explore Destinations</h3>
              <p className="text-gray-400">Discover hidden gems and popular attractions worldwide with AI-powered recommendations</p>
            </div>

            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
              <div className="bg-purple-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-purple-400" />
              </div>
              <h3 className="text-xl font-semibold mb-3">AI Travel Assistant</h3>
              <p className="text-gray-400">Get personalized travel advice and smart suggestions from our intelligent assistant</p>
            </div>

            <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
              <div className="bg-emerald-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                <Calendar className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Trip Planning</h3>
              <p className="text-gray-400">Create detailed itineraries and save your favorite places for future adventures</p>
            </div>
          </div>

          {/* Booking Partners */}
          <div className="mt-16 text-center">
            <h3 className="text-2xl font-semibold mb-8">Book with Trusted Partners</h3>
            <div className="flex justify-center items-center space-x-8 mb-8">
              <a 
                href="https://www.skyscanner.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-6 py-3 rounded-lg font-semibold transition-all duration-300 hover:shadow-lg"
              >
                Search Skyscanner
              </a>
              <a 
                href="https://www.kiwi.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 px-6 py-3 rounded-lg font-semibold transition-all duration-300 hover:shadow-lg"
              >
                Search Kiwi.com
              </a>
            </div>
            <p className="text-sm text-gray-400">Affiliate partnerships support Purvice development</p>
          </div>
        </div>
      </div>
    </div>
  );
}