import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import AITravelGuru from "@/components/ai-travel-guru";
import AITravelExpert from "@/components/ai-travel-expert-simple";

import PurviceLogo from "@/components/purvice-logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "wouter";
import { Home, User, LogOut, Bot, Sparkles, Zap, MapPin, Calendar, Star, ExternalLink, Clock, Users } from "lucide-react";

export default function AITravelAgent() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'expert' | 'guru'>('expert');

  // Scroll to top when page loads and ensure it stays there
  useEffect(() => {
    // Force immediate scroll to top
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    
    // Override any automatic scrolling from components
    const timeouts = [
      setTimeout(() => window.scrollTo(0, 0), 50),
      setTimeout(() => window.scrollTo(0, 0), 200),
      setTimeout(() => window.scrollTo(0, 0), 500),
      setTimeout(() => window.scrollTo(0, 0), 1000)
    ];

    return () => {
      timeouts.forEach(timeout => clearTimeout(timeout));
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 relative overflow-hidden">
      {/* Travel-themed background elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 w-32 h-32 bg-yellow-400 rounded-full blur-3xl"></div>
        <div className="absolute top-40 right-20 w-24 h-24 bg-blue-400 rounded-full blur-2xl"></div>
        <div className="absolute bottom-20 left-1/4 w-40 h-40 bg-green-400 rounded-full blur-3xl"></div>
        <div className="absolute bottom-40 right-1/3 w-28 h-28 bg-orange-400 rounded-full blur-2xl"></div>
      </div>
      
      {/* Floating travel icons */}
      <div className="absolute inset-0 pointer-events-none opacity-5">
        <div className="absolute top-20 left-20 text-6xl">✈️</div>
        <div className="absolute top-32 right-32 text-4xl">🗺️</div>
        <div className="absolute bottom-32 left-32 text-5xl">🏖️</div>
        <div className="absolute bottom-20 right-20 text-4xl">🎒</div>
        <div className="absolute top-1/2 left-1/4 text-3xl">🏔️</div>
        <div className="absolute top-1/3 right-1/4 text-4xl">🏛️</div>
      </div>

      {/* Hero Section */}
      <div className="relative bg-gradient-to-r from-indigo-800/40 via-purple-800/30 to-pink-800/40 border-b border-purple-500/30 backdrop-blur-sm">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 to-emerald-600/10"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <div className="flex items-center justify-center mb-6">
              <div className="p-3 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mr-4">
                <Zap className="h-10 w-10 text-white" />
              </div>
              <h1 className="text-5xl font-bold bg-gradient-to-r from-white via-blue-100 to-purple-100 bg-clip-text text-transparent">
                AI Travel Assistant
              </h1>
              <div className="p-2 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full ml-4">
                <Sparkles className="h-8 w-8 text-white" />
              </div>
            </div>
            <p className="text-xl text-gray-200 max-w-4xl mx-auto leading-relaxed">
              Experience the future of travel planning with our advanced AI companions. Get personalized recommendations, 
              real-time assistance, and expert travel insights tailored to your unique journey.
            </p>
            <div className="mt-6 flex justify-center space-x-4 text-sm text-purple-200">
              <span className="flex items-center">
                <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                Live 24/7 Support
              </span>
              <span className="flex items-center">
                <div className="w-2 h-2 bg-blue-400 rounded-full mr-2"></div>
                80+ Destinations
              </span>
              <span className="flex items-center">
                <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                Multi-language
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex justify-center overflow-x-auto">
          <div className="bg-gradient-to-r from-slate-800/60 to-slate-900/60 backdrop-blur-md rounded-xl p-2 border border-purple-500/30 shadow-2xl flex-shrink-0">
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('expert')}
              className={`mr-2 text-sm font-semibold px-6 py-3 rounded-lg transition-all duration-300 ${
                activeTab === 'expert' 
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg transform scale-105' 
                  : 'text-gray-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Zap className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">AI Travel Expert</span>
              <span className="sm:hidden">Planning</span>
              <div className="hidden sm:block text-xs opacity-75 mt-0.5">Trip Planning</div>
            </Button>
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('guru')}
              className={`text-sm font-semibold px-6 py-3 rounded-lg transition-all duration-300 ${
                activeTab === 'guru' 
                  ? 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white shadow-lg transform scale-105' 
                  : 'text-gray-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Bot className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">AI Travel Companion</span>
              <span className="sm:hidden">Companion</span>
              <div className="hidden sm:block text-xs opacity-75 mt-0.5">Live Assistance</div>
            </Button>
          </div>
        </div>
      </div>

      {/* AI Interface */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-gradient-to-br from-slate-900/70 via-slate-800/60 to-slate-900/70 backdrop-blur-md rounded-2xl border border-purple-500/20 shadow-2xl h-[calc(100vh-320px)] sm:h-[calc(100vh-380px)] min-h-[500px] sm:min-h-[600px] overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 via-transparent to-purple-600/5"></div>
          <div className="relative h-full">
            {activeTab === 'expert' && <AITravelExpert />}
            {activeTab === 'guru' && <AITravelGuru />}
          </div>
        </div>
      </div>

      {/* Exclusive Travel Deals Footer */}
      <div className="relative bg-gradient-to-br from-slate-900/90 via-purple-900/20 to-indigo-900/40 border-t border-purple-500/30 mt-8 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-purple-600/5"></div>
        
        {/* Header */}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-white via-blue-100 to-purple-100 bg-clip-text text-transparent mb-2">
              🎯 Exclusive Travel Deals
            </h2>
            <p className="text-lg text-gray-300">Limited-time offers curated by our AI travel experts</p>
          </div>

          {/* Deal Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            {/* Premium Tokyo Package */}
            <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-purple-500/20 p-6 hover:border-purple-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <Star className="h-5 w-5 text-yellow-400" />
                  <span className="text-xs bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-2 py-1 rounded-full font-semibold">
                    PREMIUM
                  </span>
                </div>
                <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
              </div>
              
              <h3 className="text-xl font-bold text-white mb-2">Tokyo Cultural Experience</h3>
              <div className="flex items-center text-sm text-gray-400 mb-3">
                <MapPin className="h-4 w-4 mr-1" />
                <span>Tokyo, Japan</span>
                <Clock className="h-4 w-4 ml-3 mr-1" />
                <span>7 days</span>
              </div>
              
              <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                Authentic cultural immersion with private guides, traditional ryokan stays, and exclusive temple access.
              </p>
              
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-white">$2,899</span>
                  <span className="text-sm text-gray-400 line-through ml-2">$3,499</span>
                </div>
                <div className="text-right">
                  <div className="text-green-400 font-semibold text-sm">Save $600</div>
                  <div className="text-xs text-gray-400">Limited: 3 spots left</div>
                </div>
              </div>
            </div>

            {/* European Adventure */}
            <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-blue-500/20 p-6 hover:border-blue-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-blue-400" />
                  <span className="text-xs bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-2 py-1 rounded-full font-semibold">
                    GROUP
                  </span>
                </div>
                <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
              </div>
              
              <h3 className="text-xl font-bold text-white mb-2">European Grand Tour</h3>
              <div className="flex items-center text-sm text-gray-400 mb-3">
                <MapPin className="h-4 w-4 mr-1" />
                <span>Paris, Rome, Barcelona</span>
                <Clock className="h-4 w-4 ml-3 mr-1" />
                <span>12 days</span>
              </div>
              
              <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                Multi-city European adventure with high-speed rail passes, boutique hotels, and guided city tours.
              </p>
              
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-white">$1,799</span>
                  <span className="text-sm text-gray-400 line-through ml-2">$2,299</span>
                </div>
                <div className="text-right">
                  <div className="text-green-400 font-semibold text-sm">Save $500</div>
                  <div className="text-xs text-gray-400">Group of 8-12</div>
                </div>
              </div>
            </div>

            {/* Tropical Escape */}
            <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-emerald-500/20 p-6 hover:border-emerald-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-emerald-400" />
                  <span className="text-xs bg-gradient-to-r from-emerald-500 to-green-500 text-white px-2 py-1 rounded-full font-semibold">
                    FLASH SALE
                  </span>
                </div>
                <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
              </div>
              
              <h3 className="text-xl font-bold text-white mb-2">Maldives Paradise</h3>
              <div className="flex items-center text-sm text-gray-400 mb-3">
                <MapPin className="h-4 w-4 mr-1" />
                <span>Maldives</span>
                <Clock className="h-4 w-4 ml-3 mr-1" />
                <span>5 days</span>
              </div>
              
              <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                Overwater villa resort with all-inclusive dining, spa treatments, and private beach access.
              </p>
              
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-white">$1,299</span>
                  <span className="text-sm text-gray-400 line-through ml-2">$1,899</span>
                </div>
                <div className="text-right">
                  <div className="text-green-400 font-semibold text-sm">Save $600</div>
                  <div className="text-xs text-red-400">Ends in 2 days</div>
                </div>
              </div>
            </div>
          </div>

          {/* CTA */}
          <div className="text-center mt-8">
            <p className="text-sm text-gray-400 mb-4">
              Deals verified by our AI travel experts • Updated daily • Commission earned on bookings
            </p>
            <Button className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-3 rounded-lg font-semibold shadow-lg transform transition-all duration-300 hover:scale-105">
              View All Exclusive Deals
              <ExternalLink className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}