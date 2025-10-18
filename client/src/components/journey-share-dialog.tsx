import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Share2, Copy, Check, Users, UserPlus, Eye, Mail, Link as LinkIcon, MapPin, Plane, Hotel, Car, TrainFront, Camera, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface JourneyShareDialogProps {
  journeyId: number;
  journeyName: string;
}

interface TripSegment {
  id: number;
  cityName: string;
  startDate: string;
  endDate: string;
}

interface Booking {
  id: number;
  type: string;
  title: string;
  tripId: number | null;
}

export function JourneyShareDialog({ journeyId, journeyName }: JourneyShareDialogProps) {
  const [open, setOpen] = useState(false);
  const [shareType, setShareType] = useState<'collaborative_edit' | 'fork_copy' | 'view_only'>('collaborative_edit');
  const [shareMethod, setShareMethod] = useState<'link' | 'email'>('link');
  const [maxUses, setMaxUses] = useState<string>('');
  const [expiresInDays, setExpiresInDays] = useState<string>('');
  const [shareUrl, setShareUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [emails, setEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState('');
  const [selectedSegments, setSelectedSegments] = useState<number[]>([]);
  const [selectedBookings, setSelectedBookings] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(true);
  const { toast } = useToast();

  // Fetch journey details
  const { data: journeyData } = useQuery({
    queryKey: [`/api/journeys/${journeyId}`],
    enabled: open,
  });

  // Extract segments and bookings
  const segments: TripSegment[] = journeyData?.segments || [];
  const allBookings: Booking[] = journeyData?.segments?.flatMap((s: any) => s.bookings) || [];

  // Initialize selections when dialog opens
  useEffect(() => {
    if (open && segments.length > 0) {
      if (selectAll) {
        setSelectedSegments(segments.map(s => s.id));
        setSelectedBookings(allBookings.map(b => b.id));
      }
    }
  }, [open, segments.length, selectAll]);

  const createShareMutation = useMutation({
    mutationFn: async () => {
      const payload: any = { 
        shareType,
        selectedSegmentIds: selectAll ? undefined : selectedSegments,
        selectedBookingIds: selectAll ? undefined : selectedBookings,
      };
      
      if (maxUses && parseInt(maxUses) > 0) {
        payload.maxUses = parseInt(maxUses);
      }
      
      if (expiresInDays && parseInt(expiresInDays) > 0) {
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + parseInt(expiresInDays));
        payload.expiresAt = expiresAt.toISOString();
      }

      const response = await apiRequest(`/api/journeys/${journeyId}/share`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      return response;
    },
    onSuccess: (data) => {
      setShareUrl(data.shareUrl);
      toast({
        title: "Share link created!",
        description: "Your journey is ready to share",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create share link",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const sendEmailInvitationsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/journeys/${journeyId}/invite`, {
        method: 'POST',
        body: JSON.stringify({
          emails,
          shareType,
          selectedSegmentIds: selectAll ? undefined : selectedSegments,
          selectedBookingIds: selectAll ? undefined : selectedBookings,
          maxUses,
          expiresInDays: expiresInDays ? parseInt(expiresInDays) : undefined,
        }),
      });
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Invitations sent!",
        description: `${emails.length} email${emails.length > 1 ? 's' : ''} sent successfully`,
      });
      setOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send invitations",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const copyShareLink = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Share this link with others",
      });
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const addEmail = () => {
    const trimmed = emailInput.trim();
    if (trimmed && !emails.includes(trimmed)) {
      // Basic email validation
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        setEmails([...emails, trimmed]);
        setEmailInput('');
      } else {
        toast({
          title: "Invalid email",
          description: "Please enter a valid email address",
          variant: "destructive",
        });
      }
    }
  };

  const removeEmail = (email: string) => {
    setEmails(emails.filter(e => e !== email));
  };

  const toggleSegment = (segmentId: number) => {
    setSelectAll(false);
    setSelectedSegments(prev => 
      prev.includes(segmentId) 
        ? prev.filter(id => id !== segmentId)
        : [...prev, segmentId]
    );
  };

  const toggleBooking = (bookingId: number) => {
    setSelectAll(false);
    setSelectedBookings(prev => 
      prev.includes(bookingId) 
        ? prev.filter(id => id !== bookingId)
        : [...prev, bookingId]
    );
  };

  const getBookingIcon = (type: string) => {
    switch (type) {
      case 'flight': return <Plane className="h-4 w-4" />;
      case 'hotel': return <Hotel className="h-4 w-4" />;
      case 'car': return <Car className="h-4 w-4" />;
      case 'train': return <TrainFront className="h-4 w-4" />;
      case 'activity': return <Camera className="h-4 w-4" />;
      default: return null;
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      // Reset state when closing
      setShareUrl('');
      setCopied(false);
      setMaxUses('');
      setExpiresInDays('');
      setEmails([]);
      setEmailInput('');
      setSelectAll(true);
      setShareMethod('link');
    }
  };

  const handleShare = () => {
    if (shareMethod === 'email' && emails.length > 0) {
      sendEmailInvitationsMutation.mutate();
    } else {
      createShareMutation.mutate();
    }
  };

  const canShare = shareMethod === 'link' || (shareMethod === 'email' && emails.length > 0);
  const selectionCount = selectAll ? segments.length + allBookings.length : selectedSegments.length + selectedBookings.length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" data-testid="button-share-journey">
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Share</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share "{journeyName}"</DialogTitle>
          <DialogDescription>
            Choose what to share and how to share it
          </DialogDescription>
        </DialogHeader>

        {!shareUrl ? (
          <div className="space-y-6">
            {/* Share Type */}
            <div className="space-y-3">
              <Label>Share Type</Label>
              <RadioGroup value={shareType} onValueChange={(v) => setShareType(v as typeof shareType)}>
                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="collaborative_edit" id="collaborative" />
                  <Label htmlFor="collaborative" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Users className="h-4 w-4" />
                      Collaborative Edit
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Join and edit together · Requires signup
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="fork_copy" id="fork" />
                  <Label htmlFor="fork" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <UserPlus className="h-4 w-4" />
                      Fork Copy
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Get personal copy to modify · Requires signup
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="view_only" id="view" />
                  <Label htmlFor="view" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Eye className="h-4 w-4" />
                      View Only
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      View-only access · No signup needed
                    </p>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <Separator />

            {/* Selection - What to Share */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>What to Share</Label>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="select-all"
                    checked={selectAll}
                    onCheckedChange={(checked) => {
                      setSelectAll(!!checked);
                      if (checked) {
                        setSelectedSegments(segments.map(s => s.id));
                        setSelectedBookings(allBookings.map(b => b.id));
                      }
                    }}
                  />
                  <Label htmlFor="select-all" className="text-sm cursor-pointer">
                    Select All ({selectionCount} items)
                  </Label>
                </div>
              </div>

              {!selectAll && (
                <div className="border rounded-lg p-4 space-y-4 max-h-[300px] overflow-y-auto">
                  {/* Cities/Segments */}
                  {segments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Cities ({selectedSegments.length}/{segments.length})</p>
                      {segments.map(segment => (
                        <div key={segment.id} className="flex items-center gap-2">
                          <Checkbox
                            id={`segment-${segment.id}`}
                            checked={selectedSegments.includes(segment.id)}
                            onCheckedChange={() => toggleSegment(segment.id)}
                          />
                          <Label htmlFor={`segment-${segment.id}`} className="flex-1 cursor-pointer flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{segment.cityName}</span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(segment.startDate).toLocaleDateString()}
                            </span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Bookings */}
                  {allBookings.length > 0 && segments.length > 0 && <Separator />}
                  {allBookings.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Bookings ({selectedBookings.length}/{allBookings.length})</p>
                      {allBookings.map(booking => (
                        <div key={booking.id} className="flex items-center gap-2">
                          <Checkbox
                            id={`booking-${booking.id}`}
                            checked={selectedBookings.includes(booking.id)}
                            onCheckedChange={() => toggleBooking(booking.id)}
                          />
                          <Label htmlFor={`booking-${booking.id}`} className="flex-1 cursor-pointer flex items-center gap-2">
                            {getBookingIcon(booking.type)}
                            <span className="text-sm">{booking.title}</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Separator />

            {/* Share Method - Link or Email */}
            {shareType !== 'view_only' && (
              <>
                <Tabs value={shareMethod} onValueChange={(v) => setShareMethod(v as typeof shareMethod)}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="link">
                      <LinkIcon className="h-4 w-4 mr-2" />
                      Share Link
                    </TabsTrigger>
                    <TabsTrigger value="email">
                      <Mail className="h-4 w-4 mr-2" />
                      Email Invites
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="email" className="space-y-3 mt-4">
                    <div className="space-y-2">
                      <Label>Email Addresses</Label>
                      <div className="flex gap-2">
                        <Input
                          type="email"
                          placeholder="email@example.com"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addEmail();
                            }
                          }}
                        />
                        <Button onClick={addEmail} variant="outline">Add</Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Recipients will receive a beautiful Tripzi invitation email
                      </p>
                    </div>

                    {emails.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {emails.map(email => (
                          <Badge key={email} variant="secondary" className="gap-2">
                            {email}
                            <X
                              className="h-3 w-3 cursor-pointer hover:text-destructive"
                              onClick={() => removeEmail(email)}
                            />
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
                <Separator />
              </>
            )}

            {/* Optional Settings */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maxUses">Max Uses (optional)</Label>
                  <Input
                    id="maxUses"
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expires">Expires (days, optional)</Label>
                  <Input
                    id="expires"
                    type="number"
                    min="1"
                    placeholder="Never"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Button
              onClick={handleShare}
              disabled={!canShare || createShareMutation.isPending || sendEmailInvitationsMutation.isPending}
              className="w-full"
              data-testid="button-create-share"
            >
              {sendEmailInvitationsMutation.isPending 
                ? "Sending..." 
                : createShareMutation.isPending 
                ? "Creating..." 
                : shareMethod === 'email' 
                ? `Send ${emails.length} Invitation${emails.length !== 1 ? 's' : ''}`
                : "Create Share Link"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <Label className="text-xs text-muted-foreground">Share Link</Label>
              <div className="flex items-center gap-2 mt-2">
                <Input
                  value={shareUrl}
                  readOnly
                  className="font-mono text-sm"
                  data-testid="input-share-url"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={copyShareLink}
                  data-testid="button-copy-share-link"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-medium">
                {shareType === 'collaborative_edit' ? 'Collaborative Edit' : shareType === 'fork_copy' ? 'Fork Copy' : 'View Only'}
              </p>
              <p className="text-muted-foreground">{selectionCount} items shared</p>
              {maxUses && <p className="text-muted-foreground">Max uses: {maxUses}</p>}
              {expiresInDays && <p className="text-muted-foreground">Expires in: {expiresInDays} days</p>}
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => handleOpenChange(false)}
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
