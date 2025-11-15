import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useLocation as useWouterLocation } from 'wouter';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { 
  ArrowLeft, 
  Battery, 
  BatteryCharging, 
  BatteryLow, 
  BatteryMedium, 
  MapPin,
  Users,
  Navigation as NavigationIcon,
  ChevronUp,
  ChevronDown,
  Car,
  PersonStanding,
  Bike,
  X,
  MapPinned,
  Radio,
} from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { auth } from '@/lib/firebase';

interface Participant {
  userId: string;
  firstName: string;
  lastName: string;
  profileImageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy?: number;
  batteryLevel?: number;
  isCharging?: boolean;
  lastUpdate?: string;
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

type TravelMode = 'walking' | 'driving' | 'cycling';

// Helper function to calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
};

// Adaptive accuracy state (moved outside component to persist across renders)
let consecutiveRejectionsCount = 0;
let currentAccuracyThreshold = 65; // Start strict

// Position smoothing filter with adaptive accuracy thresholds
const smoothPosition = (
  newPos: GeolocationPosition, 
  lastPos: GeolocationPosition | null,
  onAccuracyRelaxed?: (threshold: number, accuracy: number) => void
): GeolocationPosition => {
  // Always accept first position to show location immediately
  if (!lastPos) {
    consecutiveRejectionsCount = 0;
    currentAccuracyThreshold = 65; // Reset to strict
    console.log('[GPS] First position accepted:', {
      accuracy: newPos.coords.accuracy,
      lat: newPos.coords.latitude.toFixed(6),
      lng: newPos.coords.longitude.toFixed(6)
    });
    return newPos;
  }
  
  // Adaptive accuracy threshold logic
  // Start at 65m, relax to 100m after 3 rejections, then 150m after 6 rejections
  if (newPos.coords.accuracy > currentAccuracyThreshold) {
    consecutiveRejectionsCount++;
    
    console.log('[GPS] Position rejected:', {
      accuracy: newPos.coords.accuracy,
      threshold: currentAccuracyThreshold,
      consecutiveRejections: consecutiveRejectionsCount,
      reason: 'accuracy_too_low'
    });
    
    // Relax threshold if we keep getting poor accuracy
    if (consecutiveRejectionsCount >= 6 && currentAccuracyThreshold < 150) {
      currentAccuracyThreshold = 150;
      console.log('[GPS] Relaxed threshold to 150m after 6 rejections');
      onAccuracyRelaxed?.(150, newPos.coords.accuracy);
    } else if (consecutiveRejectionsCount >= 3 && currentAccuracyThreshold < 100) {
      currentAccuracyThreshold = 100;
      console.log('[GPS] Relaxed threshold to 100m after 3 rejections');
      onAccuracyRelaxed?.(100, newPos.coords.accuracy);
    }
    
    // If still above threshold after relaxing, keep old position
    if (newPos.coords.accuracy > currentAccuracyThreshold) {
      return lastPos;
    }
  }
  
  // Calculate distance moved using Haversine formula
  const distance = calculateDistance(
    lastPos.coords.latitude,
    lastPos.coords.longitude,
    newPos.coords.latitude,
    newPos.coords.longitude
  );
  
  // Only filter drift when stationary (speed = 0 or null) AND movement is tiny
  // If moved less than half the accuracy radius while stationary, it's likely GPS drift
  const isStationary = newPos.coords.speed === null || newPos.coords.speed < 0.5; // <0.5 m/s
  const isTinyMovement = distance < (newPos.coords.accuracy / 2);
  
  if (isStationary && isTinyMovement) {
    console.log('[GPS] Position rejected:', {
      accuracy: newPos.coords.accuracy,
      distance: distance.toFixed(2) + 'm',
      speed: newPos.coords.speed,
      reason: 'stationary_drift'
    });
    return lastPos; // Ignore GPS drift when not moving
  }
  
  // Position accepted! Reset rejection counter and restore strict threshold if we have good accuracy
  consecutiveRejectionsCount = 0;
  if (newPos.coords.accuracy <= 65) {
    currentAccuracyThreshold = 65; // Return to strict mode with good signal
  }
  
  console.log('[GPS] Position accepted:', {
    accuracy: newPos.coords.accuracy,
    threshold: currentAccuracyThreshold,
    distance: distance.toFixed(2) + 'm',
    speed: newPos.coords.speed
  });
  
  return newPos;
};

// GPS Accuracy Classification Helper
export const classifyGPSAccuracy = (accuracyMeters: number | null | undefined): {
  level: 'excellent' | 'good' | 'fair' | 'poor' | 'none';
  label: string;
  color: string;
  bgColor: string;
  description: string;
} => {
  if (accuracyMeters === null || accuracyMeters === undefined) {
    return {
      level: 'none',
      label: 'No GPS',
      color: 'text-gray-400',
      bgColor: 'bg-gray-500/20',
      description: 'GPS location not available'
    };
  }
  
  if (accuracyMeters < 10) {
    return {
      level: 'excellent',
      label: 'Excellent',
      color: 'text-green-400',
      bgColor: 'bg-green-500/20',
      description: 'Precise GPS with clear sky view'
    };
  } else if (accuracyMeters < 50) {
    return {
      level: 'good',
      label: 'Good',
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/20',
      description: 'Standard GPS accuracy'
    };
  } else if (accuracyMeters < 200) {
    return {
      level: 'fair',
      label: 'Fair',
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-500/20',
      description: 'WiFi/cellular positioning'
    };
  } else {
    return {
      level: 'poor',
      label: 'Poor',
      color: 'text-orange-400',
      bgColor: 'bg-orange-500/20',
      description: 'IP-based location or weak signal'
    };
  }
};

export default function LocationMapPage() {
  const { journeyId, tripId: tripIdParam } = useParams();
  
  // Parse tripId to number if it exists (URL params are always strings)
  const parsedTripId = tripIdParam ? Number(tripIdParam) : undefined;
  const contextType = parsedTripId ? 'trip' : 'journey';
  const contextId = parsedTripId || journeyId;
  
  const [, navigate] = useWouterLocation();
  const { toast } = useToast();

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [isBottomSheetExpanded, setIsBottomSheetExpanded] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isEnabling, setIsEnabling] = useState(false);
  const [currentUserLocation, setCurrentUserLocation] = useState<GeolocationPosition | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  
  // Navigation state
  const [activeTab, setActiveTab] = useState<'participants' | 'navigation'>('participants');
  const [destination, setDestination] = useState<string>('');
  const [travelMode, setTravelMode] = useState<TravelMode>('walking');
  const [detectedMode, setDetectedMode] = useState<'walking' | 'driving' | null>(null);
  const [manualModeOverride, setManualModeOverride] = useState(false);
  const [currentRoute, setCurrentRoute] = useState<NavigationRoute | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<{lat: number; lon: number} | null>(null);
  const [geocodeSuggestions, setGeocodeSuggestions] = useState<Array<{
    place_name: string;
    center: [number, number];
  }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [distanceUnit, setDistanceUnit] = useState<'miles' | 'km'>(() => {
    const saved = localStorage.getItem('tripzi-distance-unit');
    return (saved === 'km' || saved === 'miles') ? saved : 'miles';
  });
  
  // Manual positioning state
  const [showResumeButton, setShowResumeButton] = useState(false);
  const isManuallyPositionedRef = useRef<boolean>(false);
  const manualPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const locationWatchRef = useRef<number | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const hasInitialLocationRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const routeLayerAddedRef = useRef<boolean>(false);
  const destinationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const manualModeOverrideRef = useRef<boolean>(false); // Use ref for geolocation watcher
  const userLocationMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const lastPositionRef = useRef<GeolocationPosition | null>(null); // Store last position for smoothing

  // Save location data to sessionStorage for AI Companion to access
  useEffect(() => {
    if (currentUserLocation && isSharing) {
      // Reverse geocode to get city name (remove types filter for better results)
      fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${currentUserLocation.coords.longitude},${currentUserLocation.coords.latitude}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`)
        .then(res => res.json())
        .then(data => {
          console.log('[LocationMap] Geocoding response:', data);
          
          // Extract city and country from features
          // Mapbox returns features in order: address, poi, locality/place, region, country
          // We want to find the "place" (city) feature
          const placeFeature = data.features?.find((f: any) => 
            f.place_type?.includes('place') || f.place_type?.includes('locality')
          );
          
          // Extract city name
          let city = 'Unknown';
          if (placeFeature) {
            city = placeFeature.text || placeFeature.place_name?.split(',')[0] || 'Unknown';
          } else if (data.features && data.features.length > 0) {
            // Fallback: use the first feature's text or extract from place_name
            const firstFeature = data.features[0];
            city = firstFeature.text || firstFeature.place_name?.split(',')[0] || 'Unknown';
          }
          
          // Extract country from context
          let country = 'Unknown';
          const anyFeature = placeFeature || data.features?.[0];
          if (anyFeature && anyFeature.context) {
            const countryContext = anyFeature.context.find((c: any) => c.id?.startsWith('country'));
            country = countryContext?.text || countryContext?.short_code?.toUpperCase() || 'Unknown';
          }
          
          const locationData = {
            city,
            country,
            coordinates: {
              lat: currentUserLocation.coords.latitude,
              lng: currentUserLocation.coords.longitude
            },
            accuracy: {
              meters: currentUserLocation.coords.accuracy,
              level: classifyGPSAccuracy(currentUserLocation.coords.accuracy).level,
              label: classifyGPSAccuracy(currentUserLocation.coords.accuracy).label
            }
          };
          
          sessionStorage.setItem('active_location_sharing', JSON.stringify(locationData));
          console.log('[LocationMap] Saved location to sessionStorage:', locationData);
        })
        .catch(err => {
          console.error('[LocationMap] Failed to geocode:', err);
          
          // Save location data with Unknown city but valid coordinates
          const locationData = {
            city: 'Unknown',
            country: 'Unknown',
            coordinates: {
              lat: currentUserLocation.coords.latitude,
              lng: currentUserLocation.coords.longitude
            },
            accuracy: {
              meters: currentUserLocation.coords.accuracy,
              level: classifyGPSAccuracy(currentUserLocation.coords.accuracy).level,
              label: classifyGPSAccuracy(currentUserLocation.coords.accuracy).label
            }
          };
          sessionStorage.setItem('active_location_sharing', JSON.stringify(locationData));
        });
    } else if (!isSharing) {
      // Clear sessionStorage when not sharing
      sessionStorage.removeItem('active_location_sharing');
      console.log('[LocationMap] Cleared location from sessionStorage');
    }
  }, [currentUserLocation, isSharing]);

  // Fetch journey OR trip data depending on context
  const { data: contextData } = useQuery({
    queryKey: contextType === 'trip' ? ['/api/trips', contextId] : ['/api/journeys', contextId],
    enabled: !!contextId
  });

  // Use the fetched data appropriately
  const journey = contextType === 'journey' ? contextData : null;
  const trip = contextType === 'trip' ? contextData : null;

  // Get Firebase token
  const getFirebaseToken = async () => {
    const auth = (await import('firebase/auth')).getAuth();
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    return await user.getIdToken();
  };

  // Navigation mutation
  const getDirectionsMutation = useMutation({
    mutationFn: async (params: { 
      from: { latitude: number; longitude: number };
      to: { latitude: number; longitude: number };
      mode: TravelMode;
    }) => {
      // Ensure Firebase auth is ready before making navigation request
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Not authenticated - please sign in to use navigation');
      }
      
      const result: any = await apiRequest('POST', '/api/navigation/directions', params);
      return result.route as NavigationRoute;
    },
    onSuccess: (route) => {
      setCurrentRoute(route);
      displayRouteOnMap(route);
      setIsBottomSheetExpanded(true);
      toast({
        title: 'Route Found',
        description: `${formatDistance(route.distance)} • ${formatDuration(route.duration)}`
      });
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Route Error',
        description: error.message || 'Failed to calculate route'
      });
    }
  });

  // Geocode search for destination autocomplete
  const searchDestination = useCallback(async (query: string) => {
    if (!query.trim() || query.length < 3) {
      setGeocodeSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    try {
      const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${MAPBOX_TOKEN}&limit=5&types=poi,address,place`
      );
      
      const data = await response.json();
      
      if (data.features && data.features.length > 0) {
        setGeocodeSuggestions(
          data.features.map((f: any) => ({
            place_name: f.place_name,
            center: f.center
          }))
        );
        setShowSuggestions(true);
      } else {
        setGeocodeSuggestions([]);
        setShowSuggestions(false);
      }
    } catch (error) {
      console.error('[LocationMap] Geocode error:', error);
      setGeocodeSuggestions([]);
      setShowSuggestions(false);
    }
  }, []);

  // Handle destination selection
  const selectDestination = useCallback((placeName: string, coords: [number, number]) => {
    setDestination(placeName);
    setDestinationCoords({ lat: coords[1], lon: coords[0] });
    setShowSuggestions(false);
    setGeocodeSuggestions([]);

    if (currentUserLocation) {
      getDirectionsMutation.mutate({
        from: { latitude: currentUserLocation.coords.latitude, longitude: currentUserLocation.coords.longitude },
        to: { latitude: coords[1], longitude: coords[0] },
        mode: travelMode
      });
    }
  }, [currentUserLocation, travelMode, getDirectionsMutation]);

  // Auto-update route when travel mode changes (detected or manual)
  useEffect(() => {
    if (travelMode && destinationCoords && currentUserLocation) {
      console.log(`[LocationMap] Travel mode changed to ${travelMode}, re-fetching route...`);
      getDirectionsMutation.mutate({
        from: { latitude: currentUserLocation.coords.latitude, longitude: currentUserLocation.coords.longitude },
        to: { latitude: destinationCoords.lat, longitude: destinationCoords.lon },
        mode: travelMode
      });
    }
  }, [travelMode]); // Trigger on any travelMode change

  // Persist distance unit preference to localStorage
  useEffect(() => {
    localStorage.setItem('tripzi-distance-unit', distanceUnit);
  }, [distanceUnit]);

  // Format distance helper
  const formatDistance = (meters: number): string => {
    if (distanceUnit === 'miles') {
      const miles = meters * 0.000621371; // Convert meters to miles
      if (miles < 0.1) {
        const feet = meters * 3.28084; // Convert to feet for short distances
        return `${Math.round(feet)}ft`;
      }
      return `${miles.toFixed(1)}mi`;
    } else {
      // Kilometers
      if (meters < 1000) {
        return `${Math.round(meters)}m`;
      }
      return `${(meters / 1000).toFixed(1)}km`;
    }
  };

  // Format duration helper
  const formatDuration = (seconds: number): string => {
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
  };

  // Display route on map
  const displayRouteOnMap = useCallback((route: NavigationRoute) => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Remove existing route layer if it exists
    if (routeLayerAddedRef.current) {
      if (map.getLayer('route')) map.removeLayer('route');
      if (map.getSource('route')) map.removeSource('route');
      routeLayerAddedRef.current = false;
    }

    // Add route source
    map.addSource('route', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: route.geometry
      }
    });

    // Add route layer
    map.addLayer({
      id: 'route',
      type: 'line',
      source: 'route',
      layout: {
        'line-join': 'round',
        'line-cap': 'round'
      },
      paint: {
        'line-color': '#3b82f6',
        'line-width': 5,
        'line-opacity': 0.8
      }
    });

    routeLayerAddedRef.current = true;

    // Fit map to route bounds
    const coordinates = route.geometry?.coordinates || [];
    if (coordinates.length > 0) {
      const bounds = coordinates.reduce((bounds, coord) => {
        return bounds.extend(coord as [number, number]);
      }, new mapboxgl.LngLatBounds(coordinates[0], coordinates[0]));

      map.fitBounds(bounds, {
        padding: 100
      });
    }
  }, []);

  // Clear route
  const clearRoute = useCallback(() => {
    if (mapRef.current && routeLayerAddedRef.current) {
      const map = mapRef.current;
      if (map.getLayer('route')) map.removeLayer('route');
      if (map.getSource('route')) map.removeSource('route');
      routeLayerAddedRef.current = false;
    }

    if (destinationMarkerRef.current) {
      destinationMarkerRef.current.remove();
      destinationMarkerRef.current = null;
    }

    setCurrentRoute(null);
    setDestination('');
    setDestinationCoords(null);
  }, []);

  // Navigate to participant
  const navigateToParticipant = useCallback((participant: Participant) => {
    if (!participant.latitude || !participant.longitude || !currentUserLocation) {
      toast({
        variant: 'destructive',
        title: 'Cannot Navigate',
        description: 'Participant location not available'
      });
      return;
    }

    setDestination(participant.firstName + ' ' + participant.lastName);
    setDestinationCoords({ lat: participant.latitude, lon: participant.longitude });
    
    getDirectionsMutation.mutate({
      from: {
        latitude: currentUserLocation.coords.latitude,
        longitude: currentUserLocation.coords.longitude
      },
      to: {
        latitude: participant.latitude,
        longitude: participant.longitude
      },
      mode: travelMode
    });

    setActiveTab('navigation');
  }, [currentUserLocation, travelMode, getDirectionsMutation, toast]);

  // Initialize Mapbox map
  useEffect(() => {
    const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
    
    if (!MAPBOX_TOKEN || !mapContainerRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    
    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-122.4194, 37.7749],
      zoom: 12
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    
    const geolocateControl = new mapboxgl.GeolocateControl({
      positionOptions: {
        enableHighAccuracy: true
      },
      trackUserLocation: true,
      showUserHeading: true
    });
    
    map.addControl(geolocateControl, 'top-right');

    mapRef.current = map;

    return () => {
      map.remove();
    };
  }, []);

  // Update participant markers when participants change
  useEffect(() => {
    if (!mapRef.current) return;

    const currentMarkers = markersRef.current;
    const currentParticipantIds = new Set(participants.map(p => p.userId));

    // Remove markers for participants who left
    currentMarkers.forEach((marker, userId) => {
      if (!currentParticipantIds.has(userId)) {
        marker.remove();
        currentMarkers.delete(userId);
      }
    });

    // Add or update markers for current participants
    participants.forEach(participant => {
      if (participant.latitude === null || participant.latitude === undefined || 
          participant.longitude === null || participant.longitude === undefined) return;

      const existingMarker = currentMarkers.get(participant.userId);
      
      if (existingMarker) {
        // Update existing marker position
        existingMarker.setLngLat([participant.longitude, participant.latitude]);
      } else {
        // Create new marker with custom HTML
        const markerEl = document.createElement('div');
        markerEl.className = 'participant-marker';
        markerEl.innerHTML = `
          <div class="relative cursor-pointer" data-testid="marker-participant-${participant.userId}">
            <div class="w-10 h-10 rounded-full border-2 border-white shadow-lg bg-primary flex items-center justify-center overflow-hidden">
              ${participant.profileImageUrl 
                ? `<img src="${participant.profileImageUrl}" alt="${participant.firstName}" class="w-full h-full object-cover" />`
                : `<span class="text-white font-medium">${participant.firstName[0]}${participant.lastName[0]}</span>`
              }
            </div>
            ${participant.batteryLevel !== undefined 
              ? `<div class="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow">
                   <div class="w-4 h-4 flex items-center justify-center text-xs font-bold ${
                     participant.batteryLevel <= 20 ? 'text-red-500' : 
                     participant.batteryLevel <= 50 ? 'text-yellow-500' : 
                     'text-green-500'
                   }">
                     ${participant.batteryLevel}
                   </div>
                 </div>`
              : ''
            }
          </div>
        `;

        const marker = new mapboxgl.Marker(markerEl)
          .setLngLat([participant.longitude, participant.latitude])
          .addTo(mapRef.current!);

        markerEl.addEventListener('click', () => {
          setSelectedParticipant(participant);
          setIsBottomSheetExpanded(true);
        });

        currentMarkers.set(participant.userId, marker);
      }
    });

    // Center map on participants if this is the first update
    if (participants.length > 0 && !currentUserLocation) {
      const avgLat = participants.reduce((sum, p) => 
        sum + (p.latitude || 0), 0) / participants.length;
      const avgLng = participants.reduce((sum, p) => 
        sum + (p.longitude || 0), 0) / participants.length;
      
      mapRef.current.setCenter([avgLng, avgLat]);
      mapRef.current.setZoom(13);
    }
  }, [participants, currentUserLocation]);

  // Initialize WebSocket connection
  const connectWebSocket = useCallback(async () => {
    try {
      const token = await getFirebaseToken();
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.hostname;
      const port = window.location.port ? `:${window.location.port}` : '';
      const wsUrl = `${protocol}//${host}${port}/ws/location`;
      
      console.log('[LocationMap] Connecting to WebSocket:', wsUrl);
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[LocationMap] WebSocket connected');
        ws.send(JSON.stringify({
          type: 'auth',
          firebaseToken: token,
          ...(contextType === 'journey' ? { journeyId: contextId } : {}),
          ...(contextType === 'trip' ? { tripId: parsedTripId } : {})
        }));
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        switch (message.type) {
          case 'auth_success':
            console.log('[LocationMap] Authenticated successfully');
            reconnectAttemptsRef.current = 0; // Reset reconnect counter on successful auth
            toast({
              title: 'Connected',
              description: 'Real-time location sharing active'
            });
            ws.send(JSON.stringify({ type: 'request_participants' }));
            break;

          case 'auth_error':
            console.error('[LocationMap] Auth error:', message.message);
            toast({
              variant: 'destructive',
              title: 'Connection Failed',
              description: message.message
            });
            break;

          case 'participants':
            const validParticipants = message.data.filter((p: Participant) => 
              p.latitude !== null && p.latitude !== undefined &&
              p.longitude !== null && p.longitude !== undefined
            );
            setParticipants(validParticipants);
            break;

          case 'location_broadcast':
            setParticipants(prev => {
              const existingIndex = prev.findIndex(p => p.userId === message.data.userId);
              const updatedParticipant: Participant = {
                ...message.data,
                lastUpdate: message.data.timestamp
              };

              if (existingIndex >= 0) {
                const updated = [...prev];
                updated[existingIndex] = updatedParticipant;
                return updated;
              } else {
                return [...prev, updatedParticipant];
              }
            });
            break;

          case 'participant_offline':
            setParticipants(prev => 
              prev.filter(p => p.userId !== message.data.userId)
            );
            if (selectedParticipant?.userId === message.data.userId) {
              setSelectedParticipant(null);
            }
            break;

          case 'emergency_alert':
            console.warn('[LocationMap] 🚨 Emergency alert received:', message);
            toast({
              variant: 'destructive',
              title: '🚨 Emergency Alert',
              description: `${message.senderName}: ${message.message}`,
              duration: 10000,
            });
            break;

          case 'error':
            console.error('[LocationMap] Error:', message.message);
            toast({
              variant: 'destructive',
              title: 'Error',
              description: message.message
            });
            break;
        }
      };

      ws.onerror = (error) => {
        console.error('[LocationMap] WebSocket error:', error);
        toast({
          variant: 'destructive',
          title: 'Connection Error',
          description: 'Failed to connect to location sharing service'
        });
      };

      ws.onclose = () => {
        console.log('[LocationMap] WebSocket closed');
        wsRef.current = null;
        
        // Only reconnect if component is still mounted
        if (!isMountedRef.current) {
          console.log('[LocationMap] Component unmounted, skipping reconnect');
          return;
        }
        
        console.log('[LocationMap] Attempting reconnect...');
        // Exponential backoff reconnection
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
        reconnectAttemptsRef.current += 1;
        
        reconnectTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            console.log(`[LocationMap] Reconnecting (attempt ${reconnectAttemptsRef.current})...`);
            connectWebSocket();
          }
        }, delay);
      };

    } catch (error) {
      console.error('[LocationMap] Failed to connect:', error);
      console.error('[LocationMap] Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        type: typeof error
      });
      toast({
        variant: 'destructive',
        title: 'Connection Failed',
        description: error instanceof Error ? error.message : 'Could not establish connection'
      });
    }
  }, [journeyId, toast]);

  // Enable location sharing in database (called when user clicks "Start Sharing")
  const enableLocationSharing = useCallback(async () => {
    try {
      setIsEnabling(true);
      
      const user = auth.currentUser;
      if (!user) {
        console.error('[LocationMap] No authenticated user');
        toast({
          variant: 'destructive',
          title: 'Authentication Required',
          description: 'Please log in to share your location'
        });
        return false;
      }

      const token = await user.getIdToken();
      const endpoint = parsedTripId
        ? `/api/location/trip/${parsedTripId}/enable`
        : `/api/location/journey/${journeyId}/enable`;

      console.log(`[LocationMap] Enabling location sharing for ${contextType} ${contextId}`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ shareAllTrips: true })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('[LocationMap] Failed to enable location sharing:', error);
        toast({
          variant: 'destructive',
          title: 'Setup Failed',
          description: error.error || 'Could not enable location sharing. Please try again.'
        });
        return false;
      }

      console.log('[LocationMap] Location sharing enabled successfully');
      return true;
    } catch (error) {
      console.error('[LocationMap] Error enabling location sharing:', error);
      toast({
        variant: 'destructive',
        title: 'Setup Failed',
        description: error instanceof Error ? error.message : 'Could not enable location sharing'
      });
      return false;
    } finally {
      setIsEnabling(false);
    }
  }, [parsedTripId, journeyId, contextType, contextId, toast]);

  // Disable location sharing in database (called when user clicks "Stop Sharing")
  const disableLocationSharing = useCallback(async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        return;
      }

      const token = await user.getIdToken();
      const endpoint = parsedTripId
        ? `/api/location/trip/${parsedTripId}/disable`
        : `/api/location/journey/${journeyId}/disable`;

      console.log(`[LocationMap] Disabling location sharing for ${contextType} ${contextId}`);
      
      await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      console.log('[LocationMap] Location sharing disabled successfully');
    } catch (error) {
      console.error('[LocationMap] Error disabling location sharing:', error);
    }
  }, [parsedTripId, journeyId, contextType, contextId]);

  // Start sharing location (async to enable database permissions first)
  const startSharing = useCallback(async () => {
    if (!navigator.geolocation) {
      toast({
        variant: 'destructive',
        title: 'Not Supported',
        description: 'Geolocation is not supported by your browser'
      });
      return;
    }

    try {
      // Step 1: Enable location sharing in database
      const enabled = await enableLocationSharing();
      if (!enabled) {
        console.error('[LocationMap] Failed to enable location sharing, aborting');
        return;
      }

      // Step 2: Connect to WebSocket (now that permission is granted)
      connectWebSocket();

      // Step 3: Start GPS tracking
      const options = {
        enableHighAccuracy: true,
        timeout: 15000, // Increased from 5000ms to 15000ms for better accuracy
        maximumAge: 0 // Always get fresh location
      };

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
        // Apply position smoothing to reduce GPS drift with adaptive accuracy
        const smoothedPosition = smoothPosition(
          position, 
          lastPositionRef.current,
          (threshold, accuracy) => {
            // Show warning when accuracy threshold is relaxed
            toast({
              title: 'Weak GPS Signal',
              description: `GPS accuracy is ±${Math.round(accuracy)}m. Waiting for better signal...`,
              variant: 'default',
            });
          }
        );
        lastPositionRef.current = smoothedPosition;
        
        // Capture initial state before updating ref
        const isInitialLocation = !hasInitialLocationRef.current;
        
        // Only set isSharing to true on first successful position
        if (isInitialLocation) {
          hasInitialLocationRef.current = true;
          setIsSharing(true);
        }
        
        // Only update state if NOT manually positioned
        if (!isManuallyPositionedRef.current) {
          setCurrentUserLocation(smoothedPosition);
          // Create or update user location marker
          if (mapRef.current) {
            const { latitude, longitude, accuracy } = smoothedPosition.coords;
            
            if (!userLocationMarkerRef.current) {
              // Create new user marker
              const markerEl = document.createElement('div');
              markerEl.innerHTML = `
                <div class="relative" data-testid="marker-current-user">
                  <div class="w-12 h-12 rounded-full bg-sky-500 border-4 border-white shadow-xl flex items-center justify-center">
                    <svg class="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0"/>
                      <path d="M5 16h14"/>
                      <path d="M8 22v-4"/>
                      <path d="M12 22v-4"/>
                      <path d="M16 22v-4"/>
                    </svg>
                  </div>
                  <div class="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-sky-500 rounded-full animate-pulse"></div>
                </div>
              `;

              userLocationMarkerRef.current = new mapboxgl.Marker(markerEl, {
                draggable: true
              })
                .setLngLat([longitude, latitude])
                .addTo(mapRef.current);

              // Add dragend event listener for manual position adjustment
              userLocationMarkerRef.current.on('dragend', () => {
                if (!userLocationMarkerRef.current) return;
                
                const lngLat = userLocationMarkerRef.current.getLngLat();
                
                // Always set manual override flag and position (regardless of WebSocket status)
                isManuallyPositionedRef.current = true;
                setShowResumeButton(true);
                manualPositionRef.current = { lat: lngLat.lat, lng: lngLat.lng };
                
                // Update the current user location state
                setCurrentUserLocation(prev => prev ? {
                  ...prev,
                  coords: {
                    ...prev.coords,
                    latitude: lngLat.lat,
                    longitude: lngLat.lng
                  }
                } : prev);
                
                // Broadcast the manually adjusted location (only if WebSocket is open)
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({
                    type: 'location_update',
                    latitude: lngLat.lat,
                    longitude: lngLat.lng,
                    accuracy: 0, // Set to 0 to indicate manual positioning
                  }));
                }
              });

              // Add accuracy circle if accuracy > 50m
              if (accuracy && accuracy > 50) {
                const accuracyCircle = document.createElement('div');
                accuracyCircle.style.width = `${accuracy * 2}px`;
                accuracyCircle.style.height = `${accuracy * 2}px`;
                accuracyCircle.className = 'absolute rounded-full bg-sky-500/20 border-2 border-sky-500/50';
                accuracyCircle.style.transform = 'translate(-50%, -50%)';
                markerEl.prepend(accuracyCircle);
              }
            } else {
              // Update existing marker position ONLY if not manually positioned
              userLocationMarkerRef.current.setLngLat([longitude, latitude]);
            }
          }
        }

        // Intelligent travel mode detection based on GPS speed (only if not manually overridden)
        if (!manualModeOverrideRef.current && smoothedPosition.coords.speed !== null && smoothedPosition.coords.speed !== undefined) {
          const speedMph = smoothedPosition.coords.speed * 2.23694; // Convert m/s to mph
          
          // Heuristics: Walking <= 4 mph, Driving > 4 mph
          const WALKING_THRESHOLD_MPH = 4;
          
          if (speedMph <= WALKING_THRESHOLD_MPH) {
            setDetectedMode('walking');
            setTravelMode('walking');
          } else {
            setDetectedMode('driving');
            setTravelMode('driving');
          }
        }
        
        // Only broadcast GPS location if NOT manually positioned
        if (!isManuallyPositionedRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
          const batteryData = (navigator as any).getBattery?.();
          
          Promise.resolve(batteryData).then((battery: any) => {
            wsRef.current?.send(JSON.stringify({
              type: 'location_update',
              latitude: smoothedPosition.coords.latitude,
              longitude: smoothedPosition.coords.longitude,
              accuracy: smoothedPosition.coords.accuracy,
              batteryLevel: battery ? Math.round(battery.level * 100) : undefined,
              isCharging: battery?.charging,
            }));
          }).catch(() => {
            wsRef.current?.send(JSON.stringify({
              type: 'location_update',
              latitude: smoothedPosition.coords.latitude,
              longitude: smoothedPosition.coords.longitude,
              accuracy: smoothedPosition.coords.accuracy,
            }));
          });
        } else if (isManuallyPositionedRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
          // Re-broadcast the manual position periodically
          if (manualPositionRef.current) {
            wsRef.current.send(JSON.stringify({
              type: 'location_update',
              latitude: manualPositionRef.current.lat,
              longitude: manualPositionRef.current.lng,
              accuracy: 0,
            }));
          }
        }

        // Center map on first location
        if (isInitialLocation && mapRef.current) {
          mapRef.current.setCenter([position.coords.longitude, position.coords.latitude]);
          mapRef.current.setZoom(15);
        }
      },
      async (error) => {
        console.error('[LocationMap] Geolocation error:', error);
        setIsSharing(false);
        
        // CRITICAL: Disable location sharing in database if GPS fails (privacy protection)
        await disableLocationSharing();
        
        toast({
          variant: 'destructive',
          title: 'Location Error',
          description: 'Failed to get your location. Please check permissions.'
        });
      },
      options
    );

      locationWatchRef.current = watchId;
    } catch (error) {
      // CRITICAL: If anything fails after enabling, roll back database state
      console.error('[LocationMap] Error in startSharing:', error);
      setIsSharing(false);
      await disableLocationSharing();
      
      toast({
        variant: 'destructive',
        title: 'Sharing Failed',
        description: error instanceof Error ? error.message : 'Could not start location sharing'
      });
    }
  }, [toast, enableLocationSharing, connectWebSocket, disableLocationSharing]);

  // Stop sharing location
  const stopSharing = useCallback(async () => {
    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current);
      locationWatchRef.current = null;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop_sharing' }));
    }

    // Remove user location marker
    if (userLocationMarkerRef.current) {
      userLocationMarkerRef.current.remove();
      userLocationMarkerRef.current = null;
    }

    // Reset manual override
    isManuallyPositionedRef.current = false;
    setShowResumeButton(false);
    manualPositionRef.current = null;

    hasInitialLocationRef.current = false;
    setIsSharing(false);
    setCurrentUserLocation(null);

    // Disable location sharing in database
    await disableLocationSharing();
  }, [disableLocationSharing]);

  // Wait for Firebase auth before connecting
  useEffect(() => {
    const initAuth = async () => {
      const auth = (await import('firebase/auth')).getAuth();
      const unsubscribe = auth.onAuthStateChanged((user) => {
        if (user) {
          setIsAuthReady(true);
        }
      });
      return unsubscribe;
    };

    let unsubscribe: (() => void) | null = null;
    initAuth().then(unsub => { unsubscribe = unsub; });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Initialize on mount (but only after auth is ready)
  // NOTE: We do NOT auto-enable location sharing - user must explicitly click "Start Sharing"
  useEffect(() => {
    if (!isAuthReady) return;

    isMountedRef.current = true;

    return () => {
      // Mark as unmounted to prevent reconnection
      isMountedRef.current = false;
      
      // Clear any pending reconnect timeout
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      
      // Stop sharing and close WebSocket
      stopSharing();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      
      // Clean up markers
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current.clear();
    };
  }, [isAuthReady, stopSharing]);

  // Battery icon component
  const BatteryIcon = ({ level, isCharging }: { level?: number; isCharging?: boolean }) => {
    if (isCharging) {
      return <BatteryCharging className="w-4 h-4" data-testid="icon-battery-charging" />;
    }
    if (!level) {
      return <Battery className="w-4 h-4" data-testid="icon-battery" />;
    }
    if (level <= 20) {
      return <BatteryLow className="w-4 h-4 text-red-500" data-testid="icon-battery-low" />;
    }
    if (level <= 50) {
      return <BatteryMedium className="w-4 h-4 text-yellow-500" data-testid="icon-battery-medium" />;
    }
    return <Battery className="w-4 h-4 text-green-500" data-testid="icon-battery-full" />;
  };

  const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';

  if (!MAPBOX_TOKEN) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              Mapbox access token is not configured. Please set VITE_MAPBOX_ACCESS_TOKEN environment variable.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-background">
      {/* Map Container */}
      <div 
        ref={mapContainerRef} 
        className="absolute inset-0"
        data-testid="map-container"
      />

      {/* Top Header - Simplified to keep right side clear for map controls */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/50 to-transparent p-4">
        <div className="flex items-start justify-between text-white">
          <div className="flex flex-col gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/trips')}
              className="text-white hover:bg-white/20 w-fit"
              data-testid="button-back"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back
            </Button>
            
            <div className="flex items-center gap-2 px-2">
              <Users className="w-4 h-4" />
              <span className="text-sm font-medium">{participants.length} Active</span>
            </div>
          </div>
          
          {journey && (
            <div className="mt-1 text-right">
              <h1 className="text-lg font-bold text-white drop-shadow-lg" data-testid="text-journey-name">
                {journey.name}
              </h1>
            </div>
          )}
        </div>
      </div>

      {/* Sharing Status Badge - Moved to LEFT to avoid blocking map controls */}
      <div className="absolute top-20 left-4 z-10 flex flex-col gap-2">
        <Badge 
          variant={isSharing ? "default" : "secondary"}
          className="shadow-lg"
          data-testid="badge-sharing-status"
        >
          <MapPin className="w-3 h-3 mr-1" />
          {isSharing ? 'Sharing Active' : 'Not Sharing'}
        </Badge>
        
        {/* Detected Travel Mode Badge */}
        {isSharing && detectedMode && (
          <Badge 
            variant="outline"
            className="shadow-lg bg-background"
            data-testid="badge-detected-mode"
          >
            {detectedMode === 'walking' ? (
              <>
                <PersonStanding className="w-3 h-3 mr-1" />
                Walking
              </>
            ) : (
              <>
                <Car className="w-3 h-3 mr-1" />
                Driving
              </>
            )}
          </Badge>
        )}
      </div>

      {/* Resume GPS Button - Moved to LEFT to avoid blocking map controls */}
      {showResumeButton && (
        <Button
          onClick={() => {
            isManuallyPositionedRef.current = false;
            setShowResumeButton(false);
            manualPositionRef.current = null;
          }}
          className="absolute top-44 left-4 z-10 bg-sky-600 hover:bg-sky-700 text-white shadow-lg"
          data-testid="button-resume-gps"
        >
          <MapPinned className="h-4 w-4 mr-2" />
          Resume GPS
        </Button>
      )}

      {/* Bottom Sheet - Tabbed Interface */}
      <div 
        className={`absolute bottom-0 left-0 right-0 z-20 bg-background rounded-t-3xl shadow-2xl transition-all duration-300 ${
          isBottomSheetExpanded ? 'h-2/3' : 'h-56'
        }`}
        data-testid="sheet-bottom"
      >
        {/* Sheet Handle */}
        <div 
          className="flex items-center justify-center py-3 cursor-pointer"
          onClick={() => setIsBottomSheetExpanded(!isBottomSheetExpanded)}
          data-testid="button-toggle-sheet"
        >
          <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full" />
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'participants' | 'navigation')} className="px-6">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="participants" data-testid="tab-participants">
              <Users className="w-4 h-4 mr-2" />
              Participants ({participants.length})
            </TabsTrigger>
            <TabsTrigger value="navigation" data-testid="tab-navigation">
              <NavigationIcon className="w-4 h-4 mr-2" />
              Navigation
            </TabsTrigger>
          </TabsList>

          {/* Participants Tab Content */}
          <TabsContent value="participants" className="overflow-y-auto m-0" style={{ maxHeight: isBottomSheetExpanded ? 'calc(100vh / 3 * 2 - 140px)' : 'calc(14rem - 100px)' }}>
          {participants.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-no-participants">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No active participants</p>
              <p className="text-sm mt-1">Share this journey to see other travelers</p>
            </div>
          ) : (
            <div className="space-y-3 pb-6">
              {participants.map((participant) => (
                <Card
                  key={participant.userId}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    selectedParticipant?.userId === participant.userId 
                      ? 'border-primary' 
                      : ''
                  }`}
                  onClick={() => {
                    setSelectedParticipant(participant);
                    if (participant.latitude !== null && participant.latitude !== undefined &&
                        participant.longitude !== null && participant.longitude !== undefined && 
                        mapRef.current) {
                      mapRef.current.flyTo({
                        center: [participant.longitude, participant.latitude],
                        zoom: 15,
                        duration: 1500
                      });
                    }
                  }}
                  data-testid={`card-participant-${participant.userId}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-12 h-12">
                        <AvatarImage 
                          src={participant.profileImageUrl || undefined}
                          alt={`${participant.firstName} ${participant.lastName}`}
                        />
                        <AvatarFallback>
                          {participant.firstName[0]}{participant.lastName[0]}
                        </AvatarFallback>
                      </Avatar>

                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate" data-testid={`text-participant-name-${participant.userId}`}>
                          {participant.firstName} {participant.lastName}
                        </p>
                        
                        {participant.lastUpdate && (
                          <p className="text-sm text-muted-foreground">
                            Updated {new Date(participant.lastUpdate).toLocaleTimeString()}
                          </p>
                        )}

                        {participant.accuracy && (
                          <p className="text-xs text-muted-foreground">
                            Accuracy: ±{Math.round(participant.accuracy)}m
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {participant.batteryLevel !== undefined && (
                          <div className="flex items-center gap-1" data-testid={`battery-${participant.userId}`}>
                            <BatteryIcon 
                              level={participant.batteryLevel}
                              isCharging={participant.isCharging}
                            />
                            <span className="text-sm font-medium">
                              {participant.batteryLevel}%
                            </span>
                          </div>
                        )}

                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (participant.latitude !== null && participant.latitude !== undefined &&
                                  participant.longitude !== null && participant.longitude !== undefined && 
                                  mapRef.current) {
                                mapRef.current.flyTo({
                                  center: [participant.longitude, participant.latitude],
                                  zoom: 16,
                                  duration: 1500
                                });
                                setIsBottomSheetExpanded(false);
                              }
                            }}
                            data-testid={`button-center-participant-${participant.userId}`}
                          >
                            <MapPin className="w-4 h-4 mr-1" />
                            Center
                          </Button>
                          
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateToParticipant(participant);
                            }}
                            disabled={!participant.latitude || !participant.longitude || !currentUserLocation}
                            data-testid={`button-navigate-${participant.userId}`}
                          >
                            <NavigationIcon className="w-4 h-4 mr-1" />
                            Navigate
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          </TabsContent>

          {/* Navigation Tab Content */}
          <TabsContent value="navigation" className="overflow-y-auto m-0" style={{ maxHeight: isBottomSheetExpanded ? 'calc(100vh / 3 * 2 - 140px)' : 'calc(14rem - 100px)' }}>
            {!currentUserLocation ? (
              <div className="text-center py-8 text-muted-foreground">
                <MapPinned className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Start sharing your location to use navigation</p>
              </div>
            ) : (
              <div className="space-y-4 pb-6">
                {/* Destination Input */}
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="space-y-2 relative">
                      <label className="text-sm font-medium">Destination</label>
                      <div className="flex gap-2">
                        <div className="flex-1 relative">
                          <Input
                            placeholder="Search for a place or address..."
                            value={destination}
                            onChange={(e) => {
                              setDestination(e.target.value);
                              searchDestination(e.target.value);
                            }}
                            onFocus={() => {
                              if (geocodeSuggestions.length > 0) {
                                setShowSuggestions(true);
                              }
                            }}
                            data-testid="input-destination"
                          />
                          
                          {/* Autocomplete Dropdown */}
                          {showSuggestions && geocodeSuggestions.length > 0 && (
                            <Card className="absolute z-50 w-full mt-1 max-h-60 overflow-y-auto">
                              <CardContent className="p-0">
                                {geocodeSuggestions.map((suggestion, index) => (
                                  <div
                                    key={index}
                                    className="px-4 py-3 hover:bg-muted cursor-pointer border-b last:border-0 transition-colors"
                                    onClick={() => selectDestination(suggestion.place_name, suggestion.center)}
                                    data-testid={`suggestion-${index}`}
                                  >
                                    <p className="text-sm font-medium">{suggestion.place_name}</p>
                                  </div>
                                ))}
                              </CardContent>
                            </Card>
                          )}
                        </div>
                        <Button
                          onClick={() => {
                            if (destinationCoords && currentUserLocation) {
                              getDirectionsMutation.mutate({
                                from: { latitude: currentUserLocation.coords.latitude, longitude: currentUserLocation.coords.longitude },
                                to: { latitude: destinationCoords.lat, longitude: destinationCoords.lon },
                                mode: travelMode
                              });
                            } else {
                              toast({
                                variant: 'destructive',
                                title: 'No Destination',
                                description: 'Please search and select a destination from the dropdown'
                              });
                            }
                          }}
                          disabled={!destinationCoords || getDirectionsMutation.isPending}
                          data-testid="button-get-directions"
                        >
                          {getDirectionsMutation.isPending ? 'Loading...' : 'Go'}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Type to search for addresses, POIs, or places worldwide
                      </p>
                    </div>

                    {/* Travel Mode Selector - Always Visible */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Travel Mode</label>
                      
                      {/* Manual Mode Selector (Always Visible) */}
                      <div className="flex gap-2">
                        <Button
                          variant={!manualModeOverride && travelMode === 'walking' ? 'default' : manualModeOverride && travelMode === 'walking' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            // Set ref FIRST to prevent race conditions with geolocation watcher
                            manualModeOverrideRef.current = true;
                            setManualModeOverride(true);
                            setTravelMode('walking');
                          }}
                          className="flex-1"
                          data-testid="button-manual-walking"
                        >
                          <PersonStanding className="w-4 h-4 mr-1" />
                          Walk
                        </Button>
                        <Button
                          variant={!manualModeOverride && travelMode === 'driving' ? 'default' : manualModeOverride && travelMode === 'driving' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            // Set ref FIRST to prevent race conditions with geolocation watcher
                            manualModeOverrideRef.current = true;
                            setManualModeOverride(true);
                            setTravelMode('driving');
                          }}
                          className="flex-1"
                          data-testid="button-manual-driving"
                        >
                          <Car className="w-4 h-4 mr-1" />
                          Drive
                        </Button>
                        <Button
                          variant={manualModeOverride && travelMode === 'cycling' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            // Set ref FIRST to prevent race conditions with geolocation watcher
                            manualModeOverrideRef.current = true;
                            setManualModeOverride(true);
                            setTravelMode('cycling');
                          }}
                          className="flex-1"
                          data-testid="button-manual-cycling"
                        >
                          <Bike className="w-4 h-4 mr-1" />
                          Bike
                        </Button>
                        <Button
                          variant={!manualModeOverride ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => {
                            // Set ref FIRST to prevent race conditions
                            manualModeOverrideRef.current = false;
                            setManualModeOverride(false);
                            toast({
                              title: 'Auto-Detection Enabled',
                              description: 'Travel mode will be detected from your movement speed'
                            });
                          }}
                          className="flex-1"
                          data-testid="button-auto-detect"
                        >
                          Auto
                        </Button>
                      </div>
                      
                      {/* Auto-Detected Mode Info */}
                      {detectedMode && !manualModeOverride && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                          Auto-detected: {detectedMode === 'walking' ? 'Walking' : 'Driving'} (based on GPS speed)
                        </p>
                      )}
                      {manualModeOverride && (
                        <p className="text-xs text-muted-foreground">
                          Manual mode • {travelMode === 'walking' ? 'Walking' : travelMode === 'driving' ? 'Driving' : 'Cycling'} selected
                        </p>
                      )}
                    </div>

                    {/* Distance Unit Toggle */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Distance Unit</label>
                      <div className="flex gap-2">
                        <Button
                          variant={distanceUnit === 'miles' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setDistanceUnit('miles')}
                          className="flex-1"
                          data-testid="button-unit-miles"
                        >
                          Miles
                        </Button>
                        <Button
                          variant={distanceUnit === 'km' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setDistanceUnit('km')}
                          className="flex-1"
                          data-testid="button-unit-km"
                        >
                          Kilometers
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Route Summary */}
                {currentRoute && (
                  <>
                    <Card className="bg-primary/5">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="text-sm text-muted-foreground">Total Distance</p>
                            <p className="text-2xl font-bold">{formatDistance(currentRoute.distance)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Estimated Time</p>
                            <p className="text-2xl font-bold">{formatDuration(currentRoute.duration)}</p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={clearRoute}
                          className="w-full"
                          data-testid="button-clear-route"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Clear Route
                        </Button>
                      </CardContent>
                    </Card>

                    {/* Turn-by-Turn Directions */}
                    <Card>
                      <CardContent className="p-4">
                        <h3 className="font-semibold mb-3" data-testid="text-directions-header">
                          Turn-by-Turn Directions ({currentRoute.steps?.length || 0} steps)
                        </h3>
                        <div className="space-y-3">
                          {currentRoute.steps?.map((step, index) => (
                            <div
                              key={index}
                              className="flex gap-3 pb-3 border-b last:border-0"
                              data-testid={`step-${index}`}
                            >
                              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-sm">
                                {index + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium">{step.instruction}</p>
                                <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                                  <span>{formatDistance(step.distance)}</span>
                                  <span>•</span>
                                  <span>{formatDuration(step.duration)}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Control Buttons */}
      <div className="absolute bottom-56 right-4 z-10 flex flex-col gap-2 items-end">
        {/* GPS Accuracy Indicator - Only show when sharing location */}
        {isSharing && currentUserLocation && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="secondary"
                  className={`${classifyGPSAccuracy(currentUserLocation.coords.accuracy).bgColor} ${classifyGPSAccuracy(currentUserLocation.coords.accuracy).color} border-0 shadow-md backdrop-blur-sm cursor-help text-xs font-medium px-2.5 py-1`}
                  data-testid="badge-gps-accuracy"
                >
                  <Radio className="w-3 h-3 mr-1.5" />
                  {classifyGPSAccuracy(currentUserLocation.coords.accuracy).label}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs bg-slate-900 text-white border-slate-700">
                <div className="space-y-1">
                  <p className="font-semibold text-sm">
                    {classifyGPSAccuracy(currentUserLocation.coords.accuracy).label} ({Math.round(currentUserLocation.coords.accuracy)}m)
                  </p>
                  <p className="text-xs text-slate-300">
                    {classifyGPSAccuracy(currentUserLocation.coords.accuracy).description}
                  </p>
                  <div className="pt-2 mt-2 border-t border-slate-700 text-xs text-slate-400 space-y-0.5">
                    <div>• Excellent (&lt;10m): Clear sky view</div>
                    <div>• Good (10-50m): Standard GPS</div>
                    <div>• Fair (50-200m): WiFi/cellular</div>
                    <div>• Poor (≥200m): Weak signal</div>
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        
        <Button
          variant={isSharing ? "destructive" : "default"}
          size="lg"
          onClick={isSharing ? stopSharing : startSharing}
          disabled={isEnabling}
          className="shadow-lg"
          data-testid="button-toggle-sharing"
        >
          <MapPin className="w-5 h-5 mr-2" />
          {isEnabling ? 'Enabling...' : (isSharing ? 'Stop Sharing' : 'Start Sharing')}
        </Button>
      </div>
    </div>
  );
}
