import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { 
  Mail, 
  Sparkles,
  ArrowRight,
  Check,
  Bot,
  Zap,
  MessageSquare,
  Brain,
  DollarSign,
  Calendar,
  Plane,
  Bell,
  Users,
  Clock,
  Shield,
  X,
  Crown,
  MapPin,
  Receipt
} from "lucide-react";
import { useState, useEffect } from "react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { TripziHeader } from "@/components/tripzi-header";
import { TripziLogo } from "@/components/tripzi-logo";
import { 
  RachelAIIllustration, 
  LocationSharingIllustration, 
  ExpenseTrackingIllustration, 
  ItineraryTimelineIllustration, 
  EmailForwardingIllustration,
  TravelStatsIllustration
} from "@/components/illustrations";

import tokyoImg from "@assets/stock_images/tokyo_skyline_with_m_f2841023.jpg";
import londonImg from "@assets/stock_images/london_big_ben_tower_e9e90b8f.jpg";
import barcelonaImg from "@assets/stock_images/barcelona_sagrada_fa_9ca83826.jpg";
import lisbonImg from "@assets/stock_images/lisbon_yellow_tram_c_50e071f8.jpg";
import egyptImg from "@assets/stock_images/egypt_pyramids_of_gi_349c71a5.jpg";
import parisImg from "@assets/stock_images/paris_eiffel_tower_f_d875e44e.jpg";

