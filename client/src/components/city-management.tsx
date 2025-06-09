import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Eye, EyeOff, Settings } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useTranslation } from "@/hooks/use-translation";
import type { City } from "@shared/schema";

export default function CityManagement() {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  // Get all cities including hidden ones for management
  const { data: allCities = [], isLoading } = useQuery<City[]>({
    queryKey: ["/api/cities/all"],
    enabled: isOpen,
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ cityId, isHidden }: { cityId: number; isHidden: boolean }) => {
      const response = await fetch(`/api/cities/${cityId}/visibility`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isHidden }),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cities/all"] });
    },
  });

  const handleToggleVisibility = (cityId: number, currentlyHidden: boolean) => {
    toggleVisibilityMutation.mutate({ cityId, isHidden: !currentlyHidden });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
          <Settings className="h-4 w-4 mr-2" />
          {t('manageCities')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto bg-netflix-black border-gray-600">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center">
            <Settings className="mr-2 h-5 w-5" />
            {t('cityManagement')}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-gray-300 text-sm">
            Control which cities are visible in your travel destination list. Hidden cities won't appear in the main interface but can be restored anytime.
          </p>
          
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-800 rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {allCities.map((city: City) => (
                <Card key={city.id} className={`bg-card border-gray-600 ${city.isHidden ? 'opacity-60' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-2 h-2 rounded-full ${city.isHidden ? 'bg-gray-500' : 'bg-green-500'}`} />
                        <div>
                          <h4 className="font-medium text-white">{city.name}</h4>
                          <p className="text-sm text-gray-400">{city.country}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-400">
                          {city.isHidden ? t('hidden') : t('visible')}
                        </span>
                        <Switch
                          checked={!city.isHidden}
                          onCheckedChange={() => handleToggleVisibility(city.id, city.isHidden)}
                          disabled={toggleVisibilityMutation.isPending}
                        />
                        {city.isHidden ? (
                          <EyeOff className="h-4 w-4 text-gray-500" />
                        ) : (
                          <Eye className="h-4 w-4 text-green-500" />
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          
          <div className="pt-4 border-t border-gray-600">
            <p className="text-xs text-gray-500">
              Changes take effect immediately. Hidden cities will not appear in the main city selection.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}