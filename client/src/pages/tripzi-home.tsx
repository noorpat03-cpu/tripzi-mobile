import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TripziLogo } from "@/components/tripzi-logo";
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
  Menu,
  X,
  Plane
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import AITravelGuru from "@/components/ai-travel-guru";

export default function TripziHome() {
  const { isAuthenticated } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showPlane, setShowPlane] = useState(true);
  const [planeAnimationComplete, setPlaneAnimationComplete] = useState(false);
  const [showAIPrompt, setShowAIPrompt] = useState(false);
  const [showAIAssistant, setShowAIAssistant] = useState(false);

  const navLinks = [
    { href: "/purvice", label: "Home" },
    { href: "/ai-travel-agent", label: "AI Planner" },
    { href: "/destinations", label: "Explore" },
    { href: "/itinerary", label: "My Trips" },
    { href: "/pricing", label: "Pricing" },
  ];

  // Airplane animation lifecycle
  useEffect(() => {
    // Show plane after 2 seconds of page load
    const showTimer = setTimeout(() => {
      setShowPlane(true);
    }, 2000);

    // Complete animation after 8 seconds (circle duration)
    const completeTimer = setTimeout(() => {
      setPlaneAnimationComplete(true);
      setShowAIPrompt(true);
    }, 10000);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(completeTimer);
    };
  }, []);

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
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100">
        <div className="container mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            <Link href="/" data-testid="link-home-logo">
              <TripziLogo size="lg" />
            </Link>
            
            {/* Menu Button */}
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-gray-700 hover:text-blue-600 hover:bg-blue-50"
              data-testid="button-menu"
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>

          {/* Dropdown Menu */}
          {isMenuOpen && (
            <nav className="mt-4 pb-4 border-t border-gray-100 pt-4 animate-in slide-in-from-top-2">
              <div className="space-y-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <div className="px-4 py-3 rounded-lg text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer">
                      {link.label}
                    </div>
                  </Link>
                ))}
              </div>
            </nav>
          )}
        </div>
      </header>

      {/* Hero Section - AI-First */}
      <section className="relative overflow-hidden py-24 md:py-32 bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        {/* Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
          <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-cyan-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
        </div>

        <div className="container mx-auto px-6 relative">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              {/* Left: Content */}
              <div className="space-y-8">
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

                <p className="text-xl md:text-2xl text-gray-600 leading-relaxed">
                  Let AI do the heavy lifting. From instant trip generation to real-time travel assistance—Tripzi brings intelligence to every journey.
                </p>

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
                        <p className="text-gray-700">"Plan me a 5-day trip to Tokyo"</p>
                      </div>
                      <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-2xl p-4 space-y-3">
                        <p className="text-gray-900 font-semibold">✨ Creating your perfect Tokyo adventure...</p>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <div className="w-6 h-6 bg-blue-600 text-white rounded-lg flex items-center justify-center text-xs font-bold">1</div>
                            Sensoji Temple & Asakusa
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <div className="w-6 h-6 bg-blue-600 text-white rounded-lg flex items-center justify-center text-xs font-bold">2</div>
                            Shibuya & Harajuku Fashion
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <div className="w-6 h-6 bg-blue-600 text-white rounded-lg flex items-center justify-center text-xs font-bold">3</div>
                            TeamLab Borderless Museum
                          </div>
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

      {/* Animated Airplane */}
      {showPlane && !planeAnimationComplete && (
        <div 
          className="fixed z-40 pointer-events-none"
          style={{
            animation: 'fly-circle 8s linear forwards',
            top: '50%',
            left: '50%',
          }}
          data-testid="animated-plane"
        >
          <Plane className="w-12 h-12 text-blue-600" style={{ transform: 'rotate(-45deg)' }} />
        </div>
      )}

      {/* AI Assistant Prompt */}
      {showAIPrompt && !showAIAssistant && (
        <div className="fixed bottom-8 right-8 z-50 animate-in slide-in-from-bottom-4">
          <Card className="p-6 shadow-2xl border-2 border-blue-500 bg-white max-w-sm">
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="bg-gradient-to-r from-blue-600 to-cyan-500 p-3 rounded-full">
                  <MessageSquare className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-gray-900 mb-2">Hi there! 👋</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">
                    Have any questions about Tripzi or how our features work? I'm here to help!
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAIPrompt(false)}
                  className="text-gray-400 hover:text-gray-600"
                  data-testid="button-close-prompt"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    setShowAIAssistant(true);
                    setShowAIPrompt(false);
                  }}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white"
                  data-testid="button-open-assistant"
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Ask Me Anything
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowAIPrompt(false)}
                  data-testid="button-dismiss-prompt"
                >
                  Maybe Later
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* AI Assistant */}
      {showAIAssistant && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-4xl h-[80vh] bg-white rounded-xl shadow-2xl overflow-hidden">
            <AITravelGuru forceOpen={true} embedded={true} />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAIAssistant(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 z-10"
              data-testid="button-close-assistant"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>
      )}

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
                  href="/destinations"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-explore"
                >
                  Explore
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