export default function TripziHome() {
  const { user, isAuthenticated } = useAuth();
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const cityImages = [
    { 
      src: tokyoImg, 
      name: "Tokyo",
      prompt: "Travel Tokyo for 5 days",
      response: "✨ Creating your perfect Tokyo adventure...",
      attractions: [
        "Sensoji Temple & Asakusa",
        "Shibuya & Harajuku Fashion",
        "TeamLab Borderless Museum"
      ]
    },
    { 
      src: londonImg, 
      name: "London",
      prompt: "3-day trip to London",
      response: "✨ Planning your 3-day London escape...",
      attractions: [
        "Tower of London & Crown Jewels",
        "British Museum & Covent Garden",
        "Westminster Abbey & Big Ben"
      ]
    },
    { 
      src: barcelonaImg, 
      name: "Barcelona",
      prompt: "Best hiking spots near Barcelona",
      response: "✨ Finding top hiking trails...",
      attractions: [
        "Montserrat Mountain Trail",
        "Tibidabo Natural Park",
        "Collserola Park Routes"
      ]
    },
    { 
      src: lisbonImg, 
      name: "Lisbon",
      prompt: "Weekend getaway in Lisbon",
      response: "✨ Crafting your weekend itinerary...",
      attractions: [
        "Belém Tower & Jerónimos",
        "Alfama & Tram 28 Ride",
        "Time Out Market Food Tour"
      ]
    },
    { 
      src: egyptImg, 
      name: "Egypt",
      prompt: "Family trip to Egypt with kids",
      response: "✨ Planning family-friendly activities...",
      attractions: [
        "Pyramids of Giza Adventure",
        "Egyptian Museum Tour",
        "Camel Ride Experience"
      ]
    },
    { 
      src: parisImg, 
      name: "Paris",
      prompt: "Best restaurants in Paris",
      response: "✨ Finding top dining experiences...",
      attractions: [
        "Le Jules Verne (Eiffel Tower)",
        "L'Ambroisie (Michelin 3-star)",
        "Septime (Modern French)"
      ]
    },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % cityImages.length);
    }, 60000);

    return () => clearInterval(interval);
  }, [cityImages.length]);

  return (
    <div className="min-h-screen bg-white">
      <script 
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": "Tripzi",
            "applicationCategory": "TravelApplication",
            "operatingSystem": "Web, iOS, Android",
            "description": "AI-powered travel platform with real-time flight monitoring, instant booking, and intelligent trip planning. Monitor flights every 15 seconds with proactive gate change and delay alerts.",
            "url": "https://tripzi.app",
            "publisher": { "@type": "Organization", "name": "Tripzi", "url": "https://tripzi.app" }
          })
        }}
      />

      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 md:py-32 bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        {cityImages.map((image, index) => (
          <div
            key={image.name}
            className="absolute inset-0 transition-opacity duration-1000"
            style={{
              backgroundImage: `url(${image.src})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: index === currentImageIndex ? 0.5 : 0,
              zIndex: 0,
            }}
          />
        ))}
        
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-blue-50/30 to-white/50" style={{ zIndex: 1 }} />

        <div className="container mx-auto px-6 relative" style={{ zIndex: 10 }}>
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <div className="space-y-8">
                {isAuthenticated && user && (
                  <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                    <p className="text-lg md:text-xl text-gray-600 font-medium">
                      Welcome back, <span className="text-blue-600 font-semibold">{user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Traveler'}</span>! 👋
                    </p>
                    <p className="text-sm md:text-base text-gray-500 mt-1">
                      Ready for your next adventure?
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <Badge className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white border-0 px-3 py-1.5 text-xs sm:text-sm font-semibold">
                    <Plane className="w-3 h-3 sm:w-4 sm:h-4 mr-1.5" />
                    Mobile-First
                  </Badge>
                  <Badge className="bg-gradient-to-r from-purple-600 to-purple-500 text-white border-0 px-3 py-1.5 text-xs sm:text-sm font-semibold">
                    <Clock className="w-3 h-3 sm:w-4 sm:h-4 mr-1.5" />
                    Works Offline
                  </Badge>
                  <Badge className="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white border-0 px-3 py-1.5 text-xs sm:text-sm font-semibold">
                    <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 mr-1.5" />
                    Complete Lifecycle
                  </Badge>
                </div>

                <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-tight">
                  <span className="block text-gray-900">Your AI Travel Companion—</span>
                  <span className="block mt-2 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                    Before, During, and After Every Journey
                  </span>
                </h1>

                <p className="text-base md:text-lg text-gray-600 font-normal mt-6">
                  Other AI tools plan your trip. <span className="text-blue-600 font-semibold">Tripzi lives it with you.</span>
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Bell className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">Live Alerts</h3>
                      <p className="text-xs text-gray-600 mt-1">Gate changes, delays, boarding notifications</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Mail className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">Email Magic</h3>
                      <p className="text-xs text-gray-600 mt-1">Forward to trips@tripzi.app</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">Collaborate</h3>
                      <p className="text-xs text-gray-600 mt-1">Share trips with family & friends</p>
                    </div>
                  </div>
                </div>

                <div className="pt-4">
                  <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                    <Button 
                      size="lg" 
                      className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white text-lg px-10 py-7 rounded-full shadow-xl hover:shadow-2xl transition-all transform hover:scale-105"
                      data-testid="button-start-free"
                    >
                      <Zap className="w-6 h-6 mr-2" />
                      Start Free Today
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="relative">
                <div className="relative bg-gradient-to-br from-blue-600 to-cyan-500 rounded-3xl p-1 shadow-2xl transform hover:scale-105 transition-transform duration-500">
                  <div className="bg-white rounded-3xl p-8 space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-full flex items-center justify-center">
                        <Bot className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">Rachel AI</div>
                        <div className="text-sm text-green-500 flex items-center gap-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          Online
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="bg-gray-50 rounded-2xl p-4">
                        <p className="text-gray-700">"{cityImages[currentImageIndex].prompt}"</p>
                      </div>
                      <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-2xl p-4 space-y-3">
                        <p className="text-gray-900 font-semibold">{cityImages[currentImageIndex].response}</p>
                        <div className="space-y-2">
                          {cityImages[currentImageIndex].attractions.map((attraction, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-sm text-gray-700">
                              <div className="w-6 h-6 bg-blue-600 text-white rounded-lg flex items-center justify-center text-xs font-bold">{idx + 1}</div>
                              {attraction}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <Button className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-xl">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Ask Rachel Anything
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid - 6 Cards */}
      <section className="py-24 bg-gray-50">
        <div className="container mx-auto px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center space-y-4 mb-16">
              <Badge className="bg-blue-100 text-blue-700 border-0 px-4 py-2">
                Complete Travel Solution
              </Badge>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                Everything You Need, One Platform
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                From planning to landing, Tripzi monitors, organizes, and optimizes every step of your journey
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Real-Time Flight Monitoring */}
              <Card className="p-8 border-2 border-blue-100 hover:border-blue-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-blue-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Plane className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-red-100 text-red-700 border-0 mb-3 text-xs">
                      15-Second Polling
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Flight Monitoring</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Industry-leading 15-second flight tracking. Get instant alerts for gate changes, delays, and boarding—never miss a thing.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Proactive Alerts */}
              <Card className="p-8 border-2 border-red-100 hover:border-red-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-red-600 to-red-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Bell className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-blue-100 text-blue-700 border-0 mb-3 text-xs">
                      Smart Notifications
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Proactive Alerts</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Push notifications for gate changes, delays, and boarding. We monitor 90 mins before departure and 60 mins before landing.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Email Magic */}
              <Card className="p-8 border-2 border-purple-100 hover:border-purple-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-purple-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Mail className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-purple-100 text-purple-700 border-0 mb-3 text-xs">
                      trips@tripzi.app
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Email Magic</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Forward any booking confirmation to trips@tripzi.app and watch AI automatically organize flights, hotels, and activities.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Rachel AI Companion */}
              <Card className="p-8 border-2 border-cyan-100 hover:border-cyan-300 transition-all hover:shadow-xl group bg-white relative">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-cyan-600 to-cyan-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Bot className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <Badge className="bg-cyan-100 text-cyan-700 border-0 text-xs">
                        Personalized AI
                      </Badge>
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-xs" title="Free during beta testing. Premium features unlock at app store launch.">
                        <Crown className="w-3 h-3 mr-1" /> Premium
                      </Badge>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Rachel AI Companion</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Your personal AI travel assistant with voice capability and journey context. Get recommendations, translations, visa info, and local tips instantly.
                    </p>
                  </div>
                </div>
              </Card>

              {/* AI Trip Planning */}
              <Card className="p-8 border-2 border-emerald-100 hover:border-emerald-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-emerald-100 text-emerald-700 border-0 mb-3 text-xs">
                      Smart Planning
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">AI Trip Planning</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Describe your dream trip and AI creates complete itineraries in seconds—flights, hotels, activities, restaurants, all personalized.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Journey Sharing */}
              <Card className="p-8 border-2 border-orange-100 hover:border-orange-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-orange-600 to-orange-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Users className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <Badge className="bg-orange-100 text-orange-700 border-0 mb-3 text-xs">
                      Collaborate
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Journey Sharing</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Share trips with family and friends. Three modes: collaborative editing, view-only, or fork your own copy. Perfect for group travel.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Premium Features Showcase - Unified Grid */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center space-y-4 mb-16">
              <Badge className="bg-gradient-to-r from-purple-600 to-blue-600 text-white border-0 px-4 py-2">
                <Sparkles className="w-4 h-4 mr-2 inline" />
                Premium Features
              </Badge>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                Beyond the Basics
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Features that set Tripzi apart from every other travel platform
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Location Sharing Card */}
              <Card className="p-8 border-2 border-blue-100 hover:border-blue-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-2xl p-6 transform group-hover:scale-105 transition-transform">
                    <LocationSharingIllustration className="w-full" />
                  </div>
                  <div>
                    <Badge className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white border-0 mb-3 text-xs">
                      <MapPin className="w-3 h-3 mr-1 inline" />
                      Real-Time GPS
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Location Sharing</h3>
                    <p className="text-gray-600 leading-relaxed mb-4">
                      Track group members on an interactive map, discover nearby POI, and coordinate meetups with live GPS.
                    </p>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Live GPS tracking for all participants</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Nearby POI discovery with filters</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Route navigation and ETA sharing</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Expense Tracking Card */}
              <Card className="p-8 border-2 border-amber-100 hover:border-amber-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-6 transform group-hover:scale-105 transition-transform">
                    <ExpenseTrackingIllustration className="w-full" />
                  </div>
                  <div>
                    <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 mb-3 text-xs">
                      <Receipt className="w-3 h-3 mr-1 inline" />
                      AI-Powered
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Expense Tracking</h3>
                    <p className="text-gray-600 leading-relaxed mb-4">
                      Upload receipts and let AI extract amounts, categories, and dates. Get comprehensive multi-currency reports.
                    </p>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>AI receipt parsing from photos & PDFs</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Auto-import from booking emails</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Visual reports and analytics</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Itinerary Timeline Card */}
              <Card className="p-8 border-2 border-emerald-100 hover:border-emerald-300 transition-all hover:shadow-xl group bg-white">
                <div className="space-y-6">
                  <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl p-6 transform group-hover:scale-105 transition-transform">
                    <ItineraryTimelineIllustration className="w-full" />
                  </div>
                  <div>
                    <Badge className="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white border-0 mb-3 text-xs">
                      <Calendar className="w-3 h-3 mr-1 inline" />
                      Smart Organization
                    </Badge>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Itinerary Timeline</h3>
                    <p className="text-gray-600 leading-relaxed mb-4">
                      Auto-organize flights, hotels, and activities into a chronological timeline. AI detects trip flows automatically.
                    </p>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Automatic trip detection from emails</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Smart journey merging & organization</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span>Offline access to all trip details</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Unified Comparison Section - ONE Master Table */}
      <section className="py-24 bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="container mx-auto px-6">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="text-center space-y-4 mb-12">
              <Badge className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white border-0 px-4 py-2">
                <Zap className="w-4 h-4 mr-2 inline" />
                Side-by-Side Comparison
              </Badge>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                Tripzi vs. Everyone Else
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                AI planning, live monitoring, and collaboration united in one platform—no more stitching five apps together
              </p>
            </div>

            {/* Master Comparison Table */}
            <div className="overflow-x-auto bg-white rounded-2xl shadow-2xl mb-12">
              <table className="w-full" data-testid="table-master-comparison">
                <thead>
                  <tr className="border-b-2 border-gray-300">
                    <th className="text-left py-4 px-4 text-gray-700 font-semibold sticky left-0 bg-white z-10">Feature</th>
                    <th className="text-center py-4 px-3 bg-gradient-to-br from-blue-50 to-cyan-50">
                      <div className="flex flex-col items-center">
                        <TripziLogo size="sm" />
                        <span className="text-xs font-bold text-blue-600 mt-1">Tripzi</span>
                      </div>
                    </th>
                    <th className="text-center py-4 px-3 text-gray-500 text-xs">TripIt</th>
                    <th className="text-center py-4 px-3 text-gray-500 text-xs">Kayak</th>
                    <th className="text-center py-4 px-3 text-gray-500 text-xs">Google<br/>Flights</th>
                    <th className="text-center py-4 px-3 text-gray-500 text-xs">ChatGPT<br/>/Gemini</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Flight Monitoring */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-flight-monitoring">15-sec Flight Tracking</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-flight" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-gray-400">Standard</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* AI Trip Planning */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-ai-planning">AI Trip Planning & Voice</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-ai" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-orange-600">Text only</span>
                    </td>
                  </tr>
                  {/* Email Auto-Import */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-email-import">Email Auto-Import</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-email" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <Check className="w-5 h-5 text-green-600 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Location Sharing */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-location">Location Sharing & GPS</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-location" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Expense Tracking */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-expense">Expense Tracking</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-expense" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Works Offline */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-offline">Works Offline (PWA)</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-offline" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Proactive Alerts */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-proactive">Proactive Alerts & Briefings</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-proactive" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-gray-400">Basic</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Travel Memory */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-memory">Travel Memory & Context</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <Check className="w-5 h-5 text-green-600 mx-auto" data-testid="icon-check-tripzi-memory" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-red-600">Forgets</span>
                    </td>
                  </tr>
                  {/* Trip Sharing */}
                  <tr className="border-b border-gray-100 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-sharing">Trip Sharing</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <span className="text-xs font-semibold text-green-600">3 modes</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-gray-400">Basic</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                    <td className="text-center py-3 px-3">
                      <X className="w-5 h-5 text-gray-300 mx-auto" />
                    </td>
                  </tr>
                  {/* Price */}
                  <tr className="border-b-2 border-gray-200 hover:bg-blue-50/20">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white" data-testid="text-feature-price">Price</td>
                    <td className="text-center py-3 px-3 bg-blue-50">
                      <div className="flex flex-col items-center">
                        <span className="font-bold text-green-600 text-sm">Free</span>
                        <span className="text-xs text-gray-500">$14.99/mo</span>
                      </div>
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs text-gray-600">$49/yr</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs font-semibold text-green-600">Free</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs font-semibold text-green-600">Free</span>
                    </td>
                    <td className="text-center py-3 px-3">
                      <span className="text-xs font-semibold text-green-600">Free</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Rachel AI Callout - Compact */}
            <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl p-6 shadow-xl text-center">
              <div className="flex items-center justify-center gap-2 mb-3">
                <Bot className="w-7 h-7 text-white" />
                <h3 className="text-2xl font-bold text-white">
                  Rachel AI: Specialized for Travel
                </h3>
              </div>
              <p className="text-white/90 text-base max-w-2xl mx-auto mb-4">
                <span className="font-semibold">Unlike generic AI,</span> Rachel auto-parses your booking emails, tracks flights in real-time, knows your GPS location, sends proactive briefings, and remembers your passports & preferences—fully integrated automation, not just Q&A.
              </p>
              <Link href="/auth">
                <Button 
                  size="lg" 
                  className="bg-white text-blue-600 hover:bg-gray-100 px-8 py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 rounded-full"
                  data-testid="button-start-comparison-cta"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  Start Free Today
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>


      {/* Email Feature Highlight */}
      <section className="py-24 bg-gradient-to-br from-purple-50 to-pink-50">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="grid md:grid-cols-2 gap-0">
                <div className="p-12 flex flex-col justify-center">
                  <Badge className="bg-purple-100 text-purple-700 border-0 w-fit mb-4">
                    Magic Email Address
                  </Badge>
                  <h2 className="text-4xl font-bold text-gray-900 mb-6">
                    Just Forward Your Bookings
                  </h2>
                  <p className="text-lg text-gray-600 mb-6 leading-relaxed">
                    No app downloads. No copy-pasting. Just forward any booking confirmation to <span className="font-mono bg-purple-100 text-purple-700 px-2 py-1 rounded">trips@tripzi.app</span> and watch the magic happen.
                  </p>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-green-600" />
                      <span className="text-gray-700">Works with any airline</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-green-600" />
                      <span className="text-gray-700">Auto-organizes by date</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-green-600" />
                      <span className="text-gray-700">Instant flight monitoring</span>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 p-12 flex items-center justify-center">
                  <EmailForwardingIllustration className="w-full max-w-md" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto text-center space-y-8 text-white">
            <h2 className="text-5xl md:text-6xl font-bold">
              Start Traveling Smarter Today
            </h2>
            <p className="text-2xl opacity-95 font-light">
              Join thousands using AI and real-time monitoring for stress-free travel
            </p>
            <div className="pt-6">
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  className="bg-white text-blue-600 hover:bg-blue-50 text-xl px-12 py-8 rounded-full shadow-2xl transform hover:scale-105 transition-all"
                  data-testid="button-get-started-cta"
                >
                  <Zap className="w-6 h-6 mr-2" />
                  Get Started Free
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-8 pt-6 text-sm opacity-90">
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5" />
                No Credit Card Required
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Free Flight Monitoring
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Setup in 30 Seconds
              </div>
            </div>
          </div>
        </div>
      </section>

      <SupportAIAgent 
        forceOpen={showAIAssistant} 
        onClose={() => setShowAIAssistant(false)}
      />

      <footer className="border-t border-gray-100 bg-white">
        <div className="container mx-auto px-6 py-12">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-2">
                <TripziLogo size="sm" />
              </div>

              <nav className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
                <Link 
                  href="/purvice"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-home"
                >
                  Home
                </Link>
                <Link 
                  href="/ai-travel-agent"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-ai-planner"
                >
                  AI Planner
                </Link>
                <Link 
                  href="/add-trip"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-add-trip"
                >
                  Add Trip
                </Link>
                <Link 
                  href="/itinerary"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-trips"
                >
                  My Trips
                </Link>
                <Link 
                  href="/pricing"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-pricing"
                >
                  Pricing
                </Link>
              </nav>

              <div className="text-gray-500 text-sm text-center md:text-right">
                <div>© 2025 Tripzi</div>
                <div className="text-xs text-gray-400" data-testid="text-landing-version">v1.0.0</div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
