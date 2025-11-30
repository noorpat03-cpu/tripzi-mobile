import { createContext, useContext, useState, useRef, useCallback, useEffect, ReactNode } from 'react';
import { auth } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import LocationUpdateManager from '@/services/LocationUpdateManager';
import { registerPeriodicLocationSync, unregisterPeriodicLocationSync, setupPeriodicSyncListener } from '@/lib/periodic-sync';

// Device ID for multi-session synchronization
const getDeviceId = (): string => {
  const STORAGE_KEY = 'tripzi_device_id';
  
  // Check for existing device ID in localStorage
  let deviceId = localStorage.getItem(STORAGE_KEY);
  
  if (!deviceId) {
    // Generate new UUID using browser's crypto API
    deviceId = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, deviceId);
    console.log('[DeviceId] Generated new device ID:', deviceId);
  } else {
    console.log('[DeviceId] Using existing device ID:', deviceId);
  }
  
  return deviceId;
};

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

// Motion Detection System with Hysteresis
// Improved thresholds: Walking: 0-2 m/s (0-7.2 km/h), Cycling: 2-8 m/s (7.2-28.8 km/h), Driving: >8 m/s
type TransportMode = 'walking' | 'cycling' | 'driving';

let speedHistory: number[] = []; // Stores recent speed readings for smoothing
let modeHistory: (TransportMode | null)[] = []; // Stores recent mode detections for stability
const SPEED_HISTORY_SIZE = 5;
const MODE_STABILITY_REQUIRED = 3; // Require 3 consecutive same modes before switching

// Reset detection state (call when sharing stops or auto-detection disabled)
const resetMotionDetection = () => {
  speedHistory = [];
  modeHistory = [];
  console.log('[Motion Detection] State reset');
};

const detectTransportMode = (speed: number | null): TransportMode | null => {
  // If speed is null or negative (unreliable GPS), return null
  if (speed === null || speed < 0) {
    return null;
  }

  // Add to speed history for smoothing
  speedHistory.push(speed);
  if (speedHistory.length > SPEED_HISTORY_SIZE) {
    speedHistory.shift(); // Keep only last 5 readings
  }

  // Need at least 3 readings for reliable detection
  if (speedHistory.length < 3) {
    return null;
  }

  // Calculate average speed from recent readings
  const avgSpeed = speedHistory.reduce((sum, s) => sum + s, 0) / speedHistory.length;

  // Improved speed thresholds (more realistic)
  const WALKING_MAX = 2.0; // 7.2 km/h - accounts for brisk walking
  const CYCLING_MAX = 8.0; // 28.8 km/h - realistic cycling range

  // Detect mode based on average speed
  let detectedMode: TransportMode;
  if (avgSpeed <= WALKING_MAX) {
    detectedMode = 'walking';
  } else if (avgSpeed <= CYCLING_MAX) {
    detectedMode = 'cycling';
  } else {
    detectedMode = 'driving';
  }

  // Add to mode history for stability check
  modeHistory.push(detectedMode);
  if (modeHistory.length > MODE_STABILITY_REQUIRED) {
    modeHistory.shift();
  }

  // Require consecutive same modes before switching (hysteresis)
  if (modeHistory.length < MODE_STABILITY_REQUIRED) {
    return null; // Not enough history yet
  }

  // Check if last N modes are all the same
  const isStable = modeHistory.every(m => m === detectedMode);
  return isStable ? detectedMode : null; // Only return if stable
};

// Adaptive accuracy state (module-level to persist across component renders)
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

type LocationContextType = 'session' | 'trip' | 'journey';

interface LocationSharingContextType {
  isSharing: boolean;
  currentUserLocation: GeolocationPosition | null;
  participants: Participant[];
  sharingContext: {
    contextType: LocationContextType | null;
    contextId: string | number | null;
    sessionId?: number;
    tripId?: number;
    journeyId?: string;
  };
  startSharing: (
    contextType: LocationContextType,
    contextId: string | number,
    sessionId?: number,
    tripId?: number,
    journeyId?: string
  ) => Promise<void>;
  stopSharing: () => Promise<void>;
  broadcastLocation: (lat: number, lng: number, accuracy?: number) => void;
  pingPeers: () => void;
  wsConnected: boolean;
  detectedTransportMode: TransportMode | null;
  isAutoDetectionEnabled: boolean;
  setAutoDetectionEnabled: (enabled: boolean) => void;
}

