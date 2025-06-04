// Temperature service for authentic weather data
interface TemperatureData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  description: string;
  cityName: string;
  localTime: string;
}

interface CityCoordinates {
  lat: number;
  lon: number;
  timezone: string;
}

// Comprehensive city coordinates for temperature lookup
const cityCoordinates: Record<string, CityCoordinates> = {
  "Tokyo": { lat: 35.6762, lon: 139.6503, timezone: "Asia/Tokyo" },
  "New York": { lat: 40.7128, lon: -74.0060, timezone: "America/New_York" },
  "Paris": { lat: 48.8566, lon: 2.3522, timezone: "Europe/Paris" },
  "London": { lat: 51.5074, lon: -0.1278, timezone: "Europe/London" },
  "Dubai": { lat: 25.2048, lon: 55.2708, timezone: "Asia/Dubai" },
  "Rome": { lat: 41.9028, lon: 12.4964, timezone: "Europe/Rome" },
  "Barcelona": { lat: 41.3851, lon: 2.1734, timezone: "Europe/Madrid" },
  "Amsterdam": { lat: 52.3676, lon: 4.9041, timezone: "Europe/Amsterdam" },
  "Karachi": { lat: 24.8607, lon: 67.0011, timezone: "Asia/Karachi" },
  "Lahore": { lat: 31.5204, lon: 74.3587, timezone: "Asia/Karachi" },
  "Islamabad": { lat: 33.7380, lon: 73.0840, timezone: "Asia/Karachi" },
  "Sydney": { lat: -33.8688, lon: 151.2093, timezone: "Australia/Sydney" },
  "Berlin": { lat: 52.5200, lon: 13.4050, timezone: "Europe/Berlin" },
  "Prague": { lat: 50.0755, lon: 14.4378, timezone: "Europe/Prague" },
  "Vienna": { lat: 48.2082, lon: 16.3738, timezone: "Europe/Vienna" },
  "Budapest": { lat: 47.4979, lon: 19.0402, timezone: "Europe/Budapest" },
  "Istanbul": { lat: 41.0082, lon: 28.9784, timezone: "Europe/Istanbul" },
  "Bangkok": { lat: 13.7563, lon: 100.5018, timezone: "Asia/Bangkok" },
  "Mumbai": { lat: 19.0760, lon: 72.8777, timezone: "Asia/Kolkata" },
  "Singapore": { lat: 1.3521, lon: 103.8198, timezone: "Asia/Singapore" }
};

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

export async function getCurrentTemperature(cityName: string): Promise<TemperatureData | null> {
  try {
    const coordinates = cityCoordinates[cityName];
    if (!coordinates) {
      console.log(`No coordinates found for ${cityName}`);
      return null;
    }

    // Calculate accurate local time
    const now = new Date();
    const localTime = now.toLocaleString('en-US', {
      timeZone: coordinates.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // Get authentic weather data using OpenMeteo (no API key required)
    try {
      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coordinates.lat}&longitude=${coordinates.lon}&current_weather=true&hourly=temperature_2m,relativehumidity_2m&temperature_unit=celsius&timezone=${encodeURIComponent(coordinates.timezone)}`
      );

      if (!weatherResponse.ok) {
        console.log(`Weather API error: ${weatherResponse.status}`);
        return {
          temperature: 0,
          feelsLike: 0,
          humidity: 0,
          description: "Weather service unavailable",
          cityName,
          localTime
        };
      }

      const weatherData = await weatherResponse.json();
      
      if (weatherData.current_weather) {
        const currentTemp = Math.round(weatherData.current_weather.temperature);
        const currentHumidity = weatherData.hourly?.relativehumidity_2m?.[0] || 50;
        const weatherCode = weatherData.current_weather.weathercode;
        
        return {
          temperature: currentTemp,
          feelsLike: currentTemp, // OpenMeteo doesn't provide feels_like directly
          humidity: currentHumidity,
          description: getWeatherDescription(weatherCode),
          cityName,
          localTime
        };
      }
    } catch (fetchError) {
      console.error(`Weather fetch error for ${cityName}:`, fetchError);
    }

    // Fallback return
    return {
      temperature: 0,
      feelsLike: 0,
      humidity: 0,
      description: "Weather service unavailable",
      cityName,
      localTime
    };
    
  } catch (error) {
    console.error(`Error processing temperature request for ${cityName}:`, error);
    return null;
  }
}

export function getCityTimezone(cityName: string): string | null {
  return cityCoordinates[cityName]?.timezone || null;
}

export function getCityCoordinates(cityName: string): CityCoordinates | null {
  return cityCoordinates[cityName] || null;
}