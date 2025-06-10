import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Eye, EyeOff, Settings, Plus, Filter, MapPin, Globe2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useTranslation } from "@/hooks/use-translation";
import AddCityModal from "./add-city-modal";
import type { City } from "@shared/schema";

export default function CityManagement() {
  const [isOpen, setIsOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'visible' | 'hidden'>('all');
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

  // Filter cities based on selected mode
  const filteredCities = allCities.filter(city => {
    if (filterMode === 'visible') return !city.isHidden;
    if (filterMode === 'hidden') return city.isHidden;
    return true; // 'all'
  });

  // Statistics
  const visibleCount = allCities.filter(city => !city.isHidden).length;
  const hiddenCount = allCities.filter(city => city.isHidden).length;
  const totalCount = allCities.length;
  const countriesCount = new Set(allCities.map(city => city.country)).size;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <div className="px-2 py-1.5 text-sm text-gray-300 hover:text-white hover:bg-gray-800 focus:bg-gray-800 cursor-pointer flex items-center gap-2 rounded-sm w-full">
          <MapPin className="h-4 w-4 text-blue-400" />
          <div className="flex-1">
            <div className="font-medium">Manage Cities</div>
            <div className="text-xs text-gray-400">Add, hide, or show destinations</div>
          </div>
        </div>
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[95vh] bg-gradient-to-br from-netflix-black via-gray-900 to-netflix-black border-2 border-red-600/30 shadow-2xl overflow-hidden flex flex-col">
        <DialogHeader className="border-b border-gray-700 pb-4 flex-shrink-0">
          <DialogTitle className="text-white flex items-center justify-between text-2xl lg:text-3xl font-bold">
            <div className="flex items-center">
              <div className="p-2 lg:p-3 bg-gradient-to-r from-red-600 to-red-700 rounded-xl mr-3 lg:mr-4 shadow-lg">
                <Settings className="h-5 w-5 lg:h-7 lg:w-7 text-white" />
              </div>
              <div>
                <div>{t('cityManagement')}</div>
                <div className="text-xs lg:text-sm font-normal text-gray-400 mt-1">Advanced City Visibility Control</div>
              </div>
            </div>
            <AddCityModal />
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto space-y-4 lg:space-y-6 py-4">
          {/* Enhanced Clickable Statistics Dashboard */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 px-2 lg:px-0">
            <Card 
              className={`cursor-pointer transition-all duration-300 hover:scale-105 ${
                filterMode === 'visible' 
                  ? 'bg-gradient-to-br from-green-600/40 to-green-800/40 border-2 border-green-400 shadow-green-500/50' 
                  : 'bg-gradient-to-br from-green-600/20 to-green-800/20 border-2 border-green-500/40'
              } rounded-xl backdrop-blur-sm shadow-lg`}
              onClick={() => setFilterMode(filterMode === 'visible' ? 'all' : 'visible')}
            >
              <CardContent className="p-3 lg:p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <Eye className="h-4 w-4 lg:h-5 lg:w-5 text-green-400 mr-2" />
                  <div className="text-xl lg:text-2xl font-bold text-green-400">
                    {visibleCount}
                  </div>
                </div>
                <div className="text-xs lg:text-sm text-green-300 font-medium mb-2">Active Cities</div>
                <div className="w-full bg-green-900/30 rounded-full h-1.5 lg:h-2">
                  <div 
                    className="bg-green-500 h-1.5 lg:h-2 rounded-full transition-all duration-500" 
                    style={{width: `${(visibleCount / Math.max(totalCount, 1)) * 100}%`}}
                  />
                </div>
              </CardContent>
            </Card>
            
            <Card 
              className={`cursor-pointer transition-all duration-300 hover:scale-105 ${
                filterMode === 'hidden' 
                  ? 'bg-gradient-to-br from-red-600/40 to-red-800/40 border-2 border-red-400 shadow-red-500/50' 
                  : 'bg-gradient-to-br from-red-600/20 to-red-800/20 border-2 border-red-500/40'
              } rounded-xl backdrop-blur-sm shadow-lg`}
              onClick={() => setFilterMode(filterMode === 'hidden' ? 'all' : 'hidden')}
            >
              <CardContent className="p-3 lg:p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <EyeOff className="h-4 w-4 lg:h-5 lg:w-5 text-red-400 mr-2" />
                  <div className="text-xl lg:text-2xl font-bold text-red-400">
                    {hiddenCount}
                  </div>
                </div>
                <div className="text-xs lg:text-sm text-red-300 font-medium mb-2">Hidden Cities</div>
                <div className="w-full bg-red-900/30 rounded-full h-1.5 lg:h-2">
                  <div 
                    className="bg-red-500 h-1.5 lg:h-2 rounded-full transition-all duration-500" 
                    style={{width: `${(hiddenCount / Math.max(totalCount, 1)) * 100}%`}}
                  />
                </div>
              </CardContent>
            </Card>
            
            <Card 
              className={`cursor-pointer transition-all duration-300 hover:scale-105 ${
                filterMode === 'all' 
                  ? 'bg-gradient-to-br from-blue-600/40 to-blue-800/40 border-2 border-blue-400 shadow-blue-500/50' 
                  : 'bg-gradient-to-br from-blue-600/20 to-blue-800/20 border-2 border-blue-500/40'
              } rounded-xl backdrop-blur-sm shadow-lg`}
              onClick={() => setFilterMode('all')}
            >
              <CardContent className="p-3 lg:p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <MapPin className="h-4 w-4 lg:h-5 lg:w-5 text-blue-400 mr-2" />
                  <div className="text-xl lg:text-2xl font-bold text-blue-400">
                    {totalCount}
                  </div>
                </div>
                <div className="text-xs lg:text-sm text-blue-300 font-medium mb-2">Total Cities</div>
                <div className="w-full bg-blue-900/30 rounded-full h-1.5 lg:h-2">
                  <div className="bg-blue-500 h-1.5 lg:h-2 rounded-full w-full transition-all duration-500" />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-purple-600/20 to-purple-800/20 border-2 border-purple-500/40 rounded-xl backdrop-blur-sm shadow-lg">
              <CardContent className="p-3 lg:p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <Globe2 className="h-4 w-4 lg:h-5 lg:w-5 text-purple-400 mr-2" />
                  <div className="text-xl lg:text-2xl font-bold text-purple-400">
                    {countriesCount}
                  </div>
                </div>
                <div className="text-xs lg:text-sm text-purple-300 font-medium mb-2">Countries</div>
                <div className="w-full bg-purple-900/30 rounded-full h-1.5 lg:h-2">
                  <div className="bg-purple-500 h-1.5 lg:h-2 rounded-full w-full transition-all duration-500" />
                </div>
              </CardContent>
            </Card>
          </div>
          
          {/* Control Instructions with Filter Info */}
          <div className="bg-gradient-to-r from-gray-800/50 to-gray-700/50 border border-gray-600/50 rounded-xl p-3 lg:p-4 backdrop-blur-sm mx-2 lg:mx-0">
            <div className="flex items-center justify-between">
              <p className="text-gray-300 text-xs lg:text-sm leading-relaxed">
                <span className="font-semibold text-white">City Visibility Control:</span> Click statistics cards to filter cities. Toggle switches to change visibility instantly.
              </p>
              <div className="flex items-center space-x-2">
                <Filter className="h-4 w-4 text-gray-400" />
                <span className="text-xs text-gray-400 font-mono">
                  {filterMode === 'all' ? 'All Cities' : filterMode === 'visible' ? 'Active Only' : 'Hidden Only'}
                  {filteredCities.length !== totalCount && ` (${filteredCities.length}/${totalCount})`}
                </span>
              </div>
            </div>
          </div>
          
          {isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 px-2 lg:px-0">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-20 lg:h-24 bg-gradient-to-r from-gray-800 to-gray-700 rounded-xl animate-pulse border border-gray-600" />
              ))}
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 px-2 lg:px-0 h-full overflow-y-auto custom-scrollbar" 
                   style={{ maxHeight: 'calc(100vh - 500px)', minHeight: '300px' }}>
                {filteredCities.map((city: City) => (
                <Card key={city.id} className={`
                  relative group transition-all duration-300 hover:scale-[1.01] cursor-pointer border-2 shadow-lg
                  ${city.isHidden 
                    ? 'bg-gradient-to-br from-gray-800 to-gray-900 border-red-500/60 hover:border-red-400/80' 
                    : 'bg-gradient-to-br from-gray-800 to-gray-700 border-green-500/60 hover:border-green-400/80'
                  }
                `}>
                  <CardContent className="p-3 lg:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 lg:space-x-3 min-w-0 flex-1">
                        {/* Compact Status Indicator */}
                        <div className={`
                          w-3 h-3 lg:w-4 lg:h-4 rounded-full shadow-md flex-shrink-0
                          ${city.isHidden 
                            ? 'bg-red-500 shadow-red-500/50' 
                            : 'bg-green-500 shadow-green-500/50'
                          }
                        `} />
                        
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-white text-sm lg:text-lg mb-0.5 truncate">{city.name}</h4>
                          <div className="flex items-center space-x-2">
                            <p className="text-gray-400 text-xs lg:text-sm font-medium truncate">{city.country}</p>
                            <span className="text-xs bg-gray-600/80 px-2 py-0.5 rounded-full font-mono flex-shrink-0">
                              {city.countryCode}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2 lg:space-x-3 flex-shrink-0">
                        {/* Compact Status Badge */}
                        <div className={`
                          px-2 lg:px-3 py-1 rounded-lg font-bold text-xs shadow-md hidden sm:block
                          ${city.isHidden 
                            ? 'text-red-200 bg-gradient-to-r from-red-600/80 to-red-700/80' 
                            : 'text-green-200 bg-gradient-to-r from-green-600/80 to-green-700/80'
                          }
                        `}>
                          {city.isHidden ? t('hidden').toUpperCase() : t('visible').toUpperCase()}
                        </div>
                        
                        {/* Compact Switch */}
                        <Switch
                          checked={!city.isHidden}
                          onCheckedChange={() => handleToggleVisibility(city.id, city.isHidden)}
                          disabled={toggleVisibilityMutation.isPending}
                          className="data-[state=checked]:bg-green-600 scale-110 lg:scale-125"
                        />
                        
                        {/* Compact Icon */}
                        <div className={`
                          p-1.5 lg:p-2 rounded-lg shadow-md transition-all duration-300
                          ${city.isHidden 
                            ? 'bg-red-600/30 border border-red-500/40' 
                            : 'bg-green-600/30 border border-green-500/40'
                          }
                        `}>
                          {city.isHidden ? (
                            <EyeOff className="h-3 w-3 lg:h-4 lg:w-4 text-red-400" />
                          ) : (
                            <Eye className="h-3 w-3 lg:h-4 lg:w-4 text-green-400" />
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
            </div>
          )}
          
          {!isLoading && filteredCities.length === 0 && (
            <div className="text-center text-gray-400 py-16">
              <div className="bg-gradient-to-br from-gray-800 to-gray-700 rounded-full p-8 w-32 h-32 mx-auto mb-6 border-2 border-gray-600">
                {filterMode === 'all' ? (
                  <Settings className="h-16 w-16 opacity-50" />
                ) : filterMode === 'visible' ? (
                  <Eye className="h-16 w-16 opacity-50" />
                ) : (
                  <EyeOff className="h-16 w-16 opacity-50" />
                )}
              </div>
              <p className="text-2xl font-semibold mb-3 text-white">
                {filterMode === 'all' ? 'No Cities Available' : 
                 filterMode === 'visible' ? 'No Active Cities' : 'No Hidden Cities'}
              </p>
              <p className="text-gray-500 max-w-md mx-auto leading-relaxed">
                {filterMode === 'all' 
                  ? 'Cities will appear here once they\'re added to the system. Use the "Add City" button to get started.'
                  : filterMode === 'visible'
                  ? 'All cities are currently hidden. Click on city toggles or the Hidden Cities card to manage visibility.'
                  : 'All cities are currently visible. Toggle some cities off to hide them from the main interface.'
                }
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}