import { useState, useEffect } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Plane, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AirportAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  testId?: string;
}

interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
  displayName: string;
}

export function AirportAutocomplete({ 
  value, 
  onChange, 
  placeholder = "Enter airport or city",
  className,
  testId
}: AirportAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState(value);

  useEffect(() => {
    setSearchQuery(value);
  }, [value]);

  useEffect(() => {
    if (searchQuery.length < 2) {
      setAirports([]);
      return;
    }

    const fetchAirports = async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/search/airports?q=${encodeURIComponent(searchQuery)}`);
        const data = await response.json();
        setAirports(data || []);
      } catch (error) {
        console.error('Error fetching airports:', error);
        setAirports([]);
      } finally {
        setLoading(false);
      }
    };

    const timeoutId = setTimeout(fetchAirports, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleSelect = (airport: Airport) => {
    // Return format: "City, Country" for consistency with city autocomplete
    const displayValue = airport.city 
      ? `${airport.city}, ${airport.country}` 
      : `${airport.iata}, ${airport.country}`;
    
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
              // Only open dropdown when there are 2+ characters
              if (newValue.length >= 2) {
                setOpen(true);
              } else {
                setOpen(false);
              }
            }}
            onFocus={() => searchQuery.length >= 2 && setOpen(true)}
            placeholder={placeholder}
            className={cn("h-12", className)}
            data-testid={testId}
          />
          <Plane className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
        <Command shouldFilter={false}>
          <CommandList>
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="ml-2 text-sm text-muted-foreground">Searching airports...</span>
              </div>
            ) : airports.length === 0 && searchQuery.length >= 2 ? (
              <CommandEmpty>No airports found. Try a city name or airport code.</CommandEmpty>
            ) : (
              <CommandGroup>
                {airports.map((airport, index) => {
                  return (
                    <CommandItem
                      key={`${airport.iata}-${index}`}
                      value={airport.iata}
                      onSelect={() => handleSelect(airport)}
                      className="cursor-pointer"
                    >
                      <Plane className="h-4 w-4 mr-2 text-blue-600 flex-shrink-0" />
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-semibold text-blue-600">{airport.iata}</span>
                        <span className="font-medium truncate">{airport.name}</span>
                        {airport.city && (
                          <span className="text-sm text-muted-foreground truncate">• {airport.city}</span>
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
