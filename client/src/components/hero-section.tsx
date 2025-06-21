import { Button } from "@/components/ui/button";
import { Play, Info, Bot } from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import CityDetailsModal from "./city-details-modal";
import type { City } from "@shared/schema";

interface HeroSectionProps {
  selectedCity?: City;
}

export default function HeroSection({ selectedCity }: HeroSectionProps) {
  const [showCityDetails, setShowCityDetails] = useState(false);
  const [initialTitle, setInitialTitle] = useState<string | null>(null);

  // Set initial title once to prevent flashing
  useEffect(() => {
    if (initialTitle === null) {
      setInitialTitle(selectedCity ? `AI-Powered Travel to ${selectedCity.name}` : "The World's Most Advanced AI Travel Platform");
    }
  }, [selectedCity, initialTitle]);

  const getHeroImage = (city?: City) => {
    if (city?.imageUrl) {
      return city.imageUrl;
    }
    
    // Default fallback image
    return 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop';
  };

  const getHeroTitle = () => {
    return initialTitle || "The World's Most Advanced AI Travel Platform";
  };

  const getHeroDescription = (city?: City) => {
    if (city?.description) {
      return `${city.description} Powered by cutting-edge AI for personalized travel experiences.`;
    }
    return "Revolutionary AI travel companion that learns your preferences, creates perfect itineraries, and unlocks hidden destinations worldwide. Experience travel planning reimagined.";
  };

  return (
    <section className="relative h-screen flex items-center justify-center overflow-hidden">
      {/* Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('${getHeroImage(selectedCity)}')`,
        }}
      >
        <div className="absolute inset-0 bg-black/50" />
      </div>

      {/* Content */}
      <div className="relative z-10 text-center text-white px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold mb-6 tracking-tight">
          {getHeroTitle()}
        </h1>
        <p className="text-lg sm:text-xl lg:text-2xl mb-8 max-w-3xl mx-auto leading-relaxed opacity-90">
          {getHeroDescription(selectedCity)}
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link href="/ai-travel-agent">
            <Button 
              size="lg" 
              className="bg-yellow-400 hover:bg-yellow-500 text-black px-8 py-3 text-lg font-semibold min-w-[200px]"
            >
              <Bot className="mr-2 h-5 w-5" />
              AI Travel Expert
            </Button>
          </Link>
          <Button 
            size="lg" 
            className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 text-lg font-semibold min-w-[200px]"
          >
            <Play className="mr-2 h-5 w-5" />
            Start Exploring
          </Button>
          <Button 
            variant="outline" 
            size="lg"
            onClick={() => setShowCityDetails(true)}
            disabled={!selectedCity}
            className="border-white text-white hover:bg-white hover:text-black px-8 py-3 text-lg font-semibold min-w-[200px] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Info className="mr-2 h-5 w-5" />
            {selectedCity ? `Learn About ${selectedCity.name}` : 'Learn More'}
          </Button>
        </div>
      </div>

      {/* City Details Modal */}
      {selectedCity && (
        <CityDetailsModal
          city={selectedCity}
          isOpen={showCityDetails}
          onClose={() => setShowCityDetails(false)}
        />
      )}
    </section>
  );
}