import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation } from "wouter";
import { Calendar, MapPin, Plus, Upload, FileText, Plane, Hotel, Car, TrainFront, Camera, Share2, Download, Link as LinkIcon, Lock, User, Trash2, Search, GitMerge } from "lucide-react";
import type { TravelBooking } from "@shared/schema";
import { TripziHeader } from "@/components/tripzi-header";
import { JourneyParentCard } from "@/components/journey-parent-card";
import { FlightSearchDialog } from "@/components/flight-search-dialog";
import { MergeTripDialog } from "@/components/merge-trip-dialog";
import { EnhancedFlightCard } from "@/components/enhanced-flight-card";
import { EnhancedHotelCard } from "@/components/enhanced-hotel-card";
import { EnhancedActivityCard } from "@/components/enhanced-activity-card";
import { EnhancedTrainCard } from "@/components/enhanced-train-card";
import { EnhancedCarCard } from "@/components/enhanced-car-card";

// Wrapper component for orphaned bookings that only renders if booking exists
function OrphanedBookingWrapper({ 
  bookingId, 
  CardComponent, 
  onValidBooking 
}: { 
  bookingId: number; 
  CardComponent: any;
  onValidBooking: (exists: boolean) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string>("");

  const { data: booking, isLoading } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
    retry: false,
  });

  // Fetch all trips for assignment options
  const { data: trips = [] } = useQuery<any[]>({
    queryKey: ['/api/trips'],
  });

  // Use ref to track if we've already notified parent (prevents infinite loop)
  const hasNotified = useRef(false);

  // Reset notification tracking when booking ID changes
  useEffect(() => {
    hasNotified.current = false;
  }, [bookingId]);

  // Notify parent when we know if booking exists
  useEffect(() => {
    if (!isLoading && !hasNotified.current) {
      onValidBooking(!!booking);
      hasNotified.current = true;
    }
  }, [isLoading, booking]);

  // Mutation to assign booking to a trip
  const assignMutation = useMutation({
    mutationFn: async (tripId: number) => {
      return await apiRequest('PATCH', `/api/travel-bookings/${bookingId}/trip`, { tripId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowAssignDialog(false);
      setSelectedTripId("");
      toast({ title: "Booking assigned to trip successfully" });
    },
    onError: () => {
      toast({ 
        title: "Failed to assign booking", 
        description: "Please try again",
        variant: "destructive" 
      });
    },
  });

  // Don't render anything if booking doesn't exist or is loading
  if (isLoading || !booking) return null;

  // Sort trips by start date (upcoming first)
  const sortedTrips = [...trips].sort((a, b) => {
    if (!a.startDate) return 1;
    if (!b.startDate) return -1;
    return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
  });

  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg border border-amber-200 dark:border-amber-700">
      <div className="p-3 border-b border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 bg-amber-500 rounded-full animate-pulse" />
          <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
            Unassigned Booking
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAssignDialog(true)}
          className="h-8 text-xs border-amber-300 hover:bg-amber-100 dark:border-amber-600 dark:hover:bg-amber-900/40"
          data-testid="button-assign-to-trip"
        >
          <GitMerge className="h-3 w-3 mr-1" />
          Assign to Trip
        </Button>
      </div>
      
      <div className="p-4">
        <CardComponent bookingId={bookingId} />
      </div>

      {/* Assignment Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign to Trip</DialogTitle>
            <DialogDescription>
              Select a trip to assign this booking to
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Label htmlFor="trip-select">Select Trip</Label>
            <Select value={selectedTripId} onValueChange={setSelectedTripId}>
              <SelectTrigger id="trip-select" className="mt-2">
                <SelectValue placeholder="Choose a trip..." />
              </SelectTrigger>
              <SelectContent>
                {sortedTrips.map((trip) => {
                  const tripName = trip.cityName || trip.name || 'Unnamed Trip';
                  const dateStr = trip.startDate 
                    ? ` (${new Date(trip.startDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}${trip.endDate ? ` - ${new Date(trip.endDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}` : ''})`
                    : '';
                  
                  return (
                    <SelectItem key={trip.id} value={trip.id.toString()}>
                      {tripName}{dateStr}
                    </SelectItem>
                  );
                })}
                {sortedTrips.length === 0 && (
                  <div className="p-4 text-sm text-muted-foreground text-center">
                    No trips available. Create a trip first.
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => assignMutation.mutate(parseInt(selectedTripId))}
              disabled={!selectedTripId || assignMutation.isPending}
            >
              {assignMutation.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// SEO optimization function
function updateSEOMetadata(isTripsPage: boolean) {
  const pageTitle = isTripsPage 
    ? "My Trips - Manage Your Travel Itineraries | Tripzi"
    : "Travel Itinerary Manager - Organize Your Bookings | Tripzi";
  
  const pageDescription = isTripsPage
    ? "Manage and organize all your travel trips in one place. View upcoming trips, past journeys, and import bookings from any travel service. Smart itinerary management powered by AI."
    : "Create and manage detailed travel itineraries. Import bookings from emails, organize flights, hotels, and activities. Your complete travel planning companion.";

  // Update page title
  document.title = pageTitle;
  
  // Update meta description
  let metaDescription = document.querySelector('meta[name="description"]');
  if (!metaDescription) {
    metaDescription = document.createElement('meta');
    metaDescription.setAttribute('name', 'description');
    document.head.appendChild(metaDescription);
  }
  metaDescription.setAttribute('content', pageDescription);
  
  // Update canonical URL
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', isTripsPage ? 'https://tripzi.app/trips' : 'https://tripzi.app/itinerary');
  
  // Update Open Graph tags
  let ogTitle = document.querySelector('meta[property="og:title"]');
  if (!ogTitle) {
    ogTitle = document.createElement('meta');
    ogTitle.setAttribute('property', 'og:title');
    document.head.appendChild(ogTitle);
  }
  ogTitle.setAttribute('content', pageTitle);
  
  let ogDescription = document.querySelector('meta[property="og:description"]');
  if (!ogDescription) {
    ogDescription = document.createElement('meta');
    ogDescription.setAttribute('property', 'og:description');
    document.head.appendChild(ogDescription);
  }
  ogDescription.setAttribute('content', pageDescription);
  
  let ogUrl = document.querySelector('meta[property="og:url"]');
  if (!ogUrl) {
    ogUrl = document.createElement('meta');
    ogUrl.setAttribute('property', 'og:url');
    document.head.appendChild(ogUrl);
  }
  ogUrl.setAttribute('content', isTripsPage ? 'https://tripzi.app/trips' : 'https://tripzi.app/itinerary');
  
  // Add structured data for better SEO
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": isTripsPage ? "Tripzi Trips Manager" : "Tripzi Itinerary Manager",
    "description": pageDescription,
    "url": isTripsPage ? "https://tripzi.app/trips" : "https://tripzi.app/itinerary",
    "applicationCategory": "TravelApplication",
    "operatingSystem": "Web",
    "featureList": [
      "Trip organization and management",
      "Booking import from emails",
      "Flight, hotel, and car rental tracking",
      "Timeline view of travel plans",
      "PDF export of itineraries",
      "Share trip details with others"
    ],
    "publisher": {
      "@type": "Organization",
      "name": "Tripzi",
      "url": "https://tripzi.app"
    }
  };
  
  // Update or create structured data script
  let structuredDataScript = document.querySelector('script[type="application/ld+json"]') as HTMLScriptElement;
  if (!structuredDataScript) {
    structuredDataScript = document.createElement('script');
    structuredDataScript.type = 'application/ld+json';
    document.head.appendChild(structuredDataScript);
  }
  structuredDataScript.textContent = JSON.stringify(structuredData);
}

// Simple booking form component
function AddBookingForm({ onSubmit, isLoading }: { onSubmit: (data: any) => void; isLoading: boolean }) {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    type: 'flight' as const,
    title: '',
    confirmationNumber: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    location: '',
    notes: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      userId: user?.uid || 'anonymous',
      status: 'confirmed',
      details: {}
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="type">Type</Label>
          <select
            id="type"
            value={formData.type}
            onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
            className="w-full p-2 border rounded-md"
          >
            <option value="flight">Flight</option>
            <option value="hotel">Hotel</option>
            <option value="car">Car Rental</option>
            <option value="train">Train</option>
            <option value="activity">Activity</option>
          </select>
        </div>
        <div>
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            placeholder="e.g. United Airlines Flight"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="confirmationNumber">Confirmation Number</Label>
          <Input
            id="confirmationNumber"
            value={formData.confirmationNumber}
            onChange={(e) => setFormData(prev => ({ ...prev, confirmationNumber: e.target.value }))}
            placeholder="ABC123"
            required
          />
        </div>
        <div>
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            value={formData.location}
            onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
            placeholder="SFO → JFK"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="startDate">Start Date</Label>
          <Input
            id="startDate"
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
            required
          />
        </div>
        <div>
          <Label htmlFor="startTime">Start Time</Label>
          <Input
            id="startTime"
            type="time"
            value={formData.startTime}
            onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
          placeholder="Additional details..."
          rows={3}
        />
      </div>

      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading ? 'Adding...' : 'Add Booking'}
      </Button>
    </form>
  );
}

// Import form component
function ImportForm({ onSubmit, isLoading }: { onSubmit: (data: any) => void; isLoading: boolean }) {
  const [uploadMethod, setUploadMethod] = useState<'text' | 'file'>('text');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [tripName, setTripName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/extract-text', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('Failed to extract text');

      const data = await response.json();
      setContent(data.text || '');
      setUploadMethod('text');
    } catch (error) {
      console.error('File upload error:', error);
      alert('Failed to extract text from file');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      alert('Please provide booking information');
      return;
    }

    onSubmit({
      content: content.trim(),
      tripName: tripName || 'Imported Trip',
      importType: 'text'
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex gap-2 p-1 bg-muted rounded-lg">
        <Button
          type="button"
          variant={uploadMethod === 'text' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setUploadMethod('text')}
          className="flex-1"
        >
          Paste Text
        </Button>
        <Button
          type="button"
          variant={uploadMethod === 'file' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setUploadMethod('file')}
          className="flex-1"
        >
          Upload File
        </Button>
      </div>

      {uploadMethod === 'text' ? (
        <div>
          <Label htmlFor="content">Booking Information</Label>
          <Textarea
            id="content"
            placeholder="Paste your booking confirmations, emails, or trip details here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={8}
            required
          />
          {fileName && (
            <p className="text-sm text-green-600 mt-1">
              ✓ Loaded from {fileName} ({content.length} characters)
            </p>
          )}
        </div>
      ) : (
        <div>
          <Label htmlFor="file-upload">Upload File</Label>
          <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
            <div className="space-y-1 text-center">
              <FileText className="mx-auto h-12 w-12 text-gray-400" />
              <div className="flex text-sm text-gray-600">
                <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500">
                  <span>Upload a file</span>
                  <input
                    ref={fileInputRef}
                    id="file-upload"
                    type="file"
                    className="sr-only"
                    accept=".pdf,.doc,.docx,.txt,.eml"
                    onChange={handleFileUpload}
                  />
                </label>
                <p className="pl-1">or drag and drop</p>
              </div>
              <p className="text-xs text-gray-500">PDF, DOC, DOCX, TXT, EML up to 10MB</p>
            </div>
          </div>
          {fileName && (
            <p className="text-sm text-green-600 mt-2">✓ Uploaded: {fileName}</p>
          )}
        </div>
      )}

      <div>
        <Label htmlFor="tripName">Trip Name (Optional)</Label>
        <Input
          id="tripName"
          placeholder="Enter a name for this trip..."
          value={tripName}
          onChange={(e) => setTripName(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={!content.trim() || isLoading} className="w-full">
        {isLoading ? 'Importing...' : 'Import Bookings'}
      </Button>
    </form>
  );
}

// Trip group component
function TripGroup({ tripGroup, onEdit, onDelete }: {
  tripGroup: { trip: any; bookings: TravelBooking[] };
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}) {
  const sortedBookings = tripGroup.bookings.sort((a, b) => {
    const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
    const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
    
    // If same date, prioritize flights before hotels (logical travel order)
    if (a.startDate === b.startDate) {
      const typePriority: { [key: string]: number } = {
        'flight': 1,
        'hotel': 2,
        'activity': 3,
        'restaurant': 4
      };
      const priorityA = typePriority[a.type] || 99;
      const priorityB = typePriority[b.type] || 99;
      
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
    }
    
    return dateA.getTime() - dateB.getTime();
  });

  return (
    <Card className="p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold">{tripGroup.trip.name}</h3>
        {tripGroup.trip.description && (
          <p className="text-sm text-muted-foreground">{tripGroup.trip.description}</p>
        )}
        <div className="flex items-center space-x-4 mt-2 text-sm text-muted-foreground">
          <span>{sortedBookings.length} booking{sortedBookings.length !== 1 ? 's' : ''}</span>
          {sortedBookings.length > 0 && (
            <span>
              {sortedBookings[0].startDate} - {sortedBookings[sortedBookings.length - 1].endDate || sortedBookings[sortedBookings.length - 1].startDate}
            </span>
          )}
        </div>
      </div>
      
      <div className="space-y-3">
        {sortedBookings.map((booking) => (
          <BookingCard
            key={booking.id}
            booking={booking}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </Card>
  );
}

// Booking card component
function BookingCard({ booking, onEdit, onDelete }: { 
  booking: TravelBooking; 
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}) {
  const getIcon = () => {
    switch (booking.type) {
      case 'flight': return <Plane className="h-5 w-5" />;
      case 'hotel': return <Hotel className="h-5 w-5" />;
      case 'car': return <Car className="h-5 w-5" />;
      case 'train': return <TrainFront className="h-5 w-5" />;
      default: return <Camera className="h-5 w-5" />;
    }
  };

  return (
    <div className="flex items-start justify-between p-4 border rounded-lg bg-card">
      <div className="flex items-start space-x-3">
        <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
          {getIcon()}
        </div>
        <div>
          <h4 className="font-medium">{booking.title}</h4>
          <p className="text-sm text-muted-foreground">{booking.location}</p>
          <div className="flex items-center space-x-4 mt-2 text-sm text-muted-foreground">
            <div className="flex items-center space-x-1">
              <Calendar className="h-4 w-4" />
              <span>{booking.startDate}</span>
            </div>
            {booking.startTime && <span>{booking.startTime}</span>}
          </div>
          {booking.confirmationNumber && (
            <p className="text-xs text-muted-foreground mt-1">
              Confirmation: {booking.confirmationNumber}
            </p>
          )}
        </div>
      </div>
      <div className="flex space-x-2">
        <Button size="sm" variant="outline" onClick={() => onEdit(booking)}>
          Edit
        </Button>
        <Button size="sm" variant="destructive" onClick={() => onDelete(booking.id)}>
          Delete
        </Button>
      </div>
    </div>
  );
}

export default function ItineraryPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [selectedTripForMerge, setSelectedTripForMerge] = useState<any>(null);
  const [validOrphanedBookingIds, setValidOrphanedBookingIds] = useState<Set<number>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location] = useLocation();

  // Parse query params to detect auto-expand journeyId
  const queryParams = new URLSearchParams(location.split('?')[1] || '');
  const autoExpandJourneyId = queryParams.get('journeyId') ? parseInt(queryParams.get('journeyId')!) : null;

  // Update SEO metadata based on current URL
  useEffect(() => {
    const isTripsPage = location.includes('/trips');
    updateSEOMetadata(isTripsPage);
  }, [location]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Sign In Required",
        description: "Please sign in to access your trips and bookings.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/auth";
      }, 2000);
    }
  }, [isAuthenticated, authLoading, toast]);

  // Only fetch data if authenticated to improve performance
  const { data: bookings = [], isLoading } = useQuery<TravelBooking[]>({
    queryKey: ['/api/travel-bookings'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Note: Removed reset of validOrphanedBookingIds to prevent infinite loop
  // The OrphanedBookingWrapper components manage this state properly via refs

  const { data: trips = [] } = useQuery<any[]>({
    queryKey: ['/api/trips'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch journeys (parent trips with nested city segments)
  const { data: journeys = [] } = useQuery<any[]>({
    queryKey: ['/api/journeys'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  // Fetch flight tracking status to determine if flights have arrived (for trip classification)
  const { data: flightTrackingData } = useQuery<any>({
    queryKey: ['/api/flights/tracking/status'],
    enabled: isAuthenticated,
    refetchInterval: 60000, // Refresh every minute
    staleTime: 0, // Always fresh
  });
  
  // DEBUG: Log journeys data to see what's being returned
  useEffect(() => {
    console.log('[DEBUG] Journeys data:', journeys);
    console.log('[DEBUG] Journeys count:', journeys.length);
    if (journeys.length > 0) {
      console.log('[DEBUG] First journey:', journeys[0]);
    }
  }, [journeys]);

  // Add booking mutation (uses smart auto-detection to assign to existing trips)
  const addBookingMutation = useMutation({
    mutationFn: async (booking: any) => {
      // Send booking WITHOUT tripId - let backend's smart auto-detection assign it
      // Backend will match by location and date, or create new trip if needed
      return await apiRequest('POST', '/api/travel-bookings', booking);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      setShowAddDialog(false);
      toast({ 
        title: "Success",
        description: "Booking added successfully!" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to add booking",
        variant: "destructive" 
      });
    },
  });

  // Delete booking mutation
  const deleteBookingMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/travel-bookings/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete booking');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      toast({ 
        title: "Success",
        description: "Booking deleted successfully!" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to delete booking",
        variant: "destructive" 
      });
    },
  });

  // Delete trip mutation
  const deleteTripMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/trips/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete trip');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/travel'] });
      toast({ 
        title: "Success",
        description: "Trip deleted successfully!" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to delete trip",
        variant: "destructive" 
      });
    },
  });

  // Merge trip into existing journey mutation
  const mergeIntoExistingMutation = useMutation({
    mutationFn: async ({ journeyId, tripId }: { journeyId: number; tripId: number }) => {
      const response = await fetch(`/api/journeys/${journeyId}/assign-trip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId }),
      });
      if (!response.ok) throw new Error('Failed to merge trip');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowMergeDialog(false);
      setSelectedTripForMerge(null);
      toast({ 
        title: "Success",
        description: "Trip merged into journey successfully!" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to merge trip into journey",
        variant: "destructive" 
      });
    },
  });

  // Create new journey and merge trip mutation
  const mergeIntoNewMutation = useMutation({
    mutationFn: async ({ journeyData, tripId }: { journeyData: any; tripId: number }) => {
      // First, create the journey
      const journeyResponse = await fetch('/api/journeys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...journeyData,
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 7 days from now
        }),
      });
      if (!journeyResponse.ok) throw new Error('Failed to create journey');
      const journey = await journeyResponse.json();

      // Then, assign the trip to the journey
      const assignResponse = await fetch(`/api/journeys/${journey.id}/assign-trip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId }),
      });
      if (!assignResponse.ok) throw new Error('Failed to assign trip to journey');
      return assignResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowMergeDialog(false);
      setSelectedTripForMerge(null);
      toast({ 
        title: "Success",
        description: "New journey created and trip merged successfully!" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to create journey and merge trip",
        variant: "destructive" 
      });
    },
  });

  // Import bookings mutation
  const importBookingsMutation = useMutation({
    mutationFn: async (data: { content: string; importType: string; tripName?: string }) => {
      const response = await fetch('/api/bookings/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to import bookings');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      setShowImportDialog(false);
      toast({ 
        title: "Success",
        description: `Successfully imported ${data.count || 0} bookings!${data.tripName ? ` Added to trip: ${data.tripName}` : ''}`
      });
    },
    onError: () => {
      toast({ 
        title: "Error",
        description: "Failed to import bookings",
        variant: "destructive" 
      });
    },
  });

  const handleEditBooking = (booking: TravelBooking) => {
    // Enable edit mode for this booking
    setShowAddDialog(true);
    // Note: In a real implementation, you'd populate the form with existing data
    toast({ 
      title: "Edit Mode",
      description: "Form will be pre-filled with booking data" 
    });
  };

  const handleDeleteBooking = (id: number) => {
    if (confirm('Are you sure you want to delete this booking?')) {
      deleteBookingMutation.mutate(id);
    }
  };

  // Group bookings by trip
  const groupBookingsByTrip = (bookings: TravelBooking[]) => {
    const grouped: { [key: string]: { trip: any; bookings: TravelBooking[] } } = {};
    
    bookings.forEach(booking => {
      const tripKey = booking.tripId ? `trip-${booking.tripId}` : 'no-trip';
      
      if (!grouped[tripKey]) {
        const trip = booking.tripId ? trips.find(t => t.id === booking.tripId) : null;
        grouped[tripKey] = {
          trip: trip || { id: null, name: 'Individual Bookings', description: 'Bookings not assigned to a trip' },
          bookings: []
        };
      }
      
      grouped[tripKey].bookings.push(booking);
    });
    
    return Object.values(grouped);
  };

  const sortedBookings = [...bookings].sort((a, b) => {
    const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
    const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
    
    // If same date, prioritize flights before hotels (logical travel order)
    if (a.startDate === b.startDate) {
      const typePriority: { [key: string]: number } = {
        'flight': 1,
        'hotel': 2,
        'activity': 3,
        'restaurant': 4
      };
      const priorityA = typePriority[a.type] || 99;
      const priorityB = typePriority[b.type] || 99;
      
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
    }
    
    return dateA.getTime() - dateB.getTime();
  });

  const upcomingBookings = sortedBookings.filter(booking => {
    const bookingDate = new Date(`${booking.startDate} ${booking.startTime || '00:00'}`);
    return bookingDate >= new Date();
  });

  const pastBookings = sortedBookings.filter(booking => {
    const bookingDate = new Date(`${booking.startDate} ${booking.startTime || '00:00'}`);
    return bookingDate < new Date();
  });

  // Filter trips by upcoming and past
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize to start of day for accurate comparison
  
  // Helper function: Check if a trip/journey is still "current" based on:
  // 1. Trip endDate hasn't passed, OR
  // 2. Any flight from the trip arrived within the last 60 minutes
  const isTripStillCurrent = (tripOrJourney: any, isJourney: boolean = false) => {
    if (!tripOrJourney || !tripOrJourney.endDate) return false;
    
    const now = new Date();
    const endDate = new Date(tripOrJourney.endDate);
    endDate.setHours(23, 59, 59, 999); // End of day for trip endDate
    
    // If trip endDate hasn't passed, it's definitely current
    if (endDate >= now) return true;
    
    // Check if any flight from this trip/journey arrived within the last 60 minutes
    const flights = flightTrackingData?.flights || [];
    
    // For journeys, we need to check flights from all trips that belong to this journey
    // For standalone trips, check flights with matching tripId
    let relevantFlights: any[] = [];
    
    if (isJourney && tripOrJourney.trips) {
      // Journey: collect all tripIds from nested trips
      const journeyTripIds = tripOrJourney.trips.map((t: any) => t.id);
      relevantFlights = flights.filter((f: any) => journeyTripIds.includes(f.tripId));
    } else {
      // Standalone trip: match by tripId
      relevantFlights = flights.filter((f: any) => f.tripId === tripOrJourney.id);
    }
    
    // Also validate flight date alignment - only consider flights within trip date range
    const tripStart = new Date(tripOrJourney.startDate);
    tripStart.setHours(0, 0, 0, 0);
    const tripEndBuffer = new Date(endDate);
    tripEndBuffer.setDate(tripEndBuffer.getDate() + 1); // Allow 1 day buffer for overnight flights
    
    for (const flight of relevantFlights) {
      // Validate flight is within trip date range to avoid stale records
      const flightDate = flight.scheduledDepartureUtc ? new Date(flight.scheduledDepartureUtc) : null;
      if (flightDate && (flightDate < tripStart || flightDate > tripEndBuffer)) {
        continue; // Skip stale flight records outside trip window
      }
      
      // Check if flight has landed and arrival was within 60 minutes
      if (flight.actualArrivalUtc) {
        const arrivalTime = new Date(flight.actualArrivalUtc);
        const minutesSinceArrival = (now.getTime() - arrivalTime.getTime()) / (1000 * 60);
        
        // Keep in current section if arrived within 60 minutes
        if (minutesSinceArrival <= 60 && minutesSinceArrival >= 0) {
          return true;
        }
      } else if (flight.flightStatus === 'in_air' || flight.flightStatus === 'departed') {
        // Flight is actively in the air - always keep in current section
        // This handles delayed flights where scheduled arrival has passed
        return true;
      } else if (flight.actualDepartureUtc && !flight.actualArrivalUtc) {
        // Flight has departed (has actual departure) but no arrival yet - still active
        return true;
      } else if (flight.flightStatus !== 'landed' && flight.flightStatus !== 'cancelled') {
        // Flight hasn't landed yet - check arrival times (prefer estimated for delays)
        const arrivalToCheck = flight.estimatedArrivalUtc || flight.scheduledArrivalUtc;
        if (arrivalToCheck) {
          const expectedArrival = new Date(arrivalToCheck);
          if (expectedArrival >= now) {
            return true; // Flight still in progress
          }
        }
      }
    }
    
    return false;
  };
  
  // Helper function to get time since last flight arrival (for "just arrived" indicator)
  const getMinutesSinceLastArrival = (tripOrJourney: any, isJourney: boolean = false) => {
    const flights = flightTrackingData?.flights || [];
    
    let relevantFlights: any[] = [];
    if (isJourney && tripOrJourney.trips) {
      const journeyTripIds = tripOrJourney.trips.map((t: any) => t.id);
      relevantFlights = flights.filter((f: any) => journeyTripIds.includes(f.tripId) && f.actualArrivalUtc);
    } else {
      relevantFlights = flights.filter((f: any) => f.tripId === tripOrJourney.id && f.actualArrivalUtc);
    }
    
    if (relevantFlights.length === 0) return null;
    
    const now = new Date();
    let mostRecentArrival: Date | null = null;
    
    for (const flight of relevantFlights) {
      const arrivalTime = new Date(flight.actualArrivalUtc);
      if (!mostRecentArrival || arrivalTime > mostRecentArrival) {
        mostRecentArrival = arrivalTime;
      }
    }
    
    if (mostRecentArrival) {
      const minutes = (now.getTime() - mostRecentArrival.getTime()) / (1000 * 60);
      return minutes >= 0 ? minutes : null;
    }
    
    return null;
  };
  
  // Filter and sort journeys chronologically by start date
  const upcomingJourneys = journeys
    .filter((journey: any) => {
      // API returns journey fields directly, not nested under "journey" property
      if (!journey || !journey.endDate) return false;
      return isTripStillCurrent(journey, true); // Pass isJourney=true for proper flight lookup
    })
    .sort((a: any, b: any) => {
      const dateA = new Date(a.startDate);
      const dateB = new Date(b.startDate);
      return dateA.getTime() - dateB.getTime();
    });
  
  const pastJourneys = journeys
    .filter((journey: any) => {
      // API returns journey fields directly, not nested under "journey" property
      if (!journey || !journey.endDate) return false;
      return !isTripStillCurrent(journey, true); // Pass isJourney=true for proper flight lookup
    })
    .sort((a: any, b: any) => {
      const dateA = new Date(a.startDate);
      const dateB = new Date(b.startDate);
      return dateB.getTime() - dateA.getTime(); // Reverse order for past (most recent first)
    });

  // Filter and sort standalone trips (not part of any journey) for backward compatibility
  const standaloneTrips = trips.filter((trip: any) => !trip.journeyId);
  
  const upcomingTrips = standaloneTrips
    .filter((trip: any) => isTripStillCurrent(trip))
    .sort((a: any, b: any) => {
      const dateA = new Date(a.startDate);
      const dateB = new Date(b.startDate);
      return dateA.getTime() - dateB.getTime();
    });
  
  const pastTrips = standaloneTrips
    .filter((trip: any) => !isTripStillCurrent(trip))
    .sort((a: any, b: any) => {
      const dateA = new Date(a.startDate);
      const dateB = new Date(b.startDate);
      return dateB.getTime() - dateA.getTime(); // Reverse order for past (most recent first)
    });

  const tripGroups = groupBookingsByTrip(sortedBookings);
  
  // Filter orphaned bookings (not assigned to any trip)
  const orphanedBookings = bookings.filter(booking => !booking.tripId);
  
  // Memoized callback for tracking valid orphaned bookings
  const handleValidBooking = useCallback((bookingId: number, exists: boolean) => {
    if (exists) {
      setValidOrphanedBookingIds(prev => new Set([...prev, bookingId]));
    } else {
      setValidOrphanedBookingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(bookingId);
        return newSet;
      });
    }
  }, []);

  // Show login prompt for unauthenticated users
  if (!isAuthenticated && !authLoading) {
    return (
      <>
        <TripziHeader />
        <div className="container mx-auto p-4">
          <div className="max-w-2xl mx-auto text-center py-12">
            <Card className="p-8">
            <div className="mb-6">
              <Lock className="h-16 w-16 mx-auto text-slate-400 mb-4" />
              <h1 className="text-3xl font-bold mb-4">Sign In to Access Your Trips</h1>
              <p className="text-muted-foreground mb-6">
                Create an account or sign in to manage your travel bookings, import itineraries, and access personalized features.
              </p>
            </div>
            
            <div className="space-y-4 mb-6">
              <div className="flex items-center space-x-3 text-left">
                <Plane className="h-5 w-5 text-blue-500" />
                <span>Import and organize all your flight bookings</span>
              </div>
              <div className="flex items-center space-x-3 text-left">
                <Hotel className="h-5 w-5 text-green-500" />
                <span>Track hotel reservations and accommodations</span>
              </div>
              <div className="flex items-center space-x-3 text-left">
                <Car className="h-5 w-5 text-orange-500" />
                <span>Manage car rentals and transportation</span>
              </div>
              <div className="flex items-center space-x-3 text-left">
                <Calendar className="h-5 w-5 text-purple-500" />
                <span>Create organized trip timelines</span>
              </div>
            </div>
            
            <Button 
              onClick={() => window.location.href = '/auth'}
              className="w-full bg-sky-600 hover:bg-sky-700"
            >
              <User className="h-4 w-4 mr-2" />
              Sign In to Get Started
            </Button>
            
            <p className="text-sm text-muted-foreground mt-4">
              New to Tripzi? Signing in will create your account automatically.
            </p>
            </Card>
          </div>
        </div>
      </>
    );
  }

  if (isLoading || authLoading) {
    return (
      <>
        <TripziHeader />
        <div className="container mx-auto p-4">
          <div className="text-center py-8">Loading your trips...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <TripziHeader />
      <div className="container mx-auto p-4 max-w-full overflow-x-hidden">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">My Trips</h1>
            <p className="text-muted-foreground text-sm sm:text-base">Manage your travel bookings and itineraries</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
          <Button 
            variant="outline" 
            className="gap-2 text-xs sm:text-sm" 
            onClick={() => {
              // Copy current page URL to clipboard
              const shareUrl = window.location.href;
              navigator.clipboard.writeText(shareUrl).then(() => {
                toast({ 
                  title: "Link Copied!",
                  description: "Share this link with others to view your trips"
                });
              }).catch(() => {
                toast({ 
                  title: "Error",
                  description: "Failed to copy link",
                  variant: "destructive"
                });
              });
            }}
            data-testid="button-share-trips"
          >
            <Share2 className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Share</span>
            <span className="sm:hidden">Share</span>
          </Button>
          
          <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2 text-xs sm:text-sm">
                <Upload className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Import</span>
                <span className="sm:hidden">Import</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl mx-4">
              <DialogHeader>
                <DialogTitle>Import Travel Bookings</DialogTitle>
              </DialogHeader>
              <ImportForm
                onSubmit={(data) => importBookingsMutation.mutate(data)}
                isLoading={importBookingsMutation.isPending}
              />
            </DialogContent>
          </Dialog>

          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button className="gap-2 text-xs sm:text-sm" data-testid="button-add-booking">
                <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Add Booking</span>
                <span className="sm:hidden">Add</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add New Booking</DialogTitle>
                <DialogDescription>
                  Search for real-time flights or manually add any booking type
                </DialogDescription>
              </DialogHeader>
              
              <Tabs defaultValue="search" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="search" data-testid="tab-search-flights">
                    <Search className="h-4 w-4 mr-2" />
                    Search Flights
                  </TabsTrigger>
                  <TabsTrigger value="manual" data-testid="tab-manual-add">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Manually
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="search" className="mt-4">
                  <FlightSearchDialog
                    onFlightSelect={(flightData) => {
                      addBookingMutation.mutate(flightData);
                      setShowAddDialog(false);
                    }}
                    isLoading={addBookingMutation.isPending}
                  />
                </TabsContent>
                
                <TabsContent value="manual" className="mt-4">
                  <AddBookingForm
                    onSubmit={(data) => {
                      addBookingMutation.mutate(data);
                      setShowAddDialog(false);
                    }}
                    isLoading={addBookingMutation.isPending}
                  />
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Orphaned Bookings Section - only show if there are orphaned bookings */}
      {orphanedBookings.length > 0 && (
        <div className="mb-8">
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
            <div className="flex items-start gap-3 mb-4">
              <div className="bg-amber-500 rounded-full p-2">
                <Plane className="h-4 w-4 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-100">
                  Unassigned Bookings ({validOrphanedBookingIds.size})
                </h3>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  These bookings were removed from trips but are still saved. Assign them to a trip or delete them.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              {orphanedBookings.map((booking) => {
                const CardComponent = 
                  booking.type === 'flight' ? EnhancedFlightCard :
                  booking.type === 'hotel' ? EnhancedHotelCard :
                  booking.type === 'activity' ? EnhancedActivityCard :
                  booking.type === 'train' ? EnhancedTrainCard :
                  booking.type === 'car' ? EnhancedCarCard :
                  null;
                
                if (!CardComponent) return null;
                
                return (
                  <OrphanedBookingWrapper 
                    key={booking.id} 
                    bookingId={booking.id} 
                    CardComponent={CardComponent}
                    onValidBooking={(exists) => handleValidBooking(booking.id, exists)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Trips Section */}
      <div className="space-y-6">
        {upcomingJourneys.length === 0 && upcomingTrips.length === 0 ? (
            <Card className="p-8 text-center">
              <h3 className="text-lg font-medium mb-2">No trips yet</h3>
              <p className="text-muted-foreground mb-4">Create your first trip to start planning your journey</p>
              <Link href="/add-trip">
                <Button data-testid="button-create-first-trip">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Trip
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Upcoming Journeys Header with Countdown */}
              {upcomingJourneys.length > 0 && (() => {
                const firstJourney = upcomingJourneys[0];
                const journeyStart = new Date(firstJourney.startDate + 'T00:00:00');
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const daysUntil = Math.ceil((journeyStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                
                return (
                  <div className="flex items-center gap-3 mb-2">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Journeys</h2>
                    <Badge variant="secondary" className="px-3 py-1 bg-sky-100 dark:bg-sky-900 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800" data-testid="badge-journeys-countdown">
                      {daysUntil > 0 ? `Starts in ${daysUntil} day${daysUntil === 1 ? '' : 's'}` : daysUntil === 0 ? 'Starts today!' : 'In progress'}
                    </Badge>
                    {upcomingJourneys.length > 1 && (
                      <Badge variant="secondary" className="px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs" data-testid="badge-journeys-count">
                        +{upcomingJourneys.length - 1} more
                      </Badge>
                    )}
                  </div>
                );
              })()}
              
              {/* Upcoming Journey Parent Cards */}
              {upcomingJourneys.map((journey: any) => (
                <JourneyParentCard 
                  key={journey.id} 
                  journeyData={{ journey, segments: journey.trips || [] }}
                  autoExpand={autoExpandJourneyId === journey.id}
                />
              ))}
              
              {/* Upcoming Standalone Trips */}
              {upcomingTrips.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                  {/* Detect duplicate cities for merge suggestions */}
                  {(() => {
                    const cityCounts = upcomingTrips.reduce((acc: Record<string, number>, trip: any) => {
                      const cityName = trip.cityName || trip.name;
                      acc[cityName] = (acc[cityName] || 0) + 1;
                      return acc;
                    }, {});
                    const hasDuplicates = Object.values(cityCounts).some(count => count > 1);
                    
                    if (hasDuplicates) {
                      return (
                        <div className="col-span-full mb-2">
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 flex items-start gap-3">
                            <GitMerge className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                                Multiple trips to the same city detected
                              </p>
                              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                                Use the merge button <GitMerge className="h-3 w-3 inline" /> on each card to combine trips into a journey for better organization
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {upcomingTrips.map((trip: any) => {
                const tripStart = new Date(trip.startDate + 'T00:00:00');
                const tripEnd = new Date(trip.endDate + 'T00:00:00');
                const today = new Date();
                const daysUntil = Math.ceil((tripStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                
                // CRITICAL: If trip is in upcomingTrips, it passed isTripStillCurrent check
                // This means even if tripEnd < today, the flight is still active (within 60 min post-arrival)
                // So we should NOT show "Yesterday" - show "In Transit" instead
                let dateLabel = '';
                if (tripStart > today) {
                  dateLabel = daysUntil === 1 ? 'Tomorrow' : daysUntil === 0 ? 'Today' : `in ${daysUntil} days`;
                } else if (tripEnd < today) {
                  // Trip end date passed BUT trip is still in upcomingTrips (isTripStillCurrent=true)
                  // This means flight is either in-air or landed within 60 minutes
                  dateLabel = 'In Transit';
                } else {
                  dateLabel = 'Ongoing';
                }

                const formatDate = (date: Date) => {
                  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                };

                return (
                  <div key={trip.id} className="relative group">
                    <Link href={`/trips/${trip.id}`} data-testid={`link-trip-${trip.id}`}>
                      <Card 
                        className="overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-2xl hover:-translate-y-1"
                        data-testid={`card-trip-${trip.id}`}
                      >
                        <div className="relative h-48 overflow-hidden">
                          {trip.imageUrl ? (
                            <>
                              <img 
                                src={trip.imageUrl} 
                                alt={trip.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                            </>
                          ) : (
                            <>
                              <div className="w-full h-full bg-gradient-to-br from-sky-400 to-blue-600" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                            </>
                          )}
                          
                          <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                            <h3 className="text-xl font-bold mb-1" data-testid={`text-trip-name-${trip.id}`}>
                              {trip.name}
                            </h3>
                            {trip.cityName && (
                              <div className="flex items-center gap-1 text-sm opacity-90">
                                <MapPin className="h-3 w-3" />
                                <span data-testid={`text-trip-city-${trip.id}`}>{trip.cityName}</span>
                              </div>
                            )}
                          </div>

                          {/* Date badge */}
                          <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm ${
                            tripStart > today 
                              ? 'bg-blue-500/90 text-white' 
                              : tripEnd < today && dateLabel === 'In Transit'
                              ? 'bg-amber-500/90 text-white'  // In transit - amber for active flights
                              : tripEnd < today
                              ? 'bg-gray-500/90 text-white'
                              : 'bg-green-500/90 text-white'
                          }`} data-testid={`badge-trip-status-${trip.id}`}>
                            {dateLabel}
                          </div>
                        </div>

                      <CardContent className="p-4">
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span data-testid={`text-trip-dates-${trip.id}`}>
                              {formatDate(tripStart)} - {formatDate(tripEnd)}
                            </span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const locationUrl = trip.journeyId 
                                ? `/location/map/${trip.journeyId}` 
                                : `/location/map/trip/${trip.id}`;
                              window.location.href = locationUrl;
                            }}
                            className="min-h-[44px] min-w-[44px] p-0 hover:bg-sky-50 dark:hover:bg-sky-900/20"
                            title="Live Location Sharing"
                            data-testid={`button-trip-location-${trip.id}`}
                          >
                            <img 
                              src="https://cdn-icons-gif.flaticon.com/18999/18999141.gif"
                              alt="Live Location"
                              className="h-6 w-6 object-contain"
                            />
                          </Button>
                        </div>
                        {trip.imageAuthor && (
                          <div className="text-xs text-muted-foreground mt-2 opacity-60" data-testid={`text-photographer-${trip.id}`}>
                            Photo of {trip.imageAuthor}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                    {/* Merge button - positioned below the days badge to avoid overlap */}
                    <Button
                      variant="outline"
                      size="icon"
                      className="absolute top-16 right-3 z-10 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border-2 border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900 shadow-md hover:shadow-lg transition-all hover:scale-110"
                      title="Merge trip into journey"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedTripForMerge(trip);
                        setShowMergeDialog(true);
                      }}
                      data-testid={`button-merge-trip-${trip.id}`}
                    >
                      <GitMerge className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </Button>
                    {/* Delete button - appears on hover */}
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (confirm(`Are you sure you want to delete "${trip.name}"?`)) {
                          deleteTripMutation.mutate(trip.id);
                        }
                      }}
                      data-testid={`button-delete-trip-${trip.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Past Trips Section */}
        {(pastJourneys.length > 0 || pastTrips.length > 0) && (
          <div className="mt-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Past Trips</h2>
            </div>
            <div className="space-y-6">
              {/* Past Journey Parent Cards */}
              {pastJourneys.map((journeyData: any) => (
                <JourneyParentCard 
                  key={journeyData.journey.id} 
                  journeyData={journeyData}
                  autoExpand={autoExpandJourneyId === journeyData.journey.id}
                />
              ))}
              
              {/* Past Standalone Trips */}
              {pastTrips.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {pastTrips.map((trip: any) => {
                const tripStart = new Date(trip.startDate + 'T00:00:00');
                const tripEnd = new Date(trip.endDate + 'T00:00:00');
                const daysAgo = Math.ceil((today.getTime() - tripEnd.getTime()) / (1000 * 60 * 60 * 24));
                
                const dateLabel = daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;

                const formatDate = (date: Date) => {
                  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                };

                return (
                  <div key={trip.id} className="relative group">
                    <Link href={`/trips/${trip.id}`} data-testid={`link-upcoming-trip-${trip.id}`}>
                      <Card 
                        className="overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-2xl hover:-translate-y-1"
                        data-testid={`card-upcoming-trip-${trip.id}`}
                      >
                        <div className="relative h-48 overflow-hidden">
                          {trip.imageUrl ? (
                            <>
                              <img 
                                src={trip.imageUrl} 
                                alt={trip.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                            </>
                          ) : (
                            <>
                              <div className="w-full h-full bg-gradient-to-br from-sky-400 to-blue-600" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                            </>
                          )}
                          
                          <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                            <h3 className="text-xl font-bold mb-1" data-testid={`text-upcoming-trip-name-${trip.id}`}>
                              {trip.name}
                            </h3>
                            {trip.cityName && (
                              <div className="flex items-center gap-1 text-sm opacity-90">
                                <MapPin className="h-3 w-3" />
                                <span data-testid={`text-upcoming-trip-city-${trip.id}`}>{trip.cityName}</span>
                              </div>
                            )}
                          </div>

                          <div className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm bg-gray-500/90 text-white" data-testid={`badge-past-trip-status-${trip.id}`}>
                            {dateLabel}
                          </div>
                        </div>

                      <CardContent className="p-4">
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span data-testid={`text-upcoming-trip-dates-${trip.id}`}>
                              {formatDate(tripStart)} - {formatDate(tripEnd)}
                            </span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const locationUrl = trip.journeyId 
                                ? `/location/map/${trip.journeyId}` 
                                : `/location/map/trip/${trip.id}`;
                              window.location.href = locationUrl;
                            }}
                            className="min-h-[44px] min-w-[44px] p-0 hover:bg-sky-50 dark:hover:bg-sky-900/20"
                            title="Live Location Sharing"
                            data-testid={`button-past-trip-location-${trip.id}`}
                          >
                            <img 
                              src="https://cdn-icons-gif.flaticon.com/18999/18999141.gif"
                              alt="Live Location"
                              className="h-6 w-6 object-contain"
                            />
                          </Button>
                        </div>
                        {trip.imageAuthor && (
                          <div className="text-xs text-muted-foreground mt-2 opacity-60" data-testid={`text-upcoming-photographer-${trip.id}`}>
                            Photo of {trip.imageAuthor}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                    {/* Merge button for past trips - positioned below the days badge to avoid overlap */}
                    <Button
                      variant="outline"
                      size="icon"
                      className="absolute top-16 right-3 z-10 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm border-2 border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900 shadow-md hover:shadow-lg transition-all hover:scale-110"
                      title="Merge trip into journey"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedTripForMerge(trip);
                        setShowMergeDialog(true);
                      }}
                      data-testid={`button-merge-past-trip-${trip.id}`}
                    >
                      <GitMerge className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </Button>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (confirm(`Are you sure you want to delete "${trip.name}"?`)) {
                          deleteTripMutation.mutate(trip.id);
                        }
                      }}
                      data-testid={`button-delete-past-trip-${trip.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Merge Trip Dialog */}
      {selectedTripForMerge && (
        <MergeTripDialog
          open={showMergeDialog}
          onOpenChange={setShowMergeDialog}
          tripId={selectedTripForMerge.id}
          tripName={selectedTripForMerge.name}
          existingJourneys={journeys.map((j: any) => ({
            id: j.id,
            name: j.name,
            startDate: j.startDate,
            endDate: j.endDate
          }))}
          onMergeIntoExisting={(journeyId) => {
            mergeIntoExistingMutation.mutate({ 
              journeyId, 
              tripId: selectedTripForMerge.id 
            });
          }}
          onMergeIntoNew={(journeyData) => {
            mergeIntoNewMutation.mutate({ 
              journeyData, 
              tripId: selectedTripForMerge.id 
            });
          }}
          isLoading={mergeIntoExistingMutation.isPending || mergeIntoNewMutation.isPending}
        />
      )}
    </>
  );
}
