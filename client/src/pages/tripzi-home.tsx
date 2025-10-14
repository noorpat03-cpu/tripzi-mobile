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
  Calendar
} from "lucide-react";
import { useState, useEffect } from "react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { TripziHeader } from "@/components/tripzi-header";
import { TripziLogo } from "@/components/tripzi-logo";

// Import city images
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

  // Rotate images every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % cityImages.length);
    }, 60000); // 60 seconds

    return () => clearInterval(interval);
  }, [cityImages.length]);

  return (
    <div className="min-h-screen bg-white">
      {/* Structured Data for SEO */}
      <script 
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": "Tripzi",
            "applicationCategory": "TravelApplication",
            "operatingSystem": "Web, iOS, Android",
            "description": "AI-powered travel companion for planning trips, organizing bookings, and discovering destinations.",
            "url": "https://tripzi.app",
            "publisher": { "@type": "Organization", "name": "Tripzi", "url": "https://tripzi.app" }
          })
        }}
      />

      {/* Header */}
      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

      {/* Hero Section - AI-First */}
      <section className="relative overflow-hidden py-24 md:py-32 bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        {/* Rotating City Background Images */}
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
        
        {/* Light Gradient Overlay for readability */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-blue-50/30 to-white/50" style={{ zIndex: 1 }} />

        <div className="container mx-auto px-6 relative" style={{ zIndex: 10 }}>
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              {/* Left: Content */}
              <div className="space-y-8">
                {/* Personalized Welcome Message */}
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

                <div className="flex items-center gap-4">
                  <Badge className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white border-0 px-4 py-2 text-sm font-semibold">
                    <Sparkles className="w-4 h-4 mr-2" />
                    AI-Powered Travel App
                  </Badge>
                  <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                    <Button 
                      size="lg"
                      className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-semibold px-8 rounded-full shadow-lg hover:shadow-xl transition-all"
                      data-testid="button-get-started-badge"
                    >
                      Try Free
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>

                <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
                  <span className="block text-gray-900">Travel Planning</span>
                  <span className="block mt-2 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                    Powered by AI
                  </span>
                </h1>

                <p className="text-xl md:text-2xl font-semibold leading-relaxed text-gray-800">
                  The only travel platform that combines AI planning, real-time flight pricing, and instant booking—all in one place. No more switching between apps.
                </p>

                {/* Competitive Advantages */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">AI Planning</h3>
                      <p className="text-xs text-gray-600 mt-1">Instant itineraries with smart recommendations</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <DollarSign className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">Real Pricing</h3>
                      <p className="text-xs text-gray-600 mt-1">Live flight prices, not estimates</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-white/60 backdrop-blur rounded-xl">
                    <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Calendar className="w-5 h-5 text-orange-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">One Platform</h3>
                      <p className="text-xs text-gray-600 mt-1">Plan, book, and organize everything</p>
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
                      <Brain className="w-6 h-6 mr-2" />
                      Start with AI
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Right: Visual */}
              <div className="relative">
                <div className="relative bg-gradient-to-br from-blue-600 to-cyan-500 rounded-3xl p-1 shadow-2xl transform hover:scale-105 transition-transform duration-500">
                  <div className="bg-white rounded-3xl p-8 space-y-6">
                    {/* AI Chat Interface Mock */}
                    <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-full flex items-center justify-center">
                        <Bot className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">AI Travel Assistant</div>
                        <div className="text-sm text-green-500 flex items-center gap-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          Online
                        </div>
                      </div>
                    </div>

                    {/* Conversation */}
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
                      Ask AI Anything
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Features Section */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center space-y-4 mb-16">
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                AI That Understands Travel
              </h2>
              <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                Three powerful AI features that make Tripzi your smartest travel companion
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {/* AI Trip Generator */}
              <Card className="p-8 border-2 border-gray-100 hover:border-blue-200 transition-all hover:shadow-xl group">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-blue-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">AI Trip Generator</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Describe your dream trip and watch AI create a complete itinerary in seconds. Hotels, activities, restaurants—all personalized for you.
                    </p>
                  </div>
                </div>
              </Card>

              {/* AI Travel Assistant */}
              <Card className="p-8 border-2 border-gray-100 hover:border-cyan-200 transition-all hover:shadow-xl group">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-cyan-600 to-cyan-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Bot className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Real-Time AI Assistant</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Ask anything during your trip. Get instant restaurant recommendations, local tips, translations, and directions.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Auto-Organize Bookings */}
              <Card className="p-8 border-2 border-gray-100 hover:border-purple-200 transition-all hover:shadow-xl group">
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-purple-400 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                    <Mail className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Forward Emails</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Send us your booking confirmations and we'll automatically organize everything into a beautiful timeline. Any airline, any hotel.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto text-center space-y-8 text-white">
            <h2 className="text-5xl md:text-6xl font-bold">
              Start Your AI-Powered Journey
            </h2>
            <p className="text-2xl opacity-95 font-light">
              Join travelers using AI to plan smarter trips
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
                <Check className="w-5 h-5" />
                Web, iOS & Android
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Assistant - Always show when button is clicked */}
      <SupportAIAgent 
        forceOpen={showAIAssistant} 
        onClose={() => setShowAIAssistant(false)}
      />

      {/* Footer */}
      <footer className="border-t border-gray-100 bg-white">
        <div className="container mx-auto px-6 py-12">
          <div className="max-w-6xl mx-auto">
            {/* Simple, Clean Footer */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Logo */}
              <div className="flex items-center gap-2">
                <TripziLogo size="sm" />
              </div>

              {/* Navigation Links */}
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

              {/* Copyright */}
              <div className="text-gray-500 text-sm">
                © 2025 Tripzi
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
