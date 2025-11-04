import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Users, Plus, Trash2, Edit2, Mail, Shield, Eye, Edit3, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface JourneyGuest {
  id: number;
  journeyId: number;
  userId: string | null;
  email: string;
  permission: 'view_only' | 'can_edit' | 'admin';
  invitedBy: string;
  invitedAt: string;
  acceptedAt: string | null;
}

interface JourneyGuestsProps {
  journeyId: number;
}

const permissionLabels = {
  view_only: "View Only",
  can_edit: "Can Edit",
  admin: "Admin"
};

const permissionDescriptions = {
  view_only: "Can only view journey details and itinerary",
  can_edit: "Can view and edit journey activities and documents",
  admin: "Full access - can manage guests and journey settings"
};

export function JourneyGuests({ journeyId }: JourneyGuestsProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPermission, setGuestPermission] = useState<'view_only' | 'can_edit' | 'admin'>('view_only');
  const [selectedTripIds, setSelectedTripIds] = useState<number[]>([]);
  const [editingGuest, setEditingGuest] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch guests
  const { data: guests = [], isLoading } = useQuery<JourneyGuest[]>({
    queryKey: [`/api/journeys/${journeyId}/guests`],
  });

  // Fetch journey trips for selection
  const { data: journeyTrips = [], isLoading: tripsLoading } = useQuery<any[]>({
    queryKey: [`/api/trips/journey/${journeyId}`],
    enabled: isDialogOpen,
  });

  console.log('🔍 JourneyGuests Debug:');
  console.log('  - isDialogOpen:', isDialogOpen);
  console.log('  - journeyTripsLength:', journeyTrips.length);
  console.log('  - tripsLoading:', tripsLoading);
  console.log('  - selectedTripIdsLength:', selectedTripIds.length);
  console.log('  - journeyTrips:', journeyTrips);

  // Sort trips chronologically
  const sortedTrips = [...journeyTrips].sort((a, b) => {
    if (!a.startDate || !b.startDate) return 0;
    return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
  });

  // Initialize with all trips selected when dialog opens
  useEffect(() => {
    if (isDialogOpen && sortedTrips.length > 0 && selectedTripIds.length === 0) {
      setSelectedTripIds(sortedTrips.map(t => t.id));
    }
  }, [isDialogOpen, sortedTrips.length, selectedTripIds.length]);

  // Add guest mutation
  const addGuestMutation = useMutation({
    mutationFn: async () => {
      const result = await apiRequest("POST", `/api/journeys/${journeyId}/guests`, {
        email: guestEmail,
        permission: guestPermission,
        selectedTripIds: selectedTripIds
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/journeys/${journeyId}/guests`] });
      toast({
        title: "Guest invited",
        description: `${guestEmail} has been invited to this journey.`,
      });
      setGuestEmail("");
      setGuestPermission('view_only');
      setSelectedTripIds([]);
      setIsDialogOpen(false);
    },
    onError: (error: any) => {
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
      return await apiRequest("PATCH", `/api/journeys/${journeyId}/guests/${guestId}`, { permission });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/journeys/${journeyId}/guests`] });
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
      return await apiRequest("DELETE", `/api/journeys/${journeyId}/guests/${guestId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/journeys/${journeyId}/guests`] });
      toast({
        title: "Guest removed",
        description: "Guest has been removed from this journey.",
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

  return (
    <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-gray-600 dark:text-gray-400" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Journey Guests</h2>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                className="bg-sky-600 hover:bg-sky-700 text-white"
                data-testid="button-add-journey-guest"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Guest
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="dialog-add-journey-guest">
              <DialogHeader>
                <DialogTitle>Invite Guest</DialogTitle>
                <DialogDescription>
                  Invite someone to collaborate on this journey. They'll receive an email invitation.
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
                    data-testid="input-journey-guest-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guest-permission">Permission Level</Label>
                  <Select 
                    value={guestPermission} 
                    onValueChange={(value: 'view_only' | 'can_edit' | 'admin') => setGuestPermission(value)}
                  >
                    <SelectTrigger id="guest-permission" data-testid="select-journey-guest-permission">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="view_only" data-testid="option-journey-view-only">
                        <div>
                          <div className="font-medium">View Only</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.view_only}</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="can_edit" data-testid="option-journey-can-edit">
                        <div>
                          <div className="font-medium">Can Edit</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.can_edit}</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="admin" data-testid="option-journey-admin">
                        <div>
                          <div className="font-medium">Admin</div>
                          <div className="text-xs text-gray-500">{permissionDescriptions.admin}</div>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {sortedTrips.length > 0 && (
                  <div className="space-y-2">
                    <Label>Include Trips in Invitation</Label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 dark:border-slate-600 rounded-lg p-3">
                      {sortedTrips.map((trip) => (
                        <div key={trip.id} className="flex items-start gap-2">
                          <Checkbox
                            id={`trip-${trip.id}`}
                            checked={selectedTripIds.includes(trip.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedTripIds([...selectedTripIds, trip.id]);
                              } else {
                                setSelectedTripIds(selectedTripIds.filter(id => id !== trip.id));
                              }
                            }}
                            data-testid={`checkbox-trip-${trip.id}`}
                          />
                          <label
                            htmlFor={`trip-${trip.id}`}
                            className="flex items-center gap-2 text-sm flex-1 cursor-pointer"
                          >
                            <MapPin className="h-4 w-4 text-sky-600" />
                            <div>
                              <div className="font-medium text-gray-900 dark:text-white">{trip.name}</div>
                              {trip.startDate && (
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  {trip.startDate}{trip.endDate ? ` - ${trip.endDate}` : ''}
                                </div>
                              )}
                            </div>
                          </label>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {selectedTripIds.length} of {sortedTrips.length} trip{sortedTrips.length !== 1 ? 's' : ''} selected
                    </p>
                  </div>
                )}
                <Button
                  className="w-full bg-sky-600 hover:bg-sky-700"
                  onClick={handleAddGuest}
                  disabled={addGuestMutation.isPending || selectedTripIds.length === 0}
                  data-testid="button-confirm-add-journey-guest"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  {addGuestMutation.isPending ? "Sending Invite..." : "Send Invitation"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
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
              No guests invited yet. Add collaborators to share this journey.
            </p>
          </div>
        ) : (
          <div className="space-y-3" data-testid="list-journey-guests">
            {guests.map((guest) => (
              <div
                key={guest.id}
                className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700/50 rounded-lg"
                data-testid={`journey-guest-${guest.id}`}
              >
                <div className="flex items-center gap-3 flex-1">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-sky-100 dark:bg-sky-900 text-sky-600 dark:text-sky-400">
                      {guest.email?.charAt(0).toUpperCase() || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900 dark:text-white" data-testid={`text-journey-guest-email-${guest.id}`}>
                      {guest.email || 'Unknown'}
                    </div>
                    {editingGuest === guest.id ? (
                      <Select
                        value={guest.permission}
                        onValueChange={(value) => {
                          updatePermissionMutation.mutate({ guestId: guest.id, permission: value });
                        }}
                      >
                        <SelectTrigger className="h-7 text-xs w-32 mt-1" data-testid={`select-edit-journey-permission-${guest.id}`}>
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
                          data-testid={`text-journey-guest-permission-${guest.id}`}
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
                      data-testid={`button-cancel-edit-journey-${guest.id}`}
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingGuest(guest.id)}
                      data-testid={`button-edit-journey-permission-${guest.id}`}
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
                    data-testid={`button-remove-journey-guest-${guest.id}`}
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
