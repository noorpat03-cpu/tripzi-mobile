import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  Thermometer, 
  Clock, 
  DollarSign,
  Cloud,
  CloudRain,
  CloudSnow,
  Sun,
  CloudDrizzle,
  CloudFog,
  CloudLightning
} from "lucide-react";
import { getCurrencyForCountry } from "@shared/currency-data";

interface CityEnvironmentalData {
  temperature: number | null;
  description: string;
  localTime: string;
  timezone: string;
  country?: string;
  weatherCode?: number;
}

interface CityEnvironmentalBarProps {
  cityName: string;
  variant?: "light" | "dark";
}

// Weather icon selector
const getWeatherIcon = (description: string = "") => {
  const desc = description.toLowerCase();
  if (desc.includes("clear") || desc.includes("sun")) return <Sun className="w-4 h-4" />;
  if (desc.includes("rain") || desc.includes("shower")) return <CloudRain className="w-4 h-4" />;
  if (desc.includes("drizzle")) return <CloudDrizzle className="w-4 h-4" />;
  if (desc.includes("snow")) return <CloudSnow className="w-4 h-4" />;
  if (desc.includes("fog") || desc.includes("mist")) return <CloudFog className="w-4 h-4" />;
  if (desc.includes("thunder") || desc.includes("storm")) return <CloudLightning className="w-4 h-4" />;
  return <Cloud className="w-4 h-4" />;
};

export default function CityEnvironmentalBar({ cityName, variant = "dark" }: CityEnvironmentalBarProps) {
  const [isCelsius, setIsCelsius] = useState(true);
  const [currentTime, setCurrentTime] = useState<string>("");

  const { data: envData, isLoading } = useQuery<CityEnvironmentalData>({
    queryKey: ['/api/weather', cityName],
    queryFn: async () => {
      const response = await fetch(`/api/weather/${encodeURIComponent(cityName)}`);
      if (!response.ok) {
        throw new Error('Environmental data not available');
      }
      return response.json();
    },
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
    staleTime: 5 * 60 * 1000,
  });

  // Update time every 60 seconds
  useEffect(() => {
    if (envData?.localTime) {
      setCurrentTime(envData.localTime);
    }
  }, [envData?.localTime]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (envData?.timezone) {
        const now = new Date();
        const time = now.toLocaleString('en-US', {
          timeZone: envData.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
        setCurrentTime(time);
      }
    }, 60000); // Update every 60 seconds

    return () => clearInterval(interval);
  }, [envData?.timezone]);

  // Get currency from country data (from weather API response)
  const currency = envData?.country ? getCurrencyForCountry(envData.country) : getCurrencyForCountry(cityName);

  // Convert temperature
  const getTemperature = () => {
    if (envData?.temperature === null || envData?.temperature === undefined) return null;
    if (isCelsius) return envData.temperature;
    return Math.round((envData.temperature * 9/5) + 32);
  };

  const textColorClass = variant === "dark" 
    ? "text-white/90" 
    : "text-gray-700";
  
  const iconColorClass = variant === "dark"
    ? "text-white/80"
    : "text-gray-600";

  if (isLoading) {
    return (
      <div className={`flex items-center gap-4 text-sm ${textColorClass} mt-1`}>
        <div className="flex items-center gap-1">
          <Thermometer className={`w-4 h-4 ${iconColorClass}`} />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (!envData && !currency) {
    return null;
  }

  const temp = getTemperature();

  return (
    <div className={`flex items-center gap-3 sm:gap-4 text-xs sm:text-sm ${textColorClass} mt-1.5 flex-wrap`}>
      {/* Currency */}
      {currency && (
        <div className="flex items-center gap-1" data-testid="city-currency">
          <DollarSign className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${iconColorClass}`} />
          <span className="font-medium">{currency.symbol} {currency.code}</span>
        </div>
      )}

      {/* Temperature with C/F toggle */}
      {temp !== null && (
        <button
          onClick={() => setIsCelsius(!isCelsius)}
          className={`flex items-center gap-1 hover:opacity-80 transition-opacity cursor-pointer`}
          data-testid="temperature-toggle"
        >
          <Thermometer className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${variant === "dark" ? "text-red-400" : "text-red-500"}`} />
          <span className="font-medium">
            {temp}°{isCelsius ? 'C' : 'F'}
          </span>
        </button>
      )}

      {/* Weather with icon */}
      {envData?.description && (
        <div className="flex items-center gap-1" data-testid="weather-condition">
          <span className={iconColorClass}>
            {getWeatherIcon(envData.description)}
          </span>
          <span className="capitalize text-xs sm:text-sm">{envData.description}</span>
        </div>
      )}

      {/* Local Time */}
      {currentTime && (
        <div className="flex items-center gap-1" data-testid="local-time">
          <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${variant === "dark" ? "text-blue-400" : "text-blue-500"}`} />
          <span className="font-medium">{currentTime}</span>
        </div>
      )}
    </div>
  );
}
