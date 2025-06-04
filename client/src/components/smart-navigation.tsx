import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  ArrowRight, 
  Home, 
  Map, 
  Compass, 
  Calendar,
  MapPin,
  Clock,
  Thermometer
} from "lucide-react";
import type { City } from "@shared/schema";

interface SmartNavigationProps {
  selectedCityId: number;
  onCityChange: (cityId: number) => void;
}

export default function SmartNavigation({ selectedCityId, onCityChange }: SmartNavigationProps) {
  const [currentView, setCurrentView] = useState<'overview' | 'explore' | 'plan'>('overview');

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const currentCityIndex = cities.findIndex(city => city.id === selectedCityId);
  const currentCity = cities[currentCityIndex];
  
  const hasPrevious = currentCityIndex > 0;
  const hasNext = currentCityIndex < cities.length - 1;

  const navigatePrevious = () => {
    if (hasPrevious) {
      onCityChange(cities[currentCityIndex - 1].id);
    }
  };

  const navigateNext = () => {
    if (hasNext) {
      onCityChange(cities[currentCityIndex + 1].id);
    }
  };

  const navigationItems = [
    { key: 'overview', label: 'Overview', icon: Home },
    { key: 'explore', label: 'Explore', icon: Compass },
    { key: 'plan', label: 'Plan Trip', icon: Calendar },
  ];

  if (!currentCity) return null;

  return (
    <div className="space-y-4">
      {/* City Navigation Header */}
      <Card className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 border-gray-600">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={navigatePrevious}
                disabled={!hasPrevious}
                className="text-gray-400 hover:text-white disabled:opacity-30"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              
              <div className="text-center">
                <h2 className="text-xl font-bold text-white">{currentCity.name}</h2>
                <p className="text-sm text-gray-400 flex items-center justify-center">
                  <MapPin className="h-3 w-3 mr-1" />
                  {currentCity.country}
                </p>
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={navigateNext}
                disabled={!hasNext}
                className="text-gray-400 hover:text-white disabled:opacity-30"
              >
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center space-x-4 text-xs text-gray-400">
              <div className="flex items-center">
                <Clock className="h-3 w-3 mr-1" />
                <span>{currentCity.timezone}</span>
              </div>
              <Badge variant="outline" className="border-gray-600 text-gray-300">
                {currentCity.currency}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* View Navigation */}
      <div className="flex space-x-2 bg-card border border-gray-600 rounded-lg p-2">
        {navigationItems.map(({ key, label, icon: Icon }) => (
          <Button
            key={key}
            variant={currentView === key ? "default" : "ghost"}
            size="sm"
            onClick={() => setCurrentView(key as any)}
            className={
              currentView === key
                ? "bg-red-600 hover:bg-red-700 text-white flex-1"
                : "text-gray-400 hover:text-white hover:bg-gray-700 flex-1"
            }
          >
            <Icon className="h-4 w-4 mr-2" />
            {label}
          </Button>
        ))}
      </div>

      {/* City Quick Stats */}
      <Card className="bg-card border-gray-600">
        <CardContent className="p-4">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-white">{cities.length}</div>
              <div className="text-xs text-gray-400">Cities Available</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{currentCityIndex + 1}</div>
              <div className="text-xs text-gray-400">Current Position</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-500">★</div>
              <div className="text-xs text-gray-400">Featured</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation Hints */}
      <div className="flex justify-between text-xs text-gray-500">
        <span>
          {hasPrevious && `← ${cities[currentCityIndex - 1].name}`}
        </span>
        <span>
          {hasNext && `${cities[currentCityIndex + 1].name} →`}
        </span>
      </div>
    </div>
  );
}