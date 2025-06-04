import { useQuery } from "@tanstack/react-query";
import { Thermometer, Clock, Calendar } from "lucide-react";
import { useState, useEffect } from "react";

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

// City timezone mapping for accurate local time
const cityTimezones: Record<string, string> = {
  "Tokyo": "Asia/Tokyo",
  "New York": "America/New_York",
  "Paris": "Europe/Paris",
  "London": "Europe/London",
  "Dubai": "Asia/Dubai",
  "Rome": "Europe/Rome",
  "Barcelona": "Europe/Madrid",
  "Amsterdam": "Europe/Amsterdam",
  "Karachi": "Asia/Karachi",
  "Lahore": "Asia/Karachi",
  "Islamabad": "Asia/Karachi",
  "Sydney": "Australia/Sydney",
  "Berlin": "Europe/Berlin",
  "Prague": "Europe/Prague",
  "Vienna": "Europe/Vienna",
  "Budapest": "Europe/Budapest",
  "Istanbul": "Europe/Istanbul",
  "Bangkok": "Asia/Bangkok",
  "Mumbai": "Asia/Kolkata",
  "Singapore": "Asia/Singapore"
};

export default function CityTemperature({ cityName }: CityTemperatureProps) {
  const [currentTime, setCurrentTime] = useState<string>("");

  // Update local time every minute
  useEffect(() => {
    const updateTime = () => {
      const timezone = cityTimezones[cityName];
      if (timezone) {
        const now = new Date();
        const localTime = now.toLocaleString('en-US', {
          timeZone: timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
        setCurrentTime(localTime);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [cityName]);

  const { data: temperature, isLoading } = useQuery<TemperatureData>({
    queryKey: ['/api/temperature', cityName],
    queryFn: async () => {
      const response = await fetch(`/api/temperature/${encodeURIComponent(cityName)}`);
      if (!response.ok) {
        throw new Error('Temperature data not available');
      }
      return response.json();
    },
    refetchInterval: 10 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
    retry: false, // Don't retry if API key is missing
  });

  return (
    <div className="flex items-center gap-4 text-sm text-gray-300 mt-1">
      {temperature && !isLoading && (
        <div className="flex items-center gap-1">
          <Thermometer className="w-4 h-4 text-red-400" />
          <span>{temperature.temperature}°C</span>
        </div>
      )}
      {currentTime && (
        <div className="flex items-center gap-1">
          <Clock className="w-4 h-4 text-blue-400" />
          <span>{currentTime}</span>
        </div>
      )}
      <div className="flex items-center gap-1">
        <Calendar className="w-4 h-4 text-green-400" />
        <span className="text-xs">
          {new Date().toLocaleDateString('en-US', {
            timeZone: cityTimezones[cityName] || 'UTC',
            weekday: 'short',
            month: 'short',
            day: 'numeric'
          })}
        </span>
      </div>
    </div>
  );
}