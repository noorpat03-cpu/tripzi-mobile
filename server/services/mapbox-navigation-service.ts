import axios from 'axios';

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  coordinates: [number, number][];
  maneuver: {
    type: string;
    modifier?: string;
    location: [number, number];
  };
}

interface NavigationRoute {
  distance: number;
  duration: number;
  steps: RouteStep[];
  geometry: {
    coordinates: [number, number][];
    type: 'LineString';
  };
}

type TravelMode = 'walking' | 'driving' | 'cycling' | 'driving-traffic';

class MapboxNavigationService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.mapbox.com/directions/v5/mapbox';

  constructor() {
    this.apiKey = process.env.MAPBOX_ACCESS_TOKEN || '';
    
    if (!this.apiKey) {
      console.warn('[MapboxNavigation] MAPBOX_ACCESS_TOKEN not configured - navigation features disabled');
    }
  }

  async getDirections(
    from: Coordinates,
    to: Coordinates,
    mode: TravelMode = 'walking',
    options: {
      steps?: boolean;
      alternatives?: boolean;
      geometries?: 'geojson' | 'polyline' | 'polyline6';
      overview?: 'full' | 'simplified' | 'false';
      language?: string;
    } = {}
  ): Promise<NavigationRoute | null> {
    if (!this.apiKey) {
      console.error('[MapboxNavigation] Cannot get directions - API key not configured');
      return null;
    }

    try {
      const {
        steps = true,
        alternatives = false,
        geometries = 'geojson',
        overview = 'full',
        language = 'en'
      } = options;

      const coordinatesString = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
      const url = `${this.baseUrl}/${mode}/${coordinatesString}`;

      const params = {
        access_token: this.apiKey,
        steps: steps.toString(),
        alternatives: alternatives.toString(),
        geometries,
        overview,
        language,
        voice_instructions: 'true',
        banner_instructions: 'true'
      };

      console.log(`[MapboxNavigation] Fetching ${mode} route from ${from.latitude},${from.longitude} to ${to.latitude},${to.longitude}`);

      const response = await axios.get(url, { params });

      if (!response.data || !response.data.routes || response.data.routes.length === 0) {
        console.log('[MapboxNavigation] No routes found');
        return null;
      }

      const route = response.data.routes[0];

      const navigationRoute: NavigationRoute = {
        distance: route.distance,
        duration: route.duration,
        geometry: route.geometry,
        steps: route.legs[0].steps.map((step: any) => ({
          instruction: step.maneuver.instruction || '',
          distance: step.distance,
          duration: step.duration,
          coordinates: step.geometry.coordinates,
          maneuver: {
            type: step.maneuver.type,
            modifier: step.maneuver.modifier,
            location: step.maneuver.location
          }
        }))
      };

      console.log(`[MapboxNavigation] Route found: ${(navigationRoute.distance / 1000).toFixed(2)}km, ${Math.round(navigationRoute.duration / 60)} minutes, ${navigationRoute.steps.length} steps`);

      return navigationRoute;
    } catch (error: any) {
      console.error('[MapboxNavigation] Error fetching directions:', error.message);
      if (error.response) {
        console.error('[MapboxNavigation] API Response:', error.response.data);
      }
      return null;
    }
  }

  async getMultiStopRoute(
    waypoints: Coordinates[],
    mode: TravelMode = 'walking'
  ): Promise<NavigationRoute | null> {
    if (!this.apiKey) {
      console.error('[MapboxNavigation] Cannot get multi-stop route - API key not configured');
      return null;
    }

    if (waypoints.length < 2) {
      console.error('[MapboxNavigation] At least 2 waypoints required');
      return null;
    }

    if (waypoints.length > 25) {
      console.error('[MapboxNavigation] Maximum 25 waypoints allowed');
      return null;
    }

    try {
      const coordinatesString = waypoints
        .map(w => `${w.longitude},${w.latitude}`)
        .join(';');

      const url = `${this.baseUrl}/${mode}/${coordinatesString}`;

      const params = {
        access_token: this.apiKey,
        steps: 'true',
        geometries: 'geojson',
        overview: 'full',
        language: 'en'
      };

      console.log(`[MapboxNavigation] Fetching ${mode} route with ${waypoints.length} waypoints`);

      const response = await axios.get(url, { params });

      if (!response.data || !response.data.routes || response.data.routes.length === 0) {
        console.log('[MapboxNavigation] No routes found');
        return null;
      }

      const route = response.data.routes[0];

      const allSteps: RouteStep[] = [];
      route.legs.forEach((leg: any) => {
        leg.steps.forEach((step: any) => {
          allSteps.push({
            instruction: step.maneuver.instruction || '',
            distance: step.distance,
            duration: step.duration,
            coordinates: step.geometry.coordinates,
            maneuver: {
              type: step.maneuver.type,
              modifier: step.maneuver.modifier,
              location: step.maneuver.location
            }
          });
        });
      });

      const navigationRoute: NavigationRoute = {
        distance: route.distance,
        duration: route.duration,
        geometry: route.geometry,
        steps: allSteps
      };

      console.log(`[MapboxNavigation] Multi-stop route found: ${(navigationRoute.distance / 1000).toFixed(2)}km, ${Math.round(navigationRoute.duration / 60)} minutes`);

      return navigationRoute;
    } catch (error: any) {
      console.error('[MapboxNavigation] Error fetching multi-stop route:', error.message);
      if (error.response) {
        console.error('[MapboxNavigation] API Response:', error.response.data);
      }
      return null;
    }
  }

  async calculateETA(
    from: Coordinates,
    to: Coordinates,
    mode: TravelMode = 'walking'
  ): Promise<{ distance: number; duration: number; eta: Date } | null> {
    const route = await this.getDirections(from, to, mode, {
      steps: false,
      overview: 'false',
      geometries: 'geojson'
    });

    if (!route) {
      return null;
    }

    const eta = new Date(Date.now() + route.duration * 1000);

    return {
      distance: route.distance,
      duration: route.duration,
      eta
    };
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
    if (!this.apiKey) {
      console.error('[MapboxNavigation] Cannot reverse geocode - API key not configured');
      return null;
    }

    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json`;
      const params = {
        access_token: this.apiKey,
        types: 'poi,address,place'
      };

      const response = await axios.get(url, { params });

      if (response.data && response.data.features && response.data.features.length > 0) {
        return response.data.features[0].place_name;
      }

      return null;
    } catch (error: any) {
      console.error('[MapboxNavigation] Error reverse geocoding:', error.message);
      return null;
    }
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  formatDistance(meters: number): string {
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(1)}km`;
  }

  formatDuration(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    
    if (minutes < 60) {
      return `${minutes} min`;
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
      return `${hours} hr`;
    }

    return `${hours} hr ${remainingMinutes} min`;
  }
}

export const mapboxNavigationService = new MapboxNavigationService();
