import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TripziLogo } from "@/components/tripzi-logo";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { 
  Plane, 
  Mail, 
  MapPin, 
  Calendar, 
  Users, 
  Bell,
  Globe,
  Smartphone,
  Sparkles,
  ArrowRight,
  Check,
  Star,
  Zap,
  Heart,
  Shield
} from "lucide-react";

export default function TripziHome() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: Mail,
      title: "Email Magic",
      description: "Just forward your booking confirmations. We instantly turn them into a beautiful, organized trip plan.",
      gradient: "from-blue-500 to-cyan-500"
    },
    {
      icon: Calendar,
      title: "Perfect Planning",
      description: "See every detail of your trip in one place. Flights, hotels, activities—all beautifully organized by day.",
      gradient: "from-violet-500 to-purple-500"
    },
    {
      icon: Bell,
      title: "Stay Informed",
      description: "Get instant alerts about gate changes, delays, or cancellations. Travel stress-free.",
      gradient: "from-orange-500 to-red-500"
    },
    {
      icon: MapPin,
      title: "Discover & Explore",
      description: "Find hidden gems, top restaurants, and must-see spots with AI recommendations just for you.",
      gradient: "from-green-500 to-emerald-500"
    },
    {
      icon: Users,
      title: "Share the Journey",
      description: "Plan together with friends and family. Everyone stays in sync, every step of the way.",
      gradient: "from-pink-500 to-rose-500"
    },
    {
      icon: Sparkles,
      title: "AI Co-Pilot",
      description: "Your personal travel assistant. Ask anything, get instant answers, translations, and smart suggestions.",
      gradient: "from-yellow-500 to-amber-500"
    }
  ];

  const stats = [
    { value: "50K+", label: "Happy Travelers" },
    { value: "120+", label: "Countries Covered" },
    { value: "4.9★", label: "App Rating" },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 overflow-hidden">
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
            "offers": [
              { "@type": "Offer", "name": "Free Plan", "price": "0", "priceCurrency": "USD" },
              { "@type": "Offer", "name": "Traveler", "price": "12.99", "priceCurrency": "USD", "billingDuration": "P1M" },
              { "@type": "Offer", "name": "Pro Pilot", "price": "24.99", "priceCurrency": "USD", "billingDuration": "P1M" }
            ],
            "publisher": { "@type": "Organization", "name": "Tripzi", "url": "https://tripzi.app" }
          })
        }}
      />

      {/* Animated Background */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 dark:from-slate-950 dark:via-blue-950 dark:to-indigo-950"></div>
        <div className="absolute top-0 -left-4 w-96 h-96 bg-purple-300 dark:bg-purple-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-0 -right-4 w-96 h-96 bg-sky-300 dark:bg-sky-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-8 left-20 w-96 h-96 bg-pink-300 dark:bg-pink-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>
      </div>

      {/* Minimal Header */}
      <header className="relative">
        <div className="absolute inset-0 backdrop-blur-xl bg-white/60 dark:bg-slate-950/60 border-b border-slate-200/50 dark:border-slate-800/50"></div>
        <div className="container mx-auto px-4 py-6 relative">
          <div className="flex items-center justify-between">
            <Link href="/" data-testid="link-home-logo">
              <TripziLogo size="md" />
            </Link>
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/50"
                data-testid="button-get-started-header"
              >
                Get Started Free
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative container mx-auto px-4 pt-20 pb-32 md:pt-32 md:pb-40">
        <div className="max-w-5xl mx-auto text-center space-y-8">
          <Badge 
            variant="secondary" 
            className="bg-gradient-to-r from-sky-500/10 to-blue-500/10 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800 px-6 py-2 text-sm"
            data-testid="badge-announcement"
          >
            <Sparkles className="w-4 h-4 mr-2 inline animate-pulse" />
            Join 50,000+ travelers worldwide
          </Badge>
          
          <h1 className="text-5xl sm:text-6xl lg:text-8xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 dark:from-white dark:via-blue-200 dark:to-white bg-clip-text text-transparent">
              Travel Planning,
            </span>
            <br />
            <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent animate-gradient">
              Beautifully Simple
            </span>
          </h1>
          
          <p className="text-xl sm:text-2xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto leading-relaxed">
            Stop juggling emails and apps. Tripzi organizes everything—flights, hotels, activities—into 
            <span className="font-semibold text-sky-600 dark:text-sky-400"> one beautiful timeline</span>.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-8">
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-lg px-10 py-7 shadow-2xl shadow-blue-500/50 hover:shadow-blue-600/60 transition-all hover:scale-105"
                data-testid="button-start-free"
              >
                <Plane className="w-5 h-5 mr-2" />
                Start Free Today
              </Button>
            </Link>
            <Link href="#features">
              <Button 
                size="lg" 
                variant="outline" 
                className="text-lg px-10 py-7 border-2 border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-500 transition-all"
                data-testid="button-see-how"
              >
                See How It Works
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-12 pt-16">
            {stats.map((stat, index) => (
              <div key={index} className="text-center" data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}>
                <div className="text-4xl font-bold bg-gradient-to-r from-sky-600 to-blue-600 bg-clip-text text-transparent">
                  {stat.value}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Platform Badges */}
          <div className="flex flex-wrap justify-center gap-4 pt-8">
            <Badge variant="outline" className="px-4 py-2 border-slate-300 dark:border-slate-700">
              <Globe className="w-4 h-4 mr-2 text-sky-600 dark:text-sky-400" />
              Web
            </Badge>
            <Badge variant="outline" className="px-4 py-2 border-slate-300 dark:border-slate-700">
              <Smartphone className="w-4 h-4 mr-2 text-sky-600 dark:text-sky-400" />
              iOS
            </Badge>
            <Badge variant="outline" className="px-4 py-2 border-slate-300 dark:border-slate-700">
              <Smartphone className="w-4 h-4 mr-2 text-sky-600 dark:text-sky-400" />
              Android
            </Badge>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative py-24 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center space-y-4 mb-20">
              <h2 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                Everything You Need, Nothing You Don't
              </h2>
              <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                Powerful features designed to make travel planning effortless and enjoyable
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <Card 
                  key={index}
                  className="group relative overflow-hidden border-slate-200 dark:border-slate-800 hover:shadow-2xl transition-all duration-300 hover:-translate-y-1"
                  data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-300`}></div>
                  <CardContent className="p-8 space-y-4">
                    <div className={`p-4 rounded-2xl bg-gradient-to-br ${feature.gradient} w-fit`}>
                      <feature.icon className="w-7 h-7 text-white" />
                    </div>
                    <h3 
                      className="text-2xl font-bold text-slate-900 dark:text-white"
                      data-testid={`text-feature-title-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {feature.title}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof Section */}
      <section className="relative py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center space-y-12">
            <div className="flex justify-center gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-8 h-8 fill-yellow-400 text-yellow-400" />
              ))}
            </div>
            <blockquote className="text-2xl sm:text-3xl font-medium text-slate-700 dark:text-slate-300 italic">
              "Tripzi transformed how we travel. Everything we need is in one place, 
              beautifully organized. It's like having a personal travel assistant!"
            </blockquote>
            <div className="flex items-center justify-center gap-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-400 to-blue-600"></div>
              <div className="text-left">
                <div className="font-semibold text-slate-900 dark:text-white">Sarah & Mike Chen</div>
                <div className="text-sm text-slate-600 dark:text-slate-400">World Travelers</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto relative overflow-hidden rounded-3xl">
            <div className="absolute inset-0 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700"></div>
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjEiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-30"></div>
            
            <div className="relative px-8 py-16 md:px-16 md:py-20 text-center space-y-8 text-white">
              <h2 className="text-4xl sm:text-5xl font-bold">
                Ready for Stress-Free Travel?
              </h2>
              <p className="text-xl opacity-95 max-w-2xl mx-auto">
                Join thousands of travelers who've made their trips effortless with Tripzi. 
                Start planning in seconds—no credit card required.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                  <Button 
                    size="lg" 
                    variant="secondary" 
                    className="bg-white text-sky-600 hover:bg-slate-100 text-lg px-10 py-7 shadow-xl"
                    data-testid="button-get-started-cta"
                  >
                    <Zap className="w-5 h-5 mr-2" />
                    Get Started Free
                  </Button>
                </Link>
                <Link href="/pricing">
                  <Button 
                    size="lg" 
                    variant="outline" 
                    className="text-lg px-10 py-7 bg-transparent text-white border-2 border-white hover:bg-white/10"
                    data-testid="button-view-pricing-cta"
                  >
                    See Pricing
                  </Button>
                </Link>
              </div>
              <div className="flex items-center justify-center gap-6 pt-6 text-sm opacity-90">
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  Free Forever Plan
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  No Credit Card
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  Cancel Anytime
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enhanced Footer */}
      <footer className="relative border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
              <div className="space-y-4">
                <TripziLogo size="sm" />
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Your smart travel companion. Plan perfect trips, effortlessly.
                </p>
                <div className="flex items-center gap-2 text-sm">
                  <Heart className="w-4 h-4 text-red-500 fill-red-500" />
                  <span className="text-slate-600 dark:text-slate-400">Made with love for travelers</span>
                </div>
              </div>
              
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-4">Product</h4>
                <ul className="space-y-3">
                  <li>
                    <Link 
                      href="/ai-travel-agent"
                      className="text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      data-testid="link-footer-ai-planner"
                    >
                      AI Trip Planner
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/explore"
                      className="text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      data-testid="link-footer-explore"
                    >
                      Explore Destinations
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/pricing"
                      className="text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      data-testid="link-footer-pricing"
                    >
                      Pricing
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-4">Platform</h4>
                <ul className="space-y-3">
                  <li className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Web App
                  </li>
                  <li className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    iOS & Android
                  </li>
                  <li className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Secure & Private
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-4">Legal</h4>
                <ul className="space-y-3">
                  <li>
                    <Link 
                      href="/privacy-policy"
                      className="text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      data-testid="link-privacy"
                    >
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/terms-of-service"
                      className="text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      data-testid="link-terms"
                    >
                      Terms of Service
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                © 2025 Tripzi. Making travel planning beautiful.
              </p>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="border-green-500/50 text-green-600 dark:text-green-400">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                  All systems operational
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
