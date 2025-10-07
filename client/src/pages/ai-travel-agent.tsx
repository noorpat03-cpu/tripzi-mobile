import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import type { City } from "@shared/schema";
import AITravelExpert from "@/components/ai-travel-expert-simple";
import AITravelGuru from "@/components/ai-travel-guru";
import { AutoAdSense } from "@/components/conditional-adsense";
import SEOHead from "@/components/seo-head";

import PurviceLogo from "@/components/purvice-logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "wouter";
import { Home, User, LogOut, Bot, Sparkles, Zap, MapPin, Calendar, Star, ExternalLink, Clock, Users } from "lucide-react";

export default function AITravelAgent() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'expert' | 'guru'>('guru'); // Default to guru (companion)
  const aiGuruRef = useRef<any>(null);
  
  // Get cities for unified interface
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });
  
  const selectedCity = cities[0];

  // Handle tab switching with auto-expand for guru
  const handleTabSwitch = (tab: 'expert' | 'guru') => {
    setActiveTab(tab);
    
    // Auto-expand AI Companion when guru tab is selected
    if (tab === 'guru') {
      setTimeout(() => {
        if (aiGuruRef.current && aiGuruRef.current.expandChat) {
          aiGuruRef.current.expandChat();
        }
      }, 100);
    }
  };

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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col">
      <SEOHead />

      {/* Hero Section - Ultra Compact on Mobile */}
      <div className="bg-gradient-to-r from-blue-900/40 to-purple-900/40 border-b border-blue-800/30">
        <div className="max-w-7xl mx-auto px-3 py-2 sm:py-4">
          <div className="text-center">
            <div className="flex items-center justify-center mb-1 sm:mb-2">
              <div className="relative">
                <Bot className="h-6 w-6 sm:h-10 sm:w-10 text-purple-400 mr-1.5 sm:mr-2" />
                <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-white animate-pulse"></div>
              </div>
              <h1 className="text-lg sm:text-3xl font-bold text-white">AI Travel Guide</h1>
              <Sparkles className="h-4 w-4 sm:h-7 sm:w-7 text-yellow-400 ml-1.5 sm:ml-2" />
            </div>
            <p className="hidden sm:block text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mb-2">
              Your intelligent travel companion powered by AI. Get instant help with destinations, restaurants, local insights, and real-time travel assistance.
            </p>
            <div className="hidden sm:flex flex-wrap justify-center items-center gap-3 text-xs text-slate-400">
              <div className="flex items-center">
                <MapPin className="w-3.5 h-3.5 mr-1 text-blue-400" />
                <span>Location-Aware</span>
              </div>
              <div className="flex items-center">
                <Users className="w-3.5 h-3.5 mr-1 text-green-400" />
                <span>Multilingual</span>
              </div>
              <div className="flex items-center">
                <Clock className="w-3.5 h-3.5 mr-1 text-purple-400" />
                <span>24/7 Available</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation and AI Interface Container */}
      <div className="flex-1 flex flex-col max-w-7xl mx-auto px-2 sm:px-6 w-full pt-1 sm:pt-2">
        <div className="flex justify-center overflow-x-auto mb-0.5 sm:mb-1">
          <div className="bg-slate-900/60 rounded-lg p-0.5 border border-slate-700 flex-shrink-0">
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('guru')}
              className={`mr-0.5 text-xs py-1.5 ${activeTab === 'guru' ? 'bg-purple-600 hover:bg-purple-700' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}
            >
              <Bot className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">🌟 Companion</span>
              <span className="sm:hidden">🌟 Companion</span>
            </Button>
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('expert')}
              className={`text-xs py-1.5 ${activeTab === 'expert' ? 'bg-blue-600 hover:bg-blue-700' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}
            >
              <Zap className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">⚡ Planner</span>
              <span className="sm:hidden">⚡ Planner</span>
            </Button>
          </div>
        </div>
        
        {/* Quick Context Switcher - Hidden on mobile to save space */}
        <div className="hidden sm:flex justify-center mb-1">
          <div className="text-xs text-slate-400 text-center max-w-lg px-2">
            {activeTab === 'guru' ? (
              <span>🗣️ <strong>Real-time travel assistance</strong> - Ask about nearby restaurants, attractions, weather, translations, and local tips</span>
            ) : (
              <span>📋 <strong>Comprehensive trip planning</strong> - Create detailed itineraries, find flights, hotels, and plan your entire journey</span>
            )}
          </div>
        </div>

        {/* AI Interface - Optimized height for mobile */}
        <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 shadow-2xl overflow-hidden flex-1 mb-1 sm:mb-2">
          {activeTab === 'expert' && <AITravelExpert />}
          {activeTab === 'guru' && (
            <div className="h-full">
              <AITravelGuru 
                ref={aiGuruRef}
                navigateOnClose={false}
                forceOpen={true}
                embedded={true}
              />
            </div>
          )}
        </div>
      </div>

      {/* Features Footer - Hidden on mobile to maximize chat space */}
      <div className="hidden sm:block bg-slate-900/40 border-t border-slate-700/50 pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <Bot className="h-6 w-6 text-purple-400 mx-auto mb-1" />
              <h3 className="text-sm font-semibold text-white mb-1">AI-Powered</h3>
              <p className="text-xs text-slate-400">Smart recommendations</p>
            </div>
            <div>
              <MapPin className="h-6 w-6 text-blue-400 mx-auto mb-1" />
              <h3 className="text-sm font-semibold text-white mb-1">Location-Aware</h3>
              <p className="text-xs text-slate-400">Real-time local insights</p>
            </div>
            <div>
              <div className="h-6 w-6 mx-auto mb-1 flex items-center justify-center">
                <span className="text-lg">🗣️</span>
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Voice Ready</h3>
              <p className="text-xs text-slate-400">Speak naturally</p>
            </div>
            <div>
              <Clock className="h-6 w-6 text-green-400 mx-auto mb-1" />
              <h3 className="text-sm font-semibold text-white mb-1">24/7 Available</h3>
              <p className="text-xs text-slate-400">Always here to help</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}