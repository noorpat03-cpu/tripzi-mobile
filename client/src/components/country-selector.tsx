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
import type { Country } from "@shared/schema";

interface CountrySelectorProps {
  countries: Country[];
  selectedCountryId: number;
  onCountryChange: (countryId: number) => void;
}

export default function CountrySelector({
  countries,
  selectedCountryId,
  onCountryChange,
}: CountrySelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  
  const selectedCountry = countries.find(c => c.id === selectedCountryId);
  
  const filteredCountries = countries.filter(country =>
    country.name.toLowerCase().includes(searchValue.toLowerCase()) ||
    country.code.toLowerCase().includes(searchValue.toLowerCase())
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="bg-card hover:bg-gray-700 border-gray-600 flex items-center space-x-2 w-full sm:w-auto justify-between"
        >
          {selectedCountry ? (
            <>
              <img 
                src={selectedCountry.flagUrl} 
                alt={`${selectedCountry.name} flag`} 
                className="w-5 h-4 rounded object-cover"
              />
              <span className="text-sm truncate max-w-32 sm:max-w-none">
                {selectedCountry.name}
              </span>
            </>
          ) : (
            <span className="text-sm">Select Country</span>
          )}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 bg-card border-gray-600" align="start">
        <Command className="bg-card">
          <div className="flex items-center border-b border-gray-600 px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Input
              placeholder="Search countries..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="border-0 focus:ring-0 bg-transparent text-sm"
            />
          </div>
          <CommandList className="max-h-60 overflow-y-auto">
            <CommandEmpty className="py-6 text-center text-sm text-text-secondary">
              No country found.
            </CommandEmpty>
            <CommandGroup>
              {filteredCountries.map((country) => (
                <CommandItem
                  key={country.id}
                  value={country.name}
                  onSelect={() => {
                    onCountryChange(country.id);
                    setOpen(false);
                    setSearchValue("");
                  }}
                  className="flex items-center space-x-2 hover:bg-gray-700 cursor-pointer py-2"
                >
                  <img 
                    src={country.flagUrl} 
                    alt={`${country.name} flag`} 
                    className="w-5 h-4 rounded object-cover"
                  />
                  <span className="flex-1">{country.name}</span>
                  <span className="text-xs text-text-secondary">{country.code}</span>
                  <Check
                    className={cn(
                      "h-4 w-4",
                      selectedCountryId === country.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
