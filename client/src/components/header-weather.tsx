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
  temperatureUnit: string;
}

interface HeaderWeatherProps {
  cityName: string;
  timezone?: string;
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

export default function HeaderWeather({ cityName, timezone }: HeaderWeatherProps) {
  const [currentTime, setCurrentTime] = useState<string>("");
  const [preferFahrenheit, setPreferFahrenheit] = useState<boolean>(false);

  // Update local time every minute
  useEffect(() => {
    const updateTime = () => {
      const cityTimezone = timezone || cityTimezones[cityName];
      if (cityTimezone) {
        const now = new Date();
        const localTime = now.toLocaleString('en-US', {
          timeZone: cityTimezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
        setCurrentTime(localTime);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);

    return () => clearInterval(interval);
  }, [cityName, timezone]);

  // Toggle temperature unit
  const toggleTemperatureUnit = () => {
    setPreferFahrenheit(!preferFahrenheit);
  };

  // Convert temperature based on user preference
  const getDisplayTemperature = (temp: number, originalUnit: string) => {
    const isCelsius = originalUnit === '°C';
    
    if (preferFahrenheit) {
      if (isCelsius) {
        return {
          temp: Math.round((temp * 9/5) + 32),
          unit: '°F'
        };
      }
      return { temp, unit: '°F' };
    } else {
      if (!isCelsius) {
        return {
          temp: Math.round((temp - 32) * 5/9),
          unit: '°C'
        };
      }
      return { temp, unit: '°C' };
    }
  };

  const { data: temperature } = useQuery<TemperatureData>({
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
    retry: false,
  });

  return (
    <div className="flex items-center gap-4 text-sm text-gray-300">
      {temperature && temperature.temperature > 0 && (() => {
        const displayTemp = getDisplayTemperature(temperature.temperature, temperature.temperatureUnit);
        return (
          <div className="flex items-center gap-1">
            <Thermometer className="w-4 h-4 text-red-400" />
            <button 
              onClick={toggleTemperatureUnit}
              className="hover:text-white transition-colors cursor-pointer border-b border-dotted border-gray-500 hover:border-white"
              title="Click to toggle between °C and °F"
            >
              {displayTemp.temp}{displayTemp.unit}
            </button>
          </div>
        );
      })()}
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
            timeZone: timezone || cityTimezones[cityName] || 'UTC',
            weekday: 'short',
            month: 'short',
            day: 'numeric'
          })}
        </span>
      </div>
    </div>
  );
}