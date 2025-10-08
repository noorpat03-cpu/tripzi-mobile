import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  Check
} from "lucide-react";

export default function TripziHome() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: Mail,
      title: "Forward Emails",
      description: "Send booking confirmations, we organize everything"
    },
    {
      icon: Calendar,
      title: "Beautiful Timeline",
      description: "All your plans in one stunning view"
    },
    {
      icon: MapPin,
      title: "Discover Places",
      description: "Find amazing spots with AI"
    },
    {
      icon: Sparkles,
      title: "AI Assistant",
      description: "Your personal travel helper"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-blue-50/30 to-white">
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

      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <Link href="/" data-testid="link-home-logo">
              <TripziLogo size="lg" />
            </Link>
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg"
                className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold px-8 rounded-full shadow-lg hover:shadow-xl transition-all"
                data-testid="button-get-started-header"
              >
                Get Started
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 md:py-32">
        <div className="max-w-6xl mx-auto text-center space-y-12">
          <div className="space-y-8">
            <h1 className="text-6xl sm:text-7xl lg:text-8xl font-bold tracking-tight">
              <span className="block bg-gradient-to-r from-gray-900 via-blue-800 to-gray-900 bg-clip-text text-transparent">
                Your Travel
              </span>
              <span className="block mt-2 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                Toolkit
              </span>
            </h1>
            
            <p className="text-2xl sm:text-3xl text-gray-600 max-w-4xl mx-auto font-light">
              Tripzi is an all-in-one travel planning tool that simplifies your journey from start to finish
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4">
            <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
              <Button 
                size="lg" 
                className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-xl px-12 py-8 rounded-full shadow-2xl hover:shadow-blue-600/50 transition-all transform hover:scale-105"
                data-testid="button-start-free"
              >
                <Plane className="w-6 h-6 mr-3" />
                Try Tripzi Free
              </Button>
            </Link>
          </div>

          {/* Visual Mockup Area */}
          <div className="pt-16 relative">
            <div className="relative mx-auto max-w-5xl">
              {/* Main Phone Mockup */}
              <div className="relative bg-gradient-to-br from-blue-600 to-cyan-500 rounded-[3rem] p-3 shadow-2xl mx-auto max-w-sm transform hover:scale-105 transition-transform duration-500">
                <div className="bg-white rounded-[2.5rem] p-8 h-[600px] overflow-hidden">
                  <div className="space-y-6">
                    {/* Mock Header */}
                    <div className="flex items-center justify-between">
                      <div className="h-8 w-24 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-full"></div>
                      <div className="h-8 w-8 bg-gray-200 rounded-full"></div>
                    </div>
                    
                    {/* Mock Trip Card */}
                    <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-3xl p-6 space-y-4">
                      <div className="h-6 w-32 bg-blue-600 rounded-full"></div>
                      <div className="h-4 w-48 bg-blue-400 rounded-full"></div>
                      <div className="h-4 w-40 bg-blue-300 rounded-full"></div>
                    </div>

                    {/* Mock Timeline */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-orange-400 to-pink-400 rounded-2xl flex-shrink-0"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-full bg-gray-200 rounded-full"></div>
                          <div className="h-3 w-3/4 bg-gray-100 rounded-full"></div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-blue-400 rounded-2xl flex-shrink-0"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-full bg-gray-200 rounded-full"></div>
                          <div className="h-3 w-2/3 bg-gray-100 rounded-full"></div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-cyan-400 rounded-2xl flex-shrink-0"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-full bg-gray-200 rounded-full"></div>
                          <div className="h-3 w-1/2 bg-gray-100 rounded-full"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating Feature Cards */}
              <div className="hidden lg:block absolute -left-32 top-32 bg-white rounded-2xl shadow-xl p-6 max-w-xs transform hover:scale-105 transition-transform">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center">
                    <Mail className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900">Email Parser</div>
                    <div className="text-sm text-gray-500">Auto-organize trips</div>
                  </div>
                </div>
              </div>

              <div className="hidden lg:block absolute -right-32 top-48 bg-white rounded-2xl shadow-xl p-6 max-w-xs transform hover:scale-105 transition-transform">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900">AI Assistant</div>
                    <div className="text-sm text-gray-500">Smart recommendations</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-gradient-to-b from-white to-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {features.map((feature, index) => (
                <Card 
                  key={index}
                  className="group p-8 bg-white border-gray-100 hover:shadow-xl transition-all hover:-translate-y-1"
                  data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl flex items-center justify-center transform group-hover:scale-110 transition-transform">
                      <feature.icon className="w-7 h-7 text-white" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">
                      {feature.title}
                    </h3>
                    <p className="text-gray-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-blue-600 via-cyan-600 to-blue-700">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center space-y-8 text-white">
            <h2 className="text-5xl sm:text-6xl font-bold">
              Ready to Travel Smarter?
            </h2>
            <p className="text-2xl opacity-95 font-light">
              Join travelers worldwide using Tripzi
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
                <Button 
                  size="lg" 
                  className="bg-white text-blue-600 hover:bg-blue-50 text-xl px-12 py-8 rounded-full shadow-2xl transform hover:scale-105 transition-all"
                  data-testid="button-get-started-cta"
                >
                  Get Started Free
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-8 pt-8 text-sm opacity-90">
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5" />
                Free Forever Plan
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5" />
                Web, iOS & Android
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5" />
                No Credit Card
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 bg-white">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
              <div className="space-y-4">
                <TripziLogo size="md" />
                <p className="text-gray-600 leading-relaxed">
                  Your smart travel companion
                </p>
              </div>
              
              <div>
                <h4 className="font-bold text-gray-900 mb-4">Features</h4>
                <ul className="space-y-3">
                  <li>
                    <Link 
                      href="/ai-travel-agent"
                      className="text-gray-600 hover:text-blue-600 transition-colors"
                      data-testid="link-footer-ai-planner"
                    >
                      AI Trip Planner
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/explore"
                      className="text-gray-600 hover:text-blue-600 transition-colors"
                      data-testid="link-footer-explore"
                    >
                      Explore
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/pricing"
                      className="text-gray-600 hover:text-blue-600 transition-colors"
                      data-testid="link-footer-pricing"
                    >
                      Pricing
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-gray-900 mb-4">Platform</h4>
                <ul className="space-y-3 text-gray-600">
                  <li>Web App</li>
                  <li>iOS App</li>
                  <li>Android App</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-gray-900 mb-4">Legal</h4>
                <ul className="space-y-3">
                  <li>
                    <Link 
                      href="/privacy-policy"
                      className="text-gray-600 hover:text-blue-600 transition-colors"
                      data-testid="link-privacy"
                    >
                      Privacy
                    </Link>
                  </li>
                  <li>
                    <Link 
                      href="/terms-of-service"
                      className="text-gray-600 hover:text-blue-600 transition-colors"
                      data-testid="link-terms"
                    >
                      Terms
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 text-center">
              <p className="text-gray-600">
                © 2025 Tripzi • Making travel beautiful
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
