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
    <section className="relative h-screen overflow-hidden">
      <div className="absolute inset-0 gradient-overlay z-10"></div>
      <img 
        src={getHeroImage(selectedCountry)}
        alt={`${getHeroTitle(selectedCountry)} skyline`}
        className="absolute inset-0 w-full h-full object-cover"
      />
      
      <div className="relative z-20 container mx-auto px-4 h-full flex items-center">
        <div className="max-w-2xl animate-slide-up">
          <h2 className="text-6xl font-bold mb-4">
            Discover <span className="text-red-600">{getHeroTitle(selectedCountry)}</span>
          </h2>
          <p className="text-xl text-text-secondary mb-8">
            {getHeroDescription(selectedCountry)}
          </p>
          
          <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
            <Button className="netflix-button">
              <Play className="h-4 w-4" />
              Start Planning
            </Button>
            <Button variant="outline" className="bg-card hover:bg-gray-700 border-gray-600">
              <Info className="h-4 w-4" />
              More Info
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
