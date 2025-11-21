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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  Train,
  Upload,
  Download,
  Copy,
  Info,
  Camera,
  Trash2,
  Edit,
  Archive,
  UserPlus,
  Eye,
} from "lucide-react";
import { format } from "date-fns";
import { EnhancedFlightCard } from "@/components/enhanced-flight-card";
import { EnhancedHotelCard } from "@/components/enhanced-hotel-card";
import { TripParentCard } from "@/components/trip-parent-card";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Receipt as ReceiptIcon, DollarSign, TrendingUp, Download as DownloadIcon } from "lucide-react";
import type { Expense, ExpenseCategory } from "@shared/schema";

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
  journeyId?: number;
}

interface TripActivity {
  id: number;
  type: 'flight' | 'hotel' | 'restaurant' | 'activity' | 'transport' | 'train';
  title: string;
  date: string;
  time?: string;
  location?: string;
  notes?: string;
}

interface POIImage {
  imageUrl: string;
  name: string;
}

// Extended Expense type with populated relations
interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

// Expense report interface for analytics
interface ExpenseReport {
  totalAmount: number;
  currency: string;
  currencySummary?: { currency: string; total: number }[]; // For mixed-currency trips
  categoryBreakdown: { categoryId: number; categoryLabel: string; total: number; color: string }[];
  timeSeriesData: { date: string; amount: number }[];
  topExpenses: { title: string; amount: number; date: string }[];
}

// Expense chart colors - reused from expenses.tsx for consistency
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

// Hardcoded airport-to-city mapping for common airports (fallback when database lookup fails)
// Defined at file level to avoid re-instantiation on every render
const COMMON_AIRPORTS: Record<string, string> = {
  'ATL': 'Atlanta', 'DFW': 'Dallas', 'DEN': 'Denver', 'ORD': 'Chicago', 'LAX': 'Los Angeles',
  'CLT': 'Charlotte', 'MCO': 'Orlando', 'LAS': 'Las Vegas', 'PHX': 'Phoenix', 'MIA': 'Miami',
  'SEA': 'Seattle', 'EWR': 'Newark', 'SFO': 'San Francisco', 'IAH': 'Houston', 'BOS': 'Boston',
  'MSP': 'Minneapolis', 'FLL': 'Fort Lauderdale', 'DTW': 'Detroit', 'PHL': 'Philadelphia',
  'LGA': 'New York', 'BWI': 'Baltimore', 'SLC': 'Salt Lake City', 'DCA': 'Washington',
  'SAN': 'San Diego', 'TPA': 'Tampa', 'PDX': 'Portland', 'STL': 'St. Louis',
  'HNL': 'Honolulu', 'AUS': 'Austin', 'MDW': 'Chicago', 'BNA': 'Nashville',
  'OAK': 'Oakland', 'DAL': 'Dallas', 'RDU': 'Raleigh', 'MSY': 'New Orleans',
  'SJC': 'San Jose', 'SMF': 'Sacramento', 'SAT': 'San Antonio', 'RSW': 'Fort Myers',
  'IND': 'Indianapolis', 'CLE': 'Cleveland', 'PIT': 'Pittsburgh', 'CVG': 'Cincinnati',
  'CMH': 'Columbus', 'JAX': 'Jacksonville', 'SNA': 'Santa Ana', 'MCI': 'Kansas City'
};

