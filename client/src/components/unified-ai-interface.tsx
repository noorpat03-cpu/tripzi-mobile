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
  VolumeX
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
}

type InterfaceMode = 'companion' | 'planner';

export default function UnifiedAIInterface({
  isOpen,
  onClose,
  onToggle,
  selectedCity
}: UnifiedAIInterfaceProps) {
  const [mode, setMode] = useState<InterfaceMode>('companion');
  const [isMaximized, setIsMaximized] = useState(false);
  const [plannerTab, setPlannerTab] = useState('smart');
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

  // Handle mode switching
  const handleModeSwitch = (newMode: InterfaceMode) => {
    setMode(newMode);
    
    // Show a brief toast to indicate mode change
    toast({
      title: newMode === 'companion' ? "AI Companion Mode" : "Trip Planner Mode",
      description: newMode === 'companion' 
        ? "Chat with your AI travel assistant" 
        : "Structure your trip with planning tools",
    });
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
      <CardHeader className="pb-3 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {mode === 'companion' ? (
              <Bot className="w-6 h-6 text-red-500" />
            ) : (
              <Calendar className="w-6 h-6 text-blue-500" />
            )}
            <div>
              <CardTitle className="text-lg">
                {mode === 'companion' ? 'AI Travel Companion' : 'Trip Planner'}
              </CardTitle>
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

        {/* Mode Switch */}
        <div className="flex items-center justify-center space-x-4 pt-3">
          <div className="flex items-center space-x-2">
            <MessageCircle className={`w-4 h-4 ${mode === 'companion' ? 'text-red-500' : 'text-gray-500'}`} />
            <Label htmlFor="mode-switch" className="text-sm">Companion</Label>
          </div>
          
          <Switch
            id="mode-switch"
            checked={mode === 'planner'}
            onCheckedChange={(checked) => handleModeSwitch(checked ? 'planner' : 'companion')}
            className="data-[state=checked]:bg-blue-600"
            data-testid="switch-mode"
          />
          
          <div className="flex items-center space-x-2">
            <Label htmlFor="mode-switch" className="text-sm">Planner</Label>
            <Calendar className={`w-4 h-4 ${mode === 'planner' ? 'text-blue-500' : 'text-gray-500'}`} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Debug mode display */}
        <div className="absolute top-4 left-4 bg-red-500 text-white px-2 py-1 text-xs z-50 rounded">
          Mode: {mode}
        </div>
        
        {mode === 'companion' ? (
          // AI Companion Mode - Use the existing AI travel guru
          <div className="h-96 md:h-[500px] relative">
            <div className="absolute top-6 left-4 bg-green-500 text-white px-2 py-1 text-xs z-50 rounded">
              COMPANION ACTIVE
            </div>
            <AITravelGuru 
              navigateOnClose={false}
              forceOpen={true}
              embedded={true}
            />
          </div>
        ) : (
          // Trip Planner Mode
          <div className="h-96 md:h-[500px] overflow-hidden">
            <div className="absolute top-6 left-4 bg-blue-500 text-white px-2 py-1 text-xs z-50 rounded">
              PLANNER ACTIVE
            </div>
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
        )}
      </CardContent>
    </Card>
  );
}

