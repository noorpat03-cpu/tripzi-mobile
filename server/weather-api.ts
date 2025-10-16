// Weather and time data for cities using OpenWeather API
interface WeatherData {
  temperature: number | null;
  description: string;
  localTime: string;
  timezone: string;
}

interface CityCoordinates {
  lat: number;
  lon: number;
  timezone: string;
}

// City coordinates and timezone data
const cityData: Record<string, CityCoordinates> = {
  "Tokyo": { lat: 35.6762, lon: 139.6503, timezone: "Asia/Tokyo" },
  "New York": { lat: 40.7128, lon: -74.0060, timezone: "America/New_York" },
  "Paris": { lat: 48.8566, lon: 2.3522, timezone: "Europe/Paris" },
  "London": { lat: 51.5074, lon: -0.1278, timezone: "Europe/London" },
  "Dubai": { lat: 25.2048, lon: 55.2708, timezone: "Asia/Dubai" },
  "Rome": { lat: 41.9028, lon: 12.4964, timezone: "Europe/Rome" },
  "Barcelona": { lat: 41.3851, lon: 2.1734, timezone: "Europe/Madrid" },
  "Amsterdam": { lat: 52.3676, lon: 4.9041, timezone: "Europe/Amsterdam" },
  "Istanbul": { lat: 41.0082, lon: 28.9784, timezone: "Europe/Istanbul" },
  "Madrid": { lat: 40.4168, lon: -3.7038, timezone: "Europe/Madrid" },
  "Seville": { lat: 37.3891, lon: -5.9845, timezone: "Europe/Madrid" },
  "Sevilla": { lat: 37.3891, lon: -5.9845, timezone: "Europe/Madrid" },
  "Berlin": { lat: 52.5200, lon: 13.4050, timezone: "Europe/Berlin" },
  "Vienna": { lat: 48.2082, lon: 16.3738, timezone: "Europe/Vienna" },
  "Prague": { lat: 50.0755, lon: 14.4378, timezone: "Europe/Prague" },
  "Athens": { lat: 37.9838, lon: 23.7275, timezone: "Europe/Athens" },
  "Cairo": { lat: 30.0444, lon: 31.2357, timezone: "Africa/Cairo" },
  "Luxor": { lat: 25.6872, lon: 32.6396, timezone: "Africa/Cairo" },
  "Aswan": { lat: 24.0889, lon: 32.8998, timezone: "Africa/Cairo" },
  "Casablanca": { lat: 33.5731, lon: -7.5898, timezone: "Africa/Casablanca" },
  "Tangier": { lat: 35.7595, lon: -5.8340, timezone: "Africa/Casablanca" },
  "Karachi": { lat: 24.8607, lon: 67.0011, timezone: "Asia/Karachi" },
  "Lahore": { lat: 31.5204, lon: 74.3587, timezone: "Asia/Karachi" },
  "Islamabad": { lat: 33.7380, lon: 73.0840, timezone: "Asia/Karachi" },
  "Gilgit": { lat: 35.9200, lon: 74.3100, timezone: "Asia/Karachi" },
  "Skardu": { lat: 35.2971, lon: 75.6333, timezone: "Asia/Karachi" },
  "Hunza": { lat: 36.3167, lon: 74.6500, timezone: "Asia/Karachi" },
  "Chitral": { lat: 35.8518, lon: 71.7864, timezone: "Asia/Karachi" },
  "Swat": { lat: 35.2227, lon: 72.4258, timezone: "Asia/Karachi" }
};

export async function getCurrentWeatherAndTime(cityName: string): Promise<WeatherData | null> {
  try {
    // Case-insensitive lookup
    const cityKey = Object.keys(cityData).find(key => key.toLowerCase() === cityName.toLowerCase());
    const coordinates = cityKey ? cityData[cityKey] : null;
    
    if (!coordinates) {
      console.log(`No coordinates found for ${cityName}`);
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
        timezone: coordinates.timezone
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
        timezone: coordinates.timezone
      };
    }

    const weatherData = await weatherResponse.json();
    
    return {
      temperature: Math.round(weatherData.main.temp),
      description: weatherData.weather[0].description,
      localTime,
      timezone: coordinates.timezone
    };
    
  } catch (error) {
    console.error(`Error fetching weather for ${cityName}:`, error);
    // Use case-insensitive lookup in error handler too
    const cityKey = Object.keys(cityData).find(key => key.toLowerCase() === cityName.toLowerCase());
    const coordinates = cityKey ? cityData[cityKey] : null;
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
      timezone: coordinates.timezone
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