import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useLocationSharing, classifyGPSAccuracy } from '@/contexts/LocationSharingContext';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { TripziHeader } from '@/components/tripzi-header';
import { IOSPWAPrompt } from '@/components/ios-pwa-prompt';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { 
  MapPin, 
  Plus, 
  Mail, 
  Users, 
  Radio,
  Battery,
  BatteryCharging,
  Clock,
  Activity,
  Check,
  CheckCircle,
  XCircle,
  Globe,
  Lock,
  Send,
  Trash2,
  Navigation,
  Navigation2,
  Utensils,
  Fuel,
  Hotel,
  Coffee,
  DollarSign,
  Cross,
  AlertCircle,
  Target,
  Zap,
  Share2,
  Bell,
  History,
  MapPinned,
  ArrowRight,
  Search,
  ChevronRight,
  Loader2,
  RefreshCw,
  Crown,
  X
} from 'lucide-react';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
mapboxgl.accessToken = MAPBOX_TOKEN;

interface LocationSession {
  id: number;
  ownerId: string;
  label: string;
  status: 'active' | 'paused' | 'ended';
  visibility: 'private' | 'invite_only';
  createdAt: string;
  updatedAt: string;
}

interface SessionMember {
  id: number;
  sessionId: number;
  userId: string;
  status: 'active' | 'invited' | 'left';
  firstName: string;
  lastName: string;
  profileImageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  batteryLevel: number | null;
  isCharging: boolean | null;
  lastUpdate: string | null;
}

interface SessionInvitation {
  id: number;
  sessionId: number;
  email: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

interface LocationFix {
  id: number;
  sessionId: number;
  userId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}

// Zod schemas
const createSessionSchema = z.object({
  label: z.string().min(1, 'Session name is required').max(100),
  visibility: z.enum(['private', 'invite_only']).default('invite_only')
});

const inviteEmailSchema = z.object({
  email: z.string().email('Invalid email address')
});

type CreateSessionFormData = z.infer<typeof createSessionSchema>;
type InviteEmailFormData = z.infer<typeof inviteEmailSchema>;

// SessionSelector Component
function SessionSelector({ 
  selectedSessionId, 
  onSessionChange 
}: { 
  selectedSessionId: number | null; 
  onSessionChange: (sessionId: number | null) => void;
}) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<LocationSession | null>(null);
  const { toast } = useToast();

  const { data: sessions, isLoading } = useQuery<LocationSession[]>({
    queryKey: ['/api/location/sessions'],
    select: (data: any) => data.sessions || []
  });

  const createSessionForm = useForm<CreateSessionFormData>({
    resolver: zodResolver(createSessionSchema),
    defaultValues: {
      label: '',
      visibility: 'invite_only'
    }
  });

  const createSessionMutation = useMutation({
    mutationFn: async (data: CreateSessionFormData) => {
      console.log('[SessionCreation] Sending request:', data);
      const result = await apiRequest('POST', '/api/location/sessions', data);
      console.log('[SessionCreation] Server response:', result);
      // Extract the session from the response
      return result.session;
    },
    onSuccess: (newSession: LocationSession) => {
      console.log('[SessionCreation] Success! New session:', newSession);
      console.log('[SessionCreation] Closing modal and selecting session #', newSession.id);
      queryClient.invalidateQueries({ queryKey: ['/api/location/sessions'] });
      setIsCreateModalOpen(false);
      createSessionForm.reset();
      onSessionChange(newSession.id);
      toast({
        title: '✅ Session Created Successfully!',
        description: `"${newSession.label}" (Session #${newSession.id}) is ready to use`,
        duration: 5000
      });
    },
    onError: (error: Error) => {
      console.error('[SessionCreation] Error:', error);
      toast({
        variant: 'destructive',
        title: '❌ Failed to Create Session',
        description: error.message,
        duration: 5000
      });
    }
  });

  const onSubmitCreateSession = (data: CreateSessionFormData) => {
    console.log('[SessionCreation] Attempting to create session:', data);
    createSessionMutation.mutate(data);
  };

  const deleteSessionMutation = useMutation({
    mutationFn: async (data: { id: number; label: string }) => {
      return await apiRequest('DELETE', `/api/location/sessions/${data.id}`);
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/location/sessions'] });
      // If the deleted session was selected, clear the selection
      if (selectedSessionId === variables.id) {
        onSessionChange(null);
      }
      setSessionToDelete(null);
      toast({
        title: '🗑️ Session Deleted',
        description: `"${variables.label}" has been permanently deleted`,
        duration: 4000
      });
    },
    onError: (error: Error, variables) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Delete Session',
        description: error.message,
        duration: 5000
      });
      setSessionToDelete(null);
    }
  });

  const handleDeleteSession = (session: LocationSession, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent session selection when clicking delete
    setSessionToDelete(session);
  };

  const confirmDelete = () => {
    if (sessionToDelete) {
      deleteSessionMutation.mutate({ 
        id: sessionToDelete.id, 
        label: sessionToDelete.label 
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Location Session
          </span>
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="button-create-session">
                <Plus className="h-4 w-4 mr-1" />
                New Session
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Location Session</DialogTitle>
                <DialogDescription>
                  Share your live location with friends or family
                </DialogDescription>
              </DialogHeader>
              <Form {...createSessionForm}>
                <form onSubmit={createSessionForm.handleSubmit(onSubmitCreateSession)} className="space-y-4">
                  <FormField
                    control={createSessionForm.control}
                    name="label"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Session Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Family Trip 2025" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createSessionForm.control}
                    name="visibility"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Visibility</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="invite_only">
                              <div className="flex items-center gap-2">
                                <Lock className="h-4 w-4" />
                                <span>Private (Invite Only)</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createSessionMutation.isPending}>
                      {createSessionMutation.isPending ? 'Creating...' : 'Create Session'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <div className="flex gap-2">
            <Select
              value={selectedSessionId?.toString() || ''}
              onValueChange={(value) => onSessionChange(value ? parseInt(value) : null)}
              data-testid="select-session"
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select a session..." />
              </SelectTrigger>
              <SelectContent>
                {sessions && sessions.length > 0 ? (
                  sessions.map((session) => (
                    <SelectItem key={session.id} value={session.id.toString()}>
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4" />
                        <span>{session.label}</span>
                        {session.status === 'active' && (
                          <Badge variant="default" className="ml-2">Active</Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="none" disabled>
                    No sessions yet - create one above
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {selectedSessionId && sessions && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const session = sessions.find(s => s.id === selectedSessionId);
                  if (session) {
                    setSessionToDelete(session);
                  }
                }}
                className="shrink-0"
                data-testid="button-delete-session"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        )}

        {/* Session List with Delete Options */}
        {!isLoading && sessions && sessions.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">All Sessions:</p>
            <div className="space-y-1">
              {sessions.map((session) => (
                <div 
                  key={session.id}
                  className="flex items-center justify-between p-2 rounded-md hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm">{session.label}</span>
                    {session.status === 'active' && (
                      <Badge variant="default" className="text-xs">Active</Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => handleDeleteSession(session, e)}
                    className="h-7 px-2 hover:bg-destructive/10"
                    data-testid={`button-delete-${session.id}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!sessionToDelete} onOpenChange={(open) => !open && setSessionToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Session?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete <strong>"{sessionToDelete?.label}"</strong>? This action cannot be undone and will remove all associated data including location history and invitations.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleteSessionMutation.isPending}
              >
                {deleteSessionMutation.isPending ? 'Deleting...' : 'Delete Session'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

// MapPanel Component - Enhanced with distances and route visualization
function MapPanel({ 
  sessionId, 
  distanceUnit, 
  setDistanceUnit, 
  convertDistance,
  transportMode
}: { 
  sessionId: number;
  distanceUnit: 'km' | 'miles';
  setDistanceUnit: (unit: 'km' | 'miles') => void;
  convertDistance: (distanceText: string, unit: 'km' | 'miles') => string;
  transportMode: 'walking' | 'cycling' | 'driving';
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const routeSourceIdRef = useRef<string | null>(null);
  const routeLayerIdRef = useRef<string | null>(null);
  const { currentUserLocation, participants, startSharing, isSharing, pingPeers, wsConnected } = useLocationSharing();
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { toast } = useToast();
  const startAttemptedRef = useRef(false);
  const [selectedParticipant, setSelectedParticipant] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<any | null>(null);
  const [activeTransportMode, setActiveTransportMode] = useState<'walking' | 'cycling' | 'driving' | null>(null);
  const [activeDestination, setActiveDestination] = useState<{ name: string; lat: number; lon: number } | null>(null);
  const [geofenceMode, setGeofenceMode] = useState(false);
  const [manualFocus, setManualFocus] = useState(false); // Track manual map focus to prevent auto-centering
  const [isRefreshing, setIsRefreshing] = useState(false);
  const geofenceCallbackRef = useRef<((coords: { lat: number; lng: number }) => void) | null>(null);

  const { data: members } = useQuery<SessionMember[]>({
    queryKey: ['/api/location/sessions', sessionId, 'members'],
    enabled: !!sessionId,
    staleTime: 0, // CRITICAL: Always treat as stale to enable refetching
    refetchInterval: 5000, // Refresh every 5 seconds for real-time feel
    select: (data: any) => data.members || []
  });

  const { data: locationHistory } = useQuery<LocationFix[]>({
    queryKey: ['/api/location/sessions', sessionId, 'fixes'],
    enabled: !!sessionId,
    staleTime: 0,
    refetchInterval: 60000 // Refresh every 60 seconds
  });

  // Fetch distances between all participants
  const { data: distances, isLoading: distancesLoading } = useQuery({
    queryKey: ['/api/location/sessions', sessionId, 'distances'],
    enabled: !!sessionId && (members?.length ?? 0) > 0,
    staleTime: 0,
    refetchInterval: 120000, // Refresh every 2 minutes
    select: (data: any) => data.distances || {}
  });

  // Auto-start sharing when session is selected (only after auth is ready)
  useEffect(() => {
    // Reset attempt flag when session changes
    if (sessionId) {
      startAttemptedRef.current = false;
    }
  }, [sessionId]);

  useEffect(() => {
    // DEBUG: Log all conditions for auto-start
    console.log('[MapPanel] Auto-start check:', {
      sessionId,
      isSharing,
      isAuthenticated,
      authLoading,
      startAttempted: startAttemptedRef.current,
      hasGeolocation: !!navigator.geolocation,
      userId: user?.uid || 'none'
    });
    
    const shouldAutoStart = 
      sessionId && 
      !isSharing && 
      isAuthenticated && 
      !authLoading && 
      !startAttemptedRef.current &&
      navigator.geolocation;

    if (shouldAutoStart) {
      startAttemptedRef.current = true;
      
      // Check if user came from staleness email
      const autoStartSessionId = sessionStorage.getItem('auto_start_session');
      const isFromStalenessEmail = autoStartSessionId && parseInt(autoStartSessionId, 10) === sessionId;
      
      if (isFromStalenessEmail) {
        console.log('[MapPanel] Auto-starting location sharing from staleness email:', sessionId);
        sessionStorage.removeItem('auto_start_session'); // Clear flag
      } else {
        console.log('[MapPanel] Auto-starting location sharing for session:', sessionId, 'by user:', user?.uid);
      }
      
      startSharing('session', sessionId, sessionId)
        .then(() => {
          // Show success toast only if user came from staleness email
          if (isFromStalenessEmail) {
            toast({
              title: 'Location Sharing Started',
              description: 'Your location is now being shared with the group'
            });
          }
        })
        .catch(error => {
          console.error('[MapPanel] Failed to auto-start sharing:', error);
          startAttemptedRef.current = false; // Allow retry on next mount
          
          // Only show toast if it's not a geolocation permission error
          if (!error.message?.includes('denied') && !error.message?.includes('permission')) {
            toast({
              variant: 'destructive',
              title: 'Failed to Start Sharing',
              description: error instanceof Error ? error.message : 'Could not start location sharing'
            });
          }
        });
    } else if (isSharing) {
      // If already sharing when arriving from staleness email, clear the flag
      const autoStartSessionId = sessionStorage.getItem('auto_start_session');
      if (autoStartSessionId && parseInt(autoStartSessionId, 10) === sessionId) {
        sessionStorage.removeItem('auto_start_session');
      }
    }
  }, [sessionId, isSharing, isAuthenticated, authLoading, startSharing, toast]);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-122.4194, 37.7749], // Default to San Francisco
      zoom: 12
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    mapRef.current = map;

    // Set manual focus when user interacts with map (drag/zoom)
    const handleInteraction = () => setManualFocus(true);
    map.on('dragstart', handleInteraction);
    map.on('zoomstart', handleInteraction);

    return () => {
      map.off('dragstart', handleInteraction);
      map.off('zoomstart', handleInteraction);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Expose geofence mode globally
  useEffect(() => {
    (window as any).enableGeofenceMode = (callback: (coords: { lat: number; lng: number }) => void) => {
      setGeofenceMode(true);
      geofenceCallbackRef.current = callback;
    };

    return () => {
      delete (window as any).enableGeofenceMode;
    };
  }, []);

  // Handle map click in geofence mode
  useEffect(() => {
    if (!mapRef.current || !geofenceMode) return;

    const map = mapRef.current;
    
    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (geofenceCallbackRef.current) {
        geofenceCallbackRef.current({
          lat: e.lngLat.lat,
          lng: e.lngLat.lng
        });
        setGeofenceMode(false);
        geofenceCallbackRef.current = null;
      }
    };

    map.getCanvas().style.cursor = 'crosshair';
    map.on('click', handleClick);

    return () => {
      map.getCanvas().style.cursor = '';
      map.off('click', handleClick);
    };
  }, [geofenceMode]);

  // Update markers when participants or members change
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    
    // CRITICAL: Merge members (from DB polling) and participants (from WebSocket)
    // Prefer the record with the newest lastUpdate timestamp to ensure fresh data wins
    const participantMap = new Map<string, typeof participants[0]>();
    
    // First add WebSocket participants
    participants.forEach(p => {
      if (p.latitude != null && p.longitude != null) {
        participantMap.set(p.userId, p);
      }
    });
    
    // Then add/override with DB members (fresher data from polling)
    // Members from DB are more reliable - prefer them when available
    (members || []).forEach(m => {
      if (m.latitude != null && m.longitude != null) {
        const existing = participantMap.get(m.userId);
        if (!existing) {
          participantMap.set(m.userId, m);
        } else {
          // Compare timestamps - prefer newer data
          const existingTime = existing.lastUpdate ? new Date(existing.lastUpdate).getTime() : 0;
          const memberTime = m.lastUpdate ? new Date(m.lastUpdate).getTime() : 0;
          if (memberTime >= existingTime) {
            participantMap.set(m.userId, m);
          }
        }
      }
    });
    
    const allParticipants = Array.from(participantMap.values());
    
    // Build set of current participant IDs (including current user)
    const currentParticipantIds = new Set<string>();
    if (currentUserLocation && user) {
      currentParticipantIds.add('current-user');
    }
    allParticipants.forEach(p => {
      currentParticipantIds.add(p.userId);
    });
    
    // Only remove markers for participants that no longer exist
    // This prevents flickering when data refetches
    markersRef.current.forEach((marker, id) => {
      if (!currentParticipantIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });

    // Add or update current user marker with profile picture and transport mode overlay
    if (currentUserLocation && user) {
      const existingMarker = markersRef.current.get('current-user');
      
      if (existingMarker) {
        // Just update position of existing marker
        existingMarker.setLngLat([currentUserLocation.coords.longitude, currentUserLocation.coords.latitude]);
      } else {
        // Create new marker
        const el = document.createElement('div');
        el.className = 'relative flex flex-col items-center';
        
        // Get transport mode icon
        const getTransportIcon = () => {
          switch(transportMode) {
            case 'walking': return '🚶';
            case 'cycling': return '🚴';
            case 'driving': return '🚗';
            default: return '📍';
          }
        };
        
        // Create avatar container with transport mode badge overlay
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'relative w-12 h-12';
        
        // Main avatar circle (profile picture or initials)
        const avatarInner = document.createElement('div');
        avatarInner.className = 'w-full h-full rounded-full border-4 border-white shadow-lg overflow-hidden bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center';
        
        if (user.photoURL) {
          const img = document.createElement('img');
          img.src = user.photoURL;
          img.className = 'w-full h-full object-cover';
          avatarInner.appendChild(img);
        } else {
          // Use initials from display name or email
          const displayName = user.displayName || user.email || 'You';
          const nameParts = displayName.split(' ');
          const initials = nameParts.length > 1 
            ? `${nameParts[0][0]}${nameParts[1][0]}`
            : displayName.substring(0, 2);
          const initialsDiv = document.createElement('div');
          initialsDiv.className = 'w-full h-full flex items-center justify-center text-white font-bold text-sm';
          initialsDiv.textContent = initials.toUpperCase();
          avatarInner.appendChild(initialsDiv);
        }
        
        // Transport mode badge (bottom-right corner, slightly outside profile for clarity)
        const badgeDiv = document.createElement('div');
        badgeDiv.className = 'absolute bottom-0 right-0 w-6 h-6 rounded-full bg-white border-2 border-blue-500 shadow-lg flex items-center justify-center';
        badgeDiv.style.zIndex = '10';
        badgeDiv.style.transform = 'translate(25%, 25%)'; // Position outside profile picture edge
        badgeDiv.setAttribute('data-testid', 'transport-mode-badge');
        badgeDiv.innerHTML = `<span class="text-sm leading-none">${getTransportIcon()}</span>`;
        
        avatarDiv.appendChild(avatarInner);
        avatarDiv.appendChild(badgeDiv);
        el.appendChild(avatarDiv);

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([currentUserLocation.coords.longitude, currentUserLocation.coords.latitude])
          .setPopup(
            new mapboxgl.Popup({ offset: 25, closeOnClick: false }) // Stay open until X clicked
              .setHTML(`<div class="font-semibold">You (${transportMode})</div><div class="text-sm">±${Math.round(currentUserLocation.coords.accuracy)}m</div>`)
          )
          .addTo(map);

        markersRef.current.set('current-user', marker);
      }

      // Only auto-center on current user if not manually focused elsewhere
      if (!manualFocus && markersRef.current.size === 1) {
        // First marker added - center on current user
        map.easeTo({
          center: [currentUserLocation.coords.longitude, currentUserLocation.coords.latitude],
          zoom: 14,
          duration: 1000
        });
      }
    }

    // Add or update markers for all participants with enhanced popups
    allParticipants.forEach((participant) => {
      if (participant.latitude != null && participant.longitude != null) {
        const existingMarker = markersRef.current.get(participant.userId);
        
        if (existingMarker) {
          // Just update position of existing marker - no flickering
          existingMarker.setLngLat([participant.longitude, participant.latitude]);
          return; // Skip recreation
        }
        
        // Create new marker only if it doesn't exist
        const el = document.createElement('div');
        el.className = 'flex flex-col items-center';
        
        // Calculate staleness - only if we have a valid lastUpdate timestamp
        // Helper to validate timestamp (checks for both truthy and valid date)
        const parseTimestamp = (ts: string | null | undefined): number | null => {
          if (!ts) return null;
          const time = new Date(ts).getTime();
          return Number.isNaN(time) ? null : time;
        };
        const lastUpdateTime = parseTimestamp(participant.lastUpdate);
        const hasValidTimestamp = lastUpdateTime !== null;
        const now = Date.now();
        const minutesAgo = hasValidTimestamp ? Math.floor((now - lastUpdateTime) / 60000) : -1;
        const hoursAgo = hasValidTimestamp ? Math.floor(minutesAgo / 60) : -1;
        const isStale = hasValidTimestamp && minutesAgo > 5; // Consider stale if > 5 minutes old
        const isVeryStale = hasValidTimestamp && minutesAgo > 60; // Very stale if > 1 hour old
        const hasNoData = !hasValidTimestamp; // No location data at all
        
        // Create avatar container with transport mode badge
        const avatarContainer = document.createElement('div');
        avatarContainer.className = 'relative w-10 h-10';
        
        // Create avatar marker with staleness indicator
        const avatarDiv = document.createElement('div');
        const borderColor = isVeryStale ? 'border-orange-400' : (isStale ? 'border-yellow-400' : 'border-white');
        avatarDiv.className = `w-full h-full rounded-full border-3 ${borderColor} shadow-lg overflow-hidden bg-gradient-to-br from-purple-500 to-pink-500`;
        
        // Add staleness opacity for very stale markers
        if (isVeryStale) {
          avatarDiv.style.opacity = '0.7';
        }
        
        if (participant.profileImageUrl) {
          const img = document.createElement('img');
          img.src = participant.profileImageUrl;
          img.className = 'w-full h-full object-cover';
          avatarDiv.appendChild(img);
        } else {
          const initials = document.createElement('div');
          initials.className = 'w-full h-full flex items-center justify-center text-white font-bold text-xs';
          initials.textContent = `${participant.firstName[0]}${participant.lastName[0]}`;
          avatarDiv.appendChild(initials);
        }
        
        // Transport mode badge (bottom-right corner, slightly outside profile for clarity)
        if (participant.travelMode) {
          const getTransportIcon = () => {
            switch(participant.travelMode) {
              case 'walking': return '🚶';
              case 'cycling': return '🚴';
              case 'driving': return '🚗';
              default: return '📍';
            }
          };
          
          const badgeDiv = document.createElement('div');
          badgeDiv.className = 'absolute bottom-0 right-0 w-5 h-5 rounded-full bg-white border-2 border-purple-500 shadow-lg flex items-center justify-center';
          badgeDiv.style.zIndex = '10';
          badgeDiv.style.transform = 'translate(25%, 25%)'; // Position outside profile picture edge
          badgeDiv.setAttribute('data-testid', `participant-transport-badge-${participant.userId}`);
          badgeDiv.innerHTML = `<span class="text-[10px] leading-none">${getTransportIcon()}</span>`;
          avatarContainer.appendChild(badgeDiv);
        }
        
        // Add staleness badge (top-left for stale/offline users) - only for valid timestamps
        if (isStale && hasValidTimestamp) {
          const stalenessBadge = document.createElement('div');
          const badgeBgColor = isVeryStale ? 'bg-orange-500' : 'bg-yellow-500';
          const badgeText = isVeryStale 
            ? (hoursAgo >= 24 ? `${Math.floor(hoursAgo / 24)}d` : `${hoursAgo}h`)
            : `${minutesAgo}m`;
          stalenessBadge.className = `absolute -top-1 -left-1 px-1.5 py-0.5 ${badgeBgColor} text-white text-[8px] font-bold rounded-full shadow-lg z-20`;
          stalenessBadge.setAttribute('title', isVeryStale ? 'Location is outdated' : 'Location may be stale');
          stalenessBadge.textContent = badgeText;
          avatarContainer.appendChild(stalenessBadge);
        }
        
        avatarContainer.appendChild(avatarDiv);
        el.appendChild(avatarContainer);

        // Build distance info HTML if available
        let distanceHTML = '';
        if (distances && user?.uid && participant.userId !== user.uid) {
          const pairKey = [user.uid, participant.userId].sort().join('-');
          const distanceData = distances[pairKey];
          if (distanceData) {
            const formatDist = (m: number) => m < 1000 ? `${Math.round(m)}m` : `${(m/1000).toFixed(1)}km`;
            const formatTime = (s: number) => {
              const mins = Math.round(s / 60);
              if (mins < 60) return `${mins}min`;
              const hrs = Math.floor(mins / 60);
              const remainMins = mins % 60;
              return remainMins > 0 ? `${hrs}h ${remainMins}min` : `${hrs}h`;
            };
            distanceHTML = `
              <div class="text-xs border-t mt-2 pt-2 space-y-1">
                <div class="font-semibold text-gray-700">Distance from you:</div>
                <div>🚶 ${formatDist(distanceData.walk.distance)} (${formatTime(distanceData.walk.duration)})</div>
                <div>🚴 ${formatDist(distanceData.bike.distance)} (${formatTime(distanceData.bike.duration)})</div>
                <div>🚗 ${formatDist(distanceData.drive.distance)} (${formatTime(distanceData.drive.duration)})</div>
                <div>✈️ ${formatDist(distanceData.fly.distance)} (${formatTime(distanceData.fly.duration)})</div>
              </div>`;
          }
        }

        // Detect timezone
        const timezone = participant.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

        // Build battery info
        const batteryIcon = participant.isCharging ? '🔌' : '🔋';
        const batteryHTML = participant.batteryLevel ? `<div class="text-sm">${batteryIcon} ${participant.batteryLevel}%</div>` : '';

        // Last update freshness - show date + time with staleness warning
        // Use hasValidTimestamp to safely gate date formatting
        const lastUpdateHTML = hasValidTimestamp 
          ? (() => {
              const updateDate = new Date(lastUpdateTime);
              const now = new Date();
              const isToday = updateDate.toDateString() === now.toDateString();
              const isYesterday = new Date(now.getTime() - 86400000).toDateString() === updateDate.toDateString();
              
              const timeStr = updateDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
              const dateStr = isToday ? 'Today' : isYesterday ? 'Yesterday' : updateDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
              
              const stalenessClass = isVeryStale ? 'text-orange-600 font-medium' : (isStale ? 'text-yellow-600' : 'text-gray-500');
              const stalenessIcon = isVeryStale ? '⚠️' : (isStale ? '🕐' : '📍');
              const stalenessNote = isVeryStale 
                ? `<div class="text-xs text-orange-500 mt-1">⚠️ Location outdated - user may be offline</div>` 
                : (isStale ? `<div class="text-xs text-yellow-500 mt-1">🕐 Location may be stale</div>` : '');
              
              return `<div class="text-xs ${stalenessClass}">${stalenessIcon} Last seen: ${dateStr} at ${timeStr}</div>${stalenessNote}`;
            })()
          : '<div class="text-xs text-gray-500">❓ Waiting for location data</div>';

        // Popup stays open until X is clicked (mobile-friendly)
        const popup = new mapboxgl.Popup({ offset: 25, maxWidth: '300px', closeOnClick: false })
          .setHTML(`
            <div class="space-y-2">
              <div class="font-semibold text-lg">${participant.firstName} ${participant.lastName}</div>
              ${participant.accuracy ? `<div class="text-sm text-gray-600">GPS: ±${Math.round(participant.accuracy)}m</div>` : ''}
              ${batteryHTML}
              <div class="text-sm text-gray-600">🌍 ${timezone}</div>
              ${lastUpdateHTML}
              ${distanceHTML}
              ${participant.userId !== user?.uid ? `
                <div class="flex gap-2 mt-2">
                  <button 
                    onclick="window.requestUserLocation('${participant.userId}', '${participant.firstName}')" 
                    class="flex-1 bg-green-500 hover:bg-green-600 text-white text-sm py-1.5 px-2 rounded transition-colors flex items-center justify-center gap-1"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                    Request
                  </button>
                  ${currentUserLocation ? `
                    <button 
                      onclick="window.showRoute('${participant.userId}')" 
                      class="flex-1 bg-blue-500 hover:bg-blue-600 text-white text-sm py-1.5 px-2 rounded transition-colors"
                    >
                      Route
                    </button>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `);

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([participant.longitude, participant.latitude])
          .setPopup(popup)
          .addTo(map);

        markersRef.current.set(participant.userId, marker);
      }
    });

    // Reset manual focus when only current user marker remains (allows auto-center to resume)
    if (markersRef.current.size === 1 && manualFocus) {
      setManualFocus(false);
    }

    // Auto-fit bounds to show all markers (only if not manually focused and multiple participants)
    // NOTE: No maxZoom constraint - allows zooming out to show participants even 2K+ miles apart
    if (markersRef.current.size > 1 && !manualFocus) {
      const bounds = new mapboxgl.LngLatBounds();
      markersRef.current.forEach(marker => {
        bounds.extend(marker.getLngLat());
      });
      map.fitBounds(bounds, { padding: 80, duration: 1000 });
    }
  }, [currentUserLocation, participants, members, distances, user, transportMode, manualFocus]);

  // Fit all participants in view (manual control)
  // NOTE: No maxZoom constraint - allows showing participants at any distance (even 2K+ miles)
  const fitAllParticipants = useCallback(() => {
    if (!mapRef.current || markersRef.current.size === 0) return;
    
    const map = mapRef.current;
    const bounds = new mapboxgl.LngLatBounds();
    
    markersRef.current.forEach(marker => {
      bounds.extend(marker.getLngLat());
    });
    
    map.fitBounds(bounds, { 
      padding: 80, 
      duration: 1500 
    });
    
    // Clear manual focus to allow auto-tracking again
    setManualFocus(false);
    
    toast({
      title: 'View Updated',
      description: `Showing all ${markersRef.current.size} participant(s)`,
      duration: 2000
    });
  }, [toast]);

  // Refresh all participant locations
  const refreshLocations = useCallback(async () => {
    if (isRefreshing) return;
    
    setIsRefreshing(true);
    
    try {
      // Ping all peers via WebSocket to request fresh location updates
      if (wsConnected) {
        pingPeers();
      }
      
      // Call backend API to request location updates and record activity
      try {
        await apiRequest(`/api/location/sessions/${sessionId}/refresh`, {
          method: 'POST'
        });
      } catch (apiError) {
        console.warn('[MapPanel] Backend refresh API call failed (non-critical):', apiError);
      }
      
      // Force refetch of members data from the database
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/location/sessions', sessionId, 'members'] 
      });
      
      // Also refetch distances
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/location/sessions', sessionId, 'distances'] 
      });
      
      // Reset manual focus to allow map to update
      setManualFocus(false);
      
      toast({
        title: 'Locations Refreshed',
        description: 'Requesting fresh location data from all participants',
        duration: 2000
      });
      
    } catch (error) {
      console.error('[MapPanel] Error refreshing locations:', error);
      toast({
        variant: 'destructive',
        title: 'Refresh Failed',
        description: 'Could not refresh location data'
      });
    } finally {
      // Keep the spinner for a moment so user sees the action
      setTimeout(() => setIsRefreshing(false), 1000);
    }
  }, [isRefreshing, wsConnected, pingPeers, sessionId, toast]);

  // Route visualization functions
  const clearRoute = useCallback(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    if (routeLayerIdRef.current && map.getLayer(routeLayerIdRef.current)) {
      map.removeLayer(routeLayerIdRef.current);
    }
    if (routeSourceIdRef.current && map.getSource(routeSourceIdRef.current)) {
      map.removeSource(routeSourceIdRef.current);
    }
    
    routeLayerIdRef.current = null;
    routeSourceIdRef.current = null;
    setActiveRoute(null);
    setActiveTransportMode(null);
    setActiveDestination(null);
  }, []);

  const showRoute = useCallback(async (targetUserId: string, mode: 'walking' | 'cycling' | 'driving' = 'driving') => {
    if (!mapRef.current || !currentUserLocation) return;

    const map = mapRef.current;
    const allParticipants = [...(members || []), ...participants];
    const target = allParticipants.find(p => p.userId === targetUserId);

    if (!target || !target.latitude || !target.longitude) {
      toast({
        variant: 'destructive',
        title: 'Cannot Show Route',
        description: 'Participant location not available'
      });
      return;
    }

    // Clear any existing route
    clearRoute();

    // Route color based on transport mode
    const routeColors = {
      walking: '#10b981',
      cycling: '#f59e0b', 
      driving: '#3b82f6'
    };

    try {
      // Fetch route from navigation API
      const response = await apiRequest('POST', '/api/navigation/directions', {
        from: {
          latitude: currentUserLocation.coords.latitude,
          longitude: currentUserLocation.coords.longitude
        },
        to: {
          latitude: target.latitude,
          longitude: target.longitude
        },
        mode,
        steps: false
      });

      if (response.route && response.route.geometry) {
        const sourceId = `route-${Date.now()}`;
        const layerId = `route-layer-${Date.now()}`;

        // Add route as GeoJSON source
        map.addSource(sourceId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: response.route.geometry
          }
        });

        // Add route layer with color based on transport mode
        map.addLayer({
          id: layerId,
          type: 'line',
          source: sourceId,
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': routeColors[mode],
            'line-width': 4,
            'line-opacity': 0.75
          }
        });

        routeSourceIdRef.current = sourceId;
        routeLayerIdRef.current = layerId;
        setActiveRoute(response.route);
        setActiveTransportMode(mode);
        setSelectedParticipant(targetUserId);
        
        // Store participant as active destination so transport mode toggle works
        const participantName = target.firstName 
          ? `${target.firstName}${target.lastName ? ' ' + target.lastName : ''}` 
          : target.email || target.inviteEmail || 'Participant';
        setActiveDestination({ 
          name: participantName, 
          lat: target.latitude, 
          lon: target.longitude 
        });

        toast({
          title: 'Route Displayed',
          description: `${response.route.distanceText} · ${response.route.durationText}`
        });
      }
    } catch (error: any) {
      console.error('Failed to fetch route:', error);
      toast({
        variant: 'destructive',
        title: 'Route Error',
        description: 'Could not fetch navigation route'
      });
    }
  }, [currentUserLocation, members, participants, clearRoute, toast]);

  // Show route to specific coordinates (for nearby places, POIs, etc.)
  const showRouteToCoordinates = useCallback(async (
    targetLat: number, 
    targetLon: number, 
    targetName?: string,
    transportMode: 'walking' | 'cycling' | 'driving' = 'driving'
  ) => {
    console.log('[showRouteToCoordinates] Called with:', { targetLat, targetLon, targetName, transportMode });
    
    if (!mapRef.current) {
      console.error('[showRouteToCoordinates] Map not ready');
      return;
    }
    
    if (!currentUserLocation) {
      console.error('[showRouteToCoordinates] No current location');
      return;
    }

    const map = mapRef.current;
    console.log('[showRouteToCoordinates] Map ready, checking if loaded...');
    
    // Wait for map to be fully loaded
    if (!map.loaded()) {
      console.log('[showRouteToCoordinates] Map not loaded yet, waiting...');
      map.once('load', () => {
        console.log('[showRouteToCoordinates] Map loaded, retrying...');
        showRouteToCoordinates(targetLat, targetLon, targetName, transportMode);
      });
      return;
    }

    // Clear any existing route
    clearRoute();

    try {
      console.log('[showRouteToCoordinates] Fetching route...');
      // Fetch route from navigation API
      const response = await apiRequest('POST', '/api/navigation/directions', {
        from: {
          latitude: currentUserLocation.coords.latitude,
          longitude: currentUserLocation.coords.longitude
        },
        to: {
          latitude: targetLat,
          longitude: targetLon
        },
        mode: transportMode,
        steps: false
      });

      console.log('[showRouteToCoordinates] Route response:', response);

      if (response.route && response.route.geometry) {
        const sourceId = `route-${Date.now()}`;
        const layerId = `route-layer-${Date.now()}`;

        console.log('[showRouteToCoordinates] Adding source:', sourceId);
        
        // Add route as GeoJSON source
        map.addSource(sourceId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: response.route.geometry
          }
        });

        console.log('[showRouteToCoordinates] Adding layer:', layerId);
        
        // Set route color based on transport mode
        const routeColors = {
          walking: '#3b82f6',  // Blue
          cycling: '#f59e0b',  // Orange
          driving: '#10b981'   // Green
        };
        
        // Add route layer
        map.addLayer({
          id: layerId,
          type: 'line',
          source: sourceId,
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': routeColors[transportMode],
            'line-width': 4,
            'line-opacity': 0.75
          }
        });

        routeSourceIdRef.current = sourceId;
        routeLayerIdRef.current = layerId;
        setActiveRoute(response.route);
        setActiveTransportMode(transportMode);
        setActiveDestination({ name: targetName || 'Location', lat: targetLat, lon: targetLon });
        setSelectedParticipant(null);

        console.log('[showRouteToCoordinates] Route drawn successfully!');

        // Auto-zoom map to show the entire route
        const coordinates = response.route.geometry.coordinates;
        if (coordinates && coordinates.length > 0) {
          const bounds = coordinates.reduce((bounds: any, coord: number[]) => {
            return bounds.extend(coord);
          }, new mapboxgl.LngLatBounds(coordinates[0], coordinates[0]));
          
          map.fitBounds(bounds, {
            padding: { top: 100, bottom: 100, left: 100, right: 100 },
            maxZoom: 15,
            duration: 1000
          });
        }

        toast({
          title: targetName ? `Route to ${targetName}` : 'Route Displayed',
          description: `${response.route.distanceText} · ${response.route.durationText}`
        });
      } else {
        console.error('[showRouteToCoordinates] No geometry in response');
      }
    } catch (error: any) {
      console.error('[showRouteToCoordinates] Error:', error);
      toast({
        variant: 'destructive',
        title: 'Route Error',
        description: 'Could not fetch navigation route'
      });
    }
  }, [currentUserLocation, clearRoute, toast]);

  // Request location update from a specific user
  const requestUserLocation = useCallback(async (targetUserId: string, targetName: string) => {
    if (!sessionId) return;
    
    try {
      const response = await apiRequest('POST', `/api/location/sessions/${sessionId}/request-location/${targetUserId}`);
      
      toast({
        title: 'Location Requested',
        description: `Sent push and email to ${targetName} requesting their updated location`,
      });
      
      // Invalidate members query to refresh data when they respond
      queryClient.invalidateQueries({ queryKey: ['/api/location/sessions', sessionId, 'members'] });
    } catch (error: any) {
      console.error('[requestUserLocation] Error:', error);
      toast({
        variant: 'destructive',
        title: 'Request Failed',
        description: error.message || 'Could not send location request'
      });
    }
  }, [sessionId, toast]);

  // Expose showRoute, showRouteToCoordinates, clearRoute, requestUserLocation and state to window
  useEffect(() => {
    (window as any).showRoute = showRoute;
    (window as any).showRouteToCoordinates = showRouteToCoordinates;
    (window as any).clearRoute = clearRoute;
    (window as any).requestUserLocation = requestUserLocation;
    (window as any).activeDestination = activeDestination;
    (window as any).activeTransportMode = activeTransportMode;
    return () => {
      delete (window as any).showRoute;
      delete (window as any).showRouteToCoordinates;
      delete (window as any).clearRoute;
      delete (window as any).requestUserLocation;
      delete (window as any).activeDestination;
      delete (window as any).activeTransportMode;
    };
  }, [showRoute, showRouteToCoordinates, clearRoute, requestUserLocation, activeDestination, activeTransportMode]);

  // Clear route when participant moves significantly
  useEffect(() => {
    if (selectedParticipant && activeRoute) {
      clearRoute();
    }
  }, [members, participants]);

  // Recalculate route when transport mode changes
  useEffect(() => {
    if (activeDestination && activeTransportMode && activeTransportMode !== transportMode) {
      console.log('[MapPanel] Transport mode changed, recalculating route:', { 
        old: activeTransportMode, 
        new: transportMode,
        destination: activeDestination 
      });
      
      // If there's a selected participant, use showRoute
      if (selectedParticipant) {
        showRoute(selectedParticipant, transportMode);
      } 
      // Otherwise use showRouteToCoordinates for POI/places
      else if (showRouteToCoordinates) {
        showRouteToCoordinates(
          activeDestination.lat,
          activeDestination.lon,
          activeDestination.name,
          transportMode
        );
      }
    }
  }, [transportMode, activeDestination, activeTransportMode, selectedParticipant, showRoute, showRouteToCoordinates]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MapPin className="h-5 w-5" />
          Live Map
          {activeRoute && activeTransportMode && activeDestination && (
            <span className="text-sm font-normal text-muted-foreground ml-2">
              to <span className="font-medium text-foreground">{activeDestination.name}</span>
              {' · '}
              {activeTransportMode === 'walking' && '🚶 Walking'}
              {activeTransportMode === 'cycling' && '🚴 Cycling'}
              {activeTransportMode === 'driving' && '🚗 Driving'}
              {' · '}
              {convertDistance(activeRoute.distanceText, distanceUnit)}
              {' · '}
              {activeRoute.durationText}
            </span>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDistanceUnit(distanceUnit === 'km' ? 'miles' : 'km')}
              className="text-xs font-normal"
              data-testid="button-distance-unit-toggle"
            >
              {distanceUnit === 'km' ? 'km' : 'mi'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshLocations}
              disabled={isRefreshing}
              data-testid="button-refresh-locations"
              title="Request fresh locations from all participants"
            >
              <RefreshCw className={`h-4 w-4 mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
            {markersRef.current.size > 1 && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fitAllParticipants}
                data-testid="button-fit-all-participants"
                title="Zoom to show all participants"
              >
                <Users className="h-4 w-4 mr-1" />
                Fit All
              </Button>
            )}
            {activeRoute && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={clearRoute}
              >
                Clear Route
              </Button>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 relative">
        {/* Geofence Placement Mode Indicator */}
        {geofenceMode && (
          <div className="absolute top-4 left-4 right-4 z-10 bg-blue-500 text-white rounded-lg shadow-lg p-4 border border-blue-600">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 animate-pulse" />
              <div className="flex-1">
                <p className="font-semibold">Click Map to Place Geofence</p>
                <p className="text-sm opacity-90">Tap anywhere on the map to set the geofence center</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setGeofenceMode(false);
                  geofenceCallbackRef.current = null;
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div 
          ref={mapContainerRef} 
          className="w-full h-[400px] md:h-[600px]" 
          data-testid="map-panel"
        />
      </CardContent>
    </Card>
  );
}

// StatusPanel Component
function StatusPanel({ sessionId }: { sessionId: number | null }) {
  const { isSharing, currentUserLocation, startSharing, stopSharing, sharingContext } = useLocationSharing();
  const { toast } = useToast();
  const [isToggling, setIsToggling] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState<Date | null>(null);

  // Track location updates
  useEffect(() => {
    if (currentUserLocation) {
      setLastUpdateTime(new Date(currentUserLocation.timestamp));
    }
  }, [currentUserLocation]);

  // Calculate time since last update
  const getTimeSinceUpdate = () => {
    if (!lastUpdateTime) return null;
    const seconds = Math.floor((Date.now() - lastUpdateTime.getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m ago`;
  };

  const handleToggleSharing = async () => {
    setIsToggling(true);
    try {
      if (isSharing) {
        await stopSharing();
        toast({
          title: 'Sharing Stopped',
          description: 'Your location is no longer being shared'
        });
      } else {
        if (!sessionId) {
          toast({
            variant: 'destructive',
            title: 'No Session Selected',
            description: 'Please select a session first'
          });
          setIsToggling(false);
          return;
        }
        await startSharing('session', sessionId, sessionId);
        toast({
          title: 'Sharing Started',
          description: 'Your location updates automatically in the background'
        });
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to toggle sharing'
      });
    } finally {
      setIsToggling(false);
    }
  };

  const gpsAccuracy = currentUserLocation ? classifyGPSAccuracy(currentUserLocation.coords.accuracy) : null;

  const getSharingTypeLabel = () => {
    if (!sharingContext.contextType) return null;
    switch (sharingContext.contextType) {
      case 'journey': return `Journey #${sharingContext.journeyId}`;
      case 'trip': return `Trip #${sharingContext.tripId}`;
      case 'session': return `Session #${sharingContext.sessionId}`;
      default: return null;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radio className="h-5 w-5" />
          Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Location Sharing</span>
          <Button
            onClick={handleToggleSharing}
            disabled={isToggling || (!isSharing && !sessionId)}
            variant={isSharing ? 'destructive' : 'default'}
            size="sm"
            data-testid="button-toggle-sharing"
          >
            {isToggling ? 'Loading...' : isSharing ? 'Stop Sharing' : 'Start Sharing'}
          </Button>
        </div>

        {isSharing && getSharingTypeLabel() && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              {getSharingTypeLabel()}
            </Badge>
          </div>
        )}

        {isSharing && (
          <>
            <Separator />
            
            {/* Subtle Automatic Update Indicator */}
            <div className="flex items-center gap-2 text-xs bg-green-50 dark:bg-green-950 px-3 py-2 rounded-lg border border-green-200 dark:border-green-800" data-testid="auto-update-indicator">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <div className="flex-1">
                <span className="font-medium text-green-900 dark:text-green-100">Auto-updating location</span>
                {lastUpdateTime && (
                  <span className="text-green-700 dark:text-green-300 ml-1">• {getTimeSinceUpdate()}</span>
                )}
              </div>
              <Activity className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
            </div>
            
            {gpsAccuracy && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">GPS Accuracy</Label>
                <div className="flex items-center gap-2" data-testid="text-gps-accuracy">
                  <Badge className={gpsAccuracy.bgColor + ' ' + gpsAccuracy.color}>
                    {gpsAccuracy.label}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    ±{currentUserLocation ? Math.round(currentUserLocation.coords.accuracy) : 0}m
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{gpsAccuracy.description}</p>
              </div>
            )}

            {currentUserLocation && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Last Update</Label>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span className="text-sm">
                    {new Date(currentUserLocation.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Updates automatically every 30-90 seconds</p>
              </div>
            )}
          </>
        )}

        {!isSharing && sessionId && (
          <p className="text-sm text-muted-foreground">
            Click "Start Sharing" to begin broadcasting your location to this session
          </p>
        )}

        {!sessionId && (
          <p className="text-sm text-muted-foreground">
            Select a session above to start sharing your location
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// InvitationPanel Component
function InvitationPanel({ sessionId }: { sessionId: number | null }) {
  const { toast } = useToast();

  const { data: invitations, isLoading } = useQuery<SessionInvitation[]>({
    queryKey: ['/api/location/sessions', sessionId, 'invitations'],
    enabled: !!sessionId,
    refetchInterval: 30000
  });

  const inviteForm = useForm<InviteEmailFormData>({
    resolver: zodResolver(inviteEmailSchema),
    defaultValues: {
      email: ''
    }
  });

  const inviteMutation = useMutation({
    mutationFn: async (data: InviteEmailFormData) => {
      if (!sessionId) throw new Error('No session selected');
      return await apiRequest('POST', `/api/location/sessions/${sessionId}/invitations`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/location/sessions', sessionId, 'invitations'] });
      inviteForm.reset();
      toast({
        title: 'Invitation Sent',
        description: 'The user will receive an email invitation'
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Send Invitation',
        description: error.message
      });
    }
  });

  const onSubmitInvite = (data: InviteEmailFormData) => {
    inviteMutation.mutate(data);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Invitations
        </CardTitle>
        <CardDescription>Invite others to share their location with you</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sessionId ? (
          <>
            {/* Invitation Form */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Send Email Invitation</Label>
              <Form {...inviteForm}>
                <form onSubmit={inviteForm.handleSubmit(onSubmitInvite)} className="flex gap-2">
                  <FormField
                    control={inviteForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="friend@example.com"
                            {...field}
                            data-testid="input-invite-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" disabled={inviteMutation.isPending} data-testid="button-send-invite">
                    <Send className="h-4 w-4 mr-2" />
                    Send
                  </Button>
                </form>
              </Form>
              <p className="text-xs text-muted-foreground">
                They'll receive an email with a link to join this session
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label className="text-sm font-medium">Invited Users ({invitations?.length || 0})</Label>
              {isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : invitations && invitations.length > 0 ? (
                <div className="space-y-2" data-testid="list-invitations">
                  {invitations.map((invitation) => (
                    <div key={invitation.id} className="flex items-center justify-between p-3 rounded-lg border bg-gray-50">
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <div className="text-sm font-medium">{invitation.email}</div>
                          <div className="text-xs text-muted-foreground">
                            Sent {new Date(invitation.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      {invitation.status === 'accepted' ? (
                        <Badge variant="default" className="bg-green-500">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Joined
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Clock className="h-3 w-3 mr-1" />
                          Pending
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No invitations sent yet</p>
                  <p className="text-xs mt-1">Enter an email above to invite someone</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-6">
            <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="font-medium text-sm mb-2">No Session Selected</p>
            <p className="text-sm text-muted-foreground mb-4">
              Invitations are only available for standalone location sessions.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-left">
              <p className="text-xs font-medium text-blue-900 mb-2">💡 How to use invitations:</p>
              <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                <li>Create a new session using "New Session" button above</li>
                <li>Select the session to view it</li>
                <li>Enter email addresses to invite people</li>
                <li>They'll receive an email with a join link</li>
              </ol>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ActivityFeed Component
function ActivityFeed({ sessionId }: { sessionId: number | null }) {
  const { participants } = useLocationSharing();
  const [activities, setActivities] = useState<Array<{
    id: string;
    type: 'join' | 'update' | 'leave';
    user: string;
    timestamp: Date;
  }>>([]);

  // Simple activity tracking based on participants changes
  useEffect(() => {
    if (participants.length > 0) {
      const newActivities = participants.map(p => ({
        id: `${p.userId}-${Date.now()}`,
        type: 'update' as const,
        user: `${p.firstName} ${p.lastName}`,
        timestamp: new Date(p.lastUpdate || Date.now())
      }));
      setActivities(prev => [...newActivities, ...prev].slice(0, 10)); // Keep last 10
    }
  }, [participants]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {sessionId ? (
          activities.length > 0 ? (
            <div className="space-y-2" data-testid="activity-feed">
              {activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-2 text-sm">
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                  <div className="flex-1">
                    <span className="font-medium">{activity.user}</span>
                    <span className="text-muted-foreground"> updated location</span>
                    <div className="text-xs text-muted-foreground">
                      {activity.timestamp.toLocaleDateString()} at {activity.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No recent activity</p>
          )
        ) : (
          <p className="text-sm text-muted-foreground">Select a session to view activity</p>
        )}
      </CardContent>
    </Card>
  );
}

// CurrentLocationMap - Shows user's current location without requiring active sharing
function CurrentLocationMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const [userPosition, setUserPosition] = useState<GeolocationPosition | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(true);
  const [geofenceMode, setGeofenceMode] = useState(false);
  const geofenceCallbackRef = useRef<((coords: { lat: number; lng: number }) => void) | null>(null);

  // Get user's current location using browser geolocation
  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation not supported');
      setIsLoadingLocation(false);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setUserPosition(position);
        setGeoError(null);
        setIsLoadingLocation(false);
      },
      (error) => {
        setGeoError(error.message);
        setIsLoadingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-122.4194, 37.7749],
      zoom: 12
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update marker when position changes
  useEffect(() => {
    if (!mapRef.current || !userPosition) return;

    const map = mapRef.current;

    // Remove old marker
    if (markerRef.current) {
      markerRef.current.remove();
    }

    // Add new marker
    const el = document.createElement('div');
    el.className = 'w-10 h-10 rounded-full bg-blue-500 border-4 border-white shadow-lg flex items-center justify-center';
    el.innerHTML = '<div class="w-3 h-3 rounded-full bg-white pulse"></div>';

    const marker = new mapboxgl.Marker({ element: el })
      .setLngLat([userPosition.coords.longitude, userPosition.coords.latitude])
      .setPopup(
        new mapboxgl.Popup({ offset: 25, closeOnClick: false })
          .setHTML(`<div class="font-semibold">Your Location</div><div class="text-sm">±${Math.round(userPosition.coords.accuracy)}m</div>`)
      )
      .addTo(map);

    markerRef.current = marker;

    // Center map on user
    map.flyTo({
      center: [userPosition.coords.longitude, userPosition.coords.latitude],
      zoom: 14
    });
  }, [userPosition]);

  // Expose geofence mode globally
  useEffect(() => {
    (window as any).enableGeofenceMode = (callback: (coords: { lat: number; lng: number }) => void) => {
      setGeofenceMode(true);
      geofenceCallbackRef.current = callback;
    };

    return () => {
      delete (window as any).enableGeofenceMode;
    };
  }, []);

  // Handle map click in geofence mode
  useEffect(() => {
    if (!mapRef.current || !geofenceMode) return;

    const map = mapRef.current;
    
    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (geofenceCallbackRef.current) {
        geofenceCallbackRef.current({
          lat: e.lngLat.lat,
          lng: e.lngLat.lng
        });
        setGeofenceMode(false);
        geofenceCallbackRef.current = null;
      }
    };

    map.getCanvas().style.cursor = 'crosshair';
    map.on('click', handleClick);

    return () => {
      map.getCanvas().style.cursor = '';
      map.off('click', handleClick);
    };
  }, [geofenceMode]);

  // GPS quality indicator
  const getGPSQuality = (accuracy: number) => {
    if (accuracy <= 20) {
      return {
        label: 'Excellent',
        color: 'text-green-700',
        bgColor: 'bg-green-100',
        description: 'GPS signal is very strong'
      };
    } else if (accuracy <= 50) {
      return {
        label: 'Good',
        color: 'text-blue-700',
        bgColor: 'bg-blue-100',
        description: 'GPS signal is good'
      };
    } else if (accuracy <= 100) {
      return {
        label: 'Fair',
        color: 'text-yellow-700',
        bgColor: 'bg-yellow-100',
        description: 'GPS signal is acceptable'
      };
    } else {
      return {
        label: 'Poor',
        color: 'text-red-700',
        bgColor: 'bg-red-100',
        description: 'GPS signal is weak'
      };
    }
  };

  const gpsQuality = userPosition ? getGPSQuality(userPosition.coords.accuracy) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Your Current Location
        </CardTitle>
        <CardDescription>
          {geoError 
            ? `Error: ${geoError}` 
            : isLoadingLocation 
            ? 'Getting your location...' 
            : 'Live location from browser'
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0 relative">
        {/* Loading overlay */}
        {isLoadingLocation && !userPosition && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/95 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <MapPin className="h-12 w-12 text-blue-500 animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin"></div>
                </div>
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-900">Getting your location...</p>
                <p className="text-sm text-gray-600 mt-1">This may take a few seconds</p>
              </div>
            </div>
          </div>
        )}

        {/* GPS Quality Indicator */}
        {userPosition && gpsQuality && !geofenceMode && (
          <div className="absolute top-4 left-4 z-10 bg-white rounded-lg shadow-lg p-3 border">
            <div className="flex items-center gap-2">
              <Badge className={`${gpsQuality.bgColor} ${gpsQuality.color}`}>
                {gpsQuality.label}
              </Badge>
              <span className="text-sm font-medium">
                ±{Math.round(userPosition.coords.accuracy)}m
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{gpsQuality.description}</p>
          </div>
        )}

        {/* Geofence Placement Mode Indicator */}
        {geofenceMode && (
          <div className="absolute top-4 left-4 right-4 z-10 bg-blue-500 text-white rounded-lg shadow-lg p-4 border border-blue-600">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 animate-pulse" />
              <div className="flex-1">
                <p className="font-semibold">Click Map to Place Geofence</p>
                <p className="text-sm opacity-90">Tap anywhere on the map to set the geofence center</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setGeofenceMode(false);
                  geofenceCallbackRef.current = null;
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div 
          ref={mapContainerRef} 
          className="w-full h-[400px] md:h-[600px]" 
          data-testid="map-current-location"
        />
      </CardContent>
    </Card>
  );
}

// ActiveSharingMap - Shows map for ANY active sharing (journey, trip, or session)
function ActiveSharingMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const { currentUserLocation, participants, sharingContext } = useLocationSharing();

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-122.4194, 37.7749],
      zoom: 12
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers when location or participants change
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear old markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current.clear();

    // Add current user marker if available
    if (currentUserLocation) {
      const el = document.createElement('div');
      el.className = 'w-10 h-10 rounded-full bg-blue-500 border-4 border-white shadow-lg flex items-center justify-center';
      el.innerHTML = '<div class="w-3 h-3 rounded-full bg-white pulse"></div>';

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([currentUserLocation.coords.longitude, currentUserLocation.coords.latitude])
        .setPopup(
          new mapboxgl.Popup({ offset: 25, closeOnClick: false })
            .setHTML(`<div class="font-semibold">You</div><div class="text-sm">±${Math.round(currentUserLocation.coords.accuracy)}m</div>`)
        )
        .addTo(map);

      markersRef.current.set('current-user', marker);

      // Center map on current user
      map.flyTo({
        center: [currentUserLocation.coords.longitude, currentUserLocation.coords.latitude],
        zoom: 14
      });
    }

    // Add markers for all participants
    participants.forEach((participant) => {
      if (participant.latitude == null || participant.longitude == null) return;

      const el = document.createElement('div');
      el.className = 'w-8 h-8 rounded-full bg-green-500 border-2 border-white shadow-md';
      
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([participant.longitude, participant.latitude])
        .setPopup(
          new mapboxgl.Popup({ offset: 25, closeOnClick: false })
            .setHTML(`
              <div class="font-semibold">${participant.firstName} ${participant.lastName}</div>
              <div class="text-sm">±${participant.accuracy ? Math.round(participant.accuracy) : '?'}m</div>
            `)
        )
        .addTo(map);

      markersRef.current.set(participant.userId, marker);
    });
  }, [currentUserLocation, participants]);

  const getSharingTypeLabel = () => {
    if (!sharingContext.contextType) return 'Active Sharing';
    switch (sharingContext.contextType) {
      case 'journey': return `Journey #${sharingContext.journeyId}`;
      case 'trip': return `Trip #${sharingContext.tripId}`;
      case 'session': return `Session #${sharingContext.sessionId}`;
      default: return 'Active Sharing';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Live Map
          </span>
          <Badge variant="secondary" className="text-xs">
            {getSharingTypeLabel()}
          </Badge>
        </CardTitle>
        <CardDescription>
          Real-time location tracking
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div 
          ref={mapContainerRef} 
          className="w-full h-[400px] md:h-[600px]" 
          data-testid="map-active-sharing"
        />
      </CardContent>
    </Card>
  );
}

// TrustedContactsPanel Component
function TrustedContactsPanel({ sessionId }: { sessionId: number | null }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const { data: contacts, isLoading: contactsLoading } = useQuery({
    queryKey: ['/api/location/trusted-contacts'],
    enabled: !!user,
    select: (data: any) => data.contacts || []
  });

  const { data: members } = useQuery<SessionMember[]>({
    queryKey: ['/api/location/sessions', sessionId, 'members'],
    enabled: !!sessionId,
    staleTime: 0, // Always treat as stale for fresh data
    refetchInterval: 30000,
    select: (data: any) => data.members || []
  });

  // Removed broken invitations query - invitation status is available in members data

  const addContactForm = useForm({
    defaultValues: {
      contactEmail: '',
      nickname: '',
      sharingDefault: 'manual' as 'manual' | 'always' | 'scheduled',
      notes: ''
    }
  });

  const createContactMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest('POST', '/api/location/trusted-contacts', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/location/trusted-contacts'] });
      setIsAddDialogOpen(false);
      addContactForm.reset();
      toast({
        title: 'Contact Added',
        description: 'Trusted contact has been saved'
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Add Contact',
        description: error.message
      });
    }
  });

  const deleteContactMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/location/trusted-contacts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/location/trusted-contacts'] });
      toast({
        title: 'Contact Deleted',
        description: 'Trusted contact has been removed'
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Delete Contact',
        description: error.message
      });
    }
  });

  const inviteContactToSession = useMutation({
    mutationFn: async (email: string) => {
      if (!sessionId) throw new Error('No session selected');
      return await apiRequest('POST', `/api/location/sessions/${sessionId}/invitations`, { email });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/location/sessions', sessionId, 'invitations'] });
      toast({
        title: 'Invitation Sent',
        description: 'Contact has been invited to this session'
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Send Invitation',
        description: error.message
      });
    }
  });

  const onSubmitAddContact = (data: any) => {
    createContactMutation.mutate(data);
  };

  const isContactInSession = (email: string) => {
    return members?.some(m => m.email?.toLowerCase() === email.toLowerCase());
  };

  const getContactInvitationStatus = (email: string): 'accepted' | 'pending' | 'declined' | null => {
    if (!members || !Array.isArray(members)) return null;
    const member = members.find(m => 
      m.inviteEmail?.toLowerCase() === email.toLowerCase() || 
      m.email?.toLowerCase() === email.toLowerCase()
    );
    return member?.inviteStatus || null;
  };

  const getContactSessionDetails = (email: string) => {
    if (!members || !Array.isArray(members)) return null;
    const member = members.find(m => 
      m.inviteEmail?.toLowerCase() === email.toLowerCase() || 
      m.email?.toLowerCase() === email.toLowerCase()
    );
    return member;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Trusted Contacts
          </span>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="button-add-trusted-contact">
                <Plus className="h-4 w-4 mr-1" />
                Add Contact
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Trusted Contact</DialogTitle>
                <DialogDescription>
                  Save contacts for quick location sharing in the future
                </DialogDescription>
              </DialogHeader>
              <Form {...addContactForm}>
                <form onSubmit={addContactForm.handleSubmit(onSubmitAddContact)} className="space-y-4">
                  <FormField
                    control={addContactForm.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="friend@example.com" {...field} required />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={addContactForm.control}
                    name="nickname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nickname (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Best Friend" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={addContactForm.control}
                    name="sharingDefault"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Sharing</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="manual">Manual (Ask each time)</SelectItem>
                            <SelectItem value="always">Always Share</SelectItem>
                            <SelectItem value="scheduled">Scheduled Times</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={addContactForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Family member, hiking buddy, etc." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createContactMutation.isPending}>
                      {createContactMutation.isPending ? 'Adding...' : 'Add Contact'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardTitle>
        <CardDescription>
          Manage your frequently shared contacts for quick invitations
        </CardDescription>
      </CardHeader>
      <CardContent>
        {contactsLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : contacts && contacts.length > 0 ? (
          <div className="space-y-2">
            {contacts.map((contact: any) => {
              const invitationStatus = sessionId ? getContactInvitationStatus(contact.contactEmail) : null;
              const memberDetails = sessionId ? getContactSessionDetails(contact.contactEmail) : null;
              
              // Calculate last seen time if member is active
              const lastSeenText = memberDetails?.lastUpdate 
                ? (() => {
                    const lastUpdate = new Date(memberDetails.lastUpdate);
                    const now = new Date();
                    const diffMs = now.getTime() - lastUpdate.getTime();
                    const diffMins = Math.floor(diffMs / 60000);
                    
                    if (diffMins < 1) return 'just now';
                    if (diffMins < 60) return `${diffMins}m ago`;
                    const diffHrs = Math.floor(diffMins / 60);
                    if (diffHrs < 24) return `${diffHrs}h ago`;
                    return `${Math.floor(diffHrs / 24)}d ago`;
                  })()
                : null;

              return (
                <div 
                  key={contact.id} 
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                  data-testid={`contact-${contact.id}`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="font-medium">
                        {contact.nickname || contact.contactEmail}
                      </div>
                      {invitationStatus === 'accepted' && (
                        <Badge variant="default" className="text-xs bg-green-600 hover:bg-green-700">
                          <Radio className="h-3 w-3 mr-1" />
                          In Session
                        </Badge>
                      )}
                      {invitationStatus === 'pending' && (
                        <Badge variant="secondary" className="text-xs bg-yellow-100 text-yellow-800 border-yellow-300">
                          <Clock className="h-3 w-3 mr-1" />
                          Invite Pending
                        </Badge>
                      )}
                      {invitationStatus === 'declined' && (
                        <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700 border-gray-300">
                          <XCircle className="h-3 w-3 mr-1" />
                          Declined
                        </Badge>
                      )}
                      {sessionId && !invitationStatus && (
                        <Badge variant="outline" className="text-xs text-muted-foreground">
                          Not Invited
                        </Badge>
                      )}
                    </div>
                    {contact.nickname && (
                      <div className="text-sm text-muted-foreground">{contact.contactEmail}</div>
                    )}
                    {lastSeenText && invitationStatus === 'accepted' && (
                      <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        Last seen: {lastSeenText}
                      </div>
                    )}
                    {contact.notes && (
                      <div className="text-xs text-muted-foreground mt-1">{contact.notes}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {sessionId && (!invitationStatus || invitationStatus === 'pending' || invitationStatus === 'declined') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => inviteContactToSession.mutate(contact.contactEmail)}
                        disabled={inviteContactToSession.isPending}
                        data-testid={`button-invite-${contact.id}`}
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        {!invitationStatus ? 'Invite' : 'Re-invite'}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteContactMutation.mutate(contact.id)}
                      disabled={deleteContactMutation.isPending}
                      data-testid={`button-delete-contact-${contact.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8">
            <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="font-medium text-sm mb-2">No Trusted Contacts</p>
            <p className="text-sm text-muted-foreground mb-4">
              Add contacts you frequently share your location with for quick access
            </p>
            <Button variant="outline" size="sm" onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Add Your First Contact
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ParticipantsPanel Component - Shows all participants with distances and quick navigation
function ParticipantsPanel({ sessionId }: { sessionId: number | null }) {
  const { currentUserLocation } = useLocationSharing();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: members, isLoading } = useQuery<SessionMember[]>({
    queryKey: ['/api/location/sessions', sessionId, 'members'],
    enabled: !!sessionId,
    staleTime: 0, // Always treat as stale for fresh data
    refetchInterval: 30000,
    select: (data: any) => data.members || []
  });

  const { data: distances } = useQuery({
    queryKey: ['/api/location/sessions', sessionId, 'distances'],
    enabled: !!sessionId && (members?.length ?? 0) > 0,
    refetchInterval: 120000,
    select: (data: any) => data.distances || {}
  });

  const navigateToParticipant = (participant: SessionMember) => {
    if (!currentUserLocation || !participant.latitude || !participant.longitude) {
      toast({
        variant: 'destructive',
        title: 'Cannot Navigate',
        description: 'Location not available'
      });
      return;
    }

    // Call the showRoute function exposed by MapPanel
    if ((window as any).showRoute) {
      (window as any).showRoute(participant.userId);
    }
  };

  if (!sessionId) {
    return null;
  }

  const activeMembers = members?.filter(m => m.status === 'active' && m.latitude && m.longitude) || [];
  const otherMembers = activeMembers.filter(m => m.userId !== user?.uid);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="h-5 w-5" />
          Participants ({activeMembers.length})
        </CardTitle>
        <CardDescription>Active location sharing members</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : activeMembers.length === 0 ? (
          <div className="text-center py-6">
            <Users className="h-10 w-10 mx-auto mb-2 text-muted-foreground opacity-50" />
            <p className="text-sm text-muted-foreground">No active participants</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeMembers.map((member) => {
              const isCurrentUser = member.userId === user?.uid;
              let distanceInfo = null;

              // Calculate staleness for this participant - only if we have a valid lastUpdate timestamp
              // Helper to validate timestamp (checks for both truthy and valid date)
              const parseTimestamp = (ts: string | null | undefined): number | null => {
                if (!ts) return null;
                const time = new Date(ts).getTime();
                return Number.isNaN(time) ? null : time;
              };
              const lastUpdateTime = parseTimestamp(member.lastUpdate);
              const hasValidTimestamp = lastUpdateTime !== null;
              const now = Date.now();
              const minutesAgo = hasValidTimestamp ? Math.floor((now - lastUpdateTime) / 60000) : -1;
              const hoursAgo = hasValidTimestamp ? Math.floor(minutesAgo / 60) : -1;
              const isStale = hasValidTimestamp && minutesAgo > 5;
              const isVeryStale = hasValidTimestamp && minutesAgo > 60;
              const hasNoData = !hasValidTimestamp;
              
              // Format last seen time - use hasValidTimestamp instead of raw check
              const getLastSeenText = () => {
                if (!hasValidTimestamp) return 'No location data';
                if (minutesAgo < 1) return 'Just now';
                if (minutesAgo < 60) return `${minutesAgo}m ago`;
                if (hoursAgo < 24) return `${hoursAgo}h ago`;
                const days = Math.floor(hoursAgo / 24);
                return `${days}d ago`;
              };

              if (!isCurrentUser && user?.uid && distances) {
                const pairKey = [user.uid, member.userId].sort().join('-');
                const distData = distances[pairKey];
                if (distData && distData.walk && distData.drive) {
                  // Backend returns distances in meters
                  const formatDist = (meters: number) => meters < 1000 ? `${Math.round(meters)}m` : `${(meters/1000).toFixed(1)}km`;
                  distanceInfo = {
                    walk: `🚶 ${formatDist(distData.walk.distance || 0)}`,
                    drive: `🚗 ${formatDist(distData.drive.distance || 0)}`
                  };
                }
              }

              return (
                <div 
                  key={member.userId}
                  className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                    isVeryStale 
                      ? 'border-orange-300 bg-orange-50 dark:bg-orange-950/20' 
                      : isStale 
                        ? 'border-yellow-300 bg-yellow-50 dark:bg-yellow-950/20' 
                        : 'bg-card hover:bg-accent/50'
                  }`}
                  data-testid={`participant-${member.userId}`}
                >
                  <div className="relative">
                    <Avatar className={`h-10 w-10 ${isVeryStale ? 'opacity-70' : ''}`}>
                      <AvatarImage src={member.profileImageUrl || undefined} />
                      <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-500 text-white text-xs">
                        {member.firstName[0]}{member.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    {isStale && hasValidTimestamp && (
                      <div className={`absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white ${isVeryStale ? 'bg-orange-500' : 'bg-yellow-500'}`}>
                        {isVeryStale ? (hoursAgo >= 24 ? `${Math.floor(hoursAgo / 24)}d` : `${hoursAgo}h`) : `${minutesAgo}m`}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">
                        {member.firstName} {member.lastName}
                      </p>
                      {isCurrentUser && (
                        <Badge variant="secondary" className="text-xs">You</Badge>
                      )}
                      {isVeryStale && hasValidTimestamp && !isCurrentUser && (
                        <Badge variant="outline" className="text-xs text-orange-600 border-orange-300">Offline</Badge>
                      )}
                      {hasNoData && !isCurrentUser && (
                        <Badge variant="outline" className="text-xs text-gray-500 border-gray-300">No Data</Badge>
                      )}
                    </div>
                    
                    {/* Last seen indicator */}
                    <div className={`flex items-center gap-1 text-xs mt-0.5 ${hasNoData ? 'text-gray-500' : isVeryStale ? 'text-orange-600' : isStale ? 'text-yellow-600' : 'text-muted-foreground'}`}>
                      {hasNoData ? '❓' : isVeryStale ? '⚠️' : isStale ? '🕐' : '📍'} 
                      <span>{hasNoData ? 'Waiting for location data' : `Last seen ${getLastSeenText()}`}</span>
                    </div>
                    
                    {distanceInfo && (
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                        <span>{distanceInfo.walk}</span>
                        <ArrowRight className="h-3 w-3" />
                        <span>{distanceInfo.drive}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      {member.accuracy && (
                        <span>±{Math.round(member.accuracy)}m</span>
                      )}
                      {member.batteryLevel && (
                        <span>🔋 {member.batteryLevel}%</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    {!isCurrentUser && currentUserLocation && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigateToParticipant(member)}
                        data-testid={`button-navigate-${member.userId}`}
                      >
                        <Navigation2 className="h-4 w-4 mr-1" />
                        Navigate
                      </Button>
                    )}
                    {!isCurrentUser && (isStale || hasNoData) && (
                      <Button
                        size="sm"
                        variant={(isVeryStale || hasNoData) ? "default" : "outline"}
                        className={(isVeryStale || hasNoData) ? "bg-orange-500 hover:bg-orange-600 text-white" : ""}
                        onClick={() => {
                          if ((window as any).requestUserLocation) {
                            (window as any).requestUserLocation(member.userId, member.firstName);
                          }
                        }}
                        data-testid={`button-request-location-${member.userId}`}
                      >
                        <MapPin className="h-4 w-4 mr-1" />
                        Request
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// NearbyPlacesPanel Component - POI search and navigation
// In-memory cache for POI searches (5-minute TTL)
const poiSearchCache = new Map<string, { data: any; timestamp: number }>();
const POI_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function NearbyPlacesPanel({ 
  sessionId, 
  distanceUnit, 
  convertDistance,
  transportMode,
  setTransportMode
}: { 
  sessionId: number | null;
  distanceUnit: 'km' | 'miles';
  convertDistance: (distanceText: string, unit: 'km' | 'miles') => string;
  transportMode: 'walking' | 'cycling' | 'driving';
  setTransportMode: (mode: 'walking' | 'cycling' | 'driving') => void;
}) {
  const { currentUserLocation, detectedTransportMode, isAutoDetectionEnabled, setAutoDetectionEnabled } = useLocationSharing();
  const { toast } = useToast();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null); // No pre-selection
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRadius, setSearchRadius] = useState(5); // Default 5km
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Auto-update transport mode when auto-detection is enabled
  useEffect(() => {
    if (isAutoDetectionEnabled && detectedTransportMode) {
      setTransportMode(detectedTransportMode);
    }
  }, [isAutoDetectionEnabled, detectedTransportMode, setTransportMode]);

  const categories = [
    { id: 'restaurant', label: 'Restaurants', shortLabel: 'Food', icon: Utensils },
    { id: 'cafe', label: 'Cafes', shortLabel: 'Cafes', icon: Coffee },
    { id: 'gas_station', label: 'Gas Stations', shortLabel: 'Gas', icon: Fuel },
    { id: 'hotel', label: 'Hotels', shortLabel: 'Hotels', icon: Hotel },
    { id: 'hospital', label: 'Hospitals', shortLabel: 'Medical', icon: Cross },
    { id: 'atm', label: 'ATMs', shortLabel: 'ATM', icon: DollarSign }
  ];

  const transportModes = [
    { id: 'walking' as const, label: 'Walk', icon: '🚶' },
    { id: 'cycling' as const, label: 'Bike', icon: '🚴' },
    { id: 'driving' as const, label: 'Drive', icon: '🚗' }
  ];

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  // Stabilize location for query key - use buckets (~110m) to prevent constant key changes
  // This prevents results from disappearing when GPS updates slightly
  const stableLatBucket = currentUserLocation ? currentUserLocation.coords.latitude.toFixed(3) : null;
  const stableLngBucket = currentUserLocation ? currentUserLocation.coords.longitude.toFixed(3) : null;
  
  // Track if a search has been triggered (to keep results persistent)
  const [hasSearched, setHasSearched] = useState(false);

  const { data: places, isLoading, refetch } = useQuery({
    queryKey: ['/api/location/nearby-places', stableLatBucket, stableLngBucket, selectedCategory, searchQuery, transportMode, searchRadius],
    queryFn: async () => {
      if (!currentUserLocation) return { places: [] };
      
      // Generate cache key (round lat/lng to 3 decimals ~110m buckets for caching)
      const latBucket = currentUserLocation.coords.latitude.toFixed(3);
      const lngBucket = currentUserLocation.coords.longitude.toFixed(3);
      const normalizedCategory = (selectedCategory || '').trim().toLowerCase();
      const normalizedSearchQuery = (searchQuery || '').trim().toLowerCase();
      const cacheKey = `${latBucket},${lngBucket}:cat:${normalizedCategory}:q:${normalizedSearchQuery}:${transportMode}:${searchRadius}`;
      
      // Check cache first
      const cached = poiSearchCache.get(cacheKey);
      if (cached && (Date.now() - cached.timestamp < POI_CACHE_TTL)) {
        console.log('[POI Cache] Hit:', cacheKey);
        return cached.data;
      }
      
      // Build request body
      const requestBody: any = {
        latitude: currentUserLocation.coords.latitude,
        longitude: currentUserLocation.coords.longitude,
        limit: 10,
        radius: searchRadius * 1000, // Convert km to meters
        transportMode // Include transport mode for route distance calculation
      };
      
      if (searchQuery) {
        // Custom search - use query only, no category filter
        requestBody.query = searchQuery;
      } else if (selectedCategory) {
        // Category search - use category
        requestBody.category = selectedCategory;
      }
      
      console.log('[POI Search] Cache miss, fetching:', cacheKey);
      const response = await apiRequest('POST', '/api/location/nearby-places', requestBody);
      
      // Store in cache
      poiSearchCache.set(cacheKey, {
        data: response,
        timestamp: Date.now()
      });
      
      // Clean old cache entries (keep last 50)
      if (poiSearchCache.size > 50) {
        const firstKey = poiSearchCache.keys().next().value;
        if (firstKey) poiSearchCache.delete(firstKey);
      }
      
      return response as { places: any[] };
    },
    // Enable query when there's an active search (category or query selected)
    enabled: hasSearched && !!(selectedCategory || searchQuery.trim()),
    staleTime: 5 * 60 * 1000, // Keep results fresh for 5 minutes
    gcTime: 10 * 60 * 1000 // Keep in cache for 10 minutes
  });

  const navigateToPlace = (place: any) => {
    if (!currentUserLocation) {
      toast({
        variant: 'destructive',
        title: 'Cannot Navigate',
        description: 'Your location not available'
      });
      return;
    }

    // Call the navigation API and show route on map with selected transport mode
    if ((window as any).showRouteToCoordinates) {
      (window as any).showRouteToCoordinates(place.latitude, place.longitude, place.name, transportMode);
    } else {
      toast({
        title: 'Navigate to',
        description: `${place.name} - ${place.distanceText} away`
      });
    }
  };

  // Re-fetch route when transport mode changes (if there's an active destination)
  useEffect(() => {
    const activeDestination = (window as any).activeDestination;
    const currentActiveMode = (window as any).activeTransportMode;
    
    // Only re-fetch if there's an active destination and the mode actually changed
    if (activeDestination && currentActiveMode && currentActiveMode !== transportMode) {
      if ((window as any).showRouteToCoordinates) {
        (window as any).showRouteToCoordinates(
          activeDestination.lat,
          activeDestination.lon,
          activeDestination.name,
          transportMode
        );
      }
    }
  }, [transportMode]);

  if (!sessionId || !currentUserLocation) {
    return null;
  }

  // Format radius display based on distance unit
  const formatRadiusDisplay = () => {
    if (distanceUnit === 'miles') {
      const miles = searchRadius * 0.621371; // Convert km to miles
      return `${miles.toFixed(1)} mi`;
    }
    return `${searchRadius}km`;
  };

  // Available radius options with even numbers for both km and mi
  // Max 15 miles (24km) - realistic limit for OpenStreetMap data availability
  const radiusOptions = [
    { km: 5, mi: 3, index: 0 },
    { km: 10, mi: 6, index: 1 },
    { km: 15, mi: 9, index: 2 },
    { km: 20, mi: 12, index: 3 },
    { km: 24, mi: 15, index: 4 }
  ];

  // Get current slider index based on searchRadius
  const getCurrentSliderIndex = () => {
    const index = radiusOptions.findIndex(opt => opt.km === searchRadius);
    return index !== -1 ? index : 0;
  };

  // Handle slider change - React Query auto-refetches when queryKey changes (radius is in key)
  const handleSliderChange = (values: number[]) => {
    const index = values[0];
    const option = radiusOptions[index];
    if (option) {
      setSearchRadius(option.km);
      // No manual refetch needed - React Query auto-fetches when enabled and queryKey changes
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MapPinned className="h-5 w-5" />
          Nearby Places
        </CardTitle>
        <CardDescription>
          {selectedCategory || searchQuery 
            ? `Route distances by ${transportMode === 'walking' ? 'walking' : transportMode === 'cycling' ? 'cycling' : 'driving'} within ${formatRadiusDisplay()}`
            : 'Find restaurants, cafes, gas stations, hotels, and more nearby'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 sm:space-y-4">
        {/* Search Radius Slider - Touch-optimized */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs sm:text-sm font-medium text-muted-foreground">Search Radius</div>
            <div className="text-base sm:text-lg font-bold text-foreground">
              {distanceUnit === 'miles' 
                ? `${radiusOptions[getCurrentSliderIndex()].mi}mi` 
                : `${radiusOptions[getCurrentSliderIndex()].km}km`}
            </div>
          </div>
          <div className="px-2 py-2">
            <Slider
              value={[getCurrentSliderIndex()]}
              onValueChange={handleSliderChange}
              min={0}
              max={radiusOptions.length - 1}
              step={1}
              className="transition-all duration-300 ease-out touch-none"
              data-testid="slider-search-radius"
            />
          </div>
          <div className="flex justify-between text-xs sm:text-sm text-muted-foreground px-2">
            {radiusOptions.map((option) => (
              <span key={option.km} className="text-center font-medium">
                {distanceUnit === 'miles' ? `${option.mi}` : `${option.km}`}
              </span>
            ))}
          </div>
        </div>

        {/* Auto-Detection Toggle */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <div>
              <div className="text-xs sm:text-sm font-medium">Auto-Detect Motion</div>
              <div className="text-[10px] sm:text-xs text-muted-foreground">
                {detectedTransportMode ? `Detected: ${detectedTransportMode}` : 'Analyzes GPS speed'}
              </div>
            </div>
          </div>
          <Switch
            checked={isAutoDetectionEnabled}
            onCheckedChange={setAutoDetectionEnabled}
            data-testid="switch-auto-detection"
          />
        </div>

        {/* Transport Mode Selector - Touch-optimized buttons (min 44px height) */}
        <div className="space-y-2">
          <div className="text-xs sm:text-sm font-medium text-muted-foreground">
            Transport Mode {isAutoDetectionEnabled && <span className="text-[10px] text-muted-foreground">(manual override)</span>}
          </div>
          <div className="flex gap-2 justify-stretch">
            {transportModes.map((mode) => (
              <Button
                key={mode.id}
                size="default"
                variant={transportMode === mode.id ? 'default' : 'outline'}
                onClick={() => {
                  setTransportMode(mode.id);
                  // Manual selection temporarily shows override, but auto-detection continues in background
                }}
                className="flex-1 min-h-[44px] text-sm sm:text-base touch-none"
                data-testid={`button-transport-${mode.id}`}
              >
                <span className="mr-1 text-lg">{mode.icon}</span>
                {mode.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Category Buttons - Responsive grid (2 cols mobile, 3 cols tablet+) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {categories.map((cat) => (
            <Button
              key={cat.id}
              size="default"
              variant={selectedCategory === cat.id ? 'default' : 'outline'}
              onClick={() => {
                setSearchQuery(''); // Clear custom search
                if (selectedCategory === cat.id) {
                  // Toggle: If clicking selected category, clear results and deselect
                  setSelectedCategory(null);
                  setHasSearched(false);
                } else {
                  // Select new category and fetch results
                  setSelectedCategory(cat.id);
                  setHasSearched(true);
                }
              }}
              className="min-h-[52px] sm:min-h-[56px] text-xs sm:text-sm touch-none flex flex-col items-center justify-center gap-1 px-2 py-2"
              data-testid={`button-category-${cat.id}`}
            >
              <cat.icon className="h-5 w-5 sm:h-6 sm:w-6 flex-shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium leading-tight whitespace-nowrap">
                {cat.shortLabel || cat.label}
              </span>
            </Button>
          ))}
        </div>

        {/* Search Bar - Touch-optimized with debounced auto-search */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              placeholder="Search for places..."
              value={searchQuery}
              onChange={(e) => {
                const newValue = e.target.value;
                setSearchQuery(newValue);
                
                // Clear previous timeout
                if (debounceTimeoutRef.current) {
                  clearTimeout(debounceTimeoutRef.current);
                }
                
                // Debounced auto-search after 500ms of typing inactivity
                if (newValue.trim().length >= 3) {
                  debounceTimeoutRef.current = setTimeout(() => {
                    setSelectedCategory(null); // Clear category selection
                    setHasSearched(true); // Enable query to auto-fetch
                  }, 500);
                } else if (!newValue.trim()) {
                  setHasSearched(false); // Disable when cleared
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  // Clear debounce and search immediately
                  if (debounceTimeoutRef.current) {
                    clearTimeout(debounceTimeoutRef.current);
                  }
                  setSelectedCategory(null); // Clear category selection
                  setHasSearched(true); // Enable query to auto-fetch
                }
              }}
              className="text-sm sm:text-base min-h-[44px] pr-10"
              data-testid="input-place-search"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setHasSearched(false);
                  if (debounceTimeoutRef.current) {
                    clearTimeout(debounceTimeoutRef.current);
                  }
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                data-testid="button-clear-search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button 
            size="icon" 
            variant="outline" 
            onClick={() => {
              if (searchQuery.trim()) {
                setSelectedCategory(null); // Clear category selection
                setHasSearched(true); // Enable query to auto-fetch
              }
            }}
            className="min-h-[44px] min-w-[44px]"
            data-testid="button-search"
          >
            <Search className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          {/* Refresh button - only shows when there are results */}
          {hasSearched && (selectedCategory || searchQuery) && (
            <Button 
              size="icon" 
              variant="outline" 
              onClick={() => refetch()}
              className="min-h-[44px] min-w-[44px]"
              data-testid="button-refresh"
              title="Refresh results"
            >
              <RefreshCw className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          )}
        </div>

        {/* Places List - Touch-optimized */}
        <div className="space-y-2 max-h-[400px] sm:max-h-[500px] overflow-y-auto">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : !hasSearched || (!selectedCategory && !searchQuery) ? (
            <div className="text-center py-6 px-4 bg-muted/30 rounded-lg border-2 border-dashed">
              <MapPinned className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-60" />
              <h3 className="text-sm sm:text-base font-semibold text-foreground mb-2">How to Find Nearby Places</h3>
              <div className="text-xs sm:text-sm text-muted-foreground space-y-2 text-left max-w-md mx-auto">
                <p><strong>1. Quick Buttons:</strong> Tap a category (Food, Cafes, Gas, etc.) to find nearby places instantly</p>
                <p><strong>2. Adjust Radius:</strong> Slide to expand or shrink search area - results update automatically</p>
                <p><strong>3. Transport Mode:</strong> Choose Walk, Bike, or Drive to see accurate route distances</p>
                <p><strong>4. Custom Search:</strong> Type anything in the search box and press Enter</p>
                <p className="pt-2 text-center text-muted-foreground/80">
                  <RefreshCw className="h-3 w-3 inline mr-1" />
                  Tap refresh button to update results with your latest location
                </p>
              </div>
            </div>
          ) : !places || places.places.length === 0 ? (
            <div className="text-center py-8">
              <Search className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-sm sm:text-base text-muted-foreground mb-1">No places found nearby</p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Try adjusting your search radius or search for something else
              </p>
            </div>
          ) : (
            places.places.map((place: any, index: number) => (
              <div
                key={place.id || index}
                className="flex items-start gap-3 p-3 sm:p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors active:scale-98"
                data-testid={`place-${index}`}
              >
                <MapPin className="h-5 w-5 mt-0.5 flex-shrink-0 text-primary" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm sm:text-base truncate">{place.name}</p>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">{place.address}</p>
                  <p className="text-xs sm:text-sm text-primary font-medium mt-1">{convertDistance(place.distanceText, distanceUnit)} away</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => navigateToPlace(place)}
                  className="min-h-[44px] min-w-[44px] touch-none"
                  data-testid={`button-navigate-place-${index}`}
                >
                  <Navigation className="h-5 w-5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ShareETAButton Component
function ShareETAButton({ sessionId }: { sessionId: number | null }) {
  const { currentUserLocation } = useLocationSharing();
  const { toast } = useToast();
  const [isSharing, setIsSharing] = useState(false);

  const shareETA = useMutation({
    mutationFn: async () => {
      if (!sessionId || !currentUserLocation) {
        throw new Error('Location not available');
      }

      // Use current meeting point or current location as destination
      return apiRequest('POST', '/api/location/alerts/share-eta', {
        sessionId,
        targetLatitude: currentUserLocation.coords.latitude,
        targetLongitude: currentUserLocation.coords.longitude,
        targetName: 'Current Location'
      });
    },
    onSuccess: (response: any) => {
      toast({
        title: 'ETA Shared!',
        description: `Estimated arrival in ${response.etaMinutes} minutes (${response.distanceKm} km)`,
        duration: 5000
      });
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Share ETA',
        description: error.message
      });
    }
  });

  return (
    <Button
      variant="outline"
      size="sm"
      className="w-full justify-start text-xs"
      onClick={() => shareETA.mutate()}
      disabled={!sessionId || !currentUserLocation || shareETA.isPending}
      data-testid="button-share-eta"
    >
      {shareETA.isPending ? (
        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
      ) : (
        <Share2 className="h-3.5 w-3.5 mr-2" />
      )}
      Share ETA
    </Button>
  );
}

// ImHereButton Component
function ImHereButton({ sessionId }: { sessionId: number | null }) {
  const { toast } = useToast();

  const sendAlert = useMutation({
    mutationFn: async () => {
      if (!sessionId) throw new Error('No session');
      return apiRequest('POST', '/api/location/alerts/im-here', { sessionId });
    },
    onSuccess: () => {
      toast({
        title: 'Alert Sent!',
        description: 'Participants have been notified of your arrival',
        duration: 5000
      });
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Send Alert',
        description: error.message
      });
    }
  });

  return (
    <Button
      variant="outline"
      size="sm"
      className="w-full justify-start text-xs"
      onClick={() => sendAlert.mutate()}
      disabled={!sessionId || sendAlert.isPending}
      data-testid="button-im-here"
    >
      {sendAlert.isPending ? (
        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
      ) : (
        <Bell className="h-3.5 w-3.5 mr-2" />
      )}
      Send "I'm Here" Alert
    </Button>
  );
}

// SOSButton Component
function SOSButton({ sessionId }: { sessionId: number | null }) {
  const { toast } = useToast();
  const [showConfirm, setShowConfirm] = useState(false);

  const sendSOS = useMutation({
    mutationFn: async () => {
      if (!sessionId) throw new Error('No session');
      return apiRequest('POST', '/api/location/alerts/sos', { sessionId });
    },
    onSuccess: () => {
      toast({
        title: '🚨 Emergency Alert Sent',
        description: 'All participants have been notified',
        duration: 10000
      });
      setShowConfirm(false);
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Send SOS',
        description: error.message
      });
    }
  });

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        className="w-full justify-start text-xs"
        onClick={() => setShowConfirm(true)}
        disabled={!sessionId}
        data-testid="button-sos"
      >
        <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Send Emergency Alert?</AlertDialogTitle>
              <AlertDialogDescription>
                This will send an urgent SOS alert to all participants with your current location.
                Only use this in case of emergency.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => sendSOS.mutate()}
                className="bg-destructive text-destructive-foreground"
              >
                Send SOS Alert
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <AlertCircle className="h-3.5 w-3.5 mr-2" />
        Emergency SOS
      </Button>
    </>
  );
}

// LocationHistoryButton Component
function LocationHistoryButton({ sessionId }: { sessionId: number | null }) {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-full justify-start text-xs"
        onClick={() => setShowHistory(!showHistory)}
        disabled={!sessionId}
        data-testid="button-location-history"
      >
        <History className="h-3.5 w-3.5 mr-2" />
        {showHistory ? 'Hide' : 'Show'} Location History
      </Button>
      {showHistory && sessionId && <LocationHistoryPanel sessionId={sessionId} />}
    </>
  );
}

// GeofencingPanel Component - Create and manage geofences
function GeofencingPanel({ sessionId }: { sessionId: number | null }) {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newGeofenceName, setNewGeofenceName] = useState('');
  const [newGeofenceRadius, setNewGeofenceRadius] = useState(100);

  const { data: geofences, isLoading, refetch } = useQuery({
    queryKey: ['/api/location/geofences', sessionId],
    enabled: !!sessionId,
    refetchInterval: 30000
  });

  const createGeofence = useMutation({
    mutationFn: async (coords: { lat: number; lng: number }) => {
      if (!sessionId || !newGeofenceName) {
        throw new Error('Missing required data');
      }
      return apiRequest('POST', '/api/location/geofences', {
        sessionId,
        name: newGeofenceName,
        latitude: coords.lat,
        longitude: coords.lng,
        radiusMeters: newGeofenceRadius
      });
    },
    onSuccess: () => {
      toast({
        title: 'Geofence Created',
        description: `${newGeofenceName} zone created successfully`,
        duration: 5000
      });
      setShowCreateDialog(false);
      setNewGeofenceName('');
      setNewGeofenceRadius(100);
      refetch();
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Create Geofence',
        description: error.message
      });
    }
  });

  const deleteGeofence = useMutation({
    mutationFn: async (geofenceId: number) => {
      return apiRequest('DELETE', `/api/location/geofences/${geofenceId}`);
    },
    onSuccess: () => {
      toast({
        title: 'Geofence Deleted',
        description: 'Zone removed successfully',
        duration: 3000
      });
      refetch();
    },
    onError: (error: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to Delete Geofence',
        description: error.message
      });
    }
  });

  const handleMapClick = () => {
    // This will be called when user clicks "Add on Map"
    // We'll use a global function to enable map click mode
    if ((window as any).enableGeofenceMode) {
      (window as any).enableGeofenceMode((coords: { lat: number; lng: number }) => {
        createGeofence.mutate(coords);
      });
      setShowCreateDialog(false);
    } else {
      toast({
        variant: 'destructive',
        title: 'Map Not Available',
        description: 'Please ensure map is loaded'
      });
    }
  };

  if (!sessionId) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MapPinned className="h-5 w-5" />
          Geofencing
        </CardTitle>
        <CardDescription>Set zones and get alerts</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setShowCreateDialog(true)}
          data-testid="button-create-geofence"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Geofence
        </Button>

        {/* Active Geofences List */}
        <div className="space-y-2">
          {isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : geofences?.geofences && geofences.geofences.length > 0 ? (
            geofences.geofences.map((geofence: any) => (
              <div
                key={geofence.id}
                className="flex items-center justify-between p-3 border rounded-lg"
                data-testid={`geofence-item-${geofence.id}`}
              >
                <div className="flex-1">
                  <p className="font-medium text-sm">{geofence.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Radius: {geofence.radiusMeters}m
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteGeofence.mutate(geofence.id)}
                  disabled={deleteGeofence.isPending}
                  data-testid={`button-delete-geofence-${geofence.id}`}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No geofences created yet
            </p>
          )}
        </div>

        {/* Create Geofence Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Geofence</DialogTitle>
              <DialogDescription>
                Set up a zone to monitor participant entry/exit
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="geofence-name">Zone Name</Label>
                <Input
                  id="geofence-name"
                  placeholder="e.g., Home, Office, Airport"
                  value={newGeofenceName}
                  onChange={(e) => setNewGeofenceName(e.target.value)}
                  data-testid="input-geofence-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="geofence-radius">Radius (meters)</Label>
                <Input
                  id="geofence-radius"
                  type="number"
                  min="50"
                  max="5000"
                  value={newGeofenceRadius}
                  onChange={(e) => setNewGeofenceRadius(parseInt(e.target.value))}
                  data-testid="input-geofence-radius"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleMapClick}
                disabled={!newGeofenceName || createGeofence.isPending}
                data-testid="button-add-geofence-on-map"
              >
                {createGeofence.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <MapPin className="h-4 w-4 mr-2" />
                    Click Map to Place
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

// LocationHistoryPanel Component - Shows location trails
function LocationHistoryPanel({ sessionId }: { sessionId: number }) {
  const { data: fixes, isLoading } = useQuery({
    queryKey: ['/api/location/sessions', sessionId, 'fixes'],
    refetchInterval: 30000
  });

  if (!fixes || !fixes.fixes) return null;

  const groupedByUser = fixes.fixes.reduce((acc: any, fix: any) => {
    if (!acc[fix.userId]) {
      acc[fix.userId] = [];
    }
    acc[fix.userId].push(fix);
    return acc;
  }, {});

  return (
    <Card className="mt-2">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Location History</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[300px] overflow-y-auto space-y-3">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          Object.entries(groupedByUser).map(([userId, userFixes]: [string, any]) => (
            <div key={userId} className="space-y-1">
              <p className="text-xs font-semibold">{userId}</p>
              <div className="space-y-1">
                {userFixes.slice(0, 5).map((fix: any, index: number) => (
                  <div key={fix.id} className="text-xs text-muted-foreground flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    {new Date(fix.timestamp).toLocaleTimeString()}
                    <span className="text-xs">
                      ({fix.latitude.toFixed(4)}, {fix.longitude.toFixed(4)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

// SmartFeaturesPanel Component - Meeting point, quick actions, etc.
function SmartFeaturesPanel({ sessionId }: { sessionId: number | null }) {
  const { currentUserLocation } = useLocationSharing();
  const { user } = useAuth();
  const { toast } = useToast();
  const [calculatingMeetingPoint, setCalculatingMeetingPoint] = useState(false);

  const { data: members } = useQuery<SessionMember[]>({
    queryKey: ['/api/location/sessions', sessionId, 'members'],
    enabled: !!sessionId,
    staleTime: 0, // Always treat as stale for fresh data
    refetchInterval: 30000,
    select: (data: any) => data.members || []
  });

  const findMeetingPoint = async () => {
    if (!members || members.length < 2) {
      toast({
        variant: 'destructive',
        title: 'Not Enough Participants',
        description: 'Need at least 2 people to find meeting point'
      });
      return;
    }

    const activeMembers = members.filter(m => m.latitude && m.longitude);
    if (activeMembers.length < 2) {
      toast({
        variant: 'destructive',
        title: 'Locations Not Available',
        description: 'Need locations from at least 2 participants'
      });
      return;
    }

    setCalculatingMeetingPoint(true);
    try {
      const participants = activeMembers.map(m => ({
        latitude: m.latitude,
        longitude: m.longitude
      }));

      const response = await apiRequest('POST', '/api/location/meeting-point', { participants }) as any;
      
      if (response.meetingPoint) {
        const mp = response.meetingPoint;
        toast({
          title: 'Meeting Point Found!',
          description: mp.address || `${mp.latitude.toFixed(6)}, ${mp.longitude.toFixed(6)}`,
          duration: 10000
        });

        // Show on map if function available
        if ((window as any).showRouteToCoordinates) {
          (window as any).showRouteToCoordinates(mp.latitude, mp.longitude, 'Meeting Point');
        }
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to calculate meeting point'
      });
    } finally {
      setCalculatingMeetingPoint(false);
    }
  };

  if (!sessionId) {
    return null;
  }

  const activeCount = members?.filter(m => m.latitude && m.longitude).length || 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Zap className="h-5 w-5" />
          Smart Features
        </CardTitle>
        <CardDescription>Quick actions and tools</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Meeting Point Finder */}
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={findMeetingPoint}
          disabled={calculatingMeetingPoint || activeCount < 2}
          data-testid="button-meeting-point"
        >
          <Target className="h-4 w-4 mr-2" />
          {calculatingMeetingPoint ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Calculating...
            </>
          ) : (
            `Find Meeting Point (${activeCount} people)`
          )}
        </Button>

        <Separator />

        {/* Quick Actions */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-muted-foreground">Quick Actions</Label>
          
          <ShareETAButton sessionId={sessionId} />
          <ImHereButton sessionId={sessionId} />
          <SOSButton sessionId={sessionId} />
          <LocationHistoryButton sessionId={sessionId} />
        </div>
      </CardContent>
    </Card>
  );
}

// Main Page Component
export default function LocationSharingPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { isSharing, sharingContext } = useLocationSharing();
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'miles'>(() => {
    const saved = localStorage.getItem('tripzi_distance_unit');
    return (saved === 'miles' || saved === 'km') ? saved : 'km';
  });
  const [transportMode, setTransportMode] = useState<'walking' | 'cycling' | 'driving'>('driving');
  const { toast } = useToast();

  // Save distance unit preference to localStorage
  useEffect(() => {
    localStorage.setItem('tripzi_distance_unit', distanceUnit);
  }, [distanceUnit]);

  // Distance conversion helper function
  const convertDistance = useCallback((distanceText: string, unit: 'km' | 'miles'): string => {
    if (!distanceText) return distanceText;
    
    // Parse distance text (e.g., "4.8km", "500m")
    const kmMatch = distanceText.match(/([\d.]+)\s*km/i);
    const mMatch = distanceText.match(/([\d.]+)\s*m(?!i)/i);
    
    if (unit === 'miles') {
      if (kmMatch) {
        const km = parseFloat(kmMatch[1]);
        const miles = km * 0.621371;
        return miles >= 0.1 ? `${miles.toFixed(1)}mi` : `${Math.round(miles * 5280)}ft`;
      }
      if (mMatch) {
        const meters = parseFloat(mMatch[1]);
        const feet = meters * 3.28084;
        return feet >= 528 ? `${(feet / 5280).toFixed(1)}mi` : `${Math.round(feet)}ft`;
      }
    } else {
      // Already in km/m format, return as is
      return distanceText;
    }
    
    return distanceText;
  }, []);

  // Handle session ID from URL (e.g., ?session=11&source=staleness_email) - for email wake-up links
  useEffect(() => {
    if (!isAuthenticated || !user || selectedSessionId !== null) return;

    const urlParams = new URLSearchParams(window.location.search);
    const sessionParam = urlParams.get('session');
    const sourceParam = urlParams.get('source');

    if (sessionParam) {
      const sessionId = parseInt(sessionParam, 10);
      if (!isNaN(sessionId)) {
        console.log('[LocationSharing] Auto-selecting session from URL:', sessionId);
        setSelectedSessionId(sessionId);
        
        // If user came from staleness email OR push notification (autoShare), auto-start sharing
        const autoShareParam = urlParams.get('autoShare');
        if (sourceParam === 'staleness_email' || autoShareParam === 'true') {
          console.log('[LocationSharing] User came from notification - will auto-start sharing');
          sessionStorage.setItem('auto_start_session', sessionId.toString());
        }
        
        // Clear params from URL (keep clean URL)
        urlParams.delete('session');
        urlParams.delete('source');
        urlParams.delete('urgency');
        urlParams.delete('autoShare');
        const newUrl = window.location.pathname + (urlParams.toString() ? `?${urlParams.toString()}` : '');
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, [isAuthenticated, user, selectedSessionId]);

  // Handle invitation token from URL (e.g., ?token=xxx)
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const urlParams = new URLSearchParams(window.location.search);
    const inviteToken = urlParams.get('token');

    if (inviteToken) {
      console.log('[LocationSharing] Processing invitation token:', inviteToken);

      // Accept the invitation
      apiRequest('POST', `/api/location/invitations/${inviteToken}/accept`, { userId: user.uid })
        .then((response: any) => {
          console.log('[LocationSharing] Invitation accepted:', response);
          
          toast({
            title: 'Invitation Accepted',
            description: `You've joined the location sharing session successfully!`
          });

          // Set the session as selected
          if (response.sessionId) {
            setSelectedSessionId(response.sessionId);
          }

          // Clear token from URL
          urlParams.delete('token');
          const newUrl = window.location.pathname + (urlParams.toString() ? `?${urlParams.toString()}` : '');
          window.history.replaceState({}, '', newUrl);

          // Refresh queries
          queryClient.invalidateQueries({ queryKey: ['/api/location/sessions'] });
        })
        .catch((error: any) => {
          console.error('[LocationSharing] Failed to accept invitation:', error);
          
          toast({
            variant: 'destructive',
            title: 'Invitation Error',
            description: error.message || 'Failed to accept invitation. It may have expired.'
          });

          // Clear token from URL even on error
          urlParams.delete('token');
          const newUrl = window.location.pathname + (urlParams.toString() ? `?${urlParams.toString()}` : '');
          window.history.replaceState({}, '', newUrl);
        });
    }
  }, [isAuthenticated, user, toast]);

  // Auto-accept pending invitations for user's email (recovery mechanism)
  useEffect(() => {
    if (!isAuthenticated || !user || !user.email) return;

    // Check for pending invitations matching user's email
    apiRequest('GET', '/api/location/sessions/pending-invitations')
      .then((response: any) => {
        const pendingInvites = response.invitations || [];
        
        if (pendingInvites.length > 0) {
          console.log(`[LocationSharing] Found ${pendingInvites.length} pending invitation(s) for ${user.email}`);
          
          // Accept all pending invitations for this user
          const acceptPromises = pendingInvites.map((invite: any) => 
            apiRequest('POST', `/api/location/invitations/${invite.inviteToken}/accept`, { userId: user.uid })
              .then((res: any) => {
                console.log(`[LocationSharing] Auto-accepted invitation for session ${res.session?.label}`);
                return res;
              })
              .catch((err: any) => {
                console.error('[LocationSharing] Failed to auto-accept invitation:', err);
                return null;
              })
          );

          Promise.all(acceptPromises).then((results) => {
            const accepted = results.filter(r => r !== null);
            if (accepted.length > 0) {
              toast({
                title: 'Invitations Accepted',
                description: `You've been added to ${accepted.length} location sharing session${accepted.length > 1 ? 's' : ''}!`
              });

              // Refresh sessions
              queryClient.invalidateQueries({ queryKey: ['/api/location/sessions'] });

              // Select the first accepted session
              if (accepted[0]?.session?.id) {
                setSelectedSessionId(accepted[0].session.id);
              }
            }
          });
        }
      })
      .catch((error: any) => {
        // Silently fail - this is a background check, don't bother user
        console.log('[LocationSharing] No pending invitations check:', error.message);
      });
  }, [isAuthenticated, user, toast]);

  // Redirect to auth if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/auth');
    }
  }, [isAuthenticated, authLoading, navigate]);

  // Sync selectedSessionId with active sharing context (only when no manual selection)
  useEffect(() => {
    if (isSharing && 
        sharingContext.contextType === 'session' && 
        sharingContext.sessionId &&
        selectedSessionId === null) {
      // Auto-select the session when sharing is active and no manual selection exists
      setSelectedSessionId(sharingContext.sessionId);
    }
  }, [isSharing, sharingContext.contextType, sharingContext.sessionId, selectedSessionId]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        <TripziHeader />
        <div className="max-w-7xl mx-auto p-4 space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
      <TripziHeader />
      <IOSPWAPrompt />
      
      <div className="max-w-7xl mx-auto p-3 sm:p-4 md:p-6 space-y-3 sm:space-y-4">
        {/* Page Header - Compact on mobile */}
        <div className="mb-4 sm:mb-6">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Location Sharing</h1>
            <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-xs" title="Free during beta testing. Premium features unlock at app store launch.">
              <Crown className="w-3 h-3 mr-1" /> Premium
            </Badge>
          </div>
          <p className="text-sm sm:text-base text-gray-600 mt-1 sm:mt-2">Share your live location with friends and family</p>
        </div>

        {/* Session Selector */}
        <SessionSelector 
          selectedSessionId={selectedSessionId}
          onSessionChange={setSelectedSessionId}
        />

        {/* Main Content Grid - Optimized spacing for mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Map Panel - Takes 2 columns on large screens */}
          <div className="lg:col-span-2">
            {selectedSessionId ? (
              <MapPanel 
                sessionId={selectedSessionId} 
                distanceUnit={distanceUnit}
                setDistanceUnit={setDistanceUnit}
                convertDistance={convertDistance}
                transportMode={transportMode}
              />
            ) : isSharing ? (
              <ActiveSharingMap />
            ) : (
              <CurrentLocationMap />
            )}
          </div>

          {/* Sidebar - Status, Participants, POI, Smart Features, Geofencing, Invitations, Trusted Contacts, Activity */}
          <div className="space-y-3 sm:space-y-4">
            <StatusPanel sessionId={selectedSessionId} />
            <ParticipantsPanel sessionId={selectedSessionId} />
            <NearbyPlacesPanel 
              sessionId={selectedSessionId}
              distanceUnit={distanceUnit}
              convertDistance={convertDistance}
              transportMode={transportMode}
              setTransportMode={setTransportMode}
            />
            <SmartFeaturesPanel sessionId={selectedSessionId} />
            <GeofencingPanel sessionId={selectedSessionId} />
            <InvitationPanel sessionId={selectedSessionId} />
            <TrustedContactsPanel sessionId={selectedSessionId} />
            <ActivityFeed sessionId={selectedSessionId} />
          </div>
        </div>
      </div>
    </div>
  );
}
