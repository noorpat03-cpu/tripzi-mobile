import { Button } from "@/components/ui/button";
import { Play, Info } from "lucide-react";
import type { City } from "@shared/schema";

interface HeroSectionProps {
  selectedCity?: City;
}

export default function HeroSection({ selectedCity }: HeroSectionProps) {
  const getHeroImage = (city?: City) => {
    if (city?.imageUrl) {
      return city.imageUrl;
    }
    
    // Default fallback image
    return 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop';
  };

  const getHeroTitle = (city?: City) => {
    if (city) {
      return `Discover ${city.name}`;
    }
    return "Discover Your Next Adventure";
  };

  const getHeroDescription = (city?: City) => {
    if (city?.description) {
      return city.description;
    }
    return "Experience the world with our intelligent travel companion. Get personalized recommendations, instant translations, and smart itinerary planning.";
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
          {getHeroTitle(selectedCity)}
        </h1>
        <p className="text-lg sm:text-xl lg:text-2xl mb-8 max-w-3xl mx-auto leading-relaxed opacity-90">
          {getHeroDescription(selectedCity)}
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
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
            className="border-white text-white hover:bg-white hover:text-black px-8 py-3 text-lg font-semibold min-w-[200px]"
          >
            <Info className="mr-2 h-5 w-5" />
            Learn More
          </Button>
        </div>
      </div>
    </section>
  );
}
      'CZ': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1920&h=1080&fit=crop',
      'DK': 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1920&h=1080&fit=crop',
      'EG': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'EE': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'FI': 'https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=1920&h=1080&fit=crop',
      'FR': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=1920&h=1080&fit=crop',
      'GE': 'https://images.unsplash.com/photo-1578922749705-5f4d8f06e504?w=1920&h=1080&fit=crop',
      'DE': 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?w=1920&h=1080&fit=crop',
      'GH': 'https://images.unsplash.com/photo-1573160813959-df65f7c6f0b8?w=1920&h=1080&fit=crop',
      'GR': 'https://images.unsplash.com/photo-1555993539-1732b0258235?w=1920&h=1080&fit=crop',
      'HU': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1920&h=1080&fit=crop',
      'IS': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'IN': 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1920&h=1080&fit=crop',
      'ID': 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=1920&h=1080&fit=crop',
      'IR': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'IQ': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'IE': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'IL': 'https://images.unsplash.com/photo-1509973160555-8a1dd4d4ba74?w=1920&h=1080&fit=crop',
      'IT': 'https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=1920&h=1080&fit=crop',
      'JP': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop',
      'JO': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'KZ': 'https://images.unsplash.com/photo-1578922749705-5f4d8f06e504?w=1920&h=1080&fit=crop',
      'KE': 'https://images.unsplash.com/photo-1573160813959-df65f7c6f0b8?w=1920&h=1080&fit=crop',
      'KR': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop',
      'KW': 'https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=1920&h=1080&fit=crop',
      'LV': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'LB': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'LT': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'LU': 'https://images.unsplash.com/photo-1559113202-c916b8e44373?w=1920&h=1080&fit=crop',
      'MY': 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=1920&h=1080&fit=crop',
      'MX': 'https://images.unsplash.com/photo-1518105779142-d975f22f1b0a?w=1920&h=1080&fit=crop',
      'MA': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=1920&h=1080&fit=crop',
      'NL': 'https://images.unsplash.com/photo-1559113202-c916b8e44373?w=1920&h=1080&fit=crop',
      'NZ': 'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=1920&h=1080&fit=crop',
      'NG': 'https://images.unsplash.com/photo-1573160813959-df65f7c6f0b8?w=1920&h=1080&fit=crop',
      'NO': 'https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=1920&h=1080&fit=crop',
      'OM': 'https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=1920&h=1080&fit=crop',
      'PK': 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1920&h=1080&fit=crop',
      'PE': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=1920&h=1080&fit=crop',
      'PH': 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=1920&h=1080&fit=crop',
      'PL': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1920&h=1080&fit=crop',
      'PT': 'https://images.unsplash.com/photo-1555993539-1732b0258235?w=1920&h=1080&fit=crop',
      'QA': 'https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=1920&h=1080&fit=crop',
      'RO': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1920&h=1080&fit=crop',
      'RU': 'https://images.unsplash.com/photo-1520637836862-4d197d17c13a?w=1920&h=1080&fit=crop',
      'SA': 'https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=1920&h=1080&fit=crop',
      'SG': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop',
      'SK': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1920&h=1080&fit=crop',
      'SI': 'https://images.unsplash.com/photo-1512753360435-329c4302a44f?w=1920&h=1080&fit=crop',
      'ZA': 'https://images.unsplash.com/photo-1563524788542-621a7ad20b4b?w=1920&h=1080&fit=crop',
      'ES': 'https://images.unsplash.com/photo-1543785734-4b6e564642f8?w=1920&h=1080&fit=crop',
      'LK': 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=1920&h=1080&fit=crop',
      'SE': 'https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=1920&h=1080&fit=crop',
      'CH': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop',
      'TW': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop',
      'TH': 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=1920&h=1080&fit=crop',
      'TR': 'https://images.unsplash.com/photo-1512753360435-329c4302a44f?w=1920&h=1080&fit=crop',
      'UA': 'https://images.unsplash.com/photo-1520637836862-4d197d17c13a?w=1920&h=1080&fit=crop',
      'AE': 'https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=1920&h=1080&fit=crop',
      'GB': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1920&h=1080&fit=crop',
      'US': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1920&h=1080&fit=crop',
      'UY': 'https://images.unsplash.com/photo-1589909202802-8b4392e4b00c?w=1920&h=1080&fit=crop',
      'VE': 'https://images.unsplash.com/photo-1589909202802-8b4392e4b00c?w=1920&h=1080&fit=crop',
      'VN': 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1920&h=1080&fit=crop',
      'ZW': 'https://images.unsplash.com/photo-1573160813959-df65f7c6f0b8?w=1920&h=1080&fit=crop'
    };
    
    return imageMap[country?.code || 'JP'] || imageMap['JP'];
  };

  const getHeroTitle = (country?: Country) => {
    return country?.name || 'Discover the World';
  };

  const getHeroDescription = (country?: Country) => {
    if (!country) {
      return 'Your intelligent travel companion for seamless adventures worldwide. Get personalized recommendations, currency rates, and instant translations.';
    }
    
    return `Explore ${country.name} with confidence. Get real-time currency conversion to ${country.currency}, instant translation to ${country.language}, and AI-powered recommendations for the best destinations and restaurants.`;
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