export default function TripDetail() {
  const [, params] = useRoute("/trips/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const tripId = params?.id ? parseInt(params.id) : null;

  const [showActivityDialog, setShowActivityDialog] = useState(false);
  const [showDocumentDialog, setShowDocumentDialog] = useState(false);
  const [showEditPhotoDialog, setShowEditPhotoDialog] = useState(false);
  const [showEmailImportDialog, setShowEmailImportDialog] = useState(false);
  const [showTripItDialog, setShowTripItDialog] = useState(false);
  const [showDocumentUploadDialog, setShowDocumentUploadDialog] = useState(false);
  const [showAutomationDialog, setShowAutomationDialog] = useState(false);
  const [showEmailDocDialog, setShowEmailDocDialog] = useState(false);
  const [showPhotoDocDialog, setShowPhotoDocDialog] = useState(false);
  const [showPdfDocDialog, setShowPdfDocDialog] = useState(false);
  const [showLinkDocDialog, setShowLinkDocDialog] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showEditTripDialog, setShowEditTripDialog] = useState(false);
  const [emailDocText, setEmailDocText] = useState("");
  const [emailDocSubject, setEmailDocSubject] = useState("");
  const [emailDocFrom, setEmailDocFrom] = useState("");
  const [linkDocTitle, setLinkDocTitle] = useState("");
  const [linkDocUrl, setLinkDocUrl] = useState("");
  const [linkDocDescription, setLinkDocDescription] = useState("");
  const [activityType, setActivityType] = useState<TripActivity['type']>('activity');
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [activityTime, setActivityTime] = useState("");
  const [activityLocation, setActivityLocation] = useState("");
  const [activityNotes, setActivityNotes] = useState("");
  const [selectedImage, setSelectedImage] = useState<POIImage | null>(null);
  const [customImageForEdit, setCustomImageForEdit] = useState<string | null>(null);
  const [customEditAttribution, setCustomEditAttribution] = useState<string>('');
  const [isCelsius, setIsCelsius] = useState(() => {
    const saved = localStorage.getItem('preferredTempUnit');
    return saved !== 'F'; // Default to Celsius, only false if user prefers F
  });
  
  // Flight-specific fields
  const [airline, setAirline] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [departureAirport, setDepartureAirport] = useState("");
  const [arrivalAirport, setArrivalAirport] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [arrivalDate, setArrivalDate] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [isLookingUpFlight, setIsLookingUpFlight] = useState(false);
  const [confirmationNumber, setConfirmationNumber] = useState("");
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [flightOptions, setFlightOptions] = useState<any[]>([]);
  const [showFlightOptions, setShowFlightOptions] = useState(false);
  
  // Hotel-specific fields
  const [checkInDate, setCheckInDate] = useState("");
  const [checkInTime, setCheckInTime] = useState("15:00"); // Default to 3pm
  const [checkOutDate, setCheckOutDate] = useState("");
  const [checkOutTime, setCheckOutTime] = useState("11:00"); // Default to 11am
  const [hotelAddress, setHotelAddress] = useState("");
  const [selectedHotelAddressData, setSelectedHotelAddressData] = useState<any>(null);
  const [roomType, setRoomType] = useState("");
  const [guests, setGuests] = useState("");
  const [amenities, setAmenities] = useState("");
  
  // Restaurant-specific fields
  const [reservationTime, setReservationTime] = useState("");
  const [partySize, setPartySize] = useState("");
  
  // Transport-specific fields
  const [transportType, setTransportType] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  
  // Train-specific fields
  const [trainOperator, setTrainOperator] = useState("");
  const [trainNumber, setTrainNumber] = useState("");
  const [trainDepartureStation, setTrainDepartureStation] = useState("");
  const [trainArrivalStation, setTrainArrivalStation] = useState("");
  const [trainDepartureTime, setTrainDepartureTime] = useState("");
  const [trainArrivalDate, setTrainArrivalDate] = useState("");
  const [trainArrivalTime, setTrainArrivalTime] = useState("");
  const [seatNumber, setSeatNumber] = useState("");
  const [carNumber, setCarNumber] = useState("");
  
  // Common fields across types
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [email, setEmail] = useState("");
  const [totalCost, setTotalCost] = useState("");
  const [carrierName, setCarrierName] = useState("");
  const [departureStation, setDepartureStation] = useState("");
  const [departureAddress, setDepartureAddress] = useState("");
  const [arrivalStation, setArrivalStation] = useState("");
  const [arrivalAddress, setArrivalAddress] = useState("");
  const [eventName, setEventName] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [endDateTime, setEndDateTime] = useState("");
  const [venue, setVenue] = useState("");
  const [address, setAddress] = useState("");
  const [selectedAddressData, setSelectedAddressData] = useState<any>(null);
  
  // Trip/Journey selector state
  const [selectedTripIdForBooking, setSelectedTripIdForBooking] = useState<number | null>(null);

  const { data: trip, isLoading } = useQuery<Trip>({
    queryKey: [`/api/trips/${tripId}`],
    enabled: !!tripId,
  });

  const { data: bookings = [] } = useQuery<TripActivity[]>({
    queryKey: [`/api/trips/${tripId}/bookings`],
    enabled: !!tripId,
  });
  
  // Fetch expenses for this trip
  const { data: expenses = [], isLoading: expensesLoading } = useQuery<ExpenseWithRelations[]>({
    queryKey: ['/api/expenses', { tripId }],
    enabled: !!tripId && !!user,
  });
  
  // Fetch expense report for this trip
  const { data: expenseReport, isLoading: reportLoading } = useQuery<ExpenseReport>({
    queryKey: ['/api/expenses/report', { tripId }],
    enabled: !!tripId && !!user,
  });
  
  // Fetch all trips for trip selector
  const { data: allTrips = [] } = useQuery<any[]>({
    queryKey: ['/api/trips'],
    enabled: !!user,
  });
  
  // Fetch all journeys for journey selector
  const { data: allJourneys = [] } = useQuery<any[]>({
    queryKey: ['/api/journeys'],
    enabled: !!user,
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

  // Fetch POI images for photo selection
  const { data: cityImages = [] } = useQuery<POIImage[]>({
    queryKey: [`/api/cities/${trip?.cityId}/poi-images`],
    enabled: showEditPhotoDialog && !!trip?.cityId,
  });

  // Update trip photo mutation
  const updatePhotoMutation = useMutation({
    mutationFn: async (imageData: POIImage) => {
      return apiRequest("PATCH", `/api/trips/${tripId}`, {
        imageUrl: imageData.imageUrl,
        imageAuthor: imageData.name,
      });
    },
    onSuccess: () => {
      toast({
        title: "Photo updated!",
        description: "Your trip photo has been changed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}`] });
      setShowEditPhotoDialog(false);
      setSelectedImage(null);
    },
  });

  const handleImageSelect = () => {
    if (selectedImage) {
      const imageData = {
        ...selectedImage,
        name: customImageForEdit 
          ? (customEditAttribution.trim() || null)  // Use custom attribution or null if blank for custom uploads
          : selectedImage.name,  // Use Unsplash photographer name for API images
      };
      updatePhotoMutation.mutate(imageData);
    }
  };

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

  // Smart matching logic: Find best matching trip/journey based on date, time, and location
  useEffect(() => {
    if (!activityDate) {
      setSelectedTripIdForBooking(tripId);
      return;
    }
    
    const bookingDate = new Date(activityDate);
    const bookingTime = activityTime || departureTime || checkInTime || '00:00';
    const bookingLocation = activityLocation || departureAirport || arrivalAirport || address || trip?.cityName || '';
    
    // IATA code to city mapping for better location matching
    const iataToCity: { [key: string]: string } = {
      'CAI': 'Cairo', 'LXR': 'Luxor', 'SSH': 'Sharm El Sheikh', 'HRG': 'Hurghada', 'ASW': 'Aswan',
      'IST': 'Istanbul', 'SAW': 'Istanbul', 'ESB': 'Ankara', 'AYT': 'Antalya',
      'DXB': 'Dubai', 'AUH': 'Abu Dhabi', 'DOH': 'Doha', 'JED': 'Jeddah', 'RUH': 'Riyadh',
      'LHR': 'London', 'LGW': 'London', 'CDG': 'Paris', 'ORY': 'Paris',
      'JFK': 'New York', 'LAX': 'Los Angeles', 'SFO': 'San Francisco', 'ORD': 'Chicago',
      'FRA': 'Frankfurt', 'MUC': 'Munich', 'FCO': 'Rome', 'BCN': 'Barcelona', 'MAD': 'Madrid',
      'AMS': 'Amsterdam', 'ZRH': 'Zurich', 'VIE': 'Vienna', 'ATH': 'Athens',
      'DEL': 'Delhi', 'BOM': 'Mumbai', 'BLR': 'Bangalore', 'HYD': 'Hyderabad',
      'HKG': 'Hong Kong', 'SIN': 'Singapore', 'NRT': 'Tokyo', 'ICN': 'Seoul',
      'SYD': 'Sydney', 'MEL': 'Melbourne', 'AKL': 'Auckland',
    };
    
    // Helper function to check if dates match
    const isDateInRange = (start: string, end: string) => {
      const startDate = new Date(start);
      const endDate = new Date(end);
      return bookingDate >= startDate && bookingDate <= endDate;
    };
    
    // Helper function to check location match (country or city) with IATA support
    const isLocationMatch = (location1: string, location2: string) => {
      if (!location1 || !location2) return false;
      
      // Normalize locations: convert IATA codes to city names
      let loc1 = location1.toUpperCase().trim();
      let loc2 = location2.toUpperCase().trim();
      
      // Convert IATA codes to city names
      if (loc1.length === 3 && iataToCity[loc1]) loc1 = iataToCity[loc1].toUpperCase();
      if (loc2.length === 3 && iataToCity[loc2]) loc2 = iataToCity[loc2].toUpperCase();
      
      // Check for match
      return loc1.includes(loc2) || loc2.includes(loc1);
    };
    
    // Step 1: Check journeys first (they group multiple trips)
    for (const journey of allJourneys) {
      // Get all trips in this journey
      const journeyTrips = journey.trips || [];
      
      for (const jTrip of journeyTrips) {
        if (!jTrip.startDate || !jTrip.endDate) continue;
        
        // Check date match
        if (isDateInRange(jTrip.startDate, jTrip.endDate)) {
          // Check location match - for flights, check both departure AND arrival
          const tripLocation = jTrip.cityName || jTrip.name || '';
          
          // For flights, check if either departure or arrival matches the trip location
          if (activityType === 'flight' && (departureAirport || arrivalAirport)) {
            const departureMatch = departureAirport && isLocationMatch(departureAirport, tripLocation);
            const arrivalMatch = arrivalAirport && isLocationMatch(arrivalAirport, tripLocation);
            
            if (departureMatch || arrivalMatch) {
              setSelectedTripIdForBooking(jTrip.id);
              return;
            }
          } else if (bookingLocation && tripLocation && isLocationMatch(bookingLocation, tripLocation)) {
            // For other activities, check general location
            setSelectedTripIdForBooking(jTrip.id);
            return;
          }
        }
      }
    }
    
    // Step 2: Check if current trip matches
    if (trip?.startDate && trip?.endDate && isDateInRange(trip.startDate, trip.endDate)) {
      setSelectedTripIdForBooking(tripId);
      return;
    }
    
    // Step 3: Find matching standalone trips
    const matchingTrip = allTrips.find((t: any) => {
      if (!t.startDate || !t.endDate) return false;
      if (!isDateInRange(t.startDate, t.endDate)) return false;
      
      // Check location match - for flights, check both departure AND arrival
      const tripLocation = t.cityName || t.name || '';
      
      if (activityType === 'flight' && (departureAirport || arrivalAirport)) {
        const departureMatch = departureAirport && isLocationMatch(departureAirport, tripLocation);
        const arrivalMatch = arrivalAirport && isLocationMatch(arrivalAirport, tripLocation);
        return departureMatch || arrivalMatch;
      } else if (bookingLocation && tripLocation) {
        return isLocationMatch(bookingLocation, tripLocation);
      }
      return true;
    });
    
    if (matchingTrip) {
      setSelectedTripIdForBooking(matchingTrip.id);
    } else {
      // Default to current trip
      setSelectedTripIdForBooking(tripId);
    }
  }, [activityDate, activityTime, activityLocation, departureTime, departureAirport, arrivalAirport, checkInTime, address, trip, allTrips, allJourneys, tripId]);

  const addActivityMutation = useMutation({
    mutationFn: async (activity: any) => {
      // Use the selected trip ID instead of current trip ID
      const targetTripId = selectedTripIdForBooking || tripId;
      return apiRequest("POST", `/api/trips/${targetTripId}/activities`, activity);
    },
    onSuccess: () => {
      toast({
        title: "Activity added!",
        description: "Your activity has been added to the itinerary.",
      });
      
      // Invalidate current trip
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/bookings`] });
      
      // Invalidate selected trip if different
      if (selectedTripIdForBooking && selectedTripIdForBooking !== tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${selectedTripIdForBooking}`] });
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${selectedTripIdForBooking}/bookings`] });
      }
      
      // Invalidate all trips and journeys to refresh hierarchy
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      
      setShowActivityDialog(false);
      resetActivityForm();
    },
    onError: (error: any) => {
      console.error("Error adding activity:", error);
      
      // Handle trip not found error specifically (check both error object and response data)
      const errorMessage = error?.message || error?.response?.data?.message || error?.data?.message || '';
      if (error?.code === 'TRIP_NOT_FOUND' || errorMessage.includes('no longer exists') || error?.status === 404) {
        toast({
          title: "Trip was deleted",
          description: "This trip was auto-deleted. Please create a new trip or refresh the page.",
          variant: "destructive",
        });
        // Refresh trips list
        queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
        queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
        // Close dialog and navigate to homepage
        setShowActivityDialog(false);
        window.location.href = '/';
      } else {
        toast({
          title: "Failed to add activity",
          description: errorMessage || "An error occurred",
          variant: "destructive",
        });
      }
    },
  });

  const resetActivityForm = () => {
    setActivityTitle("");
    setActivityDate("");
    setActivityTime("");
    setActivityLocation("");
    setActivityNotes("");
    setAirline("");
    setFlightNumber("");
    setDepartureAirport("");
    setArrivalAirport("");
    setLookupResult(null);
    setDepartureTime("");
    setArrivalDate("");
    setArrivalTime("");
    setConfirmationNumber("");
    setCheckInDate("");
    setCheckInTime("");
    setCheckOutDate("");
    setCheckOutTime("");
    setHotelAddress("");
    setReservationTime("");
    setPartySize("");
    setTransportType("");
    setPickupLocation("");
    setDropoffLocation("");
    setPickupTime("");
    setTrainOperator("");
    setTrainNumber("");
    setTrainDepartureStation("");
    setTrainArrivalStation("");
    setTrainDepartureTime("");
    setTrainArrivalDate("");
    setTrainArrivalTime("");
    setSeatNumber("");
    setCarNumber("");
    setPhone("");
    setWebsite("");
    setEmail("");
    setTotalCost("");
    setCarrierName("");
    setDepartureStation("");
    setDepartureAddress("");
    setArrivalStation("");
    setArrivalAddress("");
    setEventName("");
    setStartDateTime("");
    setEndDateTime("");
    setVenue("");
    setAddress("");
  };

  const { data: documents = [] } = useQuery<any[]>({
    queryKey: [`/api/trips/${tripId}/documents`],
    enabled: !!tripId && !!user,
  });

  const uploadDocumentsMutation = useMutation({
    mutationFn: async (files: FileList) => {
      if (!user) {
        throw new Error('Authentication required');
      }
      
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('documents', file);
      });
      
      const response = await fetch(`/api/trips/${tripId}/documents/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Upload failed');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Documents uploaded!",
        description: "Your documents have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/documents`] });
    },
    onError: (error: Error) => {
      toast({
        title: error.message === 'Authentication required' ? "Login required" : "Upload failed",
        description: error.message === 'Authentication required' ? "Please log in to upload documents." : "Failed to upload documents. Please try again.",
        variant: "destructive",
      });
    },
  });

  const createLinkDocumentMutation = useMutation({
    mutationFn: async (data: { title: string; url: string; description?: string }) => {
      return apiRequest("POST", `/api/trips/${tripId}/documents/link`, data);
    },
    onSuccess: () => {
      toast({
        title: "Link added!",
        description: "Link saved to your trip documents.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/documents`] });
      setLinkDocTitle("");
      setLinkDocUrl("");
      setLinkDocDescription("");
      setShowLinkDocDialog(false);
    },
    onError: () => {
      toast({
        title: "Failed to add link",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const createEmailDocumentMutation = useMutation({
    mutationFn: async (data: { title: string; emailSubject: string; emailFrom: string; emailBody: string; description?: string }) => {
      return apiRequest("POST", `/api/trips/${tripId}/documents/email`, data);
    },
    onSuccess: () => {
      toast({
        title: "Email saved!",
        description: "Email document added to your trip.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/documents`] });
      setEmailDocText("");
      setEmailDocSubject("");
      setEmailDocFrom("");
      setShowEmailDocDialog(false);
    },
    onError: () => {
      toast({
        title: "Failed to save email",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (docId: number) => {
      return apiRequest("DELETE", `/api/documents/${docId}`, {});
    },
    onSuccess: () => {
      toast({
        title: "Document deleted",
        description: "Document removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}/documents`] });
    },
    onError: () => {
      toast({
        title: "Failed to delete",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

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

  const handleFlightLookup = async () => {
    // If we have departure and arrival airports, use route-based search (more reliable)
    // This is the same API used by the working "Search Real-Time Flights" popup
    if (departureAirport && arrivalAirport) {
      setIsLookingUpFlight(true);
      
      try {
        // Lookup city names from airport codes first
        // The /api/flights/search endpoint expects city names, not codes
        // Wrap each lookup in try/catch to handle HTTP errors gracefully
        let depAirportData: any = null;
        let arrAirportData: any = null;
        
        try {
          depAirportData = await apiRequest('GET', `/api/airport/${departureAirport}`);
        } catch (error) {
          console.warn(`Airport lookup failed for ${departureAirport}:`, error);
          // Set to null so hardcoded mapping can be tried
          depAirportData = { found: false, city: null };
        }
        
        try {
          arrAirportData = await apiRequest('GET', `/api/airport/${arrivalAirport}`);
        } catch (error) {
          console.warn(`Airport lookup failed for ${arrivalAirport}:`, error);
          // Set to null so hardcoded mapping can be tried
          arrAirportData = { found: false, city: null };
        }
        
        // Use database city if found, otherwise fall back to hardcoded mapping
        // If neither works, stop the search to prevent sending invalid data
        let departureCity: string | null = depAirportData?.found ? depAirportData.city : null;
        let arrivalCity: string | null = arrAirportData?.found ? arrAirportData.city : null;
        
        // Try hardcoded mapping if database lookup failed
        if (!depAirportData?.found && COMMON_AIRPORTS[departureAirport]) {
          departureCity = COMMON_AIRPORTS[departureAirport];
          toast({
            title: "Using fallback data",
            description: `Airport ${departureAirport} not in database, using ${departureCity}.`,
            variant: "default"
          });
        }
        
        if (!arrAirportData?.found && COMMON_AIRPORTS[arrivalAirport]) {
          arrivalCity = COMMON_AIRPORTS[arrivalAirport];
          toast({
            title: "Using fallback data",
            description: `Airport ${arrivalAirport} not in database, using ${arrivalCity}.`,
            variant: "default"
          });
        }
        
        // Guard: Don't proceed if we don't have valid city names
        // This prevents sending airport codes to the search API
        if (!departureCity || !arrivalCity) {
          const missingAirports = [];
          if (!departureCity) missingAirports.push(departureAirport);
          if (!arrivalCity) missingAirports.push(arrivalAirport);
          
          toast({
            title: "Airport lookup failed",
            description: `Could not find city for ${missingAirports.join(', ')}. Please enter flight details manually.`,
            variant: "default"
          });
          return; // Stop here - don't make the search request
        }
        
        const searchParams = {
          departureCity: departureCity,
          arrivalCity: arrivalCity,
          date: activityDate || new Date().toISOString().split('T')[0],
          airline: airline || undefined
        };
        
        const response = await apiRequest('POST', '/api/flights/search', searchParams);
        
        if (response.flights && response.flights.length > 0) {
          // Convert flight search results to lookup format
          // Preserve timezone information from the API response
          const formattedFlights = response.flights.map((flight: any) => ({
            airline: flight.airline,
            flightNumber: flight.flightNumber,
            airlineIata: flight.airlineIata,
            airlineLogoUrl: flight.airlineLogoUrl,
            departureAirport: flight.departureAirport.iata,
            arrivalAirport: flight.arrivalAirport.iata,
            departureCity: flight.departureAirport.name,
            arrivalCity: flight.arrivalAirport.name,
            // Preserve original time format with timezone info
            departureTime: flight.departureTimeDisplay || flight.departureTime,
            arrivalTime: flight.arrivalTimeDisplay || flight.arrivalTime,
            departureTimeScheduled: flight.departureTime,
            arrivalTimeScheduled: flight.arrivalTime,
            duration: flight.duration ? `${Math.floor(flight.duration / 60)}h ${flight.duration % 60}m` : undefined,
            aircraft: flight.aircraft
          }));
          
          if (formattedFlights.length > 1) {
            setFlightOptions(formattedFlights);
            setShowFlightOptions(true);
            toast({
              title: `${formattedFlights.length} flights found`,
              description: "Please select the correct flight",
            });
          } else {
            selectFlightOption(formattedFlights[0]);
          }
        } else {
          toast({
            title: "No flights found",
            description: response.searchDetails?.message || "Try entering details manually or check the route",
            variant: "destructive"
          });
        }
      } catch (error: any) {
        console.error("Flight search error:", error);
        toast({
          title: "Search failed",
          description: "Please enter the flight details manually",
          variant: "destructive"
        });
      } finally {
        setIsLookingUpFlight(false);
      }
      return;
    }
    
    // Fallback: If we have airline + flight number but not airports, use old lookup method
    if (!airline || !flightNumber) {
      toast({
        title: "Missing information",
        description: "Please enter departure/arrival airports OR airline and flight number",
        variant: "destructive"
      });
      return;
    }

    setIsLookingUpFlight(true);
    
    try {
      const response = await apiRequest('POST', '/api/flights/lookup', {
        airline: airline,
        flightNumber: flightNumber,
        date: activityDate || new Date().toISOString().split('T')[0]
      });

      if (response.success && response.flights && response.flights.length > 0) {
        // Check if there are multiple flight options
        if (response.multipleOptions && response.flights.length > 1) {
          setFlightOptions(response.flights);
          setShowFlightOptions(true);
          toast({
            title: `${response.flights.length} flights found`,
            description: "Please select the correct departure time",
          });
        } else {
          // Single flight - auto-fill immediately
          selectFlightOption(response.flights[0]);
        }
      } else {
        setLookupResult(null);
        setFlightOptions([]);
        toast({
          title: "Flight not found",
          description: response.message || "Please enter the details manually",
          variant: "destructive"
        });
      }
    } catch (error: any) {
      console.error("Flight lookup error:", error);
      toast({
        title: "Lookup failed",
        description: "Please enter the flight details manually",
        variant: "destructive"
      });
    } finally {
      setIsLookingUpFlight(false);
    }
  };

  const selectFlightOption = (flight: any) => {
    // Save full lookup result
    setLookupResult(flight);
    
    // Auto-fill the form with flight details
    setDepartureAirport(flight.departureAirport);
    setArrivalAirport(flight.arrivalAirport);
    setDepartureTime(flight.departureTime);
    setArrivalTime(flight.arrivalTime);
    
    // CRITICAL FIX: Set airline and flight number from lookup result with fallbacks
    // Support multiple API provider formats (marketingCarrier, operatingCarrier, etc.)
    const airlineName = flight.airline || 
                        flight.marketingCarrier?.name || 
                        flight.operatingCarrier?.name || 
                        '';
    const flightNum = flight.flightNumber || 
                      flight.marketingCarrier?.flightNumber || 
                      flight.operatingCarrier?.flightNumber || 
                      '';
    
    setAirline(airlineName);
    setFlightNumber(flightNum);
    
    // Close the selection dialog
    setShowFlightOptions(false);
    
    // Build description with aircraft and duration
    let description = `${flight.departureAirport} → ${flight.arrivalAirport}`;
    if (flight.aircraft) {
      description += ` • ${flight.aircraft}`;
    }
    if (flight.duration) {
      description += ` • ${flight.duration}`;
    }
    
    toast({
      title: "Flight found!",
      description,
    });
  };

  const handleAddActivity = async () => {
    // Build payload based on activity type
    let payload: any = {
      type: activityType,
      date: activityDate,
      time: activityTime,
      location: activityLocation,
      notes: activityNotes,
    };

    // Type-specific validation and payload construction
    if (activityType === 'flight') {
      if (!activityDate || !departureAirport || !arrivalAirport) {
        toast({
          title: "Missing information",
          description: "Please provide departure date and airport codes (departure/arrival).",
          variant: "destructive",
        });
        return;
      }
      
      // Flight number is now optional - warn if airline is provided without number
      if (airline && !flightNumber) {
        toast({
          title: "Tip",
          description: "You can add the flight number later to enable flight tracking.",
        });
      }
      
      // Build title - handle optional airline/flight number
      let titleParts = [`${departureAirport} → ${arrivalAirport}`];
      if (airline && flightNumber) {
        titleParts.push(`${airline} ${flightNumber}`);
      } else if (airline) {
        titleParts.push(airline);
      } else if (flightNumber) {
        titleParts.push(flightNumber);
      }
      payload.title = titleParts.join(' - ');
      payload.confirmationNumber = confirmationNumber;
      
      // Lookup city names from airport codes
      try {
        const departureData = await apiRequest('GET', `/api/airport/${departureAirport}`);
        const arrivalData = await apiRequest('GET', `/api/airport/${arrivalAirport}`);
        
        // Structure flight data in nested format matching AI parser
        payload.details = {
          airline: airline,
          ...(flightNumber && { flightNumber: flightNumber }),
          // Include airline IATA code from lookup for logo display
          ...(lookupResult?.airlineIata && { airlineIata: lookupResult.airlineIata }),
          departure: {
            airport: departureAirport,
            city: departureData.city,
            time: departureTime || 'N/A',
            // Include all lookup time variants if available
            ...(lookupResult && {
              scheduledTime: lookupResult.departureTimeScheduled,
              estimatedTime: lookupResult.departureTimeEstimated,
              actualTime: lookupResult.departureTimeActual,
            })
          },
          arrival: {
            airport: arrivalAirport,
            city: arrivalData.city,
            time: arrivalTime || 'N/A',
            date: arrivalDate || activityDate,
            // Include all lookup time variants if available
            ...(lookupResult && {
              scheduledTime: lookupResult.arrivalTimeScheduled,
              estimatedTime: lookupResult.arrivalTimeEstimated,
              actualTime: lookupResult.arrivalTimeActual,
            })
          },
          // Include lookup metadata if available
          ...(lookupResult && {
            status: lookupResult.status,
            aircraft: lookupResult.aircraft,
            duration: lookupResult.duration,
            gate: lookupResult.gate,
            terminal: lookupResult.terminal,
          })
        };
      } catch (error) {
        // Fallback if city lookup fails - use "Unknown" instead of airport code
        // to prevent sending invalid data to flight search APIs
        toast({
          title: "Warning",
          description: "Could not lookup airport cities. Saving with incomplete data.",
          variant: "default"
        });
        
        payload.details = {
          airline: airline,
          ...(flightNumber && { flightNumber: flightNumber }),
          // Include airline IATA code from lookup for logo display
          ...(lookupResult?.airlineIata && { airlineIata: lookupResult.airlineIata }),
          departure: {
            airport: departureAirport,
            city: "Unknown",
            time: departureTime || 'N/A',
            // Include all lookup time variants if available
            ...(lookupResult && {
              scheduledTime: lookupResult.departureTimeScheduled,
              estimatedTime: lookupResult.departureTimeEstimated,
              actualTime: lookupResult.departureTimeActual,
            })
          },
          arrival: {
            airport: arrivalAirport,
            city: "Unknown",
            time: arrivalTime || 'N/A',
            date: arrivalDate || activityDate,
            // Include all lookup time variants if available
            ...(lookupResult && {
              scheduledTime: lookupResult.arrivalTimeScheduled,
              estimatedTime: lookupResult.arrivalTimeEstimated,
              actualTime: lookupResult.arrivalTimeActual,
            })
          },
          // Include lookup metadata if available
          ...(lookupResult && {
            status: lookupResult.status,
            aircraft: lookupResult.aircraft,
            duration: lookupResult.duration,
            gate: lookupResult.gate,
            terminal: lookupResult.terminal,
          })
        };
      }
      payload.startTime = departureTime; // Keep for backward compatibility
    } else if (activityType === 'hotel') {
      if (!activityTitle || !checkInDate) {
        toast({
          title: "Missing information",
          description: "Please provide lodging name and check-in date.",
          variant: "destructive",
        });
        return;
      }
      payload.title = activityTitle;
      payload.date = checkInDate; // Map checkInDate to the main date field
      payload.location = hotelAddress; // Use hotel-specific address state
      payload.confirmation = confirmationNumber;
      
      // Store all hotel-specific details in the details object
      payload.details = {
        ...payload.details,
        checkInDate,
        checkInTime,
        checkOutDate,
        checkOutTime,
        hotelAddress,
        phone,
        website,
        email,
        totalCost,
        roomType,
        guests,
        amenities,
      };
      
      // Include extracted city data from address autocomplete
      if (selectedHotelAddressData) {
        payload.details = {
          ...payload.details,
          city: selectedHotelAddressData.city || "",
          state: selectedHotelAddressData.state || "",
          country: selectedHotelAddressData.country || "",
          latitude: selectedHotelAddressData.latitude,
          longitude: selectedHotelAddressData.longitude,
          postcode: selectedHotelAddressData.postcode || "",
        };
      }
    } else if (activityType === 'restaurant') {
      if (!activityTitle || !activityDate) {
        toast({
          title: "Missing information",
          description: "Please provide restaurant name and date.",
          variant: "destructive",
        });
        return;
      }
      payload.title = activityTitle;
      payload.reservationTime = reservationTime;
      payload.partySize = partySize;
      payload.address = address;
      payload.phone = phone;
      payload.website = website;
      payload.email = email;
      payload.confirmation = confirmationNumber;
      payload.totalCost = totalCost;
    } else if (activityType === 'activity') {
      if (!eventName || !activityDate) {
        toast({
          title: "Missing information",
          description: "Please provide event name and start date.",
          variant: "destructive",
        });
        return;
      }
      payload.title = eventName;
      payload.eventName = eventName;
      payload.startDateTime = startDateTime;
      payload.endDateTime = endDateTime;
      payload.venue = venue;
      payload.address = address;
      payload.phone = phone;
      payload.website = website;
      payload.email = email;
      payload.confirmation = confirmationNumber;
      payload.totalCost = totalCost;
    } else if (activityType === 'transport') {
      if (!carrierName || !activityDate) {
        toast({
          title: "Missing information",
          description: "Please provide carrier name and departure date.",
          variant: "destructive",
        });
        return;
      }
      payload.title = carrierName;
      payload.carrierName = carrierName;
      payload.transportType = transportType;
      payload.pickupLocation = pickupLocation;
      payload.dropoffLocation = dropoffLocation;
      payload.pickupTime = pickupTime;
      payload.departureTime = departureTime;
      payload.arrivalDate = arrivalDate;
      payload.arrivalTime = arrivalTime;
      payload.confirmation = confirmationNumber;
      payload.totalCost = totalCost;
      payload.departureStation = departureStation;
      payload.departureAddress = departureAddress;
      payload.arrivalStation = arrivalStation;
      payload.arrivalAddress = arrivalAddress;
    } else if (activityType === 'train') {
      if (!trainOperator || !trainNumber || !activityDate) {
        toast({
          title: "Missing information",
          description: "Please provide train operator, train number, and departure date.",
          variant: "destructive",
        });
        return;
      }
      payload.title = `${trainOperator} ${trainNumber}`;
      payload.trainOperator = trainOperator;
      payload.trainNumber = trainNumber;
      payload.departureStation = trainDepartureStation;
      payload.arrivalStation = trainArrivalStation;
      payload.departureTime = trainDepartureTime;
      payload.arrivalDate = trainArrivalDate;
      payload.arrivalTime = trainArrivalTime;
      payload.seatNumber = seatNumber;
      payload.carNumber = carNumber;
      payload.confirmation = confirmationNumber;
      payload.totalCost = totalCost;
      payload.location = trainDepartureStation || trainArrivalStation || ''; // For smart matching
    }

    addActivityMutation.mutate(payload);
  };

  const activityIcons = {
    flight: Plane,
    hotel: Hotel,
    restaurant: MapPin,
    activity: Activity,
    transport: Car,
    train: Train,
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
    ? Math.ceil((new Date(trip.startDate + 'T00:00:00').getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <SEOHead />

      {/* Header with Background Image */}
      <div 
        className="relative h-72 bg-cover bg-center"
        style={{
          backgroundImage: trip.imageUrl ? `url(${trip.imageUrl})` : 'linear-gradient(135deg, #0ea5e9 0%, #22c55e 100%)',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        
        {/* Navigation */}
        <div 
          className="absolute left-0 right-0 p-4 flex items-center justify-between container-safe"
          style={{ top: 'env(safe-area-inset-top, 0px)' }}
        >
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
              onClick={() => setShowEditPhotoDialog(true)}
              className="text-white hover:bg-white/20"
              data-testid="button-edit-photo"
            >
              <ImageIcon className="h-5 w-5" />
            </Button>
            <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/20"
                  data-testid="button-share-trip"
                >
                  <Share2 className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Share Trip</DialogTitle>
                  <DialogDescription>
                    Share this trip with friends and family
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Share Link</label>
                    <div className="flex gap-2">
                      <Input 
                        value={`${window.location.origin}/share/${tripId}`}
                        readOnly
                        className="flex-1"
                      />
                      <Button
                        onClick={copyShareUrl}
                        variant="outline"
                        size="sm"
                      >
                        {shareUrlCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                    <p className="text-xs text-gray-500">Anyone with this link can view your trip</p>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {trip.journeyId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/location/map/${trip.journeyId}`)}
                className="text-white hover:bg-white/20"
                data-testid="button-live-location"
                title="Live Location Sharing"
              >
                <MapPin className="h-5 w-5 fill-white" />
              </Button>
            )}

            <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/20"
                  data-testid="button-trip-settings"
                >
                  <Settings className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Trip Settings</DialogTitle>
                  <DialogDescription>
                    Manage your trip preferences
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-medium">Display</h3>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Temperature Unit</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newValue = !isCelsius;
                          setIsCelsius(newValue);
                          localStorage.setItem('preferredTempUnit', newValue ? 'C' : 'F');
                        }}
                      >
                        {isCelsius ? '°C Celsius' : '°F Fahrenheit'}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-medium">Privacy</h3>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium">Trip Visibility</div>
                        <div className="text-xs text-gray-500">Who can see this trip</div>
                      </div>
                      <Badge variant="secondary">
                        <Eye className="h-3 w-3 mr-1" />
                        Private
                      </Badge>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={showEditTripDialog} onOpenChange={setShowEditTripDialog}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Edit Trip Details</DialogTitle>
                  <DialogDescription>
                    Update your trip name, description, and dates
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Trip Name</label>
                    <Input
                      defaultValue={trip?.name || ''}
                      placeholder="Enter trip name"
                      id="edit-trip-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Description</label>
                    <textarea
                      defaultValue={trip?.description || ''}
                      placeholder="Add a description"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      id="edit-trip-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Start Date</label>
                      <Input
                        type="date"
                        defaultValue={trip?.startDate || ''}
                        id="edit-trip-start-date"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">End Date</label>
                      <Input
                        type="date"
                        defaultValue={trip?.endDate || ''}
                        id="edit-trip-end-date"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowEditTripDialog(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={async () => {
                        const name = (document.getElementById('edit-trip-name') as HTMLInputElement)?.value;
                        const description = (document.getElementById('edit-trip-description') as HTMLTextAreaElement)?.value;
                        const startDate = (document.getElementById('edit-trip-start-date') as HTMLInputElement)?.value;
                        const endDate = (document.getElementById('edit-trip-end-date') as HTMLInputElement)?.value;

                        try {
                          await apiRequest('PATCH', `/api/trips/${tripId}`, {
                            name: name || trip?.name,
                            description: description || null,
                            startDate: startDate || null,
                            endDate: endDate || null,
                          });

                          queryClient.invalidateQueries({ queryKey: ['/api/trips', tripId] });
                          toast({
                            title: "Trip Updated",
                            description: "Your trip details have been updated successfully",
                          });
                          setShowEditTripDialog(false);
                        } catch (error) {
                          toast({
                            title: "Update Failed",
                            description: "Failed to update trip details. Please try again.",
                            variant: "destructive",
                          });
                        }
                      }}
                    >
                      Save Changes
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <DropdownMenu open={showMoreMenu} onOpenChange={setShowMoreMenu}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/20"
                  data-testid="button-more"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => {
                  setShowMoreMenu(false);
                  setShowEditPhotoDialog(true);
                }}>
                  <Camera className="h-4 w-4 mr-2" />
                  Change Cover Photo
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => {
                  setShowMoreMenu(false);
                  setShowEditTripDialog(true);
                }}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Trip Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => {
                  setShowMoreMenu(false);
                  setShowShareDialog(true);
                }}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Invite Collaborators
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => {
                  setShowMoreMenu(false);
                  toast({
                    title: "Archive Trip",
                    description: "Archive feature coming soon!",
                  });
                }}>
                  <Archive className="h-4 w-4 mr-2" />
                  Archive Trip
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (confirm('Are you sure you want to delete this trip? This cannot be undone.')) {
                      toast({
                        title: "Delete Trip",
                        description: "Delete feature coming soon!",
                        variant: "destructive",
                      });
                    }
                  }}
                  className="text-red-600 focus:text-red-600"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Trip
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
                  {format(new Date(trip.startDate + 'T00:00:00'), "MMM d")}
                  {trip.endDate && ` → ${format(new Date(trip.endDate + 'T00:00:00'), "MMM d")}`}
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
                  <button 
                    onClick={() => {
                      const newValue = !isCelsius;
                      setIsCelsius(newValue);
                      localStorage.setItem('preferredTempUnit', newValue ? 'C' : 'F');
                    }}
                    className="hover:underline cursor-pointer"
                    data-testid="button-temp-toggle"
                  >
                    {isCelsius 
                      ? `${cityInfo.temperature}°C` 
                      : `${Math.round((cityInfo.temperature * 9/5) + 32)}°F`
                    }
                  </button>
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
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add to Itinerary</DialogTitle>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  {activityType ? `Adding ${activityType} - Fill out the form below` : 'Select a booking type below to get started'}
                </p>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                {/* Import Options */}
                <div className="pb-4 border-b border-gray-200 dark:border-gray-700">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Import Booking</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      className="justify-start hover:bg-sky-50 hover:border-sky-300 dark:hover:bg-sky-900/20"
                      onClick={() => setShowEmailImportDialog(true)}
                      data-testid="button-import-email"
                    >
                      <Mail className="h-4 w-4 mr-2 text-sky-600" />
                      Email
                    </Button>
                    <Button
                      variant="outline"
                      className="justify-start hover:bg-orange-50 hover:border-orange-300 dark:hover:bg-orange-900/20"
                      onClick={() => setShowTripItDialog(true)}
                      data-testid="button-import-tripit"
                    >
                      <Download className="h-4 w-4 mr-2 text-orange-600" />
                      TripIt
                    </Button>
                  </div>
                </div>

                {/* Manual Entry */}
                <div>
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Add Manually</h3>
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
                </div>

                {/* Trip/Journey Selector */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                    Add to Trip or Journey
                  </label>
                  <Select 
                    value={selectedTripIdForBooking?.toString() || tripId?.toString() || ""} 
                    onValueChange={(value) => setSelectedTripIdForBooking(parseInt(value))}
                  >
                    <SelectTrigger data-testid="select-trip">
                      <SelectValue placeholder="Select a trip or journey" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Current Trip */}
                      <SelectItem value={tripId?.toString() || ""}>
                        {trip?.cityName || trip?.name} (Current)
                      </SelectItem>
                      
                      {/* Journeys with their trips */}
                      {allJourneys.map((journey: any) => {
                        const journeyTrips = journey.trips || [];
                        return journeyTrips.map((jTrip: any) => (
                          <SelectItem key={jTrip.id} value={jTrip.id.toString()}>
                            🗺️ {journey.name} → {jTrip.cityName || jTrip.name} ({jTrip.startDate ? new Date(jTrip.startDate).toLocaleDateString() : 'No date'})
                          </SelectItem>
                        ));
                      })}
                      
                      {/* Standalone Trips */}
                      {allTrips
                        .filter((t: any) => t.id !== tripId && !t.journeyId) // Only standalone trips
                        .map((t: any) => (
                          <SelectItem key={t.id} value={t.id.toString()}>
                            {t.cityName || t.name} ({t.startDate ? new Date(t.startDate).toLocaleDateString() : 'No date'})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {selectedTripIdForBooking !== tripId && (
                    <p className="text-xs text-sky-600 dark:text-sky-400 mt-1">
                      ✓ Smart match: This booking will be added based on date and location
                    </p>
                  )}
                </div>

                {/* Type-Specific Forms */}
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {activityType === 'flight' && (
                    <>
                      <Input
                        placeholder="Departure Date*"
                        type="date"
                        value={activityDate}
                        onChange={(e) => setActivityDate(e.target.value)}
                        data-testid="input-departure-date"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="From (Airport Code)*"
                          value={departureAirport}
                          onChange={(e) => setDepartureAirport(e.target.value.toUpperCase())}
                          maxLength={3}
                          data-testid="input-departure-airport"
                        />
                        <Input
                          placeholder="To (Airport Code)*"
                          value={arrivalAirport}
                          onChange={(e) => setArrivalAirport(e.target.value.toUpperCase())}
                          maxLength={3}
                          data-testid="input-arrival-airport"
                        />
                      </div>
                      <Input
                        placeholder="Airline*"
                        value={airline}
                        onChange={(e) => setAirline(e.target.value)}
                        data-testid="input-airline"
                      />
                      <div className="flex gap-2">
                        <Input
                          placeholder="Flight Number (Optional)"
                          value={flightNumber}
                          onChange={(e) => setFlightNumber(e.target.value)}
                          data-testid="input-flight-number"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleFlightLookup}
                          disabled={!airline || isLookingUpFlight}
                          className="whitespace-nowrap"
                          data-testid="button-lookup-flight"
                        >
                          {isLookingUpFlight ? "Looking up..." : "Lookup"}
                        </Button>
                      </div>
                      
                      {lookupResult && (
                        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3 space-y-3">
                          <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium">
                            <Check className="h-4 w-4" />
                            <span>Flight Found</span>
                          </div>
                          
                          {/* Airline Logo & Name */}
                          {(lookupResult.airlineLogoUrl || lookupResult.airline) && (
                            <div className="flex items-center gap-2 pb-2 border-b border-green-200 dark:border-green-800">
                              {lookupResult.airlineLogoUrl && (
                                <img 
                                  src={lookupResult.airlineLogoUrl} 
                                  alt={lookupResult.airline} 
                                  className="h-8 w-auto object-contain"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              )}
                              <div>
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {lookupResult.airline}
                                </div>
                                {lookupResult.flightNumber && (
                                  <div className="text-xs text-gray-600 dark:text-gray-400">
                                    Flight {lookupResult.flightNumber}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                          
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            {lookupResult.aircraft && (
                              <div>
                                <div className="text-gray-500 dark:text-gray-400">Aircraft</div>
                                <div className="font-medium">{lookupResult.aircraft}</div>
                              </div>
                            )}
                            {lookupResult.duration && (
                              <div>
                                <div className="text-gray-500 dark:text-gray-400">Duration</div>
                                <div className="font-medium">{lookupResult.duration}</div>
                              </div>
                            )}
                            {lookupResult.status && (
                              <div>
                                <div className="text-gray-500 dark:text-gray-400">Status</div>
                                <div className="font-medium">{lookupResult.status}</div>
                              </div>
                            )}
                            {lookupResult.terminal && (
                              <div>
                                <div className="text-gray-500 dark:text-gray-400">Terminal</div>
                                <div className="font-medium">{lookupResult.terminal}</div>
                              </div>
                            )}
                            {lookupResult.gate && (
                              <div>
                                <div className="text-gray-500 dark:text-gray-400">Gate</div>
                                <div className="font-medium">{lookupResult.gate}</div>
                              </div>
                            )}
                          </div>

                          <div className="space-y-2 text-sm border-t border-green-200 dark:border-green-800 pt-2">
                            <div>
                              <div className="text-gray-500 dark:text-gray-400 mb-1">Departure Times</div>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600 dark:text-gray-300">Scheduled:</span>
                                  <span className="font-medium">{lookupResult.departureTimeScheduled}</span>
                                </div>
                                {lookupResult.departureTimeEstimated && (
                                  <div className="flex justify-between text-blue-600 dark:text-blue-400">
                                    <span>Estimated:</span>
                                    <span className="font-medium">{lookupResult.departureTimeEstimated}</span>
                                  </div>
                                )}
                                {lookupResult.departureTimeActual && (
                                  <div className="flex justify-between text-green-600 dark:text-green-400">
                                    <span>Actual:</span>
                                    <span className="font-medium">{lookupResult.departureTimeActual}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div>
                              <div className="text-gray-500 dark:text-gray-400 mb-1">Arrival Times</div>
                              <div className="space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-gray-600 dark:text-gray-300">Scheduled:</span>
                                  <span className="font-medium">{lookupResult.arrivalTimeScheduled}</span>
                                </div>
                                {lookupResult.arrivalTimeEstimated && (
                                  <div className="flex justify-between text-blue-600 dark:text-blue-400">
                                    <span>Estimated:</span>
                                    <span className="font-medium">{lookupResult.arrivalTimeEstimated}</span>
                                  </div>
                                )}
                                {lookupResult.arrivalTimeActual && (
                                  <div className="flex justify-between text-green-600 dark:text-green-400">
                                    <span>Actual:</span>
                                    <span className="font-medium">{lookupResult.arrivalTimeActual}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Multiple Flight Options Dialog */}
                      <Dialog open={showFlightOptions} onOpenChange={setShowFlightOptions}>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Select Flight</DialogTitle>
                            <DialogDescription>
                              Multiple flights found for {airline} {flightNumber}. Please select the correct departure time:
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-3">
                            {flightOptions.map((flight, index) => (
                              <Card 
                                key={index}
                                className="cursor-pointer hover:border-sky-500 transition-colors"
                                onClick={() => selectFlightOption(flight)}
                              >
                                <CardContent className="p-4">
                                  <div className="flex items-start justify-between">
                                    <div className="space-y-2 flex-1">
                                      <div className="flex items-center gap-2">
                                        <Plane className="h-4 w-4 text-sky-600" />
                                        <span className="font-bold">{flight.departureAirport} → {flight.arrivalAirport}</span>
                                        <Badge variant="outline">{flight.status}</Badge>
                                      </div>
                                      
                                      <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                          <div className="text-gray-500 dark:text-gray-400 text-xs">Departure</div>
                                          <div className="font-medium">{flight.departureTime}</div>
                                        </div>
                                        <div>
                                          <div className="text-gray-500 dark:text-gray-400 text-xs">Arrival</div>
                                          <div className="font-medium">{flight.arrivalTime}</div>
                                        </div>
                                      </div>
                                      
                                      <div className="grid grid-cols-3 gap-2 text-xs">
                                        {flight.aircraft && (
                                          <div>
                                            <span className="text-gray-500 dark:text-gray-400">Aircraft:</span>
                                            <span className="ml-1 font-medium">{flight.aircraft}</span>
                                          </div>
                                        )}
                                        {flight.duration && (
                                          <div>
                                            <span className="text-gray-500 dark:text-gray-400">Duration:</span>
                                            <span className="ml-1 font-medium">{flight.duration}</span>
                                          </div>
                                        )}
                                        {flight.terminal && (
                                          <div>
                                            <span className="text-gray-500 dark:text-gray-400">Terminal:</span>
                                            <span className="ml-1 font-medium">{flight.terminal}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <Button variant="outline" size="sm" className="ml-2">
                                      Select
                                    </Button>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      <Input
                        placeholder="Confirmation"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                    </>
                  )}

                  {activityType === 'hotel' && (
                    <>
                      <Input
                        placeholder="Lodging Name*"
                        value={activityTitle}
                        onChange={(e) => setActivityTitle(e.target.value)}
                        data-testid="input-lodging-name"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 dark:text-gray-400">Check In Date and Time</label>
                          <Input
                            type="date"
                            value={checkInDate}
                            onChange={(e) => setCheckInDate(e.target.value)}
                            data-testid="input-checkin-date"
                          />
                        </div>
                        <Input
                          type="time"
                          value={checkInTime}
                          onChange={(e) => setCheckInTime(e.target.value)}
                          className="mt-5"
                          data-testid="input-checkin-time"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-gray-500 dark:text-gray-400">Checkout Date and Time</label>
                          <Input
                            type="date"
                            value={checkOutDate}
                            min={checkInDate || undefined}
                            onChange={(e) => setCheckOutDate(e.target.value)}
                            data-testid="input-checkout-date"
                          />
                        </div>
                        <Input
                          type="time"
                          value={checkOutTime}
                          onChange={(e) => setCheckOutTime(e.target.value)}
                          className="mt-5"
                          data-testid="input-checkout-time"
                        />
                      </div>
                      <AddressAutocomplete
                        value={hotelAddress}
                        onChange={(value) => {
                          setHotelAddress(value);
                          // Reset selected data if user manually types (not from selection)
                          if (selectedHotelAddressData && value !== selectedHotelAddressData.formattedAddress) {
                            setSelectedHotelAddressData(null);
                          }
                        }}
                        onAddressSelect={(result) => {
                          setHotelAddress(result.formattedAddress);
                          setSelectedHotelAddressData(result);
                        }}
                        onError={(error) => {
                          toast({ title: "Address search error", description: error, variant: "destructive" });
                        }}
                        placeholder="Address"
                        testId="input-hotel-address"
                      />
                      <Input
                        placeholder="Phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        data-testid="input-phone"
                      />
                      <Input
                        placeholder="Website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        data-testid="input-website"
                      />
                      <Input
                        placeholder="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        data-testid="input-email"
                      />
                      <Input
                        placeholder="Confirmation"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">
                          $
                        </span>
                        <Input
                          placeholder="Total Cost"
                          value={totalCost}
                          onChange={(e) => setTotalCost(e.target.value)}
                          className="pl-7"
                          data-testid="input-total-cost"
                        />
                      </div>
                    </>
                  )}

                  {activityType === 'restaurant' && (
                    <>
                      <Input
                        placeholder="Restaurant*"
                        value={activityTitle}
                        onChange={(e) => setActivityTitle(e.target.value)}
                        data-testid="input-restaurant-name"
                      />
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={activityDate}
                            onChange={(e) => setActivityDate(e.target.value)}
                            data-testid="input-restaurant-date"
                          />
                          <Input
                            type="time"
                            value={activityTime}
                            onChange={(e) => setActivityTime(e.target.value)}
                            data-testid="input-restaurant-time"
                          />
                        </div>
                      </div>
                      <Input
                        placeholder="Address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        data-testid="input-address"
                      />
                      <Input
                        placeholder="Phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        data-testid="input-phone"
                      />
                      <Input
                        placeholder="Website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        data-testid="input-website"
                      />
                      <Input
                        placeholder="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        data-testid="input-email"
                      />
                      <Input
                        placeholder="Confirmation"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                      <Input
                        placeholder="Total Cost"
                        value={totalCost}
                        onChange={(e) => setTotalCost(e.target.value)}
                        data-testid="input-total-cost"
                      />
                    </>
                  )}

                  {activityType === 'activity' && (
                    <>
                      <Input
                        placeholder="Event Name*"
                        value={eventName}
                        onChange={(e) => setEventName(e.target.value)}
                        data-testid="input-event-name"
                      />
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Start Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={activityDate}
                            onChange={(e) => setActivityDate(e.target.value)}
                            data-testid="input-start-date"
                          />
                          <Input
                            type="time"
                            value={activityTime}
                            onChange={(e) => setActivityTime(e.target.value)}
                            data-testid="input-start-time"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">End Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={endDateTime}
                            onChange={(e) => setEndDateTime(e.target.value)}
                            data-testid="input-end-date"
                          />
                          <Input
                            type="time"
                            value={pickupTime}
                            onChange={(e) => setPickupTime(e.target.value)}
                            data-testid="input-end-time"
                          />
                        </div>
                      </div>
                      <Input
                        placeholder="Venue"
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        data-testid="input-venue"
                      />
                      <Input
                        placeholder="Address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        data-testid="input-address"
                      />
                      <Input
                        placeholder="Phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        data-testid="input-phone"
                      />
                      <Input
                        placeholder="Website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        data-testid="input-website"
                      />
                      <Input
                        placeholder="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        data-testid="input-email"
                      />
                      <Input
                        placeholder="Confirmation"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                      <Input
                        placeholder="Total Cost"
                        value={totalCost}
                        onChange={(e) => setTotalCost(e.target.value)}
                        data-testid="input-total-cost"
                      />
                    </>
                  )}

                  {activityType === 'transport' && (
                    <>
                      <Input
                        placeholder="Carrier Name"
                        value={carrierName}
                        onChange={(e) => setCarrierName(e.target.value)}
                        data-testid="input-carrier-name"
                      />
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Departure Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={activityDate}
                            onChange={(e) => setActivityDate(e.target.value)}
                            data-testid="input-departure-date"
                          />
                          <Input
                            type="time"
                            value={departureTime}
                            onChange={(e) => setDepartureTime(e.target.value)}
                            data-testid="input-departure-time"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Arrival Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={arrivalDate}
                            onChange={(e) => setArrivalDate(e.target.value)}
                            data-testid="input-arrival-date"
                          />
                          <Input
                            type="time"
                            value={arrivalTime}
                            onChange={(e) => setArrivalTime(e.target.value)}
                            data-testid="input-arrival-time"
                          />
                        </div>
                      </div>
                      <Input
                        placeholder="Confirmation"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                      <Input
                        placeholder="Total Cost"
                        value={totalCost}
                        onChange={(e) => setTotalCost(e.target.value)}
                        data-testid="input-total-cost"
                      />
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">DEPARTURE STATION</h4>
                        <Input
                          placeholder="Departure Station"
                          value={departureStation}
                          onChange={(e) => setDepartureStation(e.target.value)}
                          data-testid="input-departure-station"
                        />
                        <Input
                          placeholder="Departure Address"
                          value={departureAddress}
                          onChange={(e) => setDepartureAddress(e.target.value)}
                          className="mt-2"
                          data-testid="input-departure-address"
                        />
                      </div>
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">ARRIVAL STATION</h4>
                        <Input
                          placeholder="Arrival Station"
                          value={arrivalStation}
                          onChange={(e) => setArrivalStation(e.target.value)}
                          data-testid="input-arrival-station"
                        />
                        <Input
                          placeholder="Arrival Address"
                          value={arrivalAddress}
                          onChange={(e) => setArrivalAddress(e.target.value)}
                          className="mt-2"
                          data-testid="input-arrival-address"
                        />
                      </div>
                    </>
                  )}

                  {activityType === 'train' && (
                    <>
                      <Input
                        placeholder="Train Operator*"
                        value={trainOperator}
                        onChange={(e) => setTrainOperator(e.target.value)}
                        data-testid="input-train-operator"
                      />
                      <Input
                        placeholder="Train Number*"
                        value={trainNumber}
                        onChange={(e) => setTrainNumber(e.target.value)}
                        data-testid="input-train-number"
                      />
                      <Input
                        placeholder="Confirmation Number"
                        value={confirmationNumber}
                        onChange={(e) => setConfirmationNumber(e.target.value)}
                        data-testid="input-confirmation"
                      />
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Departure Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={activityDate}
                            onChange={(e) => setActivityDate(e.target.value)}
                            data-testid="input-departure-date"
                          />
                          <Input
                            type="time"
                            value={trainDepartureTime}
                            onChange={(e) => setTrainDepartureTime(e.target.value)}
                            data-testid="input-departure-time"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 dark:text-gray-400">Arrival Date and Time</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <Input
                            type="date"
                            value={trainArrivalDate}
                            onChange={(e) => setTrainArrivalDate(e.target.value)}
                            data-testid="input-arrival-date"
                          />
                          <Input
                            type="time"
                            value={trainArrivalTime}
                            onChange={(e) => setTrainArrivalTime(e.target.value)}
                            data-testid="input-arrival-time"
                          />
                        </div>
                      </div>
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">DEPARTURE STATION</h4>
                        <Input
                          placeholder="Departure Station*"
                          value={trainDepartureStation}
                          onChange={(e) => setTrainDepartureStation(e.target.value)}
                          data-testid="input-departure-station"
                        />
                      </div>
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">ARRIVAL STATION</h4>
                        <Input
                          placeholder="Arrival Station*"
                          value={trainArrivalStation}
                          onChange={(e) => setTrainArrivalStation(e.target.value)}
                          data-testid="input-arrival-station"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Seat Number"
                          value={seatNumber}
                          onChange={(e) => setSeatNumber(e.target.value)}
                          data-testid="input-seat-number"
                        />
                        <Input
                          placeholder="Car Number"
                          value={carNumber}
                          onChange={(e) => setCarNumber(e.target.value)}
                          data-testid="input-car-number"
                        />
                      </div>
                      <Input
                        placeholder="Total Cost"
                        value={totalCost}
                        onChange={(e) => setTotalCost(e.target.value)}
                        data-testid="input-total-cost"
                      />
                    </>
                  )}
                </div>

                <Button
                  onClick={handleAddActivity}
                  className="w-full bg-sky-500 hover:bg-sky-600"
                  disabled={addActivityMutation.isPending}
                  data-testid="button-save-activity"
                >
                  {addActivityMutation.isPending ? "Adding..." : "Add to Itinerary"}
                </Button>

              </div>
            </DialogContent>
          </Dialog>

          {/* Edit Photo Dialog */}
          <Dialog open={showEditPhotoDialog} onOpenChange={(open) => {
            setShowEditPhotoDialog(open);
            if (!open) {
              setCustomEditAttribution(''); // Clear attribution when dialog closes
              setCustomImageForEdit(null);
              setSelectedImage(null);
            }
          }}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Choose Trip Photo</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 py-4">
                {/* Upload Custom Image Card */}
                <label 
                  htmlFor="edit-custom-image-upload"
                  className="cursor-pointer"
                  data-testid="label-upload-custom-image-edit"
                >
                  <div className={`relative rounded-lg overflow-hidden border-2 border-dashed border-sky-400 transition-all ${
                    customImageForEdit
                      ? 'ring-4 ring-sky-500 scale-105'
                      : 'hover:scale-105'
                  }`}>
                    {customImageForEdit ? (
                      <>
                        <img
                          src={customImageForEdit}
                          alt="Custom upload"
                          className="w-full h-40 object-cover"
                        />
                        {selectedImage?.imageUrl === customImageForEdit && (
                          <div className="absolute inset-0 bg-sky-500/20 flex items-center justify-center">
                            <Check className="h-12 w-12 text-white" />
                          </div>
                        )}
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                          <p className="text-xs text-white truncate">Custom Upload</p>
                        </div>
                      </>
                    ) : (
                      <div className="h-40 flex flex-col items-center justify-center bg-sky-50 dark:bg-sky-900/20">
                        <Upload className="h-8 w-8 text-sky-600 mb-2" />
                        <p className="text-xs font-medium text-sky-600">Upload Custom</p>
                      </div>
                    )}
                  </div>
                  <input
                    id="edit-custom-image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && file.type.startsWith('image/')) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const img = new Image();
                          img.onload = () => {
                            const canvas = document.createElement('canvas');
                            const MAX_WIDTH = 1200;
                            const MAX_HEIGHT = 800;
                            let width = img.width;
                            let height = img.height;

                            if (width > height) {
                              if (width > MAX_WIDTH) {
                                height = Math.round((height * MAX_WIDTH) / width);
                                width = MAX_WIDTH;
                              }
                            } else {
                              if (height > MAX_HEIGHT) {
                                width = Math.round((width * MAX_HEIGHT) / height);
                                height = MAX_HEIGHT;
                              }
                            }

                            canvas.width = width;
                            canvas.height = height;
                            const ctx = canvas.getContext('2d');
                            ctx?.drawImage(img, 0, 0, width, height);

                            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
                            setCustomImageForEdit(compressedDataUrl);
                            setSelectedImage({
                              id: 0,
                              name: file.name,
                              imageUrl: compressedDataUrl,
                              description: 'Custom upload',
                              uniqueKey: `custom-${Date.now()}`
                            });
                          };
                          img.src = event.target?.result as string;
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    data-testid="input-custom-image-edit"
                  />
                </label>

                {cityImages.length === 0 ? (
                  <div className="col-span-full text-center py-8 text-gray-500">
                    Loading images...
                  </div>
                ) : (
                  cityImages.map((poi, index) => (
                    <div
                      key={index}
                      onClick={() => {
                        setSelectedImage(poi);
                        setCustomEditAttribution(''); // Clear custom attribution when selecting Unsplash image
                      }}
                      className={`relative cursor-pointer rounded-lg overflow-hidden transition-all ${
                        selectedImage?.imageUrl === poi.imageUrl
                          ? 'ring-4 ring-sky-500 scale-105'
                          : 'hover:scale-105'
                      }`}
                      data-testid={`image-option-${index}`}
                    >
                      <img
                        src={poi.imageUrl}
                        alt={poi.name}
                        className="w-full h-40 object-cover"
                      />
                      {selectedImage?.imageUrl === poi.imageUrl && (
                        <div className="absolute inset-0 bg-sky-500/20 flex items-center justify-center">
                          <Check className="h-12 w-12 text-white" />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                        <p className="text-xs text-white truncate">{poi.name}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              {/* Custom Image Attribution Input */}
              {customImageForEdit && selectedImage?.imageUrl === customImageForEdit && (
                <Card className="p-4 border-sky-200 dark:border-sky-800 mt-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Photo Credit (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., John Doe, or leave blank for no attribution"
                    value={customEditAttribution}
                    onChange={(e) => setCustomEditAttribution(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                    data-testid="input-edit-attribution"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {customEditAttribution.trim() 
                      ? `Will display as: "Photo of ${customEditAttribution.trim()}"`
                      : 'If blank, will not show attribution'
                    }
                  </p>
                </Card>
              )}
              
              <Button
                onClick={handleImageSelect}
                className="w-full bg-sky-500 hover:bg-sky-600 mt-4"
                disabled={!selectedImage || updatePhotoMutation.isPending}
                data-testid="button-save-photo"
              >
                {updatePhotoMutation.isPending ? "Updating..." : "Save Photo"}
              </Button>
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
                  {format(new Date(trip.startDate + 'T00:00:00'), "EEEE, MMM d")}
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
              <TripParentCard 
                tripId={trip.id}
                tripName={trip.name}
                startDate={trip.startDate || ""}
                endDate={trip.endDate || ""}
                bookings={bookings}
              />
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

            {!user ? (
              <div className="text-center py-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                <Lock className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                <p className="text-gray-600 dark:text-gray-300 font-medium mb-1">Login Required</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Sign in to manage trip documents and files
                </p>
                <Button
                  onClick={() => window.location.href = '/auth'}
                  className="bg-sky-600 hover:bg-sky-700"
                  data-testid="button-login-documents"
                >
                  Login to Continue
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-3 mb-4">
                  <button 
                    onClick={() => setShowEmailDocDialog(true)}
                    className="p-3 rounded-lg border-2 border-sky-200 dark:border-sky-700 hover:bg-sky-50 dark:hover:bg-sky-900/20 hover:border-sky-400 transition-all group"
                    data-testid="button-doc-email"
                  >
                    <Mail className="h-6 w-6 mx-auto mb-1 text-sky-600 dark:text-sky-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs text-sky-700 dark:text-sky-300 font-medium">Email</span>
                  </button>
                  <button 
                    onClick={() => setShowPhotoDocDialog(true)}
                    className="p-3 rounded-lg border-2 border-purple-200 dark:border-purple-700 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:border-purple-400 transition-all group"
                    data-testid="button-doc-photo"
                  >
                    <Camera className="h-6 w-6 mx-auto mb-1 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs text-purple-700 dark:text-purple-300 font-medium">Photo</span>
                  </button>
                  <button 
                    onClick={() => setShowPdfDocDialog(true)}
                    className="p-3 rounded-lg border-2 border-red-200 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-400 transition-all group"
                    data-testid="button-doc-pdf"
                  >
                    <FileText className="h-6 w-6 mx-auto mb-1 text-red-600 dark:text-red-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs text-red-700 dark:text-red-300 font-medium">PDF</span>
                  </button>
                  <button 
                    onClick={() => setShowLinkDocDialog(true)}
                    className="p-3 rounded-lg border-2 border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-400 transition-all group"
                    data-testid="button-doc-link"
                  >
                    <LinkIcon className="h-6 w-6 mx-auto mb-1 text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs text-green-700 dark:text-green-300 font-medium">Link</span>
                  </button>
                </div>
                {/* Share Cards */}
                <div className="mb-4">
                  <ShareCards trip={trip} />
                </div>

                {documents.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                    Start adding documents to your trip. You can add photos, links, emails, notes and files (PDFs, text files, spreadsheets, etc).
                  </p>
                ) : (
                  <div className="space-y-2 mb-4">
                    {documents.map((doc: any) => (
                      <div
                        key={doc.id}
                        className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                        data-testid={`document-${doc.id}`}
                      >
                        {doc.type === 'photo' && <Camera className="h-5 w-5 text-purple-600 flex-shrink-0" />}
                        {doc.type === 'pdf' && <FileText className="h-5 w-5 text-red-600 flex-shrink-0" />}
                        {doc.type === 'link' && <LinkIcon className="h-5 w-5 text-green-600 flex-shrink-0" />}
                        {doc.type === 'email' && <Mail className="h-5 w-5 text-sky-600 flex-shrink-0" />}
                        
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900 dark:text-white truncate text-sm">
                            {doc.title}
                          </h4>
                          {doc.description && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{doc.description}</p>
                          )}
                          {doc.type === 'link' && doc.url && (
                            <p className="text-xs text-blue-600 dark:text-blue-400 truncate">{doc.url}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {(doc.type === 'photo' || doc.type === 'pdf') && doc.filePath && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => window.open(`/documents/${doc.filePath}`, '_blank')}
                              data-testid={`button-download-${doc.id}`}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          )}
                          {doc.type === 'link' && doc.url && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => window.open(doc.url, '_blank')}
                              data-testid={`button-open-link-${doc.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => {
                              if (confirm('Delete this document?')) {
                                deleteDocumentMutation.mutate(doc.id);
                              }
                            }}
                            data-testid={`button-delete-${doc.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <Button
              variant="ghost"
              className="w-full text-orange-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20"
              onClick={() => setShowDocumentUploadDialog(true)}
              data-testid="button-add-document"
            >
              <Plus className="h-4 w-4 mr-2" />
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
                className="flex-1 border-orange-200 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                onClick={() => setShowAutomationDialog(true)}
                data-testid="button-manage-automation"
              >
                <Settings className="h-4 w-4 mr-2" />
                Manage
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-sky-200 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/20"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText("trip@tripzi.app");
                    toast({ 
                      title: "✓ Email Copied!", 
                      description: "trip@tripzi.app copied to clipboard" 
                    });
                  } catch (err) {
                    console.error('Failed to copy:', err);
                    toast({ 
                      title: "Copy Failed", 
                      description: "Please copy manually: trip@tripzi.app",
                      variant: "destructive"
                    });
                  }
                }}
                data-testid="button-copy-email"
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy Email
              </Button>
            </div>
          </div>
        </Card>

        {/* Trip Guests Section */}
        <TripGuests tripId={trip.id} tripName={trip.name} tripData={trip} bookings={bookings} />

        {/* Trip Expenses */}
        <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <ReceiptIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Trip Expenses</h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/expenses?tripId=${tripId}`)}
                data-testid="button-view-all-expenses"
              >
                View All
              </Button>
            </div>

            {expensesLoading ? (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm text-gray-500">Loading expenses...</p>
              </div>
            ) : expenses.length === 0 ? (
              <div className="text-center py-8">
                <ReceiptIcon className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  No expenses recorded for this trip yet
                </p>
                <Button
                  variant="outline"
                  onClick={() => navigate(`/expenses?tripId=${tripId}`)}
                  data-testid="button-add-expense"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Expense
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary Cards */}
                {reportLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[1, 2, 3].map((i) => (
                      <Card key={i} className="animate-pulse">
                        <CardContent className="p-4">
                          <div className="h-16 bg-gray-200 dark:bg-gray-700 rounded"></div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Card className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950 dark:to-teal-950 border-emerald-200 dark:border-emerald-800">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Total Spent</p>
                              <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100">
                                {expenseReport?.currency || 'USD'} {(expenseReport?.totalAmount ?? 0).toFixed(2)}
                              </p>
                            </div>
                            <DollarSign className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                          </div>
                        </CardContent>
                      </Card>
                      
                      <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 border-blue-200 dark:border-blue-800">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs text-blue-700 dark:text-blue-300 font-medium">Transactions</p>
                              <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{expenses.length}</p>
                            </div>
                            <ReceiptIcon className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                          </div>
                        </CardContent>
                      </Card>
                      
                      <Card className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950 dark:to-pink-950 border-purple-200 dark:border-purple-800">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs text-purple-700 dark:text-purple-300 font-medium">Avg per Day</p>
                              <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                                {trip.startDate && trip.endDate ? (
                                  `${expenseReport?.currency || 'USD'} ${(
                                    (expenseReport?.totalAmount ?? 0) / 
                                    Math.max(1, Math.ceil((new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / (1000 * 60 * 60 * 24)))
                                  ).toFixed(2)}`
                                ) : (
                                  `${expenseReport?.currency || 'USD'} 0.00`
                                )}
                              </p>
                            </div>
                            <TrendingUp className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Mixed Currency Warning */}
                    {expenseReport?.currencySummary && expenseReport.currencySummary.length > 1 && (
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                          <Info className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                          <div className="text-sm text-amber-800 dark:text-amber-200">
                            <p className="font-medium mb-1">Mixed Currencies Detected</p>
                            <p className="text-xs">This trip has expenses in multiple currencies:</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {expenseReport.currencySummary.map((curr) => (
                                <Badge key={curr.currency} variant="outline" className="text-xs">
                                  {curr.currency} {curr.total.toFixed(2)}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Category Breakdown with Pie Chart */}
                {expenseReport?.categoryBreakdown && expenseReport.categoryBreakdown.length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium">Spending by Category</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="w-32 h-32">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={expenseReport.categoryBreakdown}
                                cx="50%"
                                cy="50%"
                                innerRadius={30}
                                outerRadius={60}
                                paddingAngle={2}
                                dataKey="total"
                              >
                                {expenseReport.categoryBreakdown.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                          {expenseReport.categoryBreakdown.map((cat, index) => (
                            <div key={cat.categoryId} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div 
                                  className="w-3 h-3 rounded-full flex-shrink-0" 
                                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                                />
                                <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{cat.categoryLabel}</span>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                                {expenseReport.currency} {cat.total.toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Recent Expenses List */}
                <div>
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Recent Expenses</h3>
                  <div className="space-y-2">
                    {expenses.slice(0, 5).map((expense) => (
                      <div 
                        key={expense.id}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors"
                        data-testid={`expense-item-${expense.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {expense.title}
                            </p>
                            {expense.receiptUrl && (
                              <a
                                href={expense.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                                onClick={(e) => e.stopPropagation()}
                                data-testid={`receipt-link-${expense.id}`}
                              >
                                <ReceiptIcon className="h-4 w-4" />
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {expense.category?.label || 'Uncategorized'}
                            </Badge>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {format(new Date(expense.expenseDate), 'MMM d, yyyy')}
                            </span>
                          </div>
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {expense.currency} {(expense.amount ? Number(expense.amount) : 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {expenses.length > 5 && (
                    <Button
                      variant="ghost"
                      className="w-full mt-3"
                      onClick={() => navigate(`/expenses?tripId=${tripId}`)}
                      data-testid="button-see-all-expenses"
                    >
                      See All {expenses.length} Expenses
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Email Import Dialog */}
        <Dialog open={showEmailImportDialog} onOpenChange={setShowEmailImportDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-sky-600" />
                Import Booking via Email
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-900/20 dark:to-blue-900/20 rounded-lg p-4 border border-sky-200 dark:border-sky-700">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-sky-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-sky-900 dark:text-sky-100 mb-2">Email Import - TripIt Exports</h3>
                    <p className="text-sm text-sky-800 dark:text-sky-200">
                      Forward emails with TripIt .ics/.txt export files attached to automatically import your bookings.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-lg p-3">
                <p className="text-xs text-orange-800 dark:text-orange-200">
                  ⚠️ <strong>Current Limitation:</strong> Email import currently works with TripIt .ics/.txt exports only. Direct airline/hotel booking email parsing is coming soon! For now, use manual entry or the "Email" document option to paste booking details.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">📧 Your Personal Trip Email:</h4>
                <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-slate-700 rounded-lg border border-gray-200 dark:border-slate-600">
                  <Mail className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                  <code className="flex-1 text-sky-600 dark:text-sky-400 font-mono text-sm">trip@tripzi.app</code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText("trip@tripzi.app");
                        toast({ title: "✓ Copied!", description: "Email address copied to clipboard" });
                      } catch (err) {
                        console.error('Failed to copy:', err);
                        toast({ 
                          title: "Copy Failed", 
                          description: "Please copy manually: trip@tripzi.app",
                          variant: "destructive"
                        });
                      }
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    Copy
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 dark:text-white">✨ Supported Bookings:</h4>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { icon: Plane, label: "Flights", color: "text-sky-600" },
                    { icon: Hotel, label: "Hotels", color: "text-purple-600" },
                    { icon: Car, label: "Car Rentals", color: "text-orange-600" },
                    { icon: Train, label: "Train Tickets", color: "text-green-600" },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-slate-700 rounded">
                      <item.icon className={`h-4 w-4 ${item.color}`} />
                      <span className="text-sm text-gray-700 dark:text-gray-300">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 dark:text-white">📝 Step-by-Step:</h4>
                <ol className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-sky-500 text-white rounded-full flex items-center justify-center text-xs font-bold">1</span>
                    <span>Export your trip from TripIt as .ics or .txt file</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-sky-500 text-white rounded-full flex items-center justify-center text-xs font-bold">2</span>
                    <span>Attach the file to an email and send to <strong className="text-sky-600">trip@tripzi.app</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-sky-500 text-white rounded-full flex items-center justify-center text-xs font-bold">3</span>
                    <span>We'll automatically parse and add all bookings to your account!</span>
                  </li>
                </ol>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                <p className="text-xs text-blue-800 dark:text-blue-200">
                  💡 <strong>Alternative:</strong> For direct booking confirmations, use <strong>"Add Manually"</strong> or the <strong>"Email" document button</strong> to paste booking text.
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* TripIt Import Dialog */}
        <Dialog open={showTripItDialog} onOpenChange={setShowTripItDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Download className="h-5 w-5 text-orange-600" />
                Import from TripIt
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 rounded-lg p-4 border border-orange-200 dark:border-orange-700">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-orange-900 dark:text-orange-100 mb-2">Manual Import Available</h3>
                    <p className="text-sm text-orange-800 dark:text-orange-200">
                      While we don't have direct TripIt integration yet, you can manually copy your bookings from TripIt and paste them here.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">🔄 How to Import from TripIt:</h4>
                <ol className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-bold">1</span>
                    <span>Log in to your <strong>TripIt account</strong> and open your trip</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-bold">2</span>
                    <span>Copy the booking details (flight numbers, hotel names, confirmation codes, dates/times)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-bold">3</span>
                    <span>Click <strong className="text-orange-600">"Add Manually"</strong> in the booking dialog and paste the info</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="flex-shrink-0 w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-bold">4</span>
                    <span>Repeat for each booking you want to import</span>
                  </li>
                </ol>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                <p className="text-xs text-blue-800 dark:text-blue-200">
                  ⚡ <strong>Even Faster:</strong> Forward your TripIt confirmation emails to <strong>trip@tripzi.app</strong> and we'll automatically import them!
                </p>
              </div>

              <Button
                onClick={() => {
                  setShowTripItDialog(false);
                  setShowActivityDialog(true);
                }}
                className="w-full bg-orange-500 hover:bg-orange-600"
              >
                Start Manual Import
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Email Document Dialog */}
        <Dialog open={showEmailDocDialog} onOpenChange={setShowEmailDocDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-sky-600" />
                Save Email as Document
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Paste your booking confirmation email or any important trip-related email text here to save it with your trip.
              </p>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Email Subject
                </label>
                <Input
                  type="text"
                  placeholder="e.g., Flight Confirmation - UA123"
                  className="w-full"
                  value={emailDocSubject}
                  onChange={(e) => setEmailDocSubject(e.target.value)}
                  data-testid="input-email-subject"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  From (optional)
                </label>
                <Input
                  type="text"
                  placeholder="e.g., support@airline.com"
                  className="w-full"
                  value={emailDocFrom}
                  onChange={(e) => setEmailDocFrom(e.target.value)}
                  data-testid="input-email-from"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Email Content
                </label>
                <textarea
                  value={emailDocText}
                  onChange={(e) => setEmailDocText(e.target.value)}
                  placeholder="Paste your email content here..."
                  className="w-full min-h-[200px] p-3 border rounded-lg bg-white dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-900 dark:text-white resize-y"
                  data-testid="input-email-content"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Paste confirmation numbers, booking details, or any important email information
                </p>
              </div>

              <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-700 rounded-lg p-3">
                <p className="text-xs text-sky-800 dark:text-sky-200">
                  💡 <strong>Tip:</strong> This is perfect for saving booking confirmations, e-tickets, or any email you want to keep with your trip.
                </p>
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowEmailDocDialog(false)}>
                  Cancel
                </Button>
                <Button 
                  className="bg-sky-600 hover:bg-sky-700"
                  disabled={!emailDocSubject || !emailDocText || createEmailDocumentMutation.isPending}
                  onClick={() => {
                    createEmailDocumentMutation.mutate({
                      title: emailDocSubject,
                      emailSubject: emailDocSubject,
                      emailFrom: emailDocFrom || "Unknown",
                      emailBody: emailDocText,
                    });
                  }}
                  data-testid="button-save-email"
                >
                  <Mail className="h-4 w-4 mr-2" />
                  {createEmailDocumentMutation.isPending ? "Saving..." : "Save Email"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Photo Document Dialog */}
        <Dialog open={showPhotoDocDialog} onOpenChange={setShowPhotoDocDialog}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-purple-600" />
                Upload Photo
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Upload trip photos, screenshots, or scanned documents.
              </p>

              <label className="cursor-pointer block">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      uploadDocumentsMutation.mutate(files);
                      setShowPhotoDocDialog(false);
                    }
                  }}
                  data-testid="input-photo-upload"
                />
                <div className="border-2 border-dashed border-purple-300 dark:border-purple-700 rounded-lg p-12 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:border-purple-400 transition-all text-center">
                  <Camera className="h-16 w-16 text-purple-600 mx-auto mb-4" />
                  <h3 className="font-medium text-gray-900 dark:text-white mb-2 text-lg">Click to Select Photos</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">JPG, PNG, HEIC, or WebP</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">You can select multiple photos</p>
                </div>
              </label>

              <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-3">
                <p className="text-xs text-purple-800 dark:text-purple-200">
                  📸 <strong>Perfect for:</strong> Boarding passes, hotel confirmations, passport copies, insurance cards, itinerary screenshots
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* PDF Document Dialog */}
        <Dialog open={showPdfDocDialog} onOpenChange={setShowPdfDocDialog}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-red-600" />
                Upload PDF Document
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Upload PDF tickets, confirmations, insurance documents, or itineraries.
              </p>

              <label className="cursor-pointer block">
                <input
                  type="file"
                  accept=".pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      uploadDocumentsMutation.mutate(files);
                      setShowPdfDocDialog(false);
                    }
                  }}
                  data-testid="input-pdf-upload"
                />
                <div className="border-2 border-dashed border-red-300 dark:border-red-700 rounded-lg p-12 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-400 transition-all text-center">
                  <FileText className="h-16 w-16 text-red-600 mx-auto mb-4" />
                  <h3 className="font-medium text-gray-900 dark:text-white mb-2 text-lg">Click to Select PDFs</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">PDF documents only</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">You can select multiple files</p>
                </div>
              </label>

              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg p-3">
                <p className="text-xs text-red-800 dark:text-red-200">
                  📄 <strong>Perfect for:</strong> E-tickets, hotel vouchers, travel insurance, visa documents, rental agreements
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Link Document Dialog */}
        <Dialog open={showLinkDocDialog} onOpenChange={setShowLinkDocDialog}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5 text-green-600" />
                Add Link
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Save links to Google Docs, shared folders, booking pages, or any useful websites.
              </p>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Link Title
                </label>
                <Input
                  type="text"
                  placeholder="e.g., Shared Trip Photos"
                  className="w-full"
                  value={linkDocTitle}
                  onChange={(e) => setLinkDocTitle(e.target.value)}
                  data-testid="input-link-title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  URL
                </label>
                <Input
                  type="url"
                  placeholder="https://..."
                  className="w-full"
                  value={linkDocUrl}
                  onChange={(e) => setLinkDocUrl(e.target.value)}
                  data-testid="input-link-url"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Google Docs, Dropbox, OneDrive, Notion, or any web link
                </p>
              </div>

              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-3">
                <p className="text-xs text-green-800 dark:text-green-200">
                  🔗 <strong>Examples:</strong> Google Drive folders, shared documents, online itineraries, restaurant reservations, activity bookings
                </p>
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowLinkDocDialog(false)}>
                  Cancel
                </Button>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  disabled={!linkDocTitle || !linkDocUrl || createLinkDocumentMutation.isPending}
                  onClick={() => {
                    createLinkDocumentMutation.mutate({
                      title: linkDocTitle,
                      url: linkDocUrl,
                      description: linkDocDescription,
                    });
                  }}
                  data-testid="button-add-link"
                >
                  <LinkIcon className="h-4 w-4 mr-2" />
                  {createLinkDocumentMutation.isPending ? "Adding..." : "Add Link"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Automation Dialog */}
        <Dialog open={showAutomationDialog} onOpenChange={setShowAutomationDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-orange-600" />
                Automation Settings
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20 rounded-lg p-4 border border-orange-200 dark:border-orange-700">
                <div className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-orange-900 dark:text-orange-100 mb-1">Email-to-Trip Automation</h3>
                    <p className="text-sm text-orange-800 dark:text-orange-200">
                      Forward confirmations to your personal trip email and we'll automatically organize everything
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">📬 Your Trip Email Address:</h4>
                <div className="p-4 bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-900/20 dark:to-blue-900/20 rounded-lg border-2 border-sky-200 dark:border-sky-700">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-sky-700 dark:text-sky-300">FORWARD TO THIS ADDRESS:</span>
                    <Badge className="bg-sky-600">Active</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-5 w-5 text-sky-600" />
                    <code className="flex-1 text-lg font-mono font-bold text-sky-700 dark:text-sky-300">trip@tripzi.app</code>
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText("trip@tripzi.app");
                          toast({ title: "✓ Copied!", description: "Email copied to clipboard" });
                        } catch (err) {
                          console.error('Failed to copy:', err);
                          toast({ 
                            title: "Copy Failed", 
                            description: "Please copy manually: trip@tripzi.app",
                            variant: "destructive"
                          });
                        }
                      }}
                      className="bg-sky-600 hover:bg-sky-700"
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 dark:text-white">⚙️ Automation Features:</h4>
                <div className="space-y-2">
                  {[
                    { label: "Auto-detect booking type", enabled: true },
                    { label: "Extract dates and times", enabled: true },
                    { label: "Parse confirmation numbers", enabled: true },
                    { label: "Attach to correct trip", enabled: true },
                  ].map((feature, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-slate-700 rounded">
                      <span className="text-sm text-gray-700 dark:text-gray-300">{feature.label}</span>
                      <Badge variant={feature.enabled ? "default" : "outline"} className={feature.enabled ? "bg-green-600" : ""}>
                        {feature.enabled ? "✓ Enabled" : "Disabled"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                <p className="text-xs text-blue-800 dark:text-blue-200">
                  🎯 <strong>How it works:</strong> Just forward any booking confirmation to trip@tripzi.app. Our AI will automatically parse the details and add them to the right trip!
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText("trip@tripzi.app");
                      toast({ title: "✓ Email Copied!", description: "trip@tripzi.app copied to clipboard" });
                    } catch (err) {
                      console.error('Failed to copy:', err);
                      toast({ 
                        title: "Copy Failed", 
                        description: "Please copy manually: trip@tripzi.app",
                        variant: "destructive"
                      });
                    }
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Email
                </Button>
                <Button
                  className="flex-1 bg-sky-600 hover:bg-sky-700"
                  onClick={() => {
                    setShowAutomationDialog(false);
                    toast({ title: "✓ Settings Saved", description: "Automation is active and ready!" });
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
