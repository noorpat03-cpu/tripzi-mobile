import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import AITravelGuru from "@/components/ai-travel-guru";
import AITravelExpert from "@/components/ai-travel-expert-simple";
import PurviceLogo from "@/components/purvice-logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "wouter";
import { Home, User, LogOut, Bot, Sparkles, Zap } from "lucide-react";

export default function AITravelAgent() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'expert' | 'guru'>('expert');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <PurviceLogo className="h-8 w-auto" />
              </Link>
              <div className="hidden sm:flex items-center space-x-2">
                <Zap className="h-5 w-5 text-blue-400" />
                <span className="text-lg font-semibold text-white">AI Travel Services</span>
                <Sparkles className="h-4 w-4 text-yellow-400" />
              </div>
            </div>

            <nav className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white">
                  <Home className="h-4 w-4 mr-2" />
                  Home
                </Button>
              </Link>
              <Link href="/itinerary">
                <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white">
                  Trips
                </Button>
              </Link>
              
              {isAuthenticated ? (
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-slate-300">
                    {user?.firstName || 'Traveler'}
                  </span>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user?.profileImageUrl || ''} />
                    <AvatarFallback className="bg-blue-600 text-white text-xs">
                      {user?.firstName?.[0] || user?.email?.[0] || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <a href="/api/logout">
                    <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white">
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </a>
                </div>
              ) : (
                <a href="/api/login">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                    <User className="h-4 w-4 mr-2" />
                    Sign In
                  </Button>
                </a>
              )}
            </nav>
          </div>
        </div>
      </header>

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
              Choose your AI assistant: Travel Expert for comprehensive trip planning or Travel Guru for real-time travel assistance.
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex justify-center">
          <div className="bg-slate-900/50 rounded-lg p-1 border border-slate-700">
            <Button
              variant={activeTab === 'expert' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('expert')}
              className={`mr-1 ${activeTab === 'expert' ? 'bg-blue-600 hover:bg-blue-700' : 'text-slate-300 hover:text-white'}`}
            >
              <Zap className="h-4 w-4 mr-2" />
              AI Travel Expert
            </Button>
            <Button
              variant={activeTab === 'guru' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('guru')}
              className={activeTab === 'guru' ? 'bg-green-600 hover:bg-green-700' : 'text-slate-300 hover:text-white'}
            >
              <Bot className="h-4 w-4 mr-2" />
              AI Travel Guru
            </Button>
          </div>
        </div>
      </div>

      {/* AI Interface */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-slate-900/50 rounded-lg border border-slate-700/50 h-[calc(100vh-350px)] min-h-[600px]">
          {activeTab === 'expert' ? <AITravelExpert /> : <AITravelGuru />}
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