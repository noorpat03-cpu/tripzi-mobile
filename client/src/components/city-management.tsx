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
      <DialogContent className="max-w-5xl max-h-[90vh] bg-gradient-to-br from-netflix-black via-gray-900 to-netflix-black border-2 border-red-600/30 shadow-2xl">
        <DialogHeader className="border-b border-gray-700 pb-6 mb-6">
          <DialogTitle className="text-white flex items-center text-3xl font-bold">
            <div className="p-3 bg-gradient-to-r from-red-600 to-red-700 rounded-xl mr-4 shadow-lg">
              <Settings className="h-7 w-7 text-white" />
            </div>
            <div>
              <div>{t('cityManagement')}</div>
              <div className="text-sm font-normal text-gray-400 mt-1">Advanced City Visibility Control</div>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Enhanced Statistics Dashboard */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-green-600/20 to-green-800/20 border-2 border-green-500/40 rounded-2xl p-6 text-center backdrop-blur-sm">
              <div className="text-3xl font-bold text-green-400 mb-2">
                {allCities.filter(city => !city.isHidden).length}
              </div>
              <div className="text-sm text-green-300 font-medium">Active Cities</div>
              <div className="w-full bg-green-900/30 rounded-full h-2 mt-3">
                <div 
                  className="bg-green-500 h-2 rounded-full transition-all duration-500" 
                  style={{width: `${(allCities.filter(city => !city.isHidden).length / Math.max(allCities.length, 1)) * 100}%`}}
                />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-red-600/20 to-red-800/20 border-2 border-red-500/40 rounded-2xl p-6 text-center backdrop-blur-sm">
              <div className="text-3xl font-bold text-red-400 mb-2">
                {allCities.filter(city => city.isHidden).length}
              </div>
              <div className="text-sm text-red-300 font-medium">Hidden Cities</div>
              <div className="w-full bg-red-900/30 rounded-full h-2 mt-3">
                <div 
                  className="bg-red-500 h-2 rounded-full transition-all duration-500" 
                  style={{width: `${(allCities.filter(city => city.isHidden).length / Math.max(allCities.length, 1)) * 100}%`}}
                />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-blue-600/20 to-blue-800/20 border-2 border-blue-500/40 rounded-2xl p-6 text-center backdrop-blur-sm">
              <div className="text-3xl font-bold text-blue-400 mb-2">
                {allCities.length}
              </div>
              <div className="text-sm text-blue-300 font-medium">Total Cities</div>
              <div className="w-full bg-blue-900/30 rounded-full h-2 mt-3">
                <div className="bg-blue-500 h-2 rounded-full w-full transition-all duration-500" />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-purple-600/20 to-purple-800/20 border-2 border-purple-500/40 rounded-2xl p-6 text-center backdrop-blur-sm">
              <div className="text-3xl font-bold text-purple-400 mb-2">
                {new Set(allCities.map(city => city.country)).size}
              </div>
              <div className="text-sm text-purple-300 font-medium">Countries</div>
              <div className="w-full bg-purple-900/30 rounded-full h-2 mt-3">
                <div className="bg-purple-500 h-2 rounded-full w-full transition-all duration-500" />
              </div>
            </div>
          </div>
          
          {/* Control Instructions */}
          <div className="bg-gradient-to-r from-gray-800/50 to-gray-700/50 border border-gray-600/50 rounded-xl p-4 backdrop-blur-sm">
            <p className="text-gray-300 text-sm leading-relaxed">
              <span className="font-semibold text-white">City Visibility Control:</span> Toggle cities on/off to control their appearance in the destination selector. Hidden cities remain in the database but won't appear in the main interface. Changes are applied instantly.
            </p>
          </div>
          
          {isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-28 bg-gradient-to-r from-gray-800 to-gray-700 rounded-2xl animate-pulse border border-gray-600" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-96 overflow-y-auto pr-2" style={{scrollbarWidth: 'thin', scrollbarColor: '#ef4444 #374151'}}>
              {allCities.map((city: City) => (
                <Card key={city.id} className={`
                  relative group transition-all duration-300 hover:scale-[1.02] cursor-pointer border-2 shadow-lg
                  ${city.isHidden 
                    ? 'bg-gradient-to-br from-gray-800 to-gray-900 border-red-500/60 hover:border-red-400/80' 
                    : 'bg-gradient-to-br from-gray-800 to-gray-700 border-green-500/60 hover:border-green-400/80'
                  }
                `}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        {/* Enhanced Status Indicator */}
                        <div className={`
                          relative w-6 h-6 rounded-full border-3 shadow-lg
                          ${city.isHidden 
                            ? 'bg-red-500 border-red-400 shadow-red-500/50' 
                            : 'bg-green-500 border-green-400 shadow-green-500/50'
                          }
                        `}>
                          <div className={`
                            absolute inset-1 rounded-full animate-pulse
                            ${city.isHidden ? 'bg-red-300/50' : 'bg-green-300/50'}
                          `} />
                        </div>
                        
                        <div>
                          <h4 className="font-bold text-white text-xl mb-1">{city.name}</h4>
                          <div className="flex items-center space-x-3">
                            <p className="text-gray-400 font-medium">{city.country}</p>
                            <span className="text-xs bg-gray-600/80 px-3 py-1 rounded-full font-mono">
                              {city.countryCode}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-4">
                        {/* Status Badge */}
                        <div className={`
                          px-4 py-2 rounded-xl font-bold text-sm shadow-lg
                          ${city.isHidden 
                            ? 'text-red-200 bg-gradient-to-r from-red-600/80 to-red-700/80 border border-red-500/50' 
                            : 'text-green-200 bg-gradient-to-r from-green-600/80 to-green-700/80 border border-green-500/50'
                          }
                        `}>
                          {city.isHidden ? t('hidden').toUpperCase() : t('visible').toUpperCase()}
                        </div>
                        
                        {/* Enhanced Switch */}
                        <Switch
                          checked={!city.isHidden}
                          onCheckedChange={() => handleToggleVisibility(city.id, city.isHidden)}
                          disabled={toggleVisibilityMutation.isPending}
                          className="data-[state=checked]:bg-green-600 scale-150 shadow-lg"
                        />
                        
                        {/* Icon with Background */}
                        <div className={`
                          p-3 rounded-xl shadow-lg transition-all duration-300
                          ${city.isHidden 
                            ? 'bg-gradient-to-r from-red-600/30 to-red-700/30 border border-red-500/40' 
                            : 'bg-gradient-to-r from-green-600/30 to-green-700/30 border border-green-500/40'
                          }
                        `}>
                          {city.isHidden ? (
                            <EyeOff className="h-6 w-6 text-red-400" />
                          ) : (
                            <Eye className="h-6 w-6 text-green-400" />
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                  
                  {/* Hover Effect Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-lg pointer-events-none" />
                </Card>
              ))}
            </div>
          )}
          
          {!isLoading && allCities.length === 0 && (
            <div className="text-center text-gray-400 py-16">
              <div className="bg-gradient-to-br from-gray-800 to-gray-700 rounded-full p-8 w-32 h-32 mx-auto mb-6 border-2 border-gray-600">
                <Settings className="h-16 w-16 opacity-50" />
              </div>
              <p className="text-2xl font-semibold mb-3 text-white">No Cities Available</p>
              <p className="text-gray-500 max-w-md mx-auto leading-relaxed">
                Cities will appear here once they're added to the system. The management interface will allow you to control their visibility.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}