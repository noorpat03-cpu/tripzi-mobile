import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Search } from "lucide-react";

interface City {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
}

interface CitySearchProps {
  onCitySelect: (city: City) => void;
  placeholder?: string;
}

export default function CitySearch({ onCitySelect, placeholder = "Search for cities..." }: CitySearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showResults, setShowResults] = useState(false);

  const { data: cities, isLoading } = useQuery<City[]>({
    queryKey: ['/api/cities', { search: searchTerm }],
    enabled: searchTerm.length >= 3,
    retry: false,
  });

  const handleCitySelect = (city: City) => {
    onCitySelect(city);
    setSearchTerm('');
    setShowResults(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setShowResults(e.target.value.length >= 3);
          }}
          placeholder={placeholder}
          className="pl-10 bg-white/10 border-white/20 text-white placeholder-gray-400"
        />
      </div>
      
      {showResults && searchTerm.length >= 3 && (
        <Card className="absolute top-full left-0 right-0 z-50 mt-2 bg-white/95 border-white/20 backdrop-blur-lg max-h-60 overflow-y-auto">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 text-center text-gray-600">Searching cities...</div>
            ) : cities && Array.isArray(cities) && cities.length > 0 ? (
              <div className="space-y-1">
                {cities.slice(0, 10).map((city: City, index: number) => (
                  <button
                    key={index}
                    onClick={() => handleCitySelect(city)}
                    className="w-full p-3 text-left hover:bg-blue-50 flex items-center space-x-3 border-b border-gray-100 last:border-b-0"
                  >
                    <MapPin className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-gray-900">{city.name}</div>
                      <div className="text-sm text-gray-600">{city.country}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 text-center text-gray-600">No cities found</div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}