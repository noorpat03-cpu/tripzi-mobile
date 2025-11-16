import axios from 'axios';

const MAPBOX_ACCESS_TOKEN = process.env.MAPBOX_ACCESS_TOKEN || '';

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface DirectionsResult {
  distance: number; // in meters
  duration: number; // in seconds
  geometry?: any; // GeoJSON LineString for route visualization
}

interface DistanceCache {
  result: DirectionsResult;
  timestamp: number;
}

// Cache for distance calculations (2-5 min TTL per session)
const distanceCache = new Map<string, DistanceCache>();
const CACHE_TTL = 3 * 60 * 1000; // 3 minutes

/**
 * Haversine formula to calculate straight-line distance between two coordinates
 * Returns distance in meters
 */
function calculateHaversineDistance(from: Coordinates, to: Coordinates): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = from.latitude * Math.PI / 180;
  const φ2 = to.latitude * Math.PI / 180;
  const Δφ = (to.latitude - from.latitude) * Math.PI / 180;
  const Δλ = (to.longitude - from.longitude) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Estimate duration based on straight-line distance and profile
 */
function estimateDuration(distanceMeters: number, profile: 'walking' | 'cycling' | 'driving'): number {
  // Average speeds in km/h
  const speeds = {
    walking: 5,
    cycling: 20,
    driving: 60
  };

  const speedKmH = speeds[profile];
  const distanceKm = distanceMeters / 1000;
  const hours = distanceKm / speedKmH;
  return hours * 3600; // Convert to seconds
}

/**
 * Get cached distance result if available and not expired
 */
function getCachedDistance(cacheKey: string): DirectionsResult | null {
  const cached = distanceCache.get(cacheKey);
  if (!cached) return null;

  const now = Date.now();
  if (now - cached.timestamp > CACHE_TTL) {
    distanceCache.delete(cacheKey);
    return null;
  }

  return cached.result;
}

/**
 * Cache distance result
 */
function cacheDistance(cacheKey: string, result: DirectionsResult): void {
  distanceCache.set(cacheKey, {
    result,
    timestamp: Date.now()
  });
}

/**
 * Get distance and route between two points using Mapbox Directions API
 * Falls back to Haversine calculation if API fails
 * 
 * @param from Starting coordinates
 * @param to Destination coordinates
 * @param profile Travel mode: 'walking', 'cycling', 'driving'
 * @param includeGeometry Whether to include route geometry for visualization
 * @returns Distance in meters, duration in seconds, and optional route geometry
 */
export async function getDirections(
  from: Coordinates,
  to: Coordinates,
  profile: 'walking' | 'cycling' | 'driving',
  includeGeometry: boolean = false
): Promise<DirectionsResult> {
  // Generate cache key
  const cacheKey = `${from.latitude},${from.longitude}-${to.latitude},${to.longitude}-${profile}`;
  
  // Check cache first
  const cached = getCachedDistance(cacheKey);
  if (cached) {
    return cached;
  }

  // Validate Mapbox token
  if (!MAPBOX_ACCESS_TOKEN) {
    console.warn('[MapboxDirections] No access token, using Haversine fallback');
    const distance = calculateHaversineDistance(from, to);
    const duration = estimateDuration(distance, profile);
    return { distance, duration };
  }

  try {
    // Map profile to Mapbox profile names
    const mapboxProfile = profile === 'cycling' ? 'cycling' : profile === 'walking' ? 'walking' : 'driving';
    
    // Build Mapbox Directions API URL
    const url = `https://api.mapbox.com/directions/v5/mapbox/${mapboxProfile}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
    
    const params: any = {
      access_token: MAPBOX_ACCESS_TOKEN,
      geometries: includeGeometry ? 'geojson' : 'polyline',
      overview: includeGeometry ? 'full' : 'simplified'
    };

    const response = await axios.get(url, { 
      params,
      timeout: 5000 // 5 second timeout
    });

    if (response.data.routes && response.data.routes.length > 0) {
      const route = response.data.routes[0];
      const result: DirectionsResult = {
        distance: route.distance, // meters
        duration: route.duration, // seconds
        geometry: includeGeometry ? route.geometry : undefined
      };

      // Cache the result
      cacheDistance(cacheKey, result);
      
      return result;
    } else {
      throw new Error('No routes found');
    }
  } catch (error: any) {
    console.error('[MapboxDirections] API error, using Haversine fallback:', error.message);
    
    // Fallback to Haversine calculation
    const distance = calculateHaversineDistance(from, to);
    const duration = estimateDuration(distance, profile);
    const result = { distance, duration };
    
    // Cache the fallback result too
    cacheDistance(cacheKey, result);
    
    return result;
  }
}

/**
 * Get "as the crow flies" distance using Haversine formula
 * This is the "fly" distance option
 */
export function getFlyDistance(from: Coordinates, to: Coordinates): DirectionsResult {
  const distance = calculateHaversineDistance(from, to);
  // Assume average commercial flight speed of 800 km/h
  const speedKmH = 800;
  const distanceKm = distance / 1000;
  const hours = distanceKm / speedKmH;
  const duration = hours * 3600; // Convert to seconds
  
  return { distance, duration };
}

/**
 * Calculate distances between all participant pairs in a session
 * Returns a map of userId pairs to their distances in different travel modes
 */
export async function calculateSessionDistances(
  participants: Array<{ userId: string; latitude: number | null; longitude: number | null }>
): Promise<Map<string, { walk: DirectionsResult; bike: DirectionsResult; drive: DirectionsResult; fly: DirectionsResult }>> {
  const distances = new Map();

  // Filter out participants without location
  const participantsWithLocation = participants.filter(p => p.latitude !== null && p.longitude !== null);

  // Calculate distances for each pair
  for (let i = 0; i < participantsWithLocation.length; i++) {
    for (let j = i + 1; j < participantsWithLocation.length; j++) {
      const from = participantsWithLocation[i];
      const to = participantsWithLocation[j];

      const fromCoords = { latitude: from.latitude!, longitude: from.longitude! };
      const toCoords = { latitude: to.latitude!, longitude: to.longitude! };

      // Generate pair key (sorted to ensure consistency)
      const pairKey = [from.userId, to.userId].sort().join('-');

      try {
        // Fetch all travel modes in parallel
        const [walk, bike, drive, fly] = await Promise.all([
          getDirections(fromCoords, toCoords, 'walking', false),
          getDirections(fromCoords, toCoords, 'cycling', false),
          getDirections(fromCoords, toCoords, 'driving', false),
          Promise.resolve(getFlyDistance(fromCoords, toCoords))
        ]);

        distances.set(pairKey, { walk, bike, drive, fly });
      } catch (error) {
        console.error(`[MapboxDirections] Error calculating distances for pair ${pairKey}:`, error);
        // Store fallback distance
        const fly = getFlyDistance(fromCoords, toCoords);
        distances.set(pairKey, {
          walk: { distance: fly.distance, duration: estimateDuration(fly.distance, 'walking') },
          bike: { distance: fly.distance, duration: estimateDuration(fly.distance, 'cycling') },
          drive: { distance: fly.distance, duration: estimateDuration(fly.distance, 'driving') },
          fly
        });
      }
    }
  }

  return distances;
}

/**
 * Format distance for display
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  } else {
    return `${(meters / 1000).toFixed(1)}km`;
  }
}

/**
 * Format duration for display
 */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes}min`;
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`;
  }
}
