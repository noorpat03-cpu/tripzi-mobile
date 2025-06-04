import { useQuery } from "@tanstack/react-query";
import { Thermometer, Clock, Droplets } from "lucide-react";

interface TemperatureData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  description: string;
  cityName: string;
  localTime: string;
}

interface CityTemperatureProps {
  cityName: string;
}

export default function CityTemperature({ cityName }: CityTemperatureProps) {
  const { data: temperature, isLoading, error } = useQuery<TemperatureData>({
    queryKey: ['/api/temperature', cityName],
    queryFn: async () => {
      const response = await fetch(`/api/temperature/${encodeURIComponent(cityName)}`);
      if (!response.ok) {
        throw new Error('Temperature data not available');
      }
      return response.json();
    },
    refetchInterval: 10 * 60 * 1000, // Refresh every 10 minutes
    staleTime: 10 * 60 * 1000, // Consider data stale after 10 minutes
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

  if (error || !temperature) {
    return null;
  }

  return (
    <div className="flex items-center gap-4 text-sm text-gray-300 mt-1">
      <div className="flex items-center gap-1">
        <Thermometer className="w-4 h-4 text-red-400" />
        <span>{temperature.temperature}°C</span>
      </div>
      <div className="flex items-center gap-1">
        <Clock className="w-4 h-4 text-blue-400" />
        <span>{temperature.localTime}</span>
      </div>
      <div className="flex items-center gap-1">
        <Droplets className="w-3 h-3 text-blue-300" />
        <span className="text-xs">{temperature.humidity}%</span>
      </div>
      <span className="text-xs text-gray-500 capitalize">{temperature.description}</span>
    </div>
  );
}