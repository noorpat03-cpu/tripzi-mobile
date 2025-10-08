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
  Monitor,
  Sparkles,
  ArrowRight,
  Check
} from "lucide-react";


export default function TripziHome() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: Mail,
      title: "Forward Your Booking Emails",
      description: "Simply forward your flight, hotel, and car rental confirmations. We automatically organize everything into a beautiful trip plan.",
      emoji: "✈️"
    },
    {
      icon: Calendar,
      title: "Day-by-Day Itineraries",
      description: "See your entire trip at a glance. Every flight, hotel, and activity organized by date, so you always know what's next.",
      emoji: "📅"
    },
    {
      icon: Bell,
      title: "Real-Time Flight Updates",
      description: "Get instant alerts about flight delays, gate changes, and cancellations. Never miss an important update while traveling.",
      emoji: "🔔"
    },
    {
      icon: MapPin,
      title: "Discover Amazing Places",
      description: "Find restaurants, attractions, and hidden gems with AI recommendations tailored to your preferences and location.",
      emoji: "🗺️"
    },
    {
      icon: Users,
      title: "Travel Together",
      description: "Share your trip with family and friends. Everyone can add activities, split expenses, and stay on the same page.",
      emoji: "👥"
    },
    {
      icon: Sparkles,
      title: "AI Travel Assistant",
      description: "Chat with your personal AI guide to get recommendations, translate phrases, and plan every detail of your adventure.",
      emoji: "✨"
    }
  ];

  const platforms = [
    { name: "Web Browser", icon: Globe, available: true },
    { name: "iPhone & iPad", icon: Smartphone, available: true },
    { name: "Android Phone", icon: Smartphone, available: true },
    { name: "Mac & PC", icon: Monitor, available: true },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-sky-50 dark:from-slate-950 dark:via-blue-950 dark:to-slate-950">
      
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
            "description": "Smart travel companion for planning trips, organizing bookings, and discovering destinations. Forward emails to create itineraries, get flight alerts, and travel with friends.",
            "url": "https://tripzi.app",
            "offers": [
              {
                "@type": "Offer",
                "name": "Free Plan",
                "price": "0",
                "priceCurrency": "USD"
              },
              {
                "@type": "Offer",
                "name": "Traveler",
                "price": "12.99",
                "priceCurrency": "USD",
                "billingDuration": "P1M"
              },
              {
                "@type": "Offer",
                "name": "Pro Pilot",
                "price": "24.99",
                "priceCurrency": "USD",
                "billingDuration": "P1M"
              }
            ],
            "featureList": [
              "Email-to-itinerary conversion",
              "Real-time flight tracking",
              "AI travel recommendations",
              "Collaborative trip planning",
              "Day-by-day itineraries",
              "Multi-platform access"
            ],
            "publisher": {
              "@type": "Organization",
              "name": "Tripzi",
              "url": "https://tripzi.app"
            }
          })
        }}
      />

      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-lg bg-white/80 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link href="/" data-testid="link-home-logo">
              <TripziLogo size="md" />
            </Link>
            <div className="flex items-center gap-4">
              <Link 
                href="/pricing"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                data-testid="link-pricing-header"
              >
                Pricing
              </Link>
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="sm" 
                  className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white"
                  data-testid="button-get-started-header"
                >
                  Get Started Free
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 md:py-32">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <Badge 
            variant="secondary" 
            className="bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-800"
            data-testid="badge-announcement"
          >
            <Sparkles className="w-4 h-4 mr-2 inline" />
            Your Complete Travel Toolkit
          </Badge>
          
          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold tracking-tight text-slate-900 dark:text-white">
            Plan Perfect Trips,
            <span className="block bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent mt-2">
              Without the Hassle
            </span>
          </h1>
          
          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            The easiest way to organize your travels. Forward booking emails, get flight updates, 
            and discover amazing places—all in one beautiful app. Available everywhere you are.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4">
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white gap-2 text-lg px-8 py-6"
                data-testid="button-start-free"
              >
                <Plane className="w-5 h-5" />
                Start Planning Free
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button 
                size="lg" 
                variant="outline" 
                className="text-lg px-8 py-6 border-slate-300 dark:border-slate-700"
                data-testid="button-see-pricing"
              >
                See Pricing
              </Button>
            </Link>
          </div>

          <div className="flex flex-wrap justify-center gap-6 pt-8">
            {platforms.map((platform) => (
              <div 
                key={platform.name} 
                className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400"
                data-testid={`platform-${platform.name.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <platform.icon className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <span data-testid={`text-platform-${platform.name.toLowerCase().replace(/\s+/g, '-')}`}>
                  {platform.name}
                </span>
                {platform.available && <Check className="w-4 h-4 text-green-500" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="container mx-auto px-4 py-20 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm rounded-3xl my-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
              Everything You Need to Travel Smart
            </h2>
            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              From planning to packing to exploring—we've got you covered at every step of your journey.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card 
                key={feature.title} 
                className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:shadow-xl transition-all group"
                data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="p-3 rounded-2xl bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 group-hover:bg-sky-500 group-hover:text-white transition-colors">
                      <feature.icon className="w-6 h-6" />
                    </div>
                    <span className="text-3xl">{feature.emoji}</span>
                  </div>
                  <h3 
                    className="text-xl font-semibold text-slate-900 dark:text-white"
                    data-testid={`text-feature-title-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {feature.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="max-w-4xl mx-auto text-center space-y-8 bg-gradient-to-r from-sky-500 to-blue-600 rounded-3xl p-12 md:p-16 text-white">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold">
            Ready to Travel Smarter?
          </h2>
          <p className="text-xl opacity-90 max-w-2xl mx-auto">
            Join thousands of travelers who've simplified their trips with Tripzi. 
            Start planning your next adventure today—completely free.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg" 
                variant="secondary" 
                className="bg-white text-sky-600 hover:bg-slate-100 text-lg px-8 py-6 gap-2"
                data-testid="button-get-started-cta"
              >
                <Sparkles className="w-5 h-5" />
                Get Started Free
              </Button>
            </Link>
            <Link href="/pricing">
              <Button 
                size="lg" 
                variant="outline" 
                className="text-lg px-8 py-6 bg-transparent text-white border-white hover:bg-white/10"
                data-testid="button-view-plans-cta"
              >
                View Plans & Pricing
              </Button>
            </Link>
          </div>
          <p className="text-sm opacity-75">
            No credit card required • Free plan available forever • Cancel anytime
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <TripziLogo size="sm" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                © 2025 Tripzi. Your Smart Travel Companion.
              </p>
              <div className="flex gap-6">
                <Link 
                  href="/privacy-policy"
                  className="text-sm text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  data-testid="link-privacy"
                >
                  Privacy
                </Link>
                <Link 
                  href="/terms-of-service"
                  className="text-sm text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  data-testid="link-terms"
                >
                  Terms
                </Link>
                <Link 
                  href="/pricing"
                  className="text-sm text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                  data-testid="link-pricing-footer"
                >
                  Pricing
                </Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
