import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Settings, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import type { City } from "@shared/schema";

interface DefaultCitySelectorProps {
  cities: City[];
  onDefaultCityChange: (cityId: number) => void;
}

export default function DefaultCitySelector({ cities, onDefaultCityChange }: DefaultCitySelectorProps) {
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  // Get user's default city for authenticated users
  const { data: userDefaultCity } = useQuery<{ defaultCity: City | null }>({
    queryKey: ["/api/user/default-city"],
    enabled: isAuthenticated,
    retry: false,
  });

  // Update default city mutation for authenticated users
  const updateDefaultCityMutation = useMutation({
    mutationFn: (cityId: number) =>
      apiRequest("/api/user/default-city", "POST", { cityId }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/default-city"] });
      onDefaultCityChange(data.defaultCity.id);
      toast({
        title: "Default City Updated",
        description: `${data.defaultCity.name} is now your default city.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update default city",
        variant: "destructive",
      });
    },
  });

  const handleCitySelect = (cityId: string) => {
    const id = parseInt(cityId);
    setSelectedCityId(id);
    
    if (isAuthenticated) {
      updateDefaultCityMutation.mutate(id);
    } else {
      // Store in localStorage for anonymous users
      localStorage.setItem("lastSelectedCity", id.toString());
      onDefaultCityChange(id);
      toast({
        title: "City Preference Saved",
        description: `${cities.find(c => c.id === id)?.name} will be your default city.`,
      });
    }
  };

  const getCurrentDefaultCity = () => {
    if (isAuthenticated && userDefaultCity?.defaultCity) {
      return userDefaultCity.defaultCity.id.toString();
    }
    
    // For anonymous users, check localStorage
    const lastSelected = localStorage.getItem("lastSelectedCity");
    if (lastSelected && cities.find(c => c.id === parseInt(lastSelected))) {
      return lastSelected;
    }
    
    // Default to Tokyo (id: 1)
    return "1";
  };

  return (
    <Card className="bg-gradient-to-br from-blue-900/20 to-purple-900/20 border-gray-600">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg text-white flex items-center">
          <MapPin className="h-5 w-5 text-blue-400 mr-2" />
          {isAuthenticated ? "Default City" : "Preferred City"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <p className="text-sm text-gray-300">
            {isAuthenticated 
              ? "Set your default city to see when you visit the platform"
              : "Choose your preferred city (saved locally)"}
          </p>
          
          <Select
            value={getCurrentDefaultCity()}
            onValueChange={handleCitySelect}
            disabled={updateDefaultCityMutation.isPending}
          >
            <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
              <SelectValue placeholder="Select a city" />
            </SelectTrigger>
            <SelectContent className="bg-gray-800 border-gray-600">
              {cities.map((city) => (
                <SelectItem 
                  key={city.id} 
                  value={city.id.toString()}
                  className="text-white hover:bg-gray-700"
                >
                  <div className="flex items-center justify-between w-full">
                    <span>{city.name}, {city.country}</span>
                    {getCurrentDefaultCity() === city.id.toString() && (
                      <Check className="h-4 w-4 text-green-400 ml-2" />
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {!isAuthenticated && (
            <div className="text-xs text-gray-400 flex items-center">
              <Settings className="h-3 w-3 mr-1" />
              Sign in to sync preferences across devices
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}