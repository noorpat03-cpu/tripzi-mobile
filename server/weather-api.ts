// Weather and time data for cities using OpenWeather API with dynamic geocoding
import { geocodingManager } from './providers/geocoding';
import { getTimezoneFromCoordinates } from './timezone-lookup';

interface WeatherData {
  temperature: number | null;
  description: string;
  localTime: string;
  timezone: string;
  country?: string;
}

interface CityCoordinates {
  lat: number;
  lon: number;
  timezone: string;
  country?: string;
}

// In-memory cache for city coordinates (24-hour TTL)
const cityCoordinatesCache = new Map<string, { data: CityCoordinates; timestamp: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function getCityCoordinates(cityName: string): Promise<CityCoordinates | null> {
  // Check cache first
  const cached = cityCoordinatesCache.get(cityName.toLowerCase());
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log(`[WeatherAPI] Using cached coordinates for ${cityName}`);
    return cached.data;
  }

  // Use geocoding to get coordinates
  console.log(`[WeatherAPI] Geocoding city: ${cityName}`);
  const geocodingResult = await geocodingManager.validateCity(cityName);
  
  if (!geocodingResult.isValid || !geocodingResult.suggestedData) {
    console.log(`[WeatherAPI] Geocoding failed for ${cityName}`);
    return null;
  }

  const { latitude, longitude, country } = geocodingResult.suggestedData;
  
  // Get timezone for coordinates
  const timezoneResult = await getTimezoneFromCoordinates(latitude, longitude);
  
  const coordinates: CityCoordinates = {
    lat: latitude,
    lon: longitude,
    timezone: timezoneResult.timezone,
    country: country
  };

  // Cache the result
  cityCoordinatesCache.set(cityName.toLowerCase(), {
    data: coordinates,
    timestamp: Date.now()
  });

  console.log(`[WeatherAPI] Successfully geocoded ${cityName}: ${latitude}, ${longitude}, ${timezoneResult.timezone}`);
  return coordinates;
}

export async function getCurrentWeatherAndTime(cityName: string): Promise<WeatherData | null> {
  try {
    // Get coordinates dynamically via geocoding
    const coordinates = await getCityCoordinates(cityName);
    
    if (!coordinates) {
      console.log(`[WeatherAPI] Could not find coordinates for ${cityName}`);
      return null;
    }

    // Calculate accurate local time using timezone
    const now = new Date();
    const localTime = now.toLocaleString('en-US', {
      timeZone: coordinates.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const localDate = now.toLocaleDateString('en-US', {
      timeZone: coordinates.timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    // Get real weather data using OpenWeather API
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      return {
        temperature: null,
        description: localDate,
        localTime,
        timezone: coordinates.timezone,
        country: coordinates.country
      };
    }

    const weatherResponse = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${coordinates.lat}&lon=${coordinates.lon}&appid=${apiKey}&units=metric`
    );

    if (!weatherResponse.ok) {
      return {
        temperature: null,
        description: localDate,
        localTime,
        timezone: coordinates.timezone,
        country: coordinates.country
      };
    }

    const weatherData = await weatherResponse.json();
    
    return {
      temperature: Math.round(weatherData.main.temp),
      description: weatherData.weather[0].description,
      localTime,
      timezone: coordinates.timezone,
      country: coordinates.country
    };
    
  } catch (error) {
    console.error(`[WeatherAPI] Error fetching weather for ${cityName}:`, error);
    // Try to get coordinates even on error to return timezone info
    const coordinates = await getCityCoordinates(cityName);
    if (!coordinates) return null;
    
    const now = new Date();
    const localTime = now.toLocaleString('en-US', {
      timeZone: coordinates.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    
    const localDate = now.toLocaleDateString('en-US', {
      timeZone: coordinates.timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    return {
      temperature: null,
      description: localDate,
      localTime,
      timezone: coordinates.timezone,
      country: coordinates.country
    };
  }
}

function getWeatherDescription(weatherCode: number): string {
  const weatherMap: { [key: number]: string } = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail"
  };

  return weatherMap[weatherCode] || "Unknown";
}