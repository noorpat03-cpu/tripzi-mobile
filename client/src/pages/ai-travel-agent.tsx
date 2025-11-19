import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import type { City } from "@shared/schema";
import AITravelExpert from "@/components/ai-travel-expert-simple";
import AITravelGuru from "@/components/ai-travel-guru";
import { AutoAdSense } from "@/components/conditional-adsense";
import SEOHead from "@/components/seo-head";
import { TripziHeader } from "@/components/tripzi-header";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, Sparkles, Zap, MapPin, Clock, Users, MessageCircle, ArrowRight, Crown } from "lucide-react";

export default function AITravelAgent() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'expert' | 'guru'>('guru'); // Default to guru (companion)
  const [showAIAssistant, setShowAIAssistant] = useState(false);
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
    <div className="min-h-screen bg-white flex flex-col">
      <SEOHead />

      {/* Tripzi Header */}
      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

      {/* AI Assistant Widget */}
      {showAIAssistant && (
        <SupportAIAgent onClose={() => setShowAIAssistant(false)} />
      )}

      {/* Hero Section */}
      <div className="bg-gradient-to-br from-blue-500 via-cyan-400 to-blue-600 border-b border-blue-200">
        <div className="max-w-7xl mx-auto px-6 py-8 sm:py-12">
          <div className="text-center space-y-6">
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Badge className="bg-white/20 backdrop-blur-sm text-white border border-white/30 px-4 py-2 text-sm font-semibold">
                <Sparkles className="w-4 h-4 mr-2" />
                AI-Powered Travel Planning
              </Badge>
              <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 px-4 py-2 text-sm font-semibold" title="Free during beta testing. Premium features unlock at app store launch.">
                <Crown className="w-4 h-4 mr-2" />
                Premium
              </Badge>
            </div>

            <div className="flex items-center justify-center gap-3">
              <div className="relative">
                <Bot className="h-12 w-12 sm:h-16 sm:w-16 text-white" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white animate-pulse"></div>
              </div>
              <h1 className="text-4xl sm:text-6xl font-bold text-white">
                AI Travel Guide
              </h1>
            </div>

            <p className="text-lg sm:text-xl text-white/95 max-w-3xl mx-auto font-medium">
              Your intelligent travel companion powered by AI. Get instant help with destinations, restaurants, local insights, and complete trip planning.
            </p>

            <div className="flex flex-wrap justify-center items-center gap-6 text-sm text-white">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-white" />
                </div>
                <span className="font-medium">Location-Aware</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Users className="w-4 h-4 text-white" />
                </div>
                <span className="font-medium">Multilingual</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Clock className="w-4 h-4 text-white" />
                </div>
                <span className="font-medium">24/7 Available</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation and AI Interface Container */}
      <div className="flex-1 flex flex-col max-w-7xl mx-auto px-4 sm:px-6 w-full py-6 sm:py-8">
        {/* Tab Navigation */}
        <div className="flex justify-center mb-6">
          <div className="bg-white rounded-2xl p-1.5 border-2 border-blue-100 shadow-lg flex gap-2">
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('guru')}
              className={`px-6 py-3 text-sm font-semibold rounded-xl transition-all ${
                activeTab === 'guru' 
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md hover:shadow-lg' 
                  : 'text-gray-700 hover:text-blue-600 hover:bg-blue-50'
              }`}
              data-testid="tab-companion"
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              <span>AI Companion</span>
            </Button>
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('expert')}
              className={`px-6 py-3 text-sm font-semibold rounded-xl transition-all ${
                activeTab === 'expert' 
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md hover:shadow-lg' 
                  : 'text-gray-700 hover:text-blue-600 hover:bg-blue-50'
              }`}
              data-testid="tab-planner"
            >
              <Zap className="h-4 w-4 mr-2" />
              <span>Trip Planner</span>
            </Button>
          </div>
        </div>
        
        {/* Context Description */}
        <div className="text-center mb-6">
          <div className="inline-block bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-3 rounded-full border border-blue-100">
            <p className="text-sm text-gray-700 font-medium">
              {activeTab === 'guru' ? (
                <span>💬 <strong>Real-time travel assistance</strong> - Ask about nearby restaurants, attractions, weather, translations, and local tips</span>
              ) : (
                <span>📋 <strong>Comprehensive trip planning</strong> - Create detailed itineraries, find flights, hotels, and plan your entire journey</span>
              )}
            </p>
          </div>
        </div>

        {/* AI Interface */}
        <div className="bg-white rounded-3xl border-2 border-blue-100 shadow-2xl overflow-hidden flex-1">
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

        {/* Features Grid - Desktop Only */}
        <div className="hidden md:grid grid-cols-4 gap-6 mt-8">
          <div className="text-center p-6 bg-white rounded-2xl border-2 border-blue-200 hover:shadow-xl hover:border-blue-400 transition-all">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
              <Bot className="h-7 w-7 text-white" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 mb-1">AI-Powered</h3>
            <p className="text-xs text-gray-600">Smart recommendations</p>
          </div>
          <div className="text-center p-6 bg-white rounded-2xl border-2 border-cyan-200 hover:shadow-xl hover:border-cyan-400 transition-all">
            <div className="w-14 h-14 bg-gradient-to-br from-cyan-600 to-cyan-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
              <MapPin className="h-7 w-7 text-white" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 mb-1">Location-Aware</h3>
            <p className="text-xs text-gray-600">Real-time local insights</p>
          </div>
          <div className="text-center p-6 bg-white rounded-2xl border-2 border-green-200 hover:shadow-xl hover:border-green-400 transition-all">
            <div className="w-14 h-14 bg-gradient-to-br from-green-600 to-green-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
              <span className="text-3xl">🗣️</span>
            </div>
            <h3 className="text-sm font-bold text-gray-900 mb-1">Voice Ready</h3>
            <p className="text-xs text-gray-600">Speak naturally</p>
          </div>
          <div className="text-center p-6 bg-white rounded-2xl border-2 border-orange-200 hover:shadow-xl hover:border-orange-400 transition-all">
            <div className="w-14 h-14 bg-gradient-to-br from-orange-600 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
              <Clock className="h-7 w-7 text-white" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 mb-1">24/7 Available</h3>
            <p className="text-xs text-gray-600">Always here to help</p>
          </div>
        </div>
      </div>
    </div>
  );
}
