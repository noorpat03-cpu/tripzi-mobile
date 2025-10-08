import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TripziLogo } from "@/components/tripzi-logo";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { 
  Plane, 
  Mail, 
  MapPin, 
  Calendar, 
  Sparkles,
  ArrowRight,
  Globe,
  Smartphone,
  Zap,
  Heart,
  MessageSquare,
  Map
} from "lucide-react";

export default function TripziHome() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: Mail,
      title: "Forward Emails",
      description: "Send us your booking confirmations and we'll organize everything instantly.",
      color: "from-blue-500 to-cyan-400"
    },
    {
      icon: Calendar,
      title: "See Your Trip",
      description: "All your flights, hotels, and plans in one beautiful timeline.",
      color: "from-purple-500 to-pink-400"
    },
    {
      icon: MapPin,
      title: "Find Places",
      description: "Discover restaurants, attractions, and hidden gems wherever you go.",
      color: "from-orange-500 to-red-400"
    },
    {
      icon: MessageSquare,
      title: "Ask Anything",
      description: "Chat with your AI travel assistant for instant answers and tips.",
      color: "from-green-500 to-emerald-400"
    },
    {
      icon: Map,
      title: "Smart Planning",
      description: "Create perfect itineraries with AI that knows your style.",
      color: "from-indigo-500 to-blue-400"
    },
    {
      icon: Sparkles,
      title: "Travel Easy",
      description: "Everything you need in your pocket—web, iOS, and Android.",
      color: "from-pink-500 to-rose-400"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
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
            "description": "Smart travel companion for planning trips, organizing bookings, and discovering destinations.",
            "url": "https://tripzi.app",
            "publisher": { "@type": "Organization", "name": "Tripzi", "url": "https://tripzi.app" }
          })
        }}
      />

      {/* Animated Background Orbs - Very Visible */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-48 -left-48 w-[600px] h-[600px] bg-gradient-to-br from-cyan-400 to-blue-500 rounded-full filter blur-3xl opacity-40 animate-float"></div>
        <div className="absolute top-1/4 -right-48 w-[700px] h-[700px] bg-gradient-to-br from-purple-500 to-pink-500 rounded-full filter blur-3xl opacity-40 animate-float-delayed"></div>
        <div className="absolute -bottom-48 left-1/3 w-[650px] h-[650px] bg-gradient-to-br from-blue-500 to-cyan-400 rounded-full filter blur-3xl opacity-40 animate-float-slow"></div>
      </div>

      {/* Header */}
      <header className="relative z-10">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between">
            <Link href="/" data-testid="link-home-logo">
              <div className="transform hover:scale-105 transition-transform">
                <TripziLogo size="lg" />
              </div>
            </Link>
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg"
                className="bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-500 hover:to-blue-600 text-white font-semibold px-8 py-6 text-lg shadow-2xl shadow-blue-500/50 hover:shadow-blue-500/70 transform hover:scale-105 transition-all"
                data-testid="button-get-started-header"
              >
                Start Free
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 container mx-auto px-4 pt-20 pb-32">
        <div className="max-w-6xl mx-auto text-center space-y-12">
          <div className="space-y-6">
            <div className="inline-block px-6 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full mb-6 animate-bounce-slow">
              <span className="text-white font-semibold flex items-center gap-2">
                <Sparkles className="w-5 h-5 animate-spin-slow" />
                Now Available Everywhere
              </span>
            </div>
            
            <h1 className="text-6xl sm:text-7xl lg:text-8xl font-bold">
              <span className="block text-white transform transition-all duration-700 hover:scale-105">
                Travel Planning
              </span>
              <span className="block mt-4 bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 bg-clip-text text-transparent animate-gradient-x transform transition-all duration-700 hover:scale-105">
                Made Beautiful
              </span>
            </h1>
            
            <p className="text-2xl sm:text-3xl text-blue-100 max-w-4xl mx-auto leading-relaxed transform transition-all duration-500 hover:scale-105">
              Forward your booking emails. Get a stunning trip timeline. That's it.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center pt-8 animate-slide-up">
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-500 hover:to-blue-600 text-white text-xl px-12 py-8 shadow-2xl shadow-cyan-500/50 hover:shadow-cyan-500/70 transform hover:scale-110 transition-all"
                data-testid="button-start-free"
              >
                <Plane className="w-6 h-6 mr-3" />
                Try It Free
              </Button>
            </Link>
          </div>

          {/* Platform Badges */}
          <div className="flex flex-wrap justify-center gap-6 pt-12 animate-fade-in-delayed">
            <div className="flex items-center gap-2 text-blue-200 bg-white/10 backdrop-blur-sm px-6 py-3 rounded-full">
              <Globe className="w-5 h-5 text-cyan-400" />
              <span className="font-medium">Web</span>
            </div>
            <div className="flex items-center gap-2 text-blue-200 bg-white/10 backdrop-blur-sm px-6 py-3 rounded-full">
              <Smartphone className="w-5 h-5 text-cyan-400" />
              <span className="font-medium">iOS</span>
            </div>
            <div className="flex items-center gap-2 text-blue-200 bg-white/10 backdrop-blur-sm px-6 py-3 rounded-full">
              <Smartphone className="w-5 h-5 text-cyan-400" />
              <span className="font-medium">Android</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center space-y-6 mb-20">
              <h2 className="text-5xl sm:text-6xl font-bold text-white">
                Everything You Need
              </h2>
              <p className="text-2xl text-blue-200 max-w-3xl mx-auto">
                Simple tools that make travel planning effortless
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <Card 
                  key={index}
                  className="group relative overflow-hidden bg-white/5 backdrop-blur-md border-white/10 hover:bg-white/10 transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-cyan-500/30"
                  data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                  style={{
                    animationDelay: `${index * 100}ms`
                  }}
                >
                  <CardContent className="p-8 space-y-6">
                    <div className={`p-5 rounded-2xl bg-gradient-to-br ${feature.color} w-fit transform group-hover:scale-110 transition-transform`}>
                      <feature.icon className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-3xl font-bold text-white">
                      {feature.title}
                    </h3>
                    <p className="text-lg text-blue-200 leading-relaxed">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto relative overflow-hidden rounded-3xl">
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-600"></div>
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjEiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-30"></div>
            
            <div className="relative px-8 py-20 md:px-16 md:py-28 text-center space-y-10 text-white">
              <h2 className="text-5xl sm:text-6xl font-bold">
                Ready to Travel Smarter?
              </h2>
              <p className="text-2xl opacity-95 max-w-3xl mx-auto leading-relaxed">
                Join travelers who've simplified their trips with Tripzi
              </p>
              <div className="pt-6">
                <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                  <Button 
                    size="lg" 
                    className="bg-white text-blue-600 hover:bg-blue-50 text-xl px-12 py-8 shadow-2xl transform hover:scale-110 transition-all"
                    data-testid="button-get-started-cta"
                  >
                    <Zap className="w-6 h-6 mr-3" />
                    Start Planning Now
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
              <div className="space-y-6">
                <TripziLogo size="md" />
                <p className="text-blue-200 text-lg leading-relaxed">
                  Your smart travel companion for effortless trip planning.
                </p>
                <div className="flex items-center gap-3">
                  <Heart className="w-5 h-5 text-pink-400 fill-pink-400 animate-pulse" />
                  <span className="text-blue-200">Made for travelers</span>
                </div>
              </div>
              
              <div>
                <h4 className="font-bold text-white text-xl mb-6">Features</h4>
                <ul className="space-y-4">
                  <li>
                    <Link 
                      href="/ai-travel-agent"
                      className="text-blue-200 hover:text-cyan-400 transition-colors text-lg"
                      data-testid="link-footer-ai-planner"
                    >
                      AI Trip Planner
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/explore"
                      className="text-blue-200 hover:text-cyan-400 transition-colors text-lg"
                      data-testid="link-footer-explore"
                    >
                      Explore Destinations
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/pricing"
                      className="text-blue-200 hover:text-cyan-400 transition-colors text-lg"
                      data-testid="link-footer-pricing"
                    >
                      Pricing
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-white text-xl mb-6">Legal</h4>
                <ul className="space-y-4">
                  <li>
                    <Link 
                      href="/privacy-policy"
                      className="text-blue-200 hover:text-cyan-400 transition-colors text-lg"
                      data-testid="link-privacy"
                    >
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/terms-of-service"
                      className="text-blue-200 hover:text-cyan-400 transition-colors text-lg"
                      data-testid="link-terms"
                    >
                      Terms of Service
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-white/10 text-center">
              <p className="text-blue-200 text-lg">
                © 2025 Tripzi • Making travel beautiful
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
