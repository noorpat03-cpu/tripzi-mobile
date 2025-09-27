import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  MessageCircle, 
  Calendar, 
  X, 
  Maximize2, 
  Minimize2,
  Bot,
  MapPin,
  Settings,
  Volume2,
  VolumeX,
  ArrowLeft
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import type { City } from "@shared/schema";

// Import existing components
import SmartTripPlanner from "./smart-trip-planner";
import ComprehensiveTripPlanner from "./comprehensive-trip-planner";
import AITravelGuru from "./ai-travel-guru";

interface UnifiedAIInterfaceProps {
  isOpen: boolean;
  onClose: () => void;
  onToggle: () => void;
  selectedCity?: City;
  initialMode?: InterfaceMode; // Allow parent to specify initial mode
}

type InterfaceMode = 'selection' | 'companion' | 'planner';

export default function UnifiedAIInterface({
  isOpen,
  onClose,
  onToggle,
  selectedCity,
  initialMode
}: UnifiedAIInterfaceProps) {
  // Always start with selection mode to fix stacking issue
  const [mode, setMode] = useState<InterfaceMode>('selection');
  const [isMaximized, setIsMaximized] = useState(false);
  const [plannerTab, setPlannerTab] = useState('smart');
  const [defaultPreference, setDefaultPreference] = useState<'companion' | 'planner' | null>(null);
  
  // Load default preference on mount
  useEffect(() => {
    console.log('🔍 UNIFIED INTERFACE DEBUG:', { 
      mode: mode,
      initialMode: initialMode,
      isOpen: isOpen,
      selectedCity: selectedCity,
      windowExists: typeof window !== 'undefined'
    });
    
    if (typeof window === 'undefined') return;
    
    // If initialMode is provided, use it directly
    if (initialMode) {
      console.log('Setting mode from initialMode:', initialMode);
      setMode(initialMode);
      return;
    }
    
    const pref = localStorage.getItem('ai-interface-default');
    if (pref === 'companion' || pref === 'planner') {
      setDefaultPreference(pref);
      // If there's a default preference, go directly to that mode
      console.log('Setting mode from localStorage:', pref);
      setMode(pref);
    } else {
      // Stay in selection mode
      console.log('Staying in selection mode');
      setDefaultPreference(null);
    }
  }, [initialMode, mode, isOpen]);
  const { toast } = useToast();

  // Get cities for planner mode
  const { data: cities = [], isLoading: citiesLoading, error: citiesError } = useQuery<City[]>({
    queryKey: ["/api/cities"],
    enabled: mode === 'planner'
  });

  // Use provided selected city or default to first city
  const currentCity = selectedCity || cities[0];

  // Mobile detection
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

  // Handle default preference changes
  const handleDefaultPreferenceChange = (preference: 'companion' | 'planner' | null) => {
    setDefaultPreference(preference);
    if (preference) {
      localStorage.setItem('ai-interface-default', preference);
    } else {
      localStorage.removeItem('ai-interface-default');
    }
    toast({
      title: preference ? `Default set to ${preference}` : 'Default preference cleared',
      description: preference ? `You'll see ${preference} by default when opening AI Guide` : 'You\'ll see the selection screen by default',
    });
  };

  // Handle mode switching
  const handleModeSwitch = (newMode: InterfaceMode) => {
    setMode(newMode);
    
    // Only show toast for companion/planner switches, not selection
    if (newMode !== 'selection') {
      toast({
        title: newMode === 'companion' ? "AI Companion Mode" : "Trip Planner Mode",
        description: newMode === 'companion' 
          ? "Chat with your AI travel assistant" 
          : "Structure your trip with planning tools",
      });
    }
  };

  const goBackToSelection = () => {
    setMode('selection');
  };

  // Maximize/minimize for better mobile experience
  const handleMaximize = () => {
    setIsMaximized(!isMaximized);
  };

  if (!isOpen) return null;

  const containerClasses = isMaximized && isMobile
    ? "fixed inset-0 z-50 bg-black"
    : isMobile
      ? "fixed inset-x-4 bottom-4 top-20 z-50"
      : "w-full max-w-2xl";

  return (
    <Card className={`${containerClasses} border-gray-700 bg-netflix-dark text-white shadow-2xl`}>
      {/* SELECTION SCREEN */}
      {mode === 'selection' && (
        <>
          <CardHeader className="pb-3 border-b border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Bot className="w-6 h-6 text-purple-500" />
                <div>
                  <CardTitle className="text-lg">AI Guide</CardTitle>
                  <p className="text-sm text-gray-400">Choose your AI assistant</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {isMobile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleMaximize}
                    className="text-gray-400 hover:text-white"
                    data-testid="button-maximize"
                  >
                    {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-gray-400 hover:text-white"
                  data-testid="button-close-unified"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="p-6">
            <div className="space-y-6">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold mb-2">Select AI Assistant</h3>
                <p className="text-sm text-gray-400">Choose how you want to interact with your AI travel guide</p>
              </div>
              
              {/* Companion Button */}
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border border-gray-600 rounded-lg hover:border-red-500 transition-colors">
                  <div className="flex items-start space-x-3">
                    <MessageCircle className="w-5 h-5 text-red-500 mt-1" />
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h4 className="font-semibold">AI Companion</h4>
                        <div className="flex items-center space-x-2">
                          <Label htmlFor="companion-default" className="text-xs text-gray-400">Make default</Label>
                          <Switch
                            id="companion-default"
                            checked={defaultPreference === 'companion'}
                            onCheckedChange={(checked) => handleDefaultPreferenceChange(checked ? 'companion' : null)}
                            data-testid="switch-companion-default"
                          />
                        </div>
                      </div>
                      <p className="text-sm text-gray-400 mt-1">Chat with your AI for instant travel advice, restaurant recommendations, and real-time assistance</p>
                      <Button
                        onClick={() => handleModeSwitch('companion')}
                        className="bg-red-600 hover:bg-red-700 mt-3"
                        data-testid="button-select-companion"
                      >
                        Start Companion
                      </Button>
                    </div>
                  </div>
                </div>
                
                {/* Planning Button */}
                <div className="flex items-center justify-between p-4 border border-gray-600 rounded-lg hover:border-blue-500 transition-colors">
                  <div className="flex items-start space-x-3">
                    <Calendar className="w-5 h-5 text-blue-500 mt-1" />
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h4 className="font-semibold">Trip Planner</h4>
                        <div className="flex items-center space-x-2">
                          <Label htmlFor="planner-default" className="text-xs text-gray-400">Make default</Label>
                          <Switch
                            id="planner-default"
                            checked={defaultPreference === 'planner'}
                            onCheckedChange={(checked) => handleDefaultPreferenceChange(checked ? 'planner' : null)}
                            data-testid="switch-planner-default"
                          />
                        </div>
                      </div>
                      <p className="text-sm text-gray-400 mt-1">Use structured planning tools to create detailed itineraries and organize your trips</p>
                      <Button
                        onClick={() => handleModeSwitch('planner')}
                        className="bg-blue-600 hover:bg-blue-700 mt-3"
                        data-testid="button-select-planner"
                      >
                        Start Planner
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              
              {defaultPreference && (
                <div className="text-center pt-4 border-t border-gray-700">
                  <p className="text-xs text-gray-400">
                    Default: <span className="text-white capitalize">{defaultPreference}</span> mode
                    {' | '}
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => handleDefaultPreferenceChange(null)}
                      className="text-red-400 hover:text-red-300 p-0 h-auto text-xs"
                    >
                      Clear default
                    </Button>
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </>
      )}

      {/* COMPANION SCREEN */}
      {mode === 'companion' && (
        <>
          {(() => {
            console.log('🔴 RENDERING COMPANION MODE - selectedCity:', currentCity);
            return null;
          })()}
          <CardHeader className="pb-3 border-b border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goBackToSelection}
                  className="text-gray-400 hover:text-white"
                  data-testid="button-back-to-selection"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Bot className="w-6 h-6 text-red-500" />
                <div>
                  <CardTitle className="text-lg">AI Travel Companion</CardTitle>
                  {currentCity && (
                    <p className="text-sm text-gray-400 flex items-center">
                      <MapPin className="w-3 h-3 mr-1" />
                      {currentCity.name}
                    </p>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {isMobile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleMaximize}
                    className="text-gray-400 hover:text-white"
                    data-testid="button-maximize"
                  >
                    {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-gray-400 hover:text-white"
                  data-testid="button-close-unified"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="p-0">
            <div className="h-96 md:h-[500px] relative bg-red-900 flex items-center justify-center">
              <div className="text-white text-center">
                <h3>🔧 COMPANION MODE TEST</h3>
                <p>If you can see this, companion mode rendering works!</p>
                <p>Current city: {currentCity?.name || 'None'}</p>
                <div className="mt-4 p-4 bg-black/50 rounded">
                  <p className="text-sm">Next: Fix AITravelGuru embedded mode</p>
                </div>
              </div>
            </div>
          </CardContent>
        </>
      )}

      {/* PLANNER SCREEN */}
      {mode === 'planner' && (
        <>
          <CardHeader className="pb-3 border-b border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goBackToSelection}
                  className="text-gray-400 hover:text-white"
                  data-testid="button-back-to-selection"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Calendar className="w-6 h-6 text-blue-500" />
                <div>
                  <CardTitle className="text-lg">Trip Planner</CardTitle>
                  {currentCity && (
                    <p className="text-sm text-gray-400 flex items-center">
                      <MapPin className="w-3 h-3 mr-1" />
                      {currentCity.name}
                    </p>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {isMobile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleMaximize}
                    className="text-gray-400 hover:text-white"
                    data-testid="button-maximize"
                  >
                    {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-gray-400 hover:text-white"
                  data-testid="button-close-unified"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="p-0">
            <div className="h-96 md:h-[500px] overflow-hidden">
              {citiesLoading ? (
                // Loading state
                <div className="flex items-center justify-center h-full text-gray-400">
                  <div className="text-center">
                    <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-sm">Loading trip planner...</p>
                  </div>
                </div>
              ) : citiesError ? (
                // Error state
                <div className="flex items-center justify-center h-full text-gray-400">
                  <div className="text-center">
                    <div className="text-red-500 mb-4">⚠️</div>
                    <p className="text-sm">Failed to load cities</p>
                    <p className="text-xs text-gray-500 mt-2">Please check your connection</p>
                  </div>
                </div>
              ) : !currentCity ? (
                // No cities available
                <div className="flex items-center justify-center h-full text-gray-400">
                  <div className="text-center">
                    <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-500" />
                    <p className="text-sm">No cities available</p>
                    <p className="text-xs text-gray-500 mt-2">Please add destinations to plan trips</p>
                  </div>
                </div>
              ) : (
                // Planner interface
                <Tabs value={plannerTab} onValueChange={setPlannerTab} className="h-full">
                  <TabsList className="grid w-full grid-cols-2 bg-netflix-gray/20">
                    <TabsTrigger 
                      value="smart" 
                      className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
                      data-testid="tab-smart-planner"
                    >
                      Smart Planner
                    </TabsTrigger>
                    <TabsTrigger 
                      value="comprehensive" 
                      className="data-[state=active]:bg-blue-600 data-[state=active]:text-white"
                      data-testid="tab-comprehensive-planner"
                    >
                      Full Planner
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="smart" className="h-full mt-0 overflow-y-auto">
                    <SmartTripPlanner selectedCity={currentCity} />
                  </TabsContent>
                  
                  <TabsContent value="comprehensive" className="h-full mt-0 overflow-y-auto">
                    <ComprehensiveTripPlanner selectedCityId={currentCity.id} />
                  </TabsContent>
                </Tabs>
              )}
            </div>
          </CardContent>
        </>
      )}
    </Card>
  );
}

