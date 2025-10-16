// Timezone lookup using coordinates
// Uses TimezoneDB free tier or fallback to coordinate-based estimation

interface TimezoneResult {
  timezone: string;
  success: boolean;
}

// Fallback: Simple timezone estimation based on longitude
function estimateTimezone(lat: number, lon: number): string {
  // Very rough timezone estimation based on longitude
  // This is a fallback when API is not available
  const offset = Math.round(lon / 15);
  
  // Map to common timezone identifiers based on coordinates
  if (lat >= 35 && lat <= 70 && lon >= -10 && lon <= 40) {
    // Europe
    if (lon >= 5 && lon <= 15) return "Europe/Paris";
    if (lon >= 15 && lon <= 30) return "Europe/Berlin";
    if (lon >= -10 && lon <= 5) return "Europe/London";
    if (lon >= 25 && lon <= 40) return "Europe/Istanbul";
  }
  
  if (lat >= 20 && lat <= 35 && lon >= 25 && lon <= 40) {
    // Middle East/North Africa
    return "Africa/Cairo";
  }
  
  if (lat >= -35 && lat <= 40 && lon >= -20 && lon <= 55) {
    // Africa
    if (lon >= -20 && lon <= 20) return "Africa/Casablanca";
    if (lon >= 20 && lon <= 40) return "Africa/Cairo";
    if (lon >= 40 && lon <= 55) return "Africa/Nairobi";
  }
  
  if (lat >= 20 && lat <= 70 && lon >= 60 && lon <= 180) {
    // Asia
    if (lon >= 60 && lon <= 80) return "Asia/Karachi";
    if (lon >= 80 && lon <= 100) return "Asia/Bangkok";
    if (lon >= 100 && lon <= 120) return "Asia/Shanghai";
    if (lon >= 120 && lon <= 145) return "Asia/Tokyo";
  }
  
  if (lat >= -50 && lat <= 70 && lon >= -180 && lon <= -30) {
    // Americas
    if (lon >= -130 && lon <= -100) return "America/Los_Angeles";
    if (lon >= -100 && lon <= -80) return "America/Chicago";
    if (lon >= -80 && lon <= -60) return "America/New_York";
    if (lon >= -60 && lon <= -30) return "America/Sao_Paulo";
  }
  
  // Default fallback based on UTC offset
  const utcOffset = offset >= 0 ? `+${offset}` : `${offset}`;
  return `Etc/GMT${utcOffset}`;
}

// Use free TimeAPI.io for timezone lookup (no API key required, 100% free)
export async function getTimezoneFromCoordinates(lat: number, lon: number): Promise<TimezoneResult> {
  try {
    // TimeAPI.io - Free, no authentication required
    const response = await fetch(
      `https://timeapi.io/api/TimeZone/coordinate?latitude=${lat}&longitude=${lon}`,
      {
        headers: {
          'Accept': 'application/json'
        }
      }
    );

    if (response.ok) {
      const data = await response.json();
      if (data.timeZone) {
        console.log(`[TimezoneAPI] Successfully fetched timezone for ${lat},${lon}: ${data.timeZone}`);
        return {
          timezone: data.timeZone,
          success: true
        };
      }
    }
    
    // Fallback to estimation
    console.log(`[TimezoneAPI] API failed, using coordinate-based estimation`);
    return {
      timezone: estimateTimezone(lat, lon),
      success: true
    };
  } catch (error) {
    console.error(`[TimezoneAPI] Error fetching timezone:`, error);
    // Use estimation as fallback
    return {
      timezone: estimateTimezone(lat, lon),
      success: true
    };
  }
}
