import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronDown, Search } from "lucide-react";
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

  // Group cities by country
  const citiesByCountry = filteredCities.reduce((acc, city) => {
    if (!acc[city.country]) {
      acc[city.country] = [];
    }
    acc[city.country].push(city);
    return acc;
  }, {} as Record<string, typeof cities>);

  const sortedCountries = Object.keys(citiesByCountry).sort();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="bg-card hover:bg-gray-700 border-gray-600 flex items-center space-x-2 w-full sm:w-auto justify-between"
        >
          {selectedCity ? (
            <>
              <div className="text-amber-400 mr-2">
                {getCityIcon(selectedCity.id)}
              </div>
              <span className="text-sm truncate max-w-32 sm:max-w-none">
                {selectedCity.name}, {selectedCity.country}
              </span>
            </>
          ) : (
            <span className="text-sm">Select City</span>
          )}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 bg-card border-gray-600" align="start">
        <Command className="bg-card">
          <div className="flex items-center border-b border-gray-600 px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Input
              placeholder="Search cities..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="border-0 focus:ring-0 bg-transparent text-sm"
            />
          </div>
          <CommandList className="max-h-60 overflow-y-auto">
            <CommandEmpty className="py-6 text-center text-sm text-text-secondary">
              No city found.
            </CommandEmpty>
            {sortedCountries.map((country) => (
              <CommandGroup key={country} heading={country} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-yellow-500">
                {citiesByCountry[country].map((city) => (
                  <CommandItem
                    key={city.id}
                    value={`${city.name}, ${city.country}`}
                    onSelect={() => {
                      onCityChange(city.id);
                      setOpen(false);
                    }}
                    className="cursor-pointer hover:bg-gray-700"
                  >
                    <div className="flex items-center space-x-2 w-full">
                      <div className="text-amber-400">
                        {getCityIcon(city.id)}
                      </div>
                      <span className="text-sm flex-1">{city.name}</span>
                      <Check
                        className={cn(
                          "ml-auto h-4 w-4",
                          selectedCityId === city.id ? "opacity-100" : "opacity-0"
                        )}
                      />
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            
            <div className="border-t border-gray-600 p-2">
              <AddCityModal onCityAdded={() => setOpen(false)} />
            </div>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}