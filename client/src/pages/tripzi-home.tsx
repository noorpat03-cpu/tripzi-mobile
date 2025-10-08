import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import {
  Plane,
  Mail,
  Mic,
  Map,
  Users,
  Globe,
  Sparkles,
  ArrowRight,
  Check,
  Smartphone,
  Monitor,
  Tablet,
  BrainCircuit,
  Zap,
  Shield,
} from "lucide-react";
import SEOHead from "@/components/seo-head";

export default function TripziHome() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: Mic,
      title: "AI Voice Companion",
      description: "Push-to-talk travel assistant with multilingual support",
      badge: "Unique to Tripzi",
    },
    {
      icon: Mail,
      title: "Universal Email Parser",
      description: "Parse ANY booking email format - flights, hotels, rentals",
      badge: "Better than Tripsy",
    },
    {
      icon: Plane,
      title: "Flight Intelligence",
      description: "Real-time tracking with AI-powered disruption management",
      badge: "Pro Feature",
    },
    {
      icon: BrainCircuit,
      title: "AI Trip Generator",
      description: "Generate complete itineraries from simple prompts",
      badge: "Exclusive",
    },
    {
      icon: Map,
      title: "Visual Map Explorer",
      description: "Interactive destination discovery with AI recommendations",
      badge: "Coming Soon",
    },
    {
      icon: Users,
      title: "Collaborative Trips",
      description: "Real-time co-editing with granular permissions",
      badge: "Free Tier",
    },
  ];

  const platforms = [
    { icon: Monitor, name: "Web (PWA)", available: true },
    { icon: Smartphone, name: "iOS", available: true },
    { icon: Smartphone, name: "Android", available: true },
    { icon: Tablet, name: "Tablet", available: true },
  ];

  const comparison = [
    { feature: "Cross-platform (Web + iOS + Android)", tripzi: true, tripsy: false },
    { feature: "AI Voice Companion", tripzi: true, tripsy: false },
    { feature: "AI Trip Generator", tripzi: true, tripsy: false },
    { feature: "Universal Email Parser", tripzi: true, tripsy: false },
    { feature: "Real-time AI Assistant", tripzi: true, tripsy: false },
    { feature: "Multilingual Voice Support", tripzi: true, tripsy: false },
    { feature: "Free Tier Available", tripzi: true, tripsy: false },
    { feature: "Beautiful UI/UX", tripzi: true, tripsy: true },
    { feature: "Flight Tracking", tripzi: true, tripsy: true },
    { feature: "Collaborative Trips", tripzi: true, tripsy: true },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <SEOHead 
        title="Tripzi - Your AI Travel Companion | Smarter Than Tripsy, Available Everywhere"
        description="Best-in-class AI travel companion for web, iOS & Android. Flight tracking, AI voice assistant, collaborative trips, and email-to-itinerary parsing. Free tier available."
      />
      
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
            "description": "AI-powered travel companion for web, iOS & Android. Flight tracking, email-to-itinerary parsing, AI voice assistant, and collaborative trip planning.",
            "url": "https://tripzi.app",
            "offers": [
              {
                "@type": "Offer",
                "name": "Free Tier",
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
              "AI Voice Companion",
              "Universal Email Parser",
              "Flight Intelligence & Tracking",
              "AI Trip Generator",
              "Visual Map Explorer",
              "Collaborative Trips",
              "Cross-platform (Web, iOS, Android)",
              "Multilingual Support"
            ],
            "publisher": {
              "@type": "Organization",
              "name": "Tripzi",
              "url": "https://tripzi.app"
            }
          })
        }}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-sky opacity-10"></div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32 relative">
          <div className="text-center max-w-4xl mx-auto space-y-8">
            <Badge className="mb-4 bg-primary/10 text-primary border-primary/20 text-sm px-4 py-1">
              <Sparkles className="w-4 h-4 mr-2 inline" />
              Introducing Tripzi.app
            </Badge>
            
            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold tracking-tight">
              Your AI Travel Companion,
              <span className="block bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent mt-2">
                Available Everywhere
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto">
              Best-in-class travel planning with AI voice assistant, real-time flight tracking, 
              and collaborative trips. Cross-platform: Web + iOS + Android.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4">
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  className="tripzi-button gap-2 text-lg px-8 py-6"
                  data-testid="button-start-planning"
                >
                  <BrainCircuit className="w-5 h-5" />
                  Start Planning Free
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link href="/pricing">
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="text-lg px-8 py-6"
                  data-testid="button-view-pricing"
                >
                  View Pricing
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap justify-center gap-6 pt-8">
              {platforms.map((platform) => (
                <div 
                  key={platform.name} 
                  className="flex items-center gap-2 text-sm text-muted-foreground"
                  data-testid={`platform-${platform.name.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <platform.icon className="w-5 h-5 text-primary" />
                  <span data-testid={`text-platform-${platform.name.toLowerCase().replace(/\s+/g, '-')}`}>
                    {platform.name}
                  </span>
                  {platform.available && <Check className="w-4 h-4 text-accent" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Features That Beat The Competition
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Tripzi combines the beauty of Tripsy with advanced AI features they can't match
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card 
                key={feature.title} 
                className="tripzi-card group hover:shadow-lg transition-all"
                data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="p-3 rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <feature.icon className="w-6 h-6" />
                    </div>
                    <Badge 
                      variant="secondary" 
                      className="text-xs"
                      data-testid={`badge-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {feature.badge}
                    </Badge>
                  </div>
                  <h3 
                    className="text-xl font-semibold"
                    data-testid={`text-feature-title-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Tripzi vs. Tripsy: The Clear Winner
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              We match their beautiful design while offering features they simply can't provide
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <Card className="tripzi-card">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-4 font-semibold">Feature</th>
                        <th className="text-center p-4 font-semibold text-primary">
                          <div className="flex items-center justify-center gap-2">
                            <Sparkles className="w-5 h-5" />
                            Tripzi
                          </div>
                        </th>
                        <th className="text-center p-4 font-semibold text-muted-foreground">Tripsy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {comparison.map((item) => (
                        <tr key={item.feature} className="hover:bg-muted/30 transition-colors">
                          <td className="p-4">{item.feature}</td>
                          <td className="text-center p-4">
                            {item.tripzi ? (
                              <Check className="w-6 h-6 text-accent mx-auto" />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="text-center p-4">
                            {item.tripsy ? (
                              <Check className="w-6 h-6 text-muted-foreground mx-auto" />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-sky text-primary-foreground">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-3xl mx-auto space-y-8">
            <h2 className="text-3xl sm:text-5xl font-bold">
              Ready to Experience the Future of Travel?
            </h2>
            <p className="text-xl opacity-90">
              Join thousands of travelers using Tripzi to plan smarter, travel better, 
              and discover more—all powered by advanced AI.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  variant="secondary" 
                  className="text-lg px-8 py-6 gap-2"
                  data-testid="button-get-started-cta"
                >
                  <Zap className="w-5 h-5" />
                  Get Started Free
                </Button>
              </Link>
              <Link href="/pricing">
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="text-lg px-8 py-6 bg-transparent text-white border-white hover:bg-white/10"
                  data-testid="button-premium-plans-cta"
                >
                  <Shield className="w-5 h-5 mr-2" />
                  See Premium Plans
                </Button>
              </Link>
            </div>
            <p className="text-sm opacity-75">
              No credit card required • Free tier available forever • Cancel anytime
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-muted/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <Globe className="w-6 h-6 text-primary" />
              <span className="font-bold text-xl">Tripzi</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2025 Tripzi. Your AI Travel Companion.
            </p>
            <div className="flex gap-6">
              <Link href="/privacy-policy">
                <a 
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  data-testid="link-privacy"
                >
                  Privacy
                </a>
              </Link>
              <Link href="/terms-of-service">
                <a 
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  data-testid="link-terms"
                >
                  Terms
                </a>
              </Link>
              <Link href="/pricing">
                <a 
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  data-testid="link-pricing-footer"
                >
                  Pricing
                </a>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
