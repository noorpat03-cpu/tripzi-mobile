import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Users, Plus, Trash2, Edit2, Mail, Shield, Eye, Edit3, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface TripGuest {
  id: number;
  tripId: number;
  userId: string | null;
  email: string;
  permission: 'view_only' | 'can_edit' | 'admin';
  invitedBy: string;
  invitedAt: string;
  acceptedAt: string | null;
}

interface TripGuestsProps {
  tripId: number;
  tripName?: string;
  tripData?: any; // Trip metadata from parent
  bookings?: any[]; // Bookings array from parent
}

const permissionLabels = {
  view_only: "View Only",
  can_edit: "Can Edit",
  admin: "Admin"
};

const permissionDescriptions = {
  view_only: "Can only view trip details and itinerary",
  can_edit: "Can view and edit trip activities and documents",
  admin: "Full access - can manage guests and trip settings"
};

export function TripGuests({ tripId, tripName, tripData, bookings = [] }: TripGuestsProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPermission, setGuestPermission] = useState<'view_only' | 'can_edit' | 'admin'>('view_only');
  const [editingGuest, setEditingGuest] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch guests
  const { data: guests = [], isLoading } = useQuery<TripGuest[]>({
    queryKey: [`/api/trips/${tripId}/guests`],
  });

  // Add guest mutation
  const addGuestMutation = useMutation({
    mutationFn: async () => {
      console.log('[AddGuest] Starting mutation for:', guestEmail);
      try {
        const result = await apiRequest("POST", `/api/trips/${tripId}/guests`, {
          email: guestEmail,
          permission: guestPermission
        });
        console.log('[AddGuest] Success:', result);
        return result;
      } catch (error) {
        console.error('[AddGuest] Error caught in mutationFn:', error);
        throw error;
      }
    },
    onSuccess: () => {
      console.log('[AddGuest] onSuccess called');
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/guests`] });
      toast({
        title: "Guest invited",
        description: `${guestEmail} has been invited to this trip.`,
      });
      setGuestEmail("");
      setGuestPermission('view_only');
      setIsDialogOpen(false);
    },
    onError: (error: any) => {
      console.error('[AddGuest] onError called with:', error);
      const errorMessage = error?.message || "Failed to invite guest. Please try again.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  // Update guest permission mutation
  const updatePermissionMutation = useMutation({
    mutationFn: async ({ guestId, permission }: { guestId: number; permission: string }) => {
      return await apiRequest("PATCH", `/api/trips/${tripId}/guests/${guestId}`, { permission });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/guests`] });
      toast({
        title: "Permission updated",
        description: "Guest permissions have been updated.",
      });
      setEditingGuest(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update permissions. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Remove guest mutation
  const removeGuestMutation = useMutation({
    mutationFn: async (guestId: number) => {
      return await apiRequest("DELETE", `/api/trips/${tripId}/guests/${guestId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/guests`] });
      toast({
        title: "Guest removed",
        description: "Guest has been removed from this trip.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove guest. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAddGuest = () => {
    if (!guestEmail) {
      toast({
        title: "Email required",
        description: "Please enter a guest email address.",
        variant: "destructive",
      });
      return;
    }
    addGuestMutation.mutate();
  };

  // Format trip data for text message sharing
  const formatTripForSharing = () => {
    if (!tripData) return '';
    
    const trip = tripData;
    const now = new Date();
    
    let text = `✈️ ${trip.name?.toUpperCase() || 'TRIP'}\n\n`;
    
    // Add dates if available
    if (trip.startDate) {
      const startDate = parseISO(trip.startDate);
      text += `📅 ${format(startDate, 'MMM d, yyyy')}`;
      if (trip.endDate) {
        const endDate = parseISO(trip.endDate);
        text += ` - ${format(endDate, 'MMM d, yyyy')}`;
      }
      text += `\n`;
    }
    
    if (trip.cityName) {
      text += `🌍 ${trip.cityName}\n`;
    }
    
    text += `\n`;
    
    // Helper function to check if a booking is in the past
    const isPast = (dateString: string) => {
      if (!dateString) return false;
      const bookingDate = parseISO(dateString);
      return bookingDate < now;
    };
    
    // Sort bookings chronologically
    const sortedBookings = [...bookings].sort((a: any, b: any) => {
      const dateA = a.startDate || a.checkInDate || a.activityDate || a.pickupDate || a.departureDate || '';
      const dateB = b.startDate || b.checkInDate || b.activityDate || b.pickupDate || b.departureDate || '';
      return dateA.localeCompare(dateB);
    });
    
    // Format each booking
    sortedBookings.forEach((booking: any) => {
      const details = booking.details || {};
      
      if (booking.type === 'flight') {
        const departureAirport = details.departure?.airport || '';
        const arrivalAirport = details.arrival?.airport || '';
        const connections = details.connections || [];
        const stopoverInfo = connections.length > 0 
          ? `(${connections.length} stop${connections.length > 1 ? 's' : ''})`
          : '(Direct)';
        const timeLabel = isPast(booking.startDate) ? ' - Past' : ' - Upcoming';
        
        text += `✈️ Flight ${stopoverInfo}${timeLabel}\n`;
        if (departureAirport && arrivalAirport) {
          text += `${departureAirport} → ${arrivalAirport}\n`;
        }
        text += `${booking.title}\n`;
        if (booking.startDate) {
          const flightDate = parseISO(booking.startDate);
          text += `${format(flightDate, 'EEE, MMM d, yyyy')}\n`;
        }
        const depTime = booking.startTime || details.departure?.time || '';
        const arrTime = details.arrival?.time || booking.endTime || '';
        if (depTime) text += `Depart: ${depTime}`;
        if (arrTime) text += ` → Arrive: ${arrTime}`;
        if (depTime || arrTime) text += `\n`;
        text += `\n`;
      }
      else if (booking.type === 'hotel') {
        const hotelTimeLabel = isPast(booking.checkOutDate || booking.checkInDate) ? ' - Past' : ' - Upcoming';
        text += `🏨 Hotel${hotelTimeLabel}\n`;
        text += `${booking.title}\n`;
        if (booking.checkInDate) {
          const checkIn = parseISO(booking.checkInDate);
          text += `${format(checkIn, 'EEE, MMM d')}`;
          if (booking.checkOutDate) {
            const checkOut = parseISO(booking.checkOutDate);
            text += ` - ${format(checkOut, 'MMM d, yyyy')}`;
          }
          text += `\n`;
        }
        text += `\n`;
      }
      else if (booking.type === 'activity') {
        const activityTimeLabel = isPast(booking.activityDate) ? ' - Past' : ' - Upcoming';
        text += `🎭 Activity${activityTimeLabel}\n`;
        text += `${booking.title}\n`;
        if (booking.activityDate) {
          const actDate = parseISO(booking.activityDate);
          text += `${format(actDate, 'EEE, MMM d, yyyy')}`;
          if (booking.startTime) text += ` at ${booking.startTime}`;
          text += `\n`;
        }
        text += `\n`;
      }
      else if (booking.type === 'car') {
        const carTimeLabel = isPast(booking.dropoffDate || booking.pickupDate) ? ' - Past' : ' - Upcoming';
        text += `🚗 Car Rental${carTimeLabel}\n`;
        text += `${booking.title}\n`;
        if (booking.pickupDate) {
          const pickupDate = parseISO(booking.pickupDate);
          text += `${format(pickupDate, 'EEE, MMM d')}`;
          if (booking.dropoffDate) {
            const dropoffDate = parseISO(booking.dropoffDate);
            text += ` - ${format(dropoffDate, 'MMM d, yyyy')}`;
          }
          text += `\n`;
        }
        text += `\n`;
      }
      else if (booking.type === 'train') {
        const trainDep = details.departure?.time || booking.startTime || '';
        const trainArr = details.arrival?.time || '';
        const trainTimeLabel = isPast(booking.departureDate) ? ' - Past' : ' - Upcoming';
        
        text += `🚂 Train${trainTimeLabel}\n`;
        text += `${booking.title}\n`;
        if (booking.departureDate) {
          const trainDate = parseISO(booking.departureDate);
          text += `${format(trainDate, 'EEE, MMM d, yyyy')}\n`;
        }
        if (trainDep) text += `Depart: ${trainDep}`;
        if (trainArr) text += ` → Arrive: ${trainArr}`;
        if (trainDep || trainArr) text += `\n`;
        text += `\n`;
      }
    });
    
    // Footer
    text += `\nShared from Tripzi\n`;
    text += `${window.location.origin}\n`;
    
    return text;
  };

  // Handle native share (for text message, WhatsApp, etc.)
  const handleNativeShare = async () => {
    if (!navigator.share) {
      toast({
        title: "Share not supported",
        description: "Your browser doesn't support native sharing",
        variant: "destructive",
      });
      return;
    }

    try {
      const shareText = formatTripForSharing();
      
      await navigator.share({
        title: tripName || tripData?.name || 'My Trip',
        text: shareText,
      });
      
      toast({
        title: "Shared successfully!",
        description: "Your trip has been shared",
      });
    } catch (error: any) {
      // User cancelled or error occurred
      if (error.name !== 'AbortError') {
        console.error('Native share error:', error);
        toast({
          title: "Share failed",
          description: "Please try again",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-gray-600 dark:text-gray-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Trip Guests</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleNativeShare}
              data-testid="button-share-trip"
              className="border-sky-300 text-sky-600 hover:bg-sky-50 dark:border-sky-700 dark:text-sky-400 dark:hover:bg-sky-900/20"
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Share Trip
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  size="sm"
                  className="bg-sky-600 hover:bg-sky-700 text-white"
                  data-testid="button-add-guest"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Guest
                </Button>
              </DialogTrigger>
            <DialogContent data-testid="dialog-add-guest">
              <DialogHeader>
                <DialogTitle>Invite Guest</DialogTitle>
                <DialogDescription>
                  Invite someone to collaborate on this trip. They'll receive an email invitation.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="guest-email">Email Address</Label>
                  <Input
                    id="guest-email"
                    type="email"
                    placeholder="guest@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    data-testid="input-guest-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guest-permission">Permission Level</Label>
                  <Select 
                    value={guestPermission} 
                    onValueChange={(value: 'view_only' | 'can_edit' | 'admin') => setGuestPermission(value)}
                  >
                    <SelectTrigger id="guest-permission" data-testid="select-guest-permission">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="view_only" data-testid="option-view-only">
                        <div>
                          <div className="font-medium">View Only</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.view_only}</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="can_edit" data-testid="option-can-edit">
                        <div>
                          <div className="font-medium">Can Edit</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.can_edit}</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="admin" data-testid="option-admin">
                        <div>
                          <div className="font-medium">Admin</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.admin}</div>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full bg-sky-600 hover:bg-sky-700"
                  onClick={handleAddGuest}
                  disabled={addGuestMutation.isPending}
                  data-testid="button-confirm-add-guest"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  {addGuestMutation.isPending ? "Sending Invite..." : "Send Invitation"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-3 p-3 bg-gray-100 dark:bg-slate-700 rounded-lg">
                <div className="h-4 w-4 bg-gray-300 dark:bg-slate-600 rounded" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-300 dark:bg-slate-600 rounded w-1/3" />
                  <div className="h-3 bg-gray-300 dark:bg-slate-600 rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : guests.length === 0 ? (
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              No guests invited yet. Add collaborators to share this trip.
            </p>
          </div>
        ) : (
          <div className="space-y-3" data-testid="list-guests">
            {guests.map((guest) => (
              <div
                key={guest.id}
                className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700/50 rounded-lg"
                data-testid={`guest-${guest.id}`}
              >
                <div className="flex items-center gap-3 flex-1">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-sky-100 dark:bg-sky-900 text-sky-600 dark:text-sky-400">
                      {guest.email?.charAt(0).toUpperCase() || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900 dark:text-white" data-testid={`text-guest-email-${guest.id}`}>
                      {guest.email || 'Unknown'}
                    </div>
                    {editingGuest === guest.id ? (
                      <Select
                        value={guest.permission}
                        onValueChange={(value) => {
                          updatePermissionMutation.mutate({ guestId: guest.id, permission: value });
                        }}
                      >
                        <SelectTrigger className="h-7 text-xs w-32 mt-1" data-testid={`select-edit-permission-${guest.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="view_only">View Only</SelectItem>
                          <SelectItem value="can_edit">Can Edit</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="mt-1">
                        <Badge 
                          variant={
                            guest.permission === 'admin' ? 'default' : 
                            guest.permission === 'can_edit' ? 'secondary' : 
                            'outline'
                          }
                          className={
                            guest.permission === 'admin' ? 'bg-emerald-500 hover:bg-emerald-600 text-white' : 
                            guest.permission === 'can_edit' ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' : 
                            'text-gray-600 dark:text-gray-400'
                          }
                          data-testid={`text-guest-permission-${guest.id}`}
                        >
                          {guest.permission === 'admin' && <Shield className="h-3 w-3 mr-1" />}
                          {guest.permission === 'can_edit' && <Edit3 className="h-3 w-3 mr-1" />}
                          {guest.permission === 'view_only' && <Eye className="h-3 w-3 mr-1" />}
                          {permissionLabels[guest.permission]}
                        </Badge>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {editingGuest === guest.id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingGuest(null)}
                      data-testid={`button-cancel-edit-${guest.id}`}
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingGuest(guest.id)}
                      data-testid={`button-edit-permission-${guest.id}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => removeGuestMutation.mutate(guest.id)}
                    disabled={removeGuestMutation.isPending}
                    data-testid={`button-remove-guest-${guest.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
