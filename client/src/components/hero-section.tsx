import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, MapPin, Bot } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import type { City } from "@shared/schema";

interface HeroSectionProps {
  selectedCity?: City;
}

export default function HeroSection({ selectedCity }: HeroSectionProps) {
  const { isAuthenticated } = useAuth();

  const getHeroImage = (city?: City) => {
    if (city?.imageUrl) {
      return city.imageUrl;
    }
    
    // Default fallback image - travel-focused
    return 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1920&h=800&fit=crop';
  };

  const getValueProposition = () => {
    if (selectedCity) {
      return {
        headline: `Discover ${selectedCity.name}`,
        subheadline: "AI-powered recommendations",
        description: `Get authentic local experiences, hidden gems, and personalized itineraries for ${selectedCity.name}. Let our AI create your perfect trip.`
      };
    }
    
    return {
      headline: "Travel Smarter",
      subheadline: "with AI-powered planning",
      description: "Discover authentic destinations, get personalized recommendations, and create perfect itineraries. Your AI travel companion for unforgettable adventures."
    };
  };

  const valueProps = getValueProposition();

  return (
    <section className="relative mobile-section overflow-hidden">
      {/* Background Image - Optimized for mobile viewing */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('${getHeroImage(selectedCity)}')`,
        }}
      >
        {/* Enhanced gradient overlay for better text readability on mobile */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black/70" />
      </div>

      {/* Content - Mobile-first stacked layout */}
      <div className="relative z-10 container-mobile h-full flex flex-col justify-center text-center text-white">
        
        {/* Above-the-fold value proposition */}
        <div className="space-y-4 mb-8">
          {/* Location indicator */}
          {selectedCity && (
            <div className="flex items-center justify-center gap-2 text-netflix-red">
              <MapPin className="h-4 w-4" />
              <span className="text-fluid-sm font-medium">{selectedCity.name}, {selectedCity.country}</span>
            </div>
          )}
          
          {/* Main headline - Mobile optimized */}
          <h1 className="text-fluid-2xl sm:text-fluid-3xl font-bold leading-tight max-w-4xl mx-auto">
            {valueProps.headline}
            <span className="block text-netflix-red">{valueProps.subheadline}</span>
          </h1>
          
          {/* Supporting description */}
          <p className="text-fluid-base text-gray-200 max-w-2xl mx-auto leading-relaxed">
            {valueProps.description}
          </p>
        </div>

        {/* Trust indicators */}
        <div className="flex flex-wrap justify-center gap-4 mb-8 text-gray-300">
          <div className="flex items-center gap-1">
            <Sparkles className="h-4 w-4 text-yellow-400" />
            <span className="text-fluid-sm">AI-Powered</span>
          </div>
          <div className="flex items-center gap-1">
            <Bot className="h-4 w-4 text-green-400" />
            <span className="text-fluid-sm">24/7 Assistant</span>
          </div>
          <div className="flex items-center gap-1">
            <MapPin className="h-4 w-4 text-blue-400" />
            <span className="text-fluid-sm">Global Coverage</span>
          </div>
        </div>

        {/* Single Primary CTA - Mobile optimized */}
        <div className="space-y-4">
          <Link href={isAuthenticated ? "/ai-travel-agent" : "/auth"}>
            <Button 
              size="lg"
              className="bg-netflix-red hover:bg-netflix-red/90 text-white btn-mobile text-fluid-base font-semibold min-h-[48px] px-8 shadow-lg"
              data-testid="hero-primary-cta"
            >
              <Bot className="mr-2 h-5 w-5" />
              {isAuthenticated ? "Start Planning" : "Get Started Free"}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
          
          {/* Secondary CTA - More subtle */}
          <div className="text-center">
            <Link href="/destinations">
              <Button 
                variant="ghost"
                size="sm"
                className="text-white hover:text-netflix-red hover:bg-white/10 text-fluid-sm underline-offset-4 hover:underline"
                data-testid="hero-secondary-cta"
              >
                Explore destinations first
              </Button>
            </Link>
          </div>
        </div>

        {/* Social proof - Condensed for mobile */}
        <div className="mt-8 pt-6 border-t border-white/20">
          <p className="text-fluid-xs text-gray-300 max-w-md mx-auto">
            Join thousands of travelers discovering authentic experiences with AI-powered recommendations
          </p>
        </div>
      </div>
    </section>
  );
}