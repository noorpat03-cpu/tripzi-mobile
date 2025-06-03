import { getCityIcon, CityLandmarks } from "@/lib/city-icons";
import type { City } from "@shared/schema";

interface CityHeroProps {
  selectedCity: City;
}

export default function CityHero({ selectedCity }: CityHeroProps) {
  return (
    <div className="bg-gradient-to-r from-netflix-gray to-gray-800 border-b border-gray-700 py-6">
      <div className="container mx-auto px-4">
        <div className="flex items-center space-x-4">
          <div className="text-amber-400 scale-150">
            {getCityIcon(selectedCity.id)}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-text-primary">
              {selectedCity.name}
            </h2>
            <p className="text-text-secondary text-sm">
              {CityLandmarks[selectedCity.id as keyof typeof CityLandmarks]} • {selectedCity.country}
            </p>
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