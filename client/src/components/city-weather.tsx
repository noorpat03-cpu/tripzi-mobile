import { useQuery } from "@tanstack/react-query";
import { Thermometer, Clock } from "lucide-react";

interface WeatherData {
  temperature: number | null;
  description: string;
  localTime: string;
  timezone: string;
}

interface CityWeatherProps {
  cityName: string;
}

export default function CityWeather({ cityName }: CityWeatherProps) {
  const { data: weather, isLoading } = useQuery<WeatherData>({
    queryKey: ['/api/weather', cityName],
    queryFn: async () => {
      const response = await fetch(`/api/weather/${encodeURIComponent(cityName)}`);
      if (!response.ok) {
        throw new Error('Weather data not available');
      }
      return response.json();
    },
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
    staleTime: 5 * 60 * 1000, // Consider data stale after 5 minutes
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-4 text-sm text-gray-400 mt-1">
        <div className="flex items-center gap-1">
          <Thermometer className="w-4 h-4" />
          <span>Loading...</span>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="w-4 h-4" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (!weather) {
    return null;
  }

  return (
    <div className="flex items-center gap-4 text-sm text-gray-300 mt-1">
      {weather.temperature !== null && (
        <div className="flex items-center gap-1">
          <Thermometer className="w-4 h-4 text-red-400" />
          <span>{weather.temperature}°C</span>
        </div>
      )}
      <div className="flex items-center gap-1">
        <Clock className="w-4 h-4 text-blue-400" />
        <span>{weather.localTime}</span>
      </div>
      <span className="text-xs text-gray-500 capitalize">{weather.description}</span>
    </div>
  );
}