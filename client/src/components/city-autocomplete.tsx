import { useState, useEffect } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { MapPin, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CityAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  testId?: string;
}

interface City {
  name: string;
  country: string;
  display_name: string;
  lat: string;
  lon: string;
}

export function CityAutocomplete({ 
  value, 
  onChange, 
  placeholder = "Enter city name",
  className,
  testId
}: CityAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState(value);

  useEffect(() => {
    setSearchQuery(value);
  }, [value]);

  useEffect(() => {
    if (searchQuery.length < 3) {
      setCities([]);
      return;
    }

    const fetchCities = async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/search/cities?q=${encodeURIComponent(searchQuery)}`);
        const data = await response.json();
        setCities(data || []);
      } catch (error) {
        console.error('Error fetching cities:', error);
        setCities([]);
      } finally {
        setLoading(false);
      }
    };

    const timeoutId = setTimeout(fetchCities, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleSelect = (city: City) => {
    const cityName = city.name || city.display_name.split(',')[0];
    const countryName = city.country || city.display_name.split(',').slice(-1)[0]?.trim();
    
    // Show "City, Country" format to avoid confusion
    const displayValue = countryName ? `${cityName}, ${countryName}` : cityName;
    
    onChange(displayValue);
    setSearchQuery(displayValue);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        <div className="relative">
          <Input
            value={searchQuery}
            onChange={(e) => {
              const newValue = e.target.value;
              setSearchQuery(newValue);
              // Only open dropdown when there are 3+ characters
              if (newValue.length >= 3) {
                setOpen(true);
              } else {
                setOpen(false);
              }
            }}
            onFocus={() => searchQuery.length >= 3 && setOpen(true)}
            placeholder={placeholder}
            className={cn("h-12", className)}
            data-testid={testId}
          />
          <MapPin className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
        <Command shouldFilter={false}>
          <CommandList>
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="ml-2 text-sm text-muted-foreground">Searching cities...</span>
              </div>
            ) : cities.length === 0 && searchQuery.length >= 3 ? (
              <CommandEmpty>No cities found. Type at least 3 characters to search.</CommandEmpty>
            ) : (
              <CommandGroup>
                {cities.map((city, index) => {
                  const cityName = city.name || city.display_name.split(',')[0];
                  const countryName = city.country || city.display_name.split(',').slice(-1)[0]?.trim();
                  
                  return (
                    <CommandItem
                      key={`${city.lat}-${city.lon}-${index}`}
                      value={cityName}
                      onSelect={() => handleSelect(city)}
                      className="cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 mr-2 text-muted-foreground flex-shrink-0" />
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-medium">{cityName}</span>
                        {countryName && (
                          <span className="text-sm text-muted-foreground truncate">• {countryName}</span>
                        )}
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
