import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import AITravelGuru from "@/components/ai-travel-guru";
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
  const [activeTab, setActiveTab] = useState<'expert' | 'guru'>('expert');
  const aiGuruRef = useRef<any>(null);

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

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-900/30 to-green-900/30 border-b border-blue-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <div className="flex items-center justify-center mb-4">
              <Zap className="h-12 w-12 text-blue-400 mr-3" />
              <h1 className="text-4xl font-bold text-white">AI Travel Services</h1>
              <Sparkles className="h-8 w-8 text-yellow-400 ml-3" />
            </div>
            <p className="text-xl text-slate-300 max-w-3xl mx-auto">
              Choose your AI assistant: Travel Expert for comprehensive trip planning or Travel Companion for real-time assistance while you're traveling.
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex justify-center overflow-x-auto">
          <div className="bg-slate-900/50 rounded-lg p-1 border border-slate-700 flex-shrink-0">
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('expert')}
              className={`mr-1 text-xs sm:text-sm ${activeTab === 'expert' ? 'bg-blue-600 hover:bg-blue-700' : 'text-slate-300 hover:text-white'}`}
            >
              <Zap className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">AI Travel Expert (Planning)</span>
              <span className="sm:hidden">Planning</span>
            </Button>
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => handleTabSwitch('guru')}
              className={`text-xs sm:text-sm ${activeTab === 'guru' ? 'bg-green-600 hover:bg-green-700' : 'text-slate-300 hover:text-white'}`}
            >
              <Bot className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">AI Companion (While you're traveling)</span>
              <span className="sm:hidden">Companion</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Conditional AdSense - Only for non-subscribed users */}
      <AutoAdSense className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6 flex justify-center" />

      {/* AI Interface */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-slate-900/50 rounded-lg border border-slate-700/50 h-[calc(100vh-280px)] sm:h-[calc(100vh-350px)] min-h-[500px] sm:min-h-[600px]">
          {activeTab === 'expert' && <AITravelExpert />}
          {activeTab === 'guru' && <AITravelGuru ref={aiGuruRef} />}
        </div>
      </div>

      {/* Features Footer */}
      <div className="bg-slate-900/30 border-t border-slate-700/50 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div>
              <Bot className="h-8 w-8 text-green-400 mx-auto mb-2" />
              <h3 className="font-semibold text-white mb-1">AI-Powered</h3>
              <p className="text-sm text-slate-400">Smart recommendations using advanced AI</p>
            </div>
            <div>
              <Sparkles className="h-8 w-8 text-yellow-400 mx-auto mb-2" />
              <h3 className="font-semibold text-white mb-1">Personalized</h3>
              <p className="text-sm text-slate-400">Tailored to your travel preferences</p>
            </div>
            <div>
              <div className="h-8 w-8 mx-auto mb-2 flex items-center justify-center">
                <span className="text-2xl">🗺️</span>
              </div>
              <h3 className="font-semibold text-white mb-1">Location-Aware</h3>
              <p className="text-sm text-slate-400">Real-time local insights and tips</p>
            </div>
            <div>
              <div className="h-8 w-8 mx-auto mb-2 flex items-center justify-center">
                <span className="text-2xl">🌍</span>
              </div>
              <h3 className="font-semibold text-white mb-1">Global</h3>
              <p className="text-sm text-slate-400">Support for worldwide destinations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}