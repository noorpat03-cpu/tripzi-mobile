import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Clock, DollarSign, Globe, Users, Thermometer, Calendar } from "lucide-react";
import { getCityIcon, CityLandmarks } from "@/lib/city-icons";
import HeaderWeather from "./header-weather";
import { TravelBookingWidget } from "./travel-booking-widget";
import type { City } from "@shared/schema";

interface CityDetailsModalProps {
  city: City;
  isOpen: boolean;
  onClose: () => void;
}

const cityDescriptions: Record<number, string> = {
  1: "Tokyo, Japan's bustling capital, seamlessly blends ancient traditions with cutting-edge technology. From serene temples to neon-lit streets, experience world-class cuisine, efficient transportation, and unique cultural experiences in this vibrant metropolis.",
  2: "Paris, the City of Light, captivates with its timeless elegance, world-renowned museums, and romantic atmosphere. Stroll along the Seine, visit iconic landmarks, and indulge in exquisite cuisine in this cultural capital of the world.",
  3: "New York City, the city that never sleeps, offers endless possibilities with its iconic skyline, Broadway shows, diverse neighborhoods, and world-class dining. Experience the energy of Times Square and the tranquility of Central Park.",
  4: "London combines royal heritage with modern innovation. Explore historic palaces, world-class museums, charming pubs, and diverse neighborhoods in this cosmopolitan city where tradition meets contemporary culture.",
  5: "Dubai represents the pinnacle of modern luxury and innovation. Marvel at futuristic architecture, enjoy world-class shopping, pristine beaches, and desert adventures in this dynamic Middle Eastern hub.",
  6: "Sydney offers the perfect blend of urban sophistication and natural beauty. Enjoy the iconic harbor, pristine beaches, vibrant culture, and outdoor lifestyle in Australia's most cosmopolitan city.",
  7: "Rome, the Eternal City, is a living museum where ancient history meets modern Italian lifestyle. Walk through millennia of history while enjoying authentic cuisine and la dolce vita.",
  8: "Barcelona enchants with its unique Catalonian culture, stunning architecture by Gaudí, beautiful beaches, and vibrant nightlife. Experience the perfect Mediterranean lifestyle in this artistic coastal city.",
  9: "Amsterdam charms with its picturesque canals, rich artistic heritage, liberal culture, and bike-friendly streets. Explore world-class museums and enjoy the relaxed Dutch lifestyle.",
  27: "Karachi, Pakistan's largest city and economic hub, offers a rich blend of cultures, historic architecture, bustling markets, and delicious street food. Experience the vibrant energy of this coastal metropolis.",
  28: "Lahore, the cultural heart of Pakistan, captivates with its Mughal architecture, vibrant food scene, and rich literary traditions. Explore historic landmarks and experience authentic Pakistani hospitality.",
  29: "Islamabad, Pakistan's modern capital, offers green spaces, contemporary architecture, and a peaceful atmosphere. Enjoy the planned city's beauty with the backdrop of the Margalla Hills.",
  30: "Gilgit, the gateway to northern Pakistan's towering peaks, sits at the confluence of three mighty mountain ranges. Experience breathtaking landscapes, traditional Balti culture, and access to some of the world's highest mountains.",
  31: "Skardu, the base camp for K2 expeditions, offers dramatic mountain scenery, pristine alpine lakes, and world-class trekking. Discover the gateway to the Karakoram range and Pakistan's most spectacular wilderness.",
  32: "Hunza Valley, often called Shangri-La, enchants visitors with terraced fields, ancient forts, and stunning mountain vistas. Experience the legendary hospitality of the Hunza people amid apricot blossoms and towering peaks.",
  33: "Chitral, nestled in the Hindu Kush mountains, offers unique Kalash culture, pristine valleys, and the famous Shandur Polo Festival. Explore Pakistan's northernmost frontier and its rich cultural diversity.",
  34: "Swat Valley, known as the Switzerland of Pakistan, captivates with emerald valleys, crystal rivers, and ancient Buddhist heritage. Discover peaceful mountain landscapes and rich archaeological treasures."
};

const cityHighlights: Record<number, string[]> = {
  1: ["Tokyo Tower & Skytree", "Shibuya Crossing", "Tsukiji Fish Market", "Imperial Palace", "Harajuku District"],
  2: ["Eiffel Tower", "Louvre Museum", "Notre-Dame Cathedral", "Champs-Élysées", "Montmartre"],
  3: ["Statue of Liberty", "Central Park", "Empire State Building", "Brooklyn Bridge", "Times Square"],
  4: ["Big Ben & Parliament", "Tower Bridge", "British Museum", "Buckingham Palace", "Hyde Park"],
  5: ["Burj Khalifa", "Dubai Mall", "Palm Jumeirah", "Desert Safari", "Dubai Marina"],
  6: ["Sydney Opera House", "Harbour Bridge", "Bondi Beach", "Blue Mountains", "Darling Harbour"],
  7: ["Colosseum", "Vatican City", "Trevi Fountain", "Roman Forum", "Pantheon"],
  8: ["Sagrada Família", "Park Güell", "Gothic Quarter", "Las Ramblas", "Casa Batlló"],
  9: ["Anne Frank House", "Van Gogh Museum", "Rijksmuseum", "Canal Cruises", "Vondelpark"],
  27: ["Quaid-e-Azam Mausoleum", "Clifton Beach", "Pakistan Maritime Museum", "Mohatta Palace", "Karachi Zoo"],
  28: ["Badshahi Mosque", "Lahore Fort", "Shalimar Gardens", "Food Street", "Anarkali Bazaar"],
  29: ["Faisal Mosque", "Pakistan Monument", "Margalla Hills", "Lok Virsa Museum", "Rawal Lake"],
  30: ["Rakaposhi Base Camp", "Gilgit Bazaar", "Kargah Buddha", "Naltar Valley", "Fairy Meadows"],
  31: ["K2 Base Camp Trek", "Shangrila Resort", "Satpara Lake", "Shigar Fort", "Deosai Plains"],
  32: ["Karimabad Fort", "Attabad Lake", "Passu Cones", "Eagle's Nest", "Altit Fort"],
  33: ["Chitral Fort", "Kalash Valleys", "Shandur Pass", "Tirich Mir", "Garam Chashma"],
  34: ["Kalam Valley", "Mingora", "Buddhist Stupas", "Ushu Forest", "Malam Jabba"]
};

export default function CityDetailsModal({ city, isOpen, onClose }: CityDetailsModalProps) {
  const [isWeatherLoading, setIsWeatherLoading] = useState(true);
  
  const handleWeatherLoaded = () => {
    setIsWeatherLoading(false);
  };
  const description = cityDescriptions[city.id] || `Discover the unique charm and attractions of ${city.name}, ${city.country}.`;
  const highlights = cityHighlights[city.id] || [`${city.name} City Center`, "Local Markets", "Cultural Sites", "Popular Restaurants", "Scenic Areas"];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="max-w-2xl max-h-[80vh] overflow-y-auto bg-netflix-gray border-gray-600" 
        data-testid="modal-city-details"
      >
        <DialogHeader>
          <DialogTitle 
            className="flex items-center gap-3 text-xl sm:text-2xl text-white" 
            data-testid="text-city-title"
          >
            <div className="text-amber-400 scale-125">
              {getCityIcon(city.id)}
            </div>
            {city.name}, {city.country}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Weather and Time */}
          <div className="bg-netflix-black p-4 rounded-lg" data-testid="section-weather">
            <div className="flex items-center gap-2 mb-2">
              <Thermometer className="w-4 h-4 text-red-400" />
              <span className="text-sm font-medium text-gray-300">Current Conditions</span>
            </div>
            {isWeatherLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-24" />
              </div>
            ) : (
              <HeaderWeather cityName={city.name} />
            )}
          </div>

          {/* Description */}
          <div data-testid="section-description">
            <h3 className="text-base sm:text-lg font-semibold text-white mb-3">About {city.name}</h3>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed">{description}</p>
          </div>

          {/* Key Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4" data-testid="section-key-info">
            <div className="bg-netflix-black p-3 sm:p-4 rounded-lg min-h-[72px]">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-4 h-4 text-green-400" />
                <span className="text-xs sm:text-sm font-medium text-gray-300">Currency</span>
              </div>
              <p className="text-sm sm:text-base text-white" data-testid="text-currency">{city.currency} ({city.currencySymbol})</p>
            </div>

            <div className="bg-netflix-black p-3 sm:p-4 rounded-lg min-h-[72px]">
              <div className="flex items-center gap-2 mb-2">
                <Globe className="w-4 h-4 text-blue-400" />
                <span className="text-xs sm:text-sm font-medium text-gray-300">Language</span>
              </div>
              <p className="text-sm sm:text-base text-white" data-testid="text-language">{city.language}</p>
            </div>

            <div className="bg-netflix-black p-3 sm:p-4 rounded-lg min-h-[72px]">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-purple-400" />
                <span className="text-xs sm:text-sm font-medium text-gray-300">Timezone</span>
              </div>
              <p className="text-sm sm:text-base text-white" data-testid="text-timezone">{city.timezone}</p>
            </div>

            <div className="bg-netflix-black p-3 sm:p-4 rounded-lg min-h-[72px] sm:col-span-2">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="w-4 h-4 text-red-400" />
                <span className="text-xs sm:text-sm font-medium text-gray-300">Famous For</span>
              </div>
              <p className="text-sm sm:text-base text-white" data-testid="text-famous-for">{CityLandmarks[city.id as keyof typeof CityLandmarks]}</p>
            </div>
          </div>

          {/* Top Attractions */}
          <div data-testid="section-attractions">
            <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Must-Visit Attractions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {highlights.map((attraction, index) => (
                <div key={index} className="flex items-center gap-2 bg-netflix-black p-3 rounded min-h-[44px]" data-testid={`attraction-${index}`}>
                  <MapPin className="w-3 h-3 text-red-400 flex-shrink-0" />
                  <span className="text-gray-300 text-xs sm:text-sm">{attraction}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Travel Tips */}
          <div className="bg-gradient-to-r from-red-900/20 to-red-600/20 p-4 rounded-lg border border-red-600/30">
            <h3 className="text-lg font-semibold text-white mb-2">Travel Tips</h3>
            <ul className="text-gray-300 text-sm space-y-1">
              <li>• Best time to visit: Early morning (8-10am) for fewer crowds</li>
              <li>• Use local currency ({city.currency}) for better rates at markets</li>
              <li>• Learn basic greetings in {city.language} - locals appreciate the effort</li>
              <li>• Public transportation is usually 60% cheaper than taxis</li>
            </ul>
          </div>

          {/* Travel Booking Widget */}
          <div className="mt-6">
            <TravelBookingWidget 
              cityName={city.name}
              countryName={city.country}
              countryCode={city.countryCode}
              currency={city.currency}
              compact={true}
            />
          </div>

          <Button 
            onClick={onClose}
            data-testid="button-start-planning"
            className="w-full bg-red-600 hover:bg-red-700 text-white min-h-[48px] text-sm sm:text-base"
          >
            Start Planning Your Trip
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}