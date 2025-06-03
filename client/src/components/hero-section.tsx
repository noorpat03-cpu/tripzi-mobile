import { Button } from "@/components/ui/button";
import { Play, Info } from "lucide-react";
import type { Country } from "@shared/schema";

interface HeroSectionProps {
  selectedCountry?: Country;
}

export default function HeroSection({ selectedCountry }: HeroSectionProps) {
  const getHeroImage = (country?: Country) => {
    // Map countries to hero images
    const imageMap: Record<string, string> = {
      'JP': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop',
      'US': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1920&h=1080&fit=crop',
      'FR': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=1920&h=1080&fit=crop',
      'GB': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1920&h=1080&fit=crop'
    };
    
    return imageMap[country?.code || 'JP'] || imageMap['JP'];
  };

  const getHeroTitle = (country?: Country) => {
    const titleMap: Record<string, string> = {
      'JP': 'Tokyo',
      'US': 'New York',
      'FR': 'Paris',
      'GB': 'London'
    };
    
    return titleMap[country?.code || 'JP'] || 'Tokyo';
  };

  const getHeroDescription = (country?: Country) => {
    const descMap: Record<string, string> = {
      'JP': 'Experience the perfect blend of tradition and innovation. Get personalized recommendations, currency rates, and instant translations.',
      'US': 'Discover the city that never sleeps. From iconic landmarks to hidden gems, explore everything with smart travel tools.',
      'FR': 'The city of lights awaits. Navigate effortlessly with real-time translation, currency conversion, and AI recommendations.',
      'GB': 'Explore royal history and modern culture. Your intelligent companion for seamless London adventures.'
    };
    
    return descMap[country?.code || 'JP'] || descMap['JP'];
  };

  return (
    <section className="relative h-[60vh] sm:h-[80vh] lg:h-screen overflow-hidden">
      <div className="absolute inset-0 gradient-overlay z-10"></div>
      <img 
        src={getHeroImage(selectedCountry)}
        alt={`${getHeroTitle(selectedCountry)} skyline`}
        className="absolute inset-0 w-full h-full object-cover"
      />
      
      <div className="relative z-20 container mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center">
        <div className="max-w-2xl xl:max-w-3xl animate-slide-up">
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold mb-4 sm:mb-6 leading-tight">
            Discover <span className="text-red-600">{getHeroTitle(selectedCountry)}</span>
          </h2>
          <p className="text-base sm:text-lg md:text-xl lg:text-xl text-text-secondary mb-6 sm:mb-8 leading-relaxed max-w-xl">
            {getHeroDescription(selectedCountry)}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Button className="netflix-button text-sm sm:text-base px-4 sm:px-6 py-2 sm:py-3">
              <Play className="h-4 w-4 sm:h-5 sm:w-5" />
              Start Planning
            </Button>
            <Button variant="outline" className="bg-card hover:bg-gray-700 border-gray-600 text-sm sm:text-base px-4 sm:px-6 py-2 sm:py-3">
              <Info className="h-4 w-4 sm:h-5 sm:w-5" />
              More Info
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
