import { getCityIcon, CityLandmarks } from "@/lib/city-icons";
import CityWeather from "./city-weather";
import CityTemperature from "./city-temperature";
import type { City } from "@shared/schema";

interface CityHeroProps {
  selectedCity: City;
}

export default function CityHero({ selectedCity }: CityHeroProps) {
  const cityBackgrounds: Record<number, string> = {
    1: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&h=600&fit=crop", // Tokyo
    2: "https://images.unsplash.com/photo-1549144511-f099e773c147?w=1200&h=600&fit=crop", // Paris
    3: "https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=1200&h=600&fit=crop", // New York
    4: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1200&h=600&fit=crop", // London
    5: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&h=600&fit=crop", // Dubai
    6: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=600&fit=crop", // Sydney
    7: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1200&h=600&fit=crop", // Rome
    8: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=1200&h=600&fit=crop", // Barcelona
    9: "https://images.unsplash.com/photo-1525874684015-58379d421a52?w=1200&h=600&fit=crop", // Amsterdam
    10: "https://images.unsplash.com/photo-1539650116574-75c0c6d73f6e?w=1200&h=600&fit=crop", // Berlin
    11: "https://images.unsplash.com/photo-1464207687429-7505649dae38?w=1200&h=600&fit=crop", // Prague
    12: "https://images.unsplash.com/photo-1571406252488-b34e6616c926?w=1200&h=600&fit=crop", // Vienna
    13: "https://images.unsplash.com/photo-1470214203159-aa65ff6fb059?w=1200&h=600&fit=crop", // Budapest
    14: "https://images.unsplash.com/photo-1504019347908-b45f9b0b8dd5?w=1200&h=600&fit=crop", // Istanbul
    15: "https://images.unsplash.com/photo-1520637836862-4d197d17c15a?w=1200&h=600&fit=crop", // Bangkok
    16: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1200&h=600&fit=crop", // Rio de Janeiro
    17: "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=1200&h=600&fit=crop", // Cape Town
    18: "https://images.unsplash.com/photo-1524413840807-0c3cb6fa808d?w=1200&h=600&fit=crop", // Marrakech
    19: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=600&fit=crop", // Mumbai
    20: "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1f?w=1200&h=600&fit=crop"  // Singapore
  };

  return (
    <div 
      className="relative bg-cover bg-center bg-no-repeat border-b border-gray-700 py-12"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url(${cityBackgrounds[selectedCity.id] || cityBackgrounds[1]})`
      }}
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center space-x-4">
          <div className="text-amber-400 scale-150">
            {getCityIcon(selectedCity.id)}
          </div>
          <div>
            <h2 className="text-3xl font-bold text-white drop-shadow-lg">
              {selectedCity.name}
            </h2>
            <p className="text-gray-200 text-sm">
              {CityLandmarks[selectedCity.id as keyof typeof CityLandmarks]} • {selectedCity.country}
            </p>
            <CityTemperature cityName={selectedCity.name} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="bg-gray-700 px-2 py-1 rounded-full">
            {selectedCity.currency}
          </span>
          <span className="bg-gray-700 px-2 py-1 rounded-full">
            {selectedCity.language}
          </span>
          <span className="bg-gray-700 px-2 py-1 rounded-full">
            {selectedCity.timezone}
          </span>
        </div>
      </div>
    </div>
  );
}