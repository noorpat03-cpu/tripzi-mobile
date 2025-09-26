import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { MapPin, Search, Globe, ChevronDown, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { City } from "@shared/schema";
import { getCityIcon } from "@/lib/city-icons";
import AddCityModal from "@/components/add-city-modal";

interface CitySelectorProps {
  cities: City[];
  selectedCityId: number;
  onCityChange: (cityId: number) => void;
}

export default function CitySelector({
  cities,
  selectedCityId,
  onCityChange,
}: CitySelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  
  const selectedCity = cities.find(c => c.id === selectedCityId);
  
  const filteredCities = cities.filter(city =>
    city.name.toLowerCase().includes(searchValue.toLowerCase()) ||
    city.country.toLowerCase().includes(searchValue.toLowerCase()) ||
    city.countryCode.toLowerCase().includes(searchValue.toLowerCase())
  );

  // Popular cities (you can define your own logic here)
  const popularCities = filteredCities.slice(0, 6);
  const otherCities = filteredCities.slice(6);

  const getCityGradient = (cityId: number) => {
    const gradients = [
      "from-blue-500 to-purple-600",
      "from-orange-500 to-red-600", 
      "from-green-500 to-teal-600",
      "from-purple-500 to-pink-600",
      "from-yellow-500 to-orange-600",
      "from-indigo-500 to-blue-600",
      "from-pink-500 to-red-600",
      "from-teal-500 to-green-600",
    ];
    return gradients[cityId % gradients.length];
  };

  const CityCard = ({ city, isSelected }: { city: typeof cities[0], isSelected: boolean }) => (
    <div
      data-testid={`city-card-${city.id}`}
      onClick={() => {
        onCityChange(city.id);
        setOpen(false);
      }}
      className={cn(
        "relative overflow-hidden rounded-xl cursor-pointer transition-all duration-300 group",
        "bg-gradient-to-br", getCityGradient(city.id),
        "hover:scale-105 hover:shadow-xl border-2",
        isSelected ? "border-white/60 ring-2 ring-white/30" : "border-white/20 hover:border-white/40"
      )}
    >
      <div className="relative p-4 h-24 flex flex-col justify-between bg-black/20 group-hover:bg-black/10 transition-colors">
        <div className="flex items-start justify-between">
          <div className="text-2xl">
            {getCityIcon(city.id)}
          </div>
          {isSelected && (
            <div className="bg-white/20 rounded-full p-1">
              <Star className="h-3 w-3 text-white fill-current" />
            </div>
          )}
        </div>
        <div>
          <h3 className="font-semibold text-white text-sm truncate">
            {city.name}
          </h3>
          <p className="text-white/80 text-xs truncate">
            {city.country}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          data-testid="city-selector-trigger"
          variant="outline"
          className={cn(
            "bg-gradient-to-r from-slate-800 to-slate-700 hover:from-slate-700 hover:to-slate-600",
            "border-slate-600 hover:border-slate-500 text-white",
            "flex items-center space-x-3 w-full sm:w-auto justify-between",
            "rounded-xl px-4 py-3 shadow-lg transition-all duration-300"
          )}
        >
          <div className="flex items-center space-x-3">
            {selectedCity ? (
              <>
                <div className="text-2xl">
                  {getCityIcon(selectedCity.id)}
                </div>
                <div className="text-left">
                  <div className="text-sm font-medium truncate max-w-32 sm:max-w-none">
                    {selectedCity.name}
                  </div>
                  <div className="text-xs text-white/70 truncate">
                    {selectedCity.country}
                  </div>
                </div>
              </>
            ) : (
              <>
                <Globe className="h-5 w-5 text-blue-400" />
                <div className="text-left">
                  <div className="text-sm font-medium">Choose Destination</div>
                  <div className="text-xs text-white/70">Select a city to explore</div>
                </div>
              </>
            )}
          </div>
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DialogTrigger>
      
      <DialogContent className="w-[95vw] max-w-2xl bg-slate-900 border-slate-700 text-white max-h-[85vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-center mb-4 flex items-center justify-center space-x-2">
            <MapPin className="h-6 w-6 text-blue-400" />
            <span>Choose Your Destination</span>
          </DialogTitle>
        </DialogHeader>
        
        {/* Search Bar */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            data-testid="city-search-input"
            placeholder="Search cities, countries..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="pl-10 bg-slate-800 border-slate-600 focus:border-blue-400 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        <div className="space-y-6 overflow-y-auto max-h-[60vh] pr-2">
          {/* Popular Cities Section */}
          {popularCities.length > 0 && (
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Star className="h-4 w-4 text-yellow-400" />
                <h3 className="font-semibold text-lg">Popular Destinations</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {popularCities.map((city) => (
                  <CityCard 
                    key={city.id} 
                    city={city} 
                    isSelected={selectedCityId === city.id}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Other Cities Section */}
          {otherCities.length > 0 && (
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Globe className="h-4 w-4 text-blue-400" />
                <h3 className="font-semibold text-lg">All Destinations</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {otherCities.map((city) => (
                  <div
                    key={city.id}
                    data-testid={`city-option-${city.id}`}
                    onClick={() => {
                      onCityChange(city.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-all duration-200",
                      "hover:bg-slate-800 border border-slate-700 hover:border-slate-600",
                      selectedCityId === city.id && "bg-slate-800 border-blue-500"
                    )}
                  >
                    <div className="text-xl">
                      {getCityIcon(city.id)}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm">{city.name}</div>
                      <div className="text-xs text-slate-400">{city.country}</div>
                    </div>
                    {selectedCityId === city.id && (
                      <Star className="h-4 w-4 text-blue-400 fill-current" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {filteredCities.length === 0 && (
            <div className="text-center py-12">
              <Globe className="h-12 w-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 text-lg">No cities found</p>
              <p className="text-slate-500 text-sm">Try searching with different keywords</p>
            </div>
          )}

          {/* Add City Option */}
          <div className="border-t border-slate-700 pt-4">
            <AddCityModal onCityAdded={() => setOpen(false)} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}