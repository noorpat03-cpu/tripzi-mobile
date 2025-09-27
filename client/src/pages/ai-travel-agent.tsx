import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import type { City } from "@shared/schema";
import UnifiedAIInterface from "@/components/unified-ai-interface";
import AITravelExpert from "@/components/ai-travel-expert-simple";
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <SEOHead />

      {/* Hero Section - Mobile-First AI Guide */}
      <div className="bg-gradient-to-r from-blue-900/40 to-purple-900/40 border-b border-blue-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="text-center">
            <div className="flex items-center justify-center mb-4">
              <div className="relative">
                <Bot className="h-10 w-10 sm:h-12 sm:w-12 text-purple-400 mr-3" />
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold text-white">AI Travel Guide</h1>
              <Sparkles className="h-6 w-6 sm:h-8 sm:w-8 text-yellow-400 ml-3" />
            </div>
            <div className="mb-6">
              <p className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto mb-4">
                Your intelligent travel companion powered by AI. Get instant help with destinations, restaurants, local insights, and real-time travel assistance.
              </p>
              <div className="flex flex-wrap justify-center items-center gap-4 text-sm text-slate-400">
                <div className="flex items-center">
                  <MapPin className="w-4 h-4 mr-1 text-blue-400" />
                  <span>Location-Aware</span>
                </div>
                <div className="flex items-center">
                  <Users className="w-4 h-4 mr-1 text-green-400" />
                  <span>Multilingual</span>
                </div>
                <div className="flex items-center">
                  <Clock className="w-4 h-4 mr-1 text-purple-400" />
                  <span>24/7 Available</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation - Elevated AI Companion */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex justify-center overflow-x-auto">
          <div className="bg-slate-900/60 rounded-xl p-1 border border-slate-700 flex-shrink-0 shadow-lg">
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('guru')}
              className={`mr-1 text-xs sm:text-sm ${activeTab === 'guru' ? 'bg-purple-600 hover:bg-purple-700 shadow-md' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}
            >
              <Bot className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">🌟 AI Travel Companion</span>
              <span className="sm:hidden">🌟 Companion</span>
            </Button>
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('expert')}
              className={`text-xs sm:text-sm ${activeTab === 'expert' ? 'bg-blue-600 hover:bg-blue-700' : 'text-slate-300 hover:text-white hover:bg-slate-800'}`}
            >
              <Zap className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">AI Trip Planner</span>
              <span className="sm:hidden">Planner</span>
            </Button>
          </div>
        </div>
        
        {/* Quick Context Switcher */}
        <div className="flex justify-center mt-3">
          <div className="text-xs text-slate-400 text-center max-w-lg">
            {activeTab === 'guru' ? (
              <span>🗣️ <strong>Real-time travel assistance</strong> - Ask about nearby restaurants, attractions, weather, translations, and local tips</span>
            ) : (
              <span>📋 <strong>Comprehensive trip planning</strong> - Create detailed itineraries, find flights, hotels, and plan your entire journey</span>
            )}
          </div>
        </div>
      </div>

      {/* Conditional AdSense - Only for non-subscribed users */}
      <AutoAdSense className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6 flex justify-center" />

      {/* AI Interface - Full Screen Experience */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
        <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 shadow-2xl overflow-hidden h-[calc(100vh-240px)] sm:h-[calc(100vh-280px)] min-h-[400px] sm:min-h-[500px]">
          {activeTab === 'expert' && <AITravelExpert />}
          {activeTab === 'guru' && (
            <div className="h-full flex items-center justify-center text-white">
              {/* HIDDEN: Direct companion interface - testing toggle version */}
              {/* <UnifiedAIInterface
                isOpen={true}
                onClose={() => {}}
                onToggle={() => {}}
                selectedCity={selectedCity}
                initialMode="companion"
              /> */}
              <p className="text-slate-400 text-center">
                Direct companion interface hidden.<br/>
                Use the floating AI button (🧭) to test the toggle version.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Features Footer - Compact */}
      <div className="bg-slate-900/40 border-t border-slate-700/50">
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