// Temperature service using OpenMeteo (no API key required)
interface TemperatureData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  description: string;
  cityName: string;
  localTime: string;
  temperatureUnit: string;
}

interface CityCoordinates {
  lat: number;
  lon: number;
  timezone: string;
}

interface CityData extends CityCoordinates {
  usesFahrenheit: boolean;
}

const cityCoordinates: Record<string, CityData> = {
  "Tokyo": { lat: 35.6762, lon: 139.6503, timezone: "Asia/Tokyo", usesFahrenheit: false },
  "New York": { lat: 40.7128, lon: -74.0060, timezone: "America/New_York", usesFahrenheit: true },
  "Paris": { lat: 48.8566, lon: 2.3522, timezone: "Europe/Paris", usesFahrenheit: false },
  "London": { lat: 51.5074, lon: -0.1278, timezone: "Europe/London", usesFahrenheit: false },
  "Dubai": { lat: 25.2048, lon: 55.2708, timezone: "Asia/Dubai", usesFahrenheit: false },
  "Rome": { lat: 41.9028, lon: 12.4964, timezone: "Europe/Rome", usesFahrenheit: false },
  "Barcelona": { lat: 41.3851, lon: 2.1734, timezone: "Europe/Madrid", usesFahrenheit: false },
  "Amsterdam": { lat: 52.3676, lon: 4.9041, timezone: "Europe/Amsterdam", usesFahrenheit: false },
  "Karachi": { lat: 24.8607, lon: 67.0011, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Lahore": { lat: 31.5204, lon: 74.3587, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Islamabad": { lat: 33.7380, lon: 73.0840, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Gilgit": { lat: 35.9200, lon: 74.3100, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Skardu": { lat: 35.2971, lon: 75.6333, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Hunza": { lat: 36.3167, lon: 74.6500, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Chitral": { lat: 35.8518, lon: 71.7864, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Swat": { lat: 35.2227, lon: 72.4258, timezone: "Asia/Karachi", usesFahrenheit: false },
  "Sydney": { lat: -33.8688, lon: 151.2093, timezone: "Australia/Sydney", usesFahrenheit: false },
  "Berlin": { lat: 52.5200, lon: 13.4050, timezone: "Europe/Berlin", usesFahrenheit: false },
  "Prague": { lat: 50.0755, lon: 14.4378, timezone: "Europe/Prague", usesFahrenheit: false },
  "Vienna": { lat: 48.2082, lon: 16.3738, timezone: "Europe/Vienna", usesFahrenheit: false },
  "Budapest": { lat: 47.4979, lon: 19.0402, timezone: "Europe/Budapest", usesFahrenheit: false },
  "Istanbul": { lat: 41.0082, lon: 28.9784, timezone: "Europe/Istanbul", usesFahrenheit: false },
  "Bangkok": { lat: 13.7563, lon: 100.5018, timezone: "Asia/Bangkok", usesFahrenheit: false },
  "Mumbai": { lat: 19.0760, lon: 72.8777, timezone: "Asia/Kolkata", usesFahrenheit: false },
  "Singapore": { lat: 1.3521, lon: 103.8198, timezone: "Asia/Singapore", usesFahrenheit: false }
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
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm"
  };
  return weatherMap[weatherCode] || "Clear";
}

export async function getCurrentTemperature(cityName: string): Promise<TemperatureData | null> {
  try {
    // First try to get coordinates from database
    let coordinates = cityCoordinates[cityName];
    
    if (!coordinates) {
      // If not in hardcoded list, fetch from database
      const { storage } = await import("./storage");
      const city = await storage.getCityByName(cityName);
      
      if (city && city.latitude && city.longitude) {
        coordinates = {
          lat: city.latitude,
          lon: city.longitude,
          timezone: city.timezone,
          usesFahrenheit: false // Default to Celsius for newly added cities
        };
      } else {
        return null;
      }
    }

    // Calculate accurate local time
    const now = new Date();
    const localTime = now.toLocaleString('en-US', {
      timeZone: coordinates.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // Use OpenWeather API for northern Pakistan cities as OpenMeteo doesn't have coverage
    const northernPakistanCities = ['Gilgit', 'Skardu', 'Hunza', 'Chitral', 'Swat'];
    const isNorthernPakistan = northernPakistanCities.includes(cityName);

    try {
      let weatherResponse;
      
      if (isNorthernPakistan && process.env.OPENWEATHER_API_KEY) {
        // Use OpenWeather API for mountain cities
        weatherResponse = await fetch(
          `http://api.openweathermap.org/data/2.5/weather?lat=${coordinates.lat}&lon=${coordinates.lon}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
        );
      } else {
        // Use OpenMeteo for other cities
        weatherResponse = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${coordinates.lat}&longitude=${coordinates.lon}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=${encodeURIComponent(coordinates.timezone)}`
        );
      }

      if (!weatherResponse.ok) {
        throw new Error(`Weather API error: ${weatherResponse.status}`);
      }

      const weatherData = await weatherResponse.json();
      
      if (isNorthernPakistan && weatherData.main) {
        // Process OpenWeather API response for northern Pakistan cities
        const tempCelsius = weatherData.main.temp;
        const usesFahrenheit = coordinates.usesFahrenheit;
        
        const displayTemp = usesFahrenheit 
          ? Math.round((tempCelsius * 9/5) + 32)
          : Math.round(tempCelsius);
        
        const feelsLikeTemp = usesFahrenheit
          ? Math.round((weatherData.main.feels_like * 9/5) + 32)
          : Math.round(weatherData.main.feels_like);
        
        return {
          temperature: displayTemp,
          feelsLike: feelsLikeTemp,
          humidity: Math.round(weatherData.main.humidity),
          description: weatherData.weather[0]?.description || 'Clear',
          cityName,
          localTime,
          temperatureUnit: usesFahrenheit ? '°F' : '°C'
        };
      } else if (weatherData.current) {
        // Process OpenMeteo response for other cities
        const tempCelsius = weatherData.current.temperature_2m;
        const usesFahrenheit = coordinates.usesFahrenheit;
        
        const displayTemp = usesFahrenheit 
          ? Math.round((tempCelsius * 9/5) + 32)
          : Math.round(tempCelsius);
        
        const feelsLikeTemp = usesFahrenheit
          ? Math.round((tempCelsius * 9/5) + 32)
          : Math.round(tempCelsius);
        
        return {
          temperature: displayTemp,
          feelsLike: feelsLikeTemp,
          humidity: Math.round(weatherData.current.relative_humidity_2m),
          description: getWeatherDescription(weatherData.current.weather_code),
          cityName,
          localTime,
          temperatureUnit: usesFahrenheit ? '°F' : '°C'
        };
      }
    } catch (fetchError) {
      console.error(`Weather fetch error for ${cityName}:`, fetchError);
    }

    return null;
    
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