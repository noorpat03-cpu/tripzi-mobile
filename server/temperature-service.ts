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

    // Get authentic weather data using OpenWeather API
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      console.log('OpenWeather API key required for temperature data');
      // Return time data even without temperature
      return {
        temperature: 0,
        feelsLike: 0,
        humidity: 0,
        description: "API key required",
        cityName,
        localTime
      };
    }

    try {
      const weatherResponse = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${coordinates.lat}&lon=${coordinates.lon}&appid=${apiKey}&units=metric`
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
      
      return {
        temperature: Math.round(weatherData.main.temp),
        feelsLike: Math.round(weatherData.main.feels_like),
        humidity: weatherData.main.humidity,
        description: weatherData.weather[0].description,
        cityName,
        localTime
      };
    } catch (fetchError) {
      console.error(`Weather fetch error for ${cityName}:`, fetchError);
      return {
        temperature: 0,
        feelsLike: 0,
        humidity: 0,
        description: "Weather service unavailable",
        cityName,
        localTime
      };
    }
    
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