const LocationSharingContext = createContext<LocationSharingContextType | null>(null);

export function useLocationSharing() {
  const context = useContext(LocationSharingContext);
  if (!context) {
    throw new Error('useLocationSharing must be used within LocationSharingProvider');
  }
  return context;
}

interface LocationSharingProviderProps {
  children: ReactNode;
}

export function LocationSharingProvider({ children }: LocationSharingProviderProps) {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  
  const [isSharing, setIsSharing] = useState(false);
  const [currentUserLocation, setCurrentUserLocation] = useState<GeolocationPosition | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [sharingContext, setSharingContext] = useState<{
    contextType: LocationContextType | null;
    contextId: string | number | null;
    sessionId?: number;
    tripId?: number;
    journeyId?: string;
  }>({
    contextType: null,
    contextId: null,
  });
  const [wsConnected, setWsConnected] = useState(false);
  const [detectedTransportMode, setDetectedTransportMode] = useState<TransportMode | null>(null);
  const [isAutoDetectionEnabled, setAutoDetectionEnabled] = useState(false); // Off by default
  const [locationManager, setLocationManager] = useState<LocationUpdateManager | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const locationWatchRef = useRef<number | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const lastPositionRef = useRef<GeolocationPosition | null>(null);
  const hasInitialLocationRef = useRef<boolean>(false);

  // Get Firebase token
  const getFirebaseToken = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    return await user.getIdToken();
  };

  // Enable location sharing in database
  const enableLocationSharing = useCallback(async (
    contextType: LocationContextType,
    contextId: string | number
  ) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Not authenticated');
      }

      const token = await user.getIdToken();
      
      let endpoint: string;
      if (contextType === 'session') {
        endpoint = `/api/location/sessions/${contextId}/start`;
      } else if (contextType === 'trip') {
        endpoint = `/api/location/trip/${contextId}/enable`;
      } else {
        endpoint = `/api/location/journey/${contextId}/enable`;
      }

      console.log(`[LocationSharing] Enabling location sharing for ${contextType} ${contextId}`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: contextType === 'session' ? undefined : JSON.stringify({ shareAllTrips: true })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error || 'Could not enable location sharing');
      }

      console.log('[LocationSharing] Location sharing enabled successfully');
      return true;
    } catch (error) {
      console.error('[LocationSharing] Error enabling location sharing:', error);
      throw error;
    }
  }, []);

  // Disable location sharing in database
  const disableLocationSharing = useCallback(async (
    contextType: LocationContextType,
    contextId: string | number
  ) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const token = await user.getIdToken();
      
      let endpoint: string;
      if (contextType === 'session') {
        endpoint = `/api/location/sessions/${contextId}/stop`;
      } else if (contextType === 'trip') {
        endpoint = `/api/location/trip/${contextId}/disable`;
      } else {
        endpoint = `/api/location/journey/${contextId}/disable`;
      }

      console.log(`[LocationSharing] Disabling location sharing for ${contextType} ${contextId}`);
      
      await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      console.log('[LocationSharing] Location sharing disabled successfully');
    } catch (error) {
      console.error('[LocationSharing] Error disabling location sharing:', error);
    }
  }, []);

  // Connect WebSocket
  const connectWebSocket = useCallback(async (
    contextType: LocationContextType,
    contextId: string | number,
    sessionId?: number,
    tripId?: number,
    journeyId?: string
  ) => {
    try {
      const token = await getFirebaseToken();
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host; // Use host which includes port if present
      const wsUrl = `${protocol}//${host}/ws/location`;
      
      console.log('[LocationSharing] Connecting to WebSocket:', wsUrl);
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[LocationSharing] WebSocket connected');
        setWsConnected(true);
        const deviceId = getDeviceId();
        ws.send(JSON.stringify({
          type: 'auth',
          firebaseToken: token,
          deviceId,
          ...(contextType === 'session' ? { sessionId } : {}),
          ...(contextType === 'journey' ? { journeyId } : {}),
          ...(contextType === 'trip' ? { tripId } : {})
        }));
        console.log('[LocationSharing] Sent auth with deviceId:', deviceId);
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        switch (message.type) {
          case 'auth_success':
            console.log('[LocationSharing] Authenticated successfully');
            reconnectAttemptsRef.current = 0;
            toast({
              title: 'Connected',
              description: 'Real-time location sharing active'
            });
            ws.send(JSON.stringify({ type: 'request_participants' }));
            break;

          case 'auth_error':
            console.error('[LocationSharing] Auth error:', message.message);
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
            console.log('[LocationSharing] Received location broadcast from', message.data.firstName, '- invalidating members cache');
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
            // Invalidate members query to force immediate refetch with fresh backend data
            const currentSessionId = sharingContext.sessionId;
            if (currentSessionId) {
              import('@/lib/queryClient').then(({ queryClient }) => {
                queryClient.invalidateQueries({ 
                  queryKey: ['/api/location/sessions', currentSessionId, 'members']
                });
              });
            }
            break;

          case 'location_update_user':
            // Multi-session sync: Update current user's location from another device
            console.log('[LocationSharing] Received location update from another device:', message.data);
            const updatedPosition: GeolocationPosition = {
              coords: {
                latitude: message.data.latitude,
                longitude: message.data.longitude,
                accuracy: message.data.accuracy || 0,
                altitude: null,
                altitudeAccuracy: null,
                heading: null,
                speed: null,
              },
              timestamp: new Date(message.data.timestamp).getTime()
            };
            setCurrentUserLocation(updatedPosition);
            lastPositionRef.current = updatedPosition;
            console.log('[LocationSharing] Updated current user location from other device');
            break;

          case 'participant_offline':
            setParticipants(prev => 
              prev.filter(p => p.userId !== message.data.userId)
            );
            break;

          case 'emergency_alert':
            console.warn('[LocationSharing] 🚨 Emergency alert received:', message);
            toast({
              variant: 'destructive',
              title: '🚨 Emergency Alert',
              description: `${message.senderName}: ${message.message}`,
              duration: 10000,
            });
            break;

          case 'location_ping':
            // Another participant is requesting everyone to update their location
            console.log('[LocationSharing] 📍 Received location ping from peer:', message.data);
            // Force immediate location update using getCurrentPosition
            if (locationManager && locationManager.isRunning()) {
              console.log('[LocationSharing] ✅ Triggering forced GPS update from peer ping');
              locationManager.forceImmediateUpdate().catch((err) => {
                console.error('[LocationSharing] Failed to force update from peer ping:', err);
              });
            }
            break;

          case 'location_ping_request':
            // Backend auto-ping cron requesting location update for 24-hour sessions (Layer 3)
            console.log('[LocationSharing] 📍 Received auto-ping request from backend:', message);
            // Force immediate location update using getCurrentPosition
            if (locationManager && locationManager.isRunning()) {
              console.log('[LocationSharing] ✅ Triggering forced GPS update from backend auto-ping (Layer 3)');
              locationManager.forceImmediateUpdate().catch((err) => {
                console.error('[LocationSharing] Failed to force update from auto-ping:', err);
              });
            }
            break;

          case 'ping_peers_success':
            console.log('[LocationSharing] ✅ Peer ping sent successfully');
            toast({
              title: '📍 Location Update Requested',
              description: 'Asking all participants to update their location',
              duration: 3000,
            });
            break;

          case 'ping_peers_cooldown':
            console.log('[LocationSharing] ⏳ Ping cooldown active:', message.remainingSeconds);
            toast({
              title: 'Please Wait',
              description: `You can ping again in ${message.remainingSeconds} seconds`,
              variant: 'default',
              duration: 3000,
            });
            break;

          case 'error':
            console.error('[LocationSharing] Error:', message.message);
            toast({
              variant: 'destructive',
              title: 'Error',
              description: message.message
            });
            break;
        }
      };

      ws.onerror = (error) => {
        console.error('[LocationSharing] WebSocket error:', error);
        setWsConnected(false);
      };

      ws.onclose = () => {
        console.log('[LocationSharing] WebSocket closed');
        wsRef.current = null;
        setWsConnected(false);
        
        // Only reconnect if still sharing
        if (isSharing) {
          console.log('[LocationSharing] Attempting reconnect...');
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
          reconnectAttemptsRef.current += 1;
          
          reconnectTimeoutRef.current = setTimeout(() => {
            if (isSharing) {
              console.log(`[LocationSharing] Reconnecting (attempt ${reconnectAttemptsRef.current})...`);
              connectWebSocket(contextType, contextId, sessionId, tripId, journeyId);
            }
          }, delay);
        }
      };

    } catch (error) {
      console.error('[LocationSharing] Failed to connect:', error);
      setWsConnected(false);
      toast({
        variant: 'destructive',
        title: 'Connection Failed',
        description: error instanceof Error ? error.message : 'Could not establish connection'
      });
    }
  }, [toast, isSharing]);

  // Broadcast location
  const broadcastLocation = useCallback((lat: number, lng: number, accuracy: number = 0) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const batteryData = (navigator as any).getBattery?.();
      
      Promise.resolve(batteryData).then((battery: any) => {
        wsRef.current?.send(JSON.stringify({
          type: 'location_update',
          latitude: lat,
          longitude: lng,
          accuracy,
          batteryLevel: battery ? Math.round(battery.level * 100) : undefined,
          isCharging: battery?.charging,
        }));
      }).catch(() => {
        wsRef.current?.send(JSON.stringify({
          type: 'location_update',
          latitude: lat,
          longitude: lng,
          accuracy,
        }));
      });
    }
  }, []);

  // Ping all peers to update their location (wake up backgrounded PWAs)
  const pingPeers = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log('[LocationSharing] Sending ping_peers request to wake up all participants');
      wsRef.current.send(JSON.stringify({ type: 'ping_peers' }));
    } else {
      console.warn('[LocationSharing] Cannot ping peers - WebSocket not connected');
    }
  }, []);

  // Start sharing location
  const startSharing = useCallback(async (
    contextType: LocationContextType,
    contextId: string | number,
    sessionId?: number,
    tripId?: number,
    journeyId?: string
  ) => {
    console.log('[LocationSharing] startSharing called:', {
      contextType,
      contextId,
      sessionId,
      userId: auth.currentUser?.uid || 'not authenticated'
    });
    
    if (!navigator.geolocation) {
      console.error('[LocationSharing] Geolocation not supported');
      toast({
        variant: 'destructive',
        title: 'Not Supported',
        description: 'Geolocation is not supported by your browser'
      });
      return;
    }

    try {
      // Step 1: Enable location sharing in database
      console.log('[LocationSharing] Step 1: Calling enableLocationSharing API...');
      await enableLocationSharing(contextType, contextId);
      console.log('[LocationSharing] Step 1 SUCCESS: Location sharing enabled in database');

      // Step 2: Save sharing context
      setSharingContext({ contextType, contextId, sessionId, tripId, journeyId });
      localStorage.setItem('active_location_sharing_context', JSON.stringify({
        contextType,
        contextId,
        sessionId,
        tripId,
        journeyId
      }));

      // Step 3: Connect to WebSocket
      await connectWebSocket(contextType, contextId, sessionId, tripId, journeyId);

      // Step 3.5: Start automatic GPS location updates
      console.log('[LocationSharing] Step 3.5: Creating LocationUpdateManager for', contextType, contextId);
      const manager = new LocationUpdateManager(
        contextType,
        contextId,
        async () => {
          const user = auth.currentUser;
          if (!user) {
            console.error('[LocationUpdateManager] User not authenticated when getting token');
            throw new Error('User not authenticated');
          }
          console.log('[LocationUpdateManager] Getting Firebase token for user:', user.uid);
          return await user.getIdToken();
        },
        (fix) => {
          console.log('[LocationUpdateManager] ✅ Update sent successfully:', {
            lat: fix.latitude.toFixed(6),
            lng: fix.longitude.toFixed(6),
            battery: fix.battery !== null ? `${fix.battery}%` : 'unknown',
            contextType: fix.contextType,
            contextId: fix.contextId
          });
        },
        (error) => {
          console.error('[LocationUpdateManager] ❌ Update FAILED:', error);
          // Silent error handling - no toast notifications for automatic updates
          // This keeps the experience subtle and non-intrusive
          console.warn('[LocationUpdateManager] Error (silent):', error);
        }
      );
      
      console.log('[LocationSharing] Step 3.5b: Calling manager.start()...');
      await manager.start();
      setLocationManager(manager);
      console.log('[LocationSharing] Step 3.5c: ✅ LocationUpdateManager started and running');

      // Step 3.6: Register Periodic Background Sync for automatic updates when app is backgrounded
      // This is Layer 1 of the 3-layer redundancy system
      registerPeriodicLocationSync().then((success) => {
        if (success) {
          console.log('[LocationSharing] ✅ Periodic Background Sync registered (Layer 1)');
        } else {
          console.log('[LocationSharing] ℹ️ Periodic Background Sync not available (using other layers)');
        }
      });

      // Step 3.7: Setup listener for Service Worker sync messages (Layer 1 - Periodic Sync)
      // Handles PERIODIC_LOCATION_SYNC_REQUEST from Service Worker background sync
      setupPeriodicSyncListener(async (message) => {
        console.log('[LocationSharing] 📍 Received sync request from Service Worker:', message);
        // Force immediate location update using getCurrentPosition
        if (manager && manager.isRunning()) {
          console.log('[LocationSharing] ✅ Triggering forced GPS update from periodic sync (Layer 1)');
          await manager.forceImmediateUpdate();
        }
      });

      // Also listen for LOCATION_UPDATE_REQUEST from push notifications (Layer 2)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', async (event) => {
          if (event.data?.type === 'LOCATION_UPDATE_REQUEST') {
            console.log('[LocationSharing] 📍 Received LOCATION_UPDATE_REQUEST from push:', event.data);
            if (manager && manager.isRunning()) {
              console.log('[LocationSharing] ✅ Triggering forced GPS update from push notification (Layer 2)');
              await manager.forceImmediateUpdate();
            }
          }
        });
        console.log('[LocationSharing] ✅ Service Worker message listener registered (Layer 2)');
      }
      console.log('[LocationSharing] ✅ 3-layer redundancy system activated');

      // Step 4: Start GPS tracking
      const options = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      };

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          // Apply position smoothing
          const smoothedPosition = smoothPosition(
            position, 
            lastPositionRef.current,
            (threshold, accuracy) => {
              toast({
                title: 'Weak GPS Signal',
                description: `GPS accuracy is ±${Math.round(accuracy)}m. Waiting for better signal...`,
                variant: 'default',
              });
            }
          );
          lastPositionRef.current = smoothedPosition;
          
          // Intelligent motion detection (if enabled)
          // NOTE: Only trust speed readings when GPS accuracy is good (<100m)
          // Poor GPS accuracy (>100m) produces unreliable speed data
          if (isAutoDetectionEnabled && smoothedPosition.coords.speed !== null && smoothedPosition.coords.accuracy < 100) {
            const detectedMode = detectTransportMode(smoothedPosition.coords.speed);
            if (detectedMode) {
              setDetectedTransportMode(detectedMode);
              console.log('[Motion Detection]', {
                speed: smoothedPosition.coords.speed?.toFixed(2) + ' m/s',
                speedKmh: ((smoothedPosition.coords.speed || 0) * 3.6).toFixed(1) + ' km/h',
                accuracy: smoothedPosition.coords.accuracy.toFixed(0) + 'm',
                detectedMode
              });
            }
          } else if (isAutoDetectionEnabled && smoothedPosition.coords.accuracy >= 100) {
            // Reset detection when GPS accuracy is poor
            setDetectedTransportMode(null);
            console.log('[Motion Detection] GPS accuracy too poor for reliable speed detection:', Math.round(smoothedPosition.coords.accuracy) + 'm');
          }
          
          // Set isSharing to true on first successful position
          if (!hasInitialLocationRef.current) {
            hasInitialLocationRef.current = true;
            setIsSharing(true);
          }
          
          setCurrentUserLocation(smoothedPosition);

          // Broadcast location
          broadcastLocation(
            smoothedPosition.coords.latitude,
            smoothedPosition.coords.longitude,
            smoothedPosition.coords.accuracy
          );

          // Update sessionStorage for AI Companion
          fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${smoothedPosition.coords.longitude},${smoothedPosition.coords.latitude}.json?access_token=${import.meta.env.VITE_MAPBOX_ACCESS_TOKEN}`)
            .then(res => res.json())
            .then(data => {
              const placeFeature = data.features?.find((f: any) => 
                f.place_type?.includes('place') || f.place_type?.includes('locality')
              );
              
              let city = 'Unknown';
              if (placeFeature) {
                city = placeFeature.text || placeFeature.place_name?.split(',')[0] || 'Unknown';
              } else if (data.features && data.features.length > 0) {
                const firstFeature = data.features[0];
                city = firstFeature.text || firstFeature.place_name?.split(',')[0] || 'Unknown';
              }
              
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
                  lat: smoothedPosition.coords.latitude,
                  lng: smoothedPosition.coords.longitude
                },
                accuracy: {
                  meters: smoothedPosition.coords.accuracy,
                  level: classifyGPSAccuracy(smoothedPosition.coords.accuracy).level,
                  label: classifyGPSAccuracy(smoothedPosition.coords.accuracy).label
                }
              };
              
              sessionStorage.setItem('active_location_sharing', JSON.stringify(locationData));
            })
            .catch(err => {
              console.error('[LocationSharing] Failed to geocode:', err);
            });
        },
        async (error) => {
          console.error('[LocationSharing] Geolocation error:', error);
          setIsSharing(false);
          await disableLocationSharing(contextType, contextId);
          
          toast({
            variant: 'destructive',
            title: 'Location Error',
            description: 'Failed to get your location. Please check permissions.'
          });
        },
        options
      );

      locationWatchRef.current = watchId;

      // Register periodic background sync for PWA (runs even when app is closed)
      const periodicSyncRegistered = await registerPeriodicLocationSync();
      if (periodicSyncRegistered) {
        console.log('[LocationSharing] ✅ Periodic background sync activated - location will update every 5-10 minutes even when app is backgrounded');
      }
    } catch (error) {
      console.error('[LocationSharing] Error in startSharing:', error);
      setIsSharing(false);
      if (sharingContext.contextType && sharingContext.contextId) {
        await disableLocationSharing(sharingContext.contextType, sharingContext.contextId);
      }
      
      toast({
        variant: 'destructive',
        title: 'Sharing Failed',
        description: error instanceof Error ? error.message : 'Could not start location sharing'
      });
    }
  }, [toast, enableLocationSharing, connectWebSocket, disableLocationSharing, broadcastLocation, sharingContext]);

  // Stop sharing location
  const stopSharing = useCallback(async () => {
    // Stop LocationUpdateManager
    if (locationManager) {
      console.log('[LocationSharing] Stopping LocationUpdateManager');
      locationManager.stop();
      setLocationManager(null);
    }

    // Stop GPS watch
    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current);
      locationWatchRef.current = null;
    }

    // Close WebSocket
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop_sharing' }));
      wsRef.current.close();
    }
    wsRef.current = null;

    // Unregister periodic background sync
    const periodicSyncUnregistered = await unregisterPeriodicLocationSync();
    if (periodicSyncUnregistered) {
      console.log('[LocationSharing] ℹ️ Periodic background sync deactivated');
    }

    // Reset motion detection state
    resetMotionDetection();

    // Clear state
    hasInitialLocationRef.current = false;
    lastPositionRef.current = null;
    setIsSharing(false);
    setCurrentUserLocation(null);
    setParticipants([]);
    setWsConnected(false);
    setDetectedTransportMode(null);

    // Clear persistence
    localStorage.removeItem('active_location_sharing_context');
    sessionStorage.removeItem('active_location_sharing');

    // Disable in database
    if (sharingContext.contextType && sharingContext.contextId) {
      await disableLocationSharing(sharingContext.contextType, sharingContext.contextId);
    }

    // Clear context
    setSharingContext({
      contextType: null,
      contextId: null,
    });
  }, [disableLocationSharing, sharingContext, locationManager]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      // Stop LocationUpdateManager on unmount
      if (locationManager) {
        console.log('[LocationSharing] Cleanup: stopping LocationUpdateManager on unmount');
        locationManager.stop();
      }
    };
  }, [locationManager]);

  // Auto-restore sharing state after auth is ready
  const autoRestoreAttemptedRef = useRef(false);
  
  useEffect(() => {
    // Only attempt auto-restore once, after auth is ready
    if (autoRestoreAttemptedRef.current || !isAuthenticated || authLoading) {
      return;
    }
    
    const savedContext = localStorage.getItem('active_location_sharing_context');
    if (savedContext) {
      try {
        let { contextType, contextId, sessionId, tripId, journeyId } = JSON.parse(savedContext);
        
        // Migration: fix old localStorage bug where journeyId was saved as tripId for journeys
        if (contextType === 'journey' && !journeyId && tripId) {
          console.log('[LocationSharing] Migrating old context: moving tripId to journeyId');
          journeyId = tripId;
          tripId = undefined;
        }
        
        console.log('[LocationSharing] Auto-restoring location sharing...', { contextType, contextId, sessionId, tripId, journeyId });
        autoRestoreAttemptedRef.current = true; // Mark as attempted
        startSharing(contextType, contextId, sessionId, tripId, journeyId);
      } catch (e) {
        console.error('[LocationSharing] Failed to parse saved context:', e);
        localStorage.removeItem('active_location_sharing_context');
        autoRestoreAttemptedRef.current = true; // Mark as attempted even on error
      }
    } else {
      autoRestoreAttemptedRef.current = true; // Mark as attempted if no saved context
    }
  }, [isAuthenticated, authLoading, startSharing]); // Run when auth state changes

  // Reset motion detection when auto-detection is disabled
  useEffect(() => {
    if (!isAutoDetectionEnabled) {
      resetMotionDetection();
      setDetectedTransportMode(null);
    }
  }, [isAutoDetectionEnabled]);

  // Listen for service worker messages requesting location updates
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'LOCATION_UPDATE_REQUEST') {
        const { silent, urgency, triggerUserName } = event.data;
        console.log('[LocationSharing] Received location update request from service worker:', { silent, urgency, triggerUserName });
        
        // Force immediate location update
        if (locationManager && locationManager.isRunning()) {
          // @ts-ignore - accessing private property for emergency location update
          locationManager['lastUpdateTime'] = 0;
          
          // Only show toast for non-silent updates (e.g., staleness alerts, user clicks)
          // Silent peer pings should update location without interrupting the user
          if (!silent) {
            toast({
              title: '📍 Location Update',
              description: triggerUserName 
                ? `${triggerUserName} is checking everyone's location`
                : 'Sending your current location...',
              duration: 2000
            });
          } else {
            console.log('[LocationSharing] Silent location update triggered (no toast)');
          }
        }
      }
      // Handle periodic background sync requests from service worker
      else if (event.data?.type === 'PERIODIC_LOCATION_SYNC_REQUEST') {
        console.log('[LocationSharing] Received PERIODIC_LOCATION_SYNC_REQUEST from service worker background sync');
        
        // Force immediate location update (no toast to avoid interrupting user)
        if (locationManager && locationManager.isRunning()) {
          // @ts-ignore - accessing private property for emergency location update
          locationManager['lastUpdateTime'] = 0;
          console.log('[LocationSharing] ✅ Periodic sync: triggering location update (no notification)');
        }
      }
    };

    navigator.serviceWorker?.addEventListener('message', handleMessage);
    
    // Also setup periodic sync listener to dispatch custom event
    setupPeriodicSyncListener((detail) => {
      console.log('[LocationSharing] Periodic sync listener fired:', detail);
      if (locationManager && locationManager.isRunning()) {
        // @ts-ignore - accessing private property for emergency location update
        locationManager['lastUpdateTime'] = 0;
      }
    });
    
    return () => {
      navigator.serviceWorker?.removeEventListener('message', handleMessage);
    };
  }, [locationManager, toast]);

  const value: LocationSharingContextType = {
    isSharing,
    currentUserLocation,
    participants,
    sharingContext,
    startSharing,
    stopSharing,
    broadcastLocation,
    pingPeers,
    wsConnected,
    detectedTransportMode,
    isAutoDetectionEnabled,
    setAutoDetectionEnabled,
  };

  return (
    <LocationSharingContext.Provider value={value}>
      {children}
    </LocationSharingContext.Provider>
  );
}
