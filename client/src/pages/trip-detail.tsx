import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import SEOHead from "@/components/seo-head";
import ShareCards from "@/components/share-cards";
import { TripGuests } from "@/components/trip-guests";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Calendar,
  FileText,
  Mail,
  Users,
  Settings,
  ChevronRight,
  Image as ImageIcon,
  Link as LinkIcon,
  Paperclip,
  Plane,
  Hotel,
  MapPin,
  Car,
  Activity,
  MoreHorizontal,
  Lock,
  ArrowLeft,
  Share2,
  Check,
} from "lucide-react";
import { format } from "date-fns";

interface Trip {
  id: number;
  userId: string;
  name: string;
  description?: string;
  cityId?: number;
  cityName?: string;
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
  imageAuthor?: string;
  aiGenerated: boolean;
  destinations: string[];
  createdAt: string;
}

interface TripActivity {
  id: string;
  type: 'flight' | 'hotel' | 'restaurant' | 'activity' | 'transport';
  title: string;
  date: string;
  time?: string;
  location?: string;
  notes?: string;
}

export default function TripDetail() {
  const [, params] = useRoute("/trips/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const tripId = params?.id ? parseInt(params.id) : null;

  const [showActivityDialog, setShowActivityDialog] = useState(false);
  const [showDocumentDialog, setShowDocumentDialog] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [activityType, setActivityType] = useState<TripActivity['type']>('activity');
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [activityTime, setActivityTime] = useState("");
  const [activityLocation, setActivityLocation] = useState("");
  const [activityNotes, setActivityNotes] = useState("");

  const { data: trip, isLoading } = useQuery<Trip>({
    queryKey: [`/api/trips/${tripId}`],
    enabled: !!tripId,
  });

  const { data: bookings = [] } = useQuery<TripActivity[]>({
    queryKey: [`/api/trips/${tripId}/bookings`],
    enabled: !!tripId,
  });

  // Fetch city weather and info
  const { data: cityInfo } = useQuery<{
    currency: string;
    currencySymbol: string;
    temperature: number | null;
    weatherDescription: string;
    localTime: string;
    timezone: string;
  }>({
    queryKey: [`/api/cities/${trip?.cityId}/weather`],
    enabled: !!trip?.cityId,
    refetchInterval: 60000, // Refetch every minute for fresh weather
  });

  // Local time state that updates every second
  const [currentLocalTime, setCurrentLocalTime] = useState<string>("");

  useEffect(() => {
    if (!cityInfo?.timezone) return;

    const updateTime = () => {
      const now = new Date();
      const localTime = now.toLocaleString('en-US', {
        timeZone: cityInfo.timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
      setCurrentLocalTime(localTime);
    };

    updateTime(); // Initial update
    const interval = setInterval(updateTime, 1000); // Update every second

    return () => clearInterval(interval);
  }, [cityInfo?.timezone]);

  const addActivityMutation = useMutation({
    mutationFn: async (activity: any) => {
      return apiRequest("POST", `/api/trips/${tripId}/activities`, activity);
    },
    onSuccess: () => {
      toast({
        title: "Activity added!",
        description: "Your activity has been added to the itinerary.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/bookings`] });
      setShowActivityDialog(false);
      resetActivityForm();
    },
  });

  const resetActivityForm = () => {
    setActivityTitle("");
    setActivityDate("");
    setActivityTime("");
    setActivityLocation("");
    setActivityNotes("");
  };

  const copyShareUrl = () => {
    const shareUrl = `${window.location.origin}/share/${tripId}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setShareUrlCopied(true);
      toast({
        title: "Share link copied!",
        description: "Anyone with this link can view your trip.",
      });
      setTimeout(() => setShareUrlCopied(false), 2000);
    });
  };

  const handleAddActivity = () => {
    if (!activityTitle || !activityDate) {
      toast({
        title: "Missing information",
        description: "Please provide at least a title and date.",
        variant: "destructive",
      });
      return;
    }

    addActivityMutation.mutate({
      type: activityType,
      title: activityTitle,
      date: activityDate,
      time: activityTime,
      location: activityLocation,
      notes: activityNotes,
    });
  };

  const activityIcons = {
    flight: Plane,
    hotel: Hotel,
    restaurant: MapPin,
    activity: Activity,
    transport: Car,
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Loading trip...</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Trip not found</h2>
          <Button onClick={() => navigate("/trips")} variant="outline">
            Back to Trips
          </Button>
        </div>
      </div>
    );
  }

  const daysUntilTrip = trip.startDate 
    ? Math.ceil((new Date(trip.startDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <SEOHead />

      {/* Header with Background Image */}
      <div 
        className="relative h-72 bg-cover bg-center"
        style={{
          backgroundImage: trip.imageUrl ? `url(${trip.imageUrl})` : 'linear-gradient(135deg, #0ea5e9 0%, #22c55e 100%)',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        
        {/* Navigation */}
        <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/trips")}
            className="text-white hover:bg-white/20"
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={copyShareUrl}
              className="text-white hover:bg-white/20"
              data-testid="button-share-trip"
            >
              {shareUrlCopied ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              data-testid="button-search"
            >
              <Settings className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              data-testid="button-more"
            >
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Trip Info */}
        <div className="absolute bottom-6 left-6 text-white">
          <h1 className="text-3xl font-bold mb-2">{trip.name}</h1>
          <div className="flex items-center gap-4 text-sm mb-2">
            {trip.startDate && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>
                  {format(new Date(trip.startDate), "MMM d")}
                  {trip.endDate && ` → ${format(new Date(trip.endDate), "MMM d")}`}
                </span>
              </div>
            )}
            {daysUntilTrip !== null && daysUntilTrip > 0 && (
              <span className="opacity-90">Starts in {daysUntilTrip} days</span>
            )}
          </div>
          
          {/* City Info: Currency, Weather, Local Time */}
          {cityInfo && (
            <div className="flex items-center gap-4 text-sm opacity-90">
              {/* Currency */}
              <div className="flex items-center gap-1">
                <span className="font-semibold">{cityInfo.currencySymbol}</span>
                <span>{cityInfo.currency}</span>
              </div>
              
              {/* Weather */}
              {cityInfo.temperature !== null && (
                <div className="flex items-center gap-1">
                  <span>{cityInfo.temperature}°C</span>
                  <span>•</span>
                  <span>{cityInfo.weatherDescription}</span>
                </div>
              )}
              
              {/* Local Time */}
              {currentLocalTime && (
                <div className="flex items-center gap-1">
                  <span>🕐</span>
                  <span>{currentLocalTime}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Add Activity FAB */}
        <div className="absolute bottom-6 right-6">
          <Dialog open={showActivityDialog} onOpenChange={setShowActivityDialog}>
            <DialogTrigger asChild>
              <Button
                size="lg"
                className="rounded-full w-14 h-14 bg-sky-500 hover:bg-sky-600 shadow-lg"
                data-testid="button-add-activity"
              >
                <Plus className="h-6 w-6" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add Activity</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(activityIcons).map(([type, Icon]) => (
                    <button
                      key={type}
                      onClick={() => setActivityType(type as TripActivity['type'])}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        activityType === type
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950'
                          : 'border-gray-200 dark:border-gray-700 hover:border-sky-300'
                      }`}
                      data-testid={`button-activity-${type}`}
                    >
                      <Icon className={`h-5 w-5 mx-auto ${activityType === type ? 'text-sky-600' : 'text-gray-600'}`} />
                      <span className="text-xs mt-1 block capitalize">{type}</span>
                    </button>
                  ))}
                </div>

                <Input
                  placeholder="Activity title"
                  value={activityTitle}
                  onChange={(e) => setActivityTitle(e.target.value)}
                  data-testid="input-activity-title"
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    data-testid="input-activity-date"
                  />
                  <Input
                    type="time"
                    value={activityTime}
                    onChange={(e) => setActivityTime(e.target.value)}
                    data-testid="input-activity-time"
                  />
                </div>

                <Input
                  placeholder="Location (optional)"
                  value={activityLocation}
                  onChange={(e) => setActivityLocation(e.target.value)}
                  data-testid="input-activity-location"
                />

                <Textarea
                  placeholder="Notes (optional)"
                  value={activityNotes}
                  onChange={(e) => setActivityNotes(e.target.value)}
                  rows={3}
                  data-testid="textarea-activity-notes"
                />

                <Button
                  onClick={handleAddActivity}
                  className="w-full bg-sky-500 hover:bg-sky-600"
                  disabled={addActivityMutation.isPending}
                  data-testid="button-save-activity"
                >
                  {addActivityMutation.isPending ? "Adding..." : "Add Activity"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        {/* Itinerary Section */}
        <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-orange-500" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Itinerary</h2>
              </div>
              {trip.startDate && (
                <span className="text-sm text-gray-500">
                  {format(new Date(trip.startDate), "EEEE, MMM d")}
                </span>
              )}
            </div>
            
            {bookings.length === 0 ? (
              <button
                onClick={() => setShowActivityDialog(true)}
                className="w-full p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg hover:border-orange-400 transition-colors text-orange-500 hover:text-orange-600 text-sm"
                data-testid="button-start-itinerary"
              >
                <Plus className="h-5 w-5 mx-auto mb-1" />
                Start organizing your itinerary
              </button>
            ) : (
              <div className="space-y-2">
                {bookings.map((booking: any) => (
                  <div
                    key={booking.id}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-900 flex items-center justify-center">
                      {activityIcons[booking.type as keyof typeof activityIcons] && (
                        <>{activityIcons[booking.type as keyof typeof activityIcons]({ className: "h-5 w-5 text-sky-600" })}</>
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 dark:text-white">{booking.title}</h3>
                      <p className="text-sm text-gray-500">{booking.location}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  </div>
                ))}
              </div>
            )}

            {bookings.length > 0 && (
              <Button
                variant="ghost"
                className="w-full mt-4 text-orange-500 hover:text-orange-600 hover:bg-orange-50"
                data-testid="button-view-all-days"
              >
                View All Days
              </Button>
            )}
          </div>
        </Card>

        {/* Documents Section */}
        <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <FileText className="h-5 w-5 text-gray-600 dark:text-gray-400" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Documents</h2>
            </div>

            <div className="grid grid-cols-4 gap-3 mb-4">
              <button className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                <Mail className="h-6 w-6 mx-auto mb-1 text-gray-600" />
                <span className="text-xs text-gray-600">Email</span>
              </button>
              <button className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                <ImageIcon className="h-6 w-6 mx-auto mb-1 text-gray-600" />
                <span className="text-xs text-gray-600">Photo</span>
              </button>
              <button className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                <FileText className="h-6 w-6 mx-auto mb-1 text-gray-600" />
                <span className="text-xs text-gray-600">PDF</span>
              </button>
              <button className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                <LinkIcon className="h-6 w-6 mx-auto mb-1 text-gray-600" />
                <span className="text-xs text-gray-600">Link</span>
              </button>
            </div>

            {/* Share Cards */}
            <div className="mb-4">
              <ShareCards trip={trip} />
            </div>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
              Start adding documents to your trip. You can add photos, links, emails, notes and files (PDFs, text files, spreadsheets, etc).
            </p>

            <Button
              variant="ghost"
              className="w-full text-orange-500 hover:text-orange-600 hover:bg-orange-50"
              data-testid="button-add-document"
            >
              Add Document
            </Button>
          </div>
        </Card>

        {/* Automation Section */}
        <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <Mail className="h-5 w-5 text-gray-600 dark:text-gray-400" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Automation</h2>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              Forward all your reservations to <strong className="text-sky-600">trip@tripzi.app</strong> and let Tripzi organize everything for you.
            </p>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-orange-200 text-orange-600 hover:bg-orange-50"
                data-testid="button-manage-automation"
              >
                <Settings className="h-4 w-4 mr-2" />
                Manage
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-orange-200 text-orange-600 hover:bg-orange-50"
                data-testid="button-copy-email"
              >
                <Paperclip className="h-4 w-4 mr-2" />
                Copy Email
              </Button>
            </div>
          </div>
        </Card>

        {/* Trip Guests Section */}
        <TripGuests tripId={trip.id} />

        {/* Trip Expenses (Pro Feature) */}
        <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 opacity-75">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Lock className="h-5 w-5 text-gray-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Trip Expenses</h2>
              </div>
              <Badge className="bg-orange-500 text-white">PRO</Badge>
            </div>

            <p className="text-sm text-gray-500 mb-4">
              Track all trip expenses and split costs with your travel companions. Upgrade to Pro to unlock this feature.
            </p>

            <Button
              variant="outline"
              className="w-full"
              disabled
              data-testid="button-unlock-expenses"
            >
              Unlock with Pro
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
