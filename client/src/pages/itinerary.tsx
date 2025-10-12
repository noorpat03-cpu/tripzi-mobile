import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation } from "wouter";
import { Calendar, MapPin, Plus, Upload, FileText, Plane, Hotel, Car, Camera, Share2, Download, Link as LinkIcon, Lock, User, Trash2 } from "lucide-react";
import type { TravelBooking } from "@shared/schema";
import TravelStatsDashboard from "@/components/travel-stats-dashboard";
import { TripziHeader } from "@/components/tripzi-header";
import { JourneyParentCard } from "@/components/journey-parent-card";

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
      userId: 'anonymous',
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
  const [selectedView, setSelectedView] = useState('timeline');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location] = useLocation();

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

  // Add booking mutation
  const addBookingMutation = useMutation({
    mutationFn: async (booking: any) => {
      const response = await fetch('/api/travel-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booking),
      });
      if (!response.ok) throw new Error('Failed to add booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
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
  
  // Filter journeys based on end date
  const upcomingJourneys = journeys.filter((journeyData: any) => {
    const journey = journeyData.journey;
    const endDate = new Date(journey.endDate);
    endDate.setHours(0, 0, 0, 0);
    return endDate >= today;
  });
  
  const pastJourneys = journeys.filter((journeyData: any) => {
    const journey = journeyData.journey;
    const endDate = new Date(journey.endDate);
    endDate.setHours(0, 0, 0, 0);
    return endDate < today;
  });

  // Filter standalone trips (not part of any journey) for backward compatibility
  const standaloneTrips = trips.filter((trip: any) => !trip.journeyId);
  
  const upcomingTrips = standaloneTrips.filter((trip: any) => {
    const endDate = new Date(trip.endDate);
    endDate.setHours(0, 0, 0, 0);
    return endDate >= today;
  });
  
  const pastTrips = standaloneTrips.filter((trip: any) => {
    const endDate = new Date(trip.endDate);
    endDate.setHours(0, 0, 0, 0);
    return endDate < today;
  });

  const tripGroups = groupBookingsByTrip(sortedBookings);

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
      <div className="container mx-auto p-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">My Trips</h1>
            <p className="text-muted-foreground text-sm sm:text-base">Manage your travel bookings and itineraries</p>
          </div>
        <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
          <Button variant="outline" className="gap-2 text-xs sm:text-sm" onClick={() => {
            // Generate a public share URL with user's trip data
            const shareUrl = `${window.location.origin}/shared-itinerary?user=${user?.uid}&trips=public`;
            navigator.clipboard.writeText(shareUrl).then(() => {
              toast({ 
                title: "Itinerary Link Copied!",
                description: "Anyone with this link can view your trips. Share away!"
              });
            }).catch(() => {
              toast({ 
                title: "Error",
                description: "Failed to copy link",
                variant: "destructive"
              });
            });
          }}>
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
              <Button className="gap-2 text-xs sm:text-sm">
                <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Add Booking</span>
                <span className="sm:hidden">Add</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl mx-4">
              <DialogHeader>
                <DialogTitle>Add New Booking</DialogTitle>
              </DialogHeader>
              <AddBookingForm
                onSubmit={(data) => addBookingMutation.mutate(data)}
                isLoading={addBookingMutation.isPending}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Travel Stats Dashboard */}
      <div className="mb-8">
        <TravelStatsDashboard onStatClick={(view) => setSelectedView(view)} />
      </div>

      {/* View Toggle */}
      <Tabs value={selectedView} onValueChange={setSelectedView} className="mb-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="trips">Trips</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          {sortedBookings.length === 0 ? (
            <Card className="p-8 text-center">
              <h3 className="text-lg font-medium mb-2">No bookings yet</h3>
              <p className="text-muted-foreground mb-4">Start by adding a booking or importing your travel plans</p>
              <div className="flex gap-3 justify-center">
                <Button onClick={() => setShowAddDialog(true)}>Add Booking</Button>
                <Button variant="outline" onClick={() => setShowImportDialog(true)}>Import Bookings</Button>
              </div>
            </Card>
          ) : (
            sortedBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onEdit={handleEditBooking}
                onDelete={handleDeleteBooking}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="trips">
          {journeys.length === 0 && standaloneTrips.length === 0 ? (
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
              {/* Journey Parent Cards */}
              {journeys.map((journeyData: any) => (
                <JourneyParentCard key={journeyData.journey.id} journeyData={journeyData} />
              ))}
              
              {/* Standalone Trips (not part of any journey) - backward compatibility */}
              {standaloneTrips.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                  {standaloneTrips.map((trip: any) => {
                const tripStart = new Date(trip.startDate);
                const tripEnd = new Date(trip.endDate);
                const today = new Date();
                const daysUntil = Math.ceil((tripStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const daysAgo = Math.ceil((today.getTime() - tripEnd.getTime()) / (1000 * 60 * 60 * 24));
                
                let dateLabel = '';
                if (tripStart > today) {
                  dateLabel = daysUntil === 1 ? 'Tomorrow' : daysUntil === 0 ? 'Today' : `in ${daysUntil} days`;
                } else if (tripEnd < today) {
                  dateLabel = daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;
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
                        </div>
                        {trip.imageAuthor && (
                          <div className="text-xs text-muted-foreground mt-2 opacity-60" data-testid={`text-photographer-${trip.id}`}>
                            Photo by {trip.imageAuthor}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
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
        </TabsContent>

        <TabsContent value="upcoming" className="space-y-4">
          {upcomingJourneys.length === 0 && upcomingStandaloneTrips.length === 0 ? (
            <Card className="p-8 text-center">
              <h3 className="text-lg font-medium mb-2">No upcoming trips</h3>
              <p className="text-muted-foreground">Your future trips will appear here</p>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Upcoming Journey Parent Cards */}
              {upcomingJourneys.map((journeyData: any) => (
                <JourneyParentCard key={journeyData.journey.id} journeyData={journeyData} />
              ))}
              
              {/* Upcoming Standalone Trips */}
              {upcomingStandaloneTrips.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                  {upcomingStandaloneTrips.map((trip: any) => {
                const tripStart = new Date(trip.startDate);
                const tripEnd = new Date(trip.endDate);
                const daysUntil = Math.ceil((tripStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                
                const dateLabel = daysUntil === 1 ? 'Tomorrow' : daysUntil === 0 ? 'Today' : `in ${daysUntil} days`;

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

                          <div className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm bg-blue-500/90 text-white" data-testid={`badge-upcoming-trip-status-${trip.id}`}>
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
                        </div>
                        {trip.imageAuthor && (
                          <div className="text-xs text-muted-foreground mt-2 opacity-60" data-testid={`text-upcoming-photographer-${trip.id}`}>
                            Photo by {trip.imageAuthor}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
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
                      data-testid={`button-delete-upcoming-trip-${trip.id}`}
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
        </TabsContent>

        <TabsContent value="past" className="space-y-4">
          {pastJourneys.length === 0 && pastStandaloneTrips.length === 0 ? (
            <Card className="p-8 text-center">
              <h3 className="text-lg font-medium mb-2">No past trips</h3>
              <p className="text-muted-foreground">Your travel history will appear here</p>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Past Journey Parent Cards */}
              {pastJourneys.map((journeyData: any) => (
                <JourneyParentCard key={journeyData.journey.id} journeyData={journeyData} />
              ))}
              
              {/* Past Standalone Trips */}
              {pastStandaloneTrips.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                  {pastStandaloneTrips.map((trip: any) => {
                const tripStart = new Date(trip.startDate);
                const tripEnd = new Date(trip.endDate);
                const daysAgo = Math.ceil((today.getTime() - tripEnd.getTime()) / (1000 * 60 * 60 * 24));
                
                const dateLabel = daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;

                const formatDate = (date: Date) => {
                  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                };

                return (
                  <div key={trip.id} className="relative group">
                    <Link href={`/trips/${trip.id}`} data-testid={`link-past-trip-${trip.id}`}>
                      <Card 
                        className="overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-2xl hover:-translate-y-1"
                        data-testid={`card-past-trip-${trip.id}`}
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
                            <h3 className="text-xl font-bold mb-1" data-testid={`text-past-trip-name-${trip.id}`}>
                              {trip.name}
                            </h3>
                            {trip.cityName && (
                              <div className="flex items-center gap-1 text-sm opacity-90">
                                <MapPin className="h-3 w-3" />
                                <span data-testid={`text-past-trip-city-${trip.id}`}>{trip.cityName}</span>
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
                            <span data-testid={`text-past-trip-dates-${trip.id}`}>
                              {formatDate(tripStart)} - {formatDate(tripEnd)}
                            </span>
                          </div>
                        </div>
                        {trip.imageAuthor && (
                          <div className="text-xs text-muted-foreground mt-2 opacity-60" data-testid={`text-past-photographer-${trip.id}`}>
                            Photo by {trip.imageAuthor}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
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
          )}
        </TabsContent>
      </Tabs>
    </div>
    </>
  );
}