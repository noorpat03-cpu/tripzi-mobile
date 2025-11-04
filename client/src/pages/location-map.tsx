import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useLocation as useWouterLocation } from 'wouter';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
  ChevronDown
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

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

export default function LocationMapPage() {
  const { journeyId } = useParams();
  const [, navigate] = useWouterLocation();
  const { toast } = useToast();

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [isBottomSheetExpanded, setIsBottomSheetExpanded] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [currentUserLocation, setCurrentUserLocation] = useState<GeolocationPosition | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const locationWatchRef = useRef<number | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const hasInitialLocationRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  // Fetch journey details
  const { data: journey } = useQuery({
    queryKey: ['/api/journeys', journeyId],
    enabled: !!journeyId
  });

  // Get Firebase token
  const getFirebaseToken = async () => {
    const auth = (await import('firebase/auth')).getAuth();
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    return await user.getIdToken();
  };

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
      const wsUrl = `${protocol}//${window.location.host}/ws/location`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[LocationMap] WebSocket connected');
        ws.send(JSON.stringify({
          type: 'auth',
          firebaseToken: token,
          journeyId: journeyId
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
      toast({
        variant: 'destructive',
        title: 'Connection Failed',
        description: 'Could not establish connection'
      });
    }
  }, [journeyId, toast]);

  // Start sharing location
  const startSharing = useCallback(() => {
    if (!navigator.geolocation) {
      toast({
        variant: 'destructive',
        title: 'Not Supported',
        description: 'Geolocation is not supported by your browser'
      });
      return;
    }

    const options = {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0
    };

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        // Capture initial state before updating ref
        const isInitialLocation = !hasInitialLocationRef.current;
        
        // Only set isSharing to true on first successful position
        if (isInitialLocation) {
          hasInitialLocationRef.current = true;
          setIsSharing(true);
        }
        
        setCurrentUserLocation(position);
        
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const batteryData = (navigator as any).getBattery?.();
          
          Promise.resolve(batteryData).then((battery: any) => {
            wsRef.current?.send(JSON.stringify({
              type: 'location_update',
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              batteryLevel: battery ? Math.round(battery.level * 100) : undefined,
              isCharging: battery?.charging,
            }));
          }).catch(() => {
            wsRef.current?.send(JSON.stringify({
              type: 'location_update',
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            }));
          });
        }

        // Center map on first location
        if (isInitialLocation && mapRef.current) {
          mapRef.current.setCenter([position.coords.longitude, position.coords.latitude]);
          mapRef.current.setZoom(15);
        }
      },
      (error) => {
        console.error('[LocationMap] Geolocation error:', error);
        setIsSharing(false); // Set to false on error
        toast({
          variant: 'destructive',
          title: 'Location Error',
          description: 'Failed to get your location. Please check permissions.'
        });
      },
      options
    );

    locationWatchRef.current = watchId;
  }, [toast]);

  // Stop sharing location
  const stopSharing = useCallback(() => {
    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current);
      locationWatchRef.current = null;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop_sharing' }));
    }

    hasInitialLocationRef.current = false;
    setIsSharing(false);
    setCurrentUserLocation(null);
  }, []);

  // Initialize on mount
  useEffect(() => {
    isMountedRef.current = true;
    connectWebSocket();
    startSharing();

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
  }, [connectWebSocket, startSharing, stopSharing]);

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

      {/* Top Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/50 to-transparent p-4">
        <div className="flex items-center justify-between text-white">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/trips')}
            className="text-white hover:bg-white/20"
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back
          </Button>

          <div className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            <span className="font-medium">{participants.length} Active</span>
          </div>
        </div>

        {journey && (
          <div className="mt-2">
            <h1 className="text-xl font-bold text-white drop-shadow-lg" data-testid="text-journey-name">
              {journey.name}
            </h1>
          </div>
        )}
      </div>

      {/* Sharing Status Badge */}
      <div className="absolute top-20 right-4 z-10">
        <Badge 
          variant={isSharing ? "default" : "secondary"}
          className="shadow-lg"
          data-testid="badge-sharing-status"
        >
          <MapPin className="w-3 h-3 mr-1" />
          {isSharing ? 'Sharing Active' : 'Not Sharing'}
        </Badge>
      </div>

      {/* Bottom Sheet - Participant List */}
      <div 
        className={`absolute bottom-0 left-0 right-0 z-20 bg-background rounded-t-3xl shadow-2xl transition-all duration-300 ${
          isBottomSheetExpanded ? 'h-2/3' : 'h-48'
        }`}
        data-testid="sheet-participants"
      >
        {/* Sheet Handle */}
        <div 
          className="flex items-center justify-center py-3 cursor-pointer"
          onClick={() => setIsBottomSheetExpanded(!isBottomSheetExpanded)}
          data-testid="button-toggle-sheet"
        >
          <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full" />
        </div>

        {/* Sheet Header */}
        <div className="px-6 pb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold" data-testid="text-participants-header">
            Active Participants ({participants.length})
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsBottomSheetExpanded(!isBottomSheetExpanded)}
            data-testid="button-expand-sheet"
          >
            {isBottomSheetExpanded ? (
              <ChevronDown className="w-5 h-5" />
            ) : (
              <ChevronUp className="w-5 h-5" />
            )}
          </Button>
        </div>

        {/* Participants List */}
        <div className="px-6 overflow-y-auto" style={{ maxHeight: 'calc(100% - 80px)' }}>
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
                          <NavigationIcon className="w-4 h-4 mr-1" />
                          Center
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Control Buttons */}
      <div className="absolute bottom-56 right-4 z-10 flex flex-col gap-2">
        <Button
          variant={isSharing ? "destructive" : "default"}
          size="lg"
          onClick={isSharing ? stopSharing : startSharing}
          className="shadow-lg"
          data-testid="button-toggle-sharing"
        >
          <MapPin className="w-5 h-5 mr-2" />
          {isSharing ? 'Stop Sharing' : 'Start Sharing'}
        </Button>
      </div>
    </div>
  );
}
