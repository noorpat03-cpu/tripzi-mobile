import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";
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
  const selectedCountry = countries.find(c => c.id === selectedCountryId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          className="bg-card hover:bg-gray-700 border-gray-600 flex items-center space-x-2"
        >
          {selectedCountry && (
            <img 
              src={selectedCountry.flagUrl} 
              alt={`${selectedCountry.name} flag`} 
              className="w-6 h-4 rounded object-cover"
            />
          )}
          <span className="text-sm">
            {selectedCountry?.name || "Select Country"}
          </span>
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-card border-gray-600">
        {countries.map((country) => (
          <DropdownMenuItem
            key={country.id}
            onClick={() => onCountryChange(country.id)}
            className="flex items-center space-x-2 hover:bg-gray-700 focus:bg-gray-700"
          >
            <img 
              src={country.flagUrl} 
              alt={`${country.name} flag`} 
              className="w-6 h-4 rounded object-cover"
            />
            <span>{country.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
