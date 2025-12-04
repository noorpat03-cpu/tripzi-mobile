import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Plane, 
  Clock, 
  MapPin,
  ChevronDown,
  ChevronUp,
  Edit2,
  Save,
  X,
  Luggage,
  User,
  Trash2,
  Pencil,
  Search,
  Plus,
  Receipt,
  DollarSign,
  PlusCircle,
  Bell,
  CheckCircle,
  AlertCircle,
  TrendingUp
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { format, parseISO, differenceInMinutes, addDays, differenceInSeconds, differenceInHours } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Expense, ExpenseCategory } from "@shared/schema";
import { FlightMonitoringModal } from "@/components/flight-monitoring-modal";

// Extended Expense type with populated relations
interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

interface EnhancedFlightCardProps {
  bookingId?: number;
  booking?: any; // Support passing booking object directly
  showActions?: boolean;
}

export function EnhancedFlightCard({ bookingId, booking: passedBooking, showActions = true }: EnhancedFlightCardProps) {
  const { toast } = useToast();
  
  // Support both bookingId and booking props - derive bookingId from booking if not provided
  const effectiveBookingId = bookingId ?? passedBooking?.id;
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedConfirmation, setEditedConfirmation] = useState("");
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);
  const [showFlightSearchDialog, setShowFlightSearchDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showAddExpenseDialog, setShowAddExpenseDialog] = useState(false);
  const [showMonitoringModal, setShowMonitoringModal] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [currentTimeUtc, setCurrentTimeUtc] = useState(() => parseISO(new Date().toISOString()));
  const [countdownDisplay, setCountdownDisplay] = useState<string | null>(null);
  const [countdownType, setCountdownType] = useState<'departs' | 'arrives'>('departs');
  const [hasLanded, setHasLanded] = useState(false);
  const [hasDeparted, setHasDeparted] = useState(false);
  const [timeSinceArrival, setTimeSinceArrival] = useState<string | null>(null);
  const [flightStatusTag, setFlightStatusTag] = useState<{ label: string; variant: 'ontime' | 'delayed' | 'early' } | null>(null);
  const [searchForm, setSearchForm] = useState({
    departureCity: "",
    arrivalCity: "",
    date: "",
    airline: "",
  });
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [expenseForm, setExpenseForm] = useState({
    amount: "",
    currency: "USD",
    description: "",
  });
  const [editForm, setEditForm] = useState({
    confirmationNumber: "",
    airline: "",
    flightNumber: "",
    departureAirport: "",
    arrivalAirport: "",
    departureTime: "",
    arrivalTime: "",
    baggage: "",
    class: "",
    gate: "",
    terminal: "",
    notes: "",
    airlineIata: "",
    aircraft: "",
    cost: "",
    currency: "USD",
  });

  // CRITICAL FIX: Force invalidate and refetch when component mounts to ensure fresh data
  useEffect(() => {
    if (effectiveBookingId) {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/flights/tracking/status'] });
      queryClient.refetchQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
    }
  }, [effectiveBookingId]);

  // Use passedBooking if available, otherwise fetch by ID
  const { data: fetchedBooking, error, refetch } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${effectiveBookingId || 'disabled'}`],
    retry: false, // Don't retry on 404
    refetchOnMount: 'stale',
    staleTime: 0, // Always treat as stale
    enabled: !passedBooking && !!effectiveBookingId, // Only fetch if booking not passed directly and ID is valid
  });
  
  // Use passed booking or fetched booking
  const booking = passedBooking || fetchedBooking;

  // Query flight tracking status - always fetch fresh data to avoid stale/corrupted cache
  const { data: trackingData } = useQuery<any>({
    queryKey: ['/api/flights/tracking/status'],
    refetchInterval: 60000, // Refresh every minute
    refetchOnMount: 'always', // Always refetch when component mounts
    staleTime: 0, // Treat as immediately stale
  });

  // Query available trips for assignment
  const { data: availableTrips = [] } = useQuery<any[]>({
    queryKey: ['/api/trips'],
    enabled: !booking?.tripId, // Only fetch if booking is orphaned
  });

  // Query expense categories (needed for auto-expense creation)
  const { data: expenseCategories = [] } = useQuery<ExpenseCategory[]>({
    queryKey: ['/api/expense-categories'],
  });

  // Query booking expenses to check for existing cost expense
  const { data: bookingExpenses = [] } = useQuery<Expense[]>({
    queryKey: ['/api/expenses', { bookingId: effectiveBookingId }],
    enabled: !!effectiveBookingId,
  });

  // Create expense mutation
  const createExpenseMutation = useMutation({
    mutationFn: async (expenseData: any) => {
      return await apiRequest('POST', '/api/expenses', expenseData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
      setShowAddExpenseDialog(false);
      setExpenseForm({ amount: "", currency: "USD", description: "" });
      toast({ title: "Expense added successfully!" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to add expense", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const updateConfirmationMutation = useMutation({
    mutationFn: async (confirmationNumber: string) => {
      return await apiRequest('PUT', `/api/travel-bookings/${effectiveBookingId}`, { confirmationNumber });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      setIsEditing(false);
    },
  });

  // Check-in status mutation (TripIt-style feature)
  const updateCheckInStatusMutation = useMutation({
    mutationFn: async (status: 'available' | 'checked_in' | null) => {
      return await apiRequest('PATCH', `/api/travel-bookings/${effectiveBookingId}/check-in`, { status });
    },
    onSuccess: (_, newStatus) => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      const message = newStatus === 'checked_in'
        ? "Marked as checked in! Have a great flight!" 
        : "Check-in status updated";
      toast({ 
        title: message,
        description: newStatus === 'checked_in' ? "🎉" : undefined
      });
    },
  });

  const updateFlightMutation = useMutation({
    mutationFn: async (data: any) => {
      const payload = {
        confirmationNumber: data.confirmationNumber,
        startTime: data.departureTime,
        notes: data.notes,
        details: {
          airline: data.airline,
          flightNumber: data.flightNumber,
          airlineIata: data.airlineIata,
          aircraft: data.aircraft,
          departure: {
            airport: data.departureAirport,
            time: data.departureTime,
          },
          arrival: {
            airport: data.arrivalAirport,
            time: data.arrivalTime,
          },
          baggage: data.baggage,
          class: data.class,
          gate: data.gate,
          terminal: data.terminal,
          cost: data.cost,
          currency: data.currency,
        },
      };
      return await apiRequest('PUT', `/api/travel-bookings/${effectiveBookingId}`, payload);
    },
    onSuccess: async (updatedBooking, data) => {
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      
      // Auto-create/update expense if cost is provided
      if (data.cost && parseFloat(data.cost) > 0) {
        try {
          // Find the flights category
          const flightCategory = expenseCategories.find(c => c.code === 'flights');
          if (!flightCategory) {
            console.error('Flights expense category not found');
          } else {
            // Fetch fresh booking expenses to avoid duplicates
            const freshBookingExpenses = await queryClient.fetchQuery<Expense[]>({
              queryKey: ['/api/expenses', { bookingId: effectiveBookingId }],
            });
            
            // Check if a booking_cost expense already exists for this booking
            const existingExpense = freshBookingExpenses.find(
              e => e.source === 'booking_cost' && e.bookingId === effectiveBookingId
            );
            
            const expenseData = {
              title: `${data.airline || booking?.details?.airline || 'Flight'} ${data.flightNumber || booking?.details?.flightNumber || ''}`.trim(),
              description: 'Base Fare',
              amount: parseFloat(data.cost),
              currency: data.currency || 'USD',
              categoryId: flightCategory.id,
              expenseDate: booking?.startDate || new Date().toISOString().split('T')[0],
              source: 'booking_cost' as const,
              bookingId: effectiveBookingId,
              tripId: booking?.tripId || null,
              journeyId: booking?.journeyId || null,
            };
            
            if (existingExpense) {
              // Update existing expense
              await apiRequest('PUT', `/api/expenses/${existingExpense.id}`, expenseData);
            } else {
              // Create new expense
              await apiRequest('POST', '/api/expenses', expenseData);
            }
            
            // Invalidate expense queries
            queryClient.invalidateQueries({ queryKey: ['/api/expenses', { bookingId: effectiveBookingId }] });
            queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
          }
        } catch (error) {
          console.error('Failed to create/update booking cost expense:', error);
        }
      }
      
      setShowEditDialog(false);
      toast({ title: "Flight updated successfully!" });
    },
  });

  const deleteBookingMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('DELETE', `/api/travel-bookings/${effectiveBookingId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowDeleteDialog(false);
      toast({
        title: "Flight deleted",
        description: "The flight booking has been removed from your itinerary.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete flight booking. Please try again.",
        variant: "destructive",
      });
    },
  });

  const decoupleBookingMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('PATCH', `/api/travel-bookings/${effectiveBookingId}/trip`, { tripId: null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowDecoupleDialog(false);
      toast({
        title: "Flight decoupled",
        description: "The flight has been removed from this trip but is still saved in your account.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Decouple failed",
        description: error.message || "Failed to decouple flight from trip. Please try again.",
        variant: "destructive",
      });
    },
  });

  const assignToTripMutation = useMutation({
    mutationFn: async (tripId: number) => {
      return await apiRequest('PATCH', `/api/travel-bookings/${effectiveBookingId}/trip`, { tripId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${effectiveBookingId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowAssignDialog(false);
      toast({
        title: "Flight assigned",
        description: "The flight has been successfully added to the trip.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Assignment failed",
        description: error.message || "Failed to assign flight to trip. Please try again.",
        variant: "destructive",
      });
    },
  });

  const searchFlightsMutation = useMutation({
    mutationFn: async (searchData: any) => {
      return await apiRequest('POST', '/api/flights/search', searchData);
    },
    onSuccess: (data) => {
      // Sort flights chronologically by departure time
      const sortedFlights = (data.flights || []).sort((a: any, b: any) => {
        if (!a.departureTime || !b.departureTime) return 0;
        return new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime();
      });
      
      setSearchResults(sortedFlights);
    },
  });

  // Real-time timer for in-flight progress tracking (MUST be before any conditional returns)
  const flightTracking = trackingData?.flights?.find((t: any) => t.bookingId === effectiveBookingId);
  
  // Smart in-flight detection: Check if flight has departed but not landed yet
  // Support multiple status formats: 'in_air', 'departed' (internal), 'EnRoute' (AeroDataBox)
  const isInFlight = flightTracking && (
    flightTracking.flightStatus === 'in_air' || 
    flightTracking.flightStatus === 'departed' ||
    flightTracking.flightStatus === 'EnRoute' ||  // AeroDataBox status
    flightTracking.flightStatus?.toLowerCase() === 'enroute' ||
    // Also check timestamps: departed but not landed
    (flightTracking.actualDepartureUtc && !flightTracking.actualArrivalUtc)
  );
  
  // Fetch timeline data including monitoring window info
  const { data: timelineData } = useQuery<any>({
    queryKey: [`/api/flights/${flightTracking?.id}/timeline`],
    enabled: !!flightTracking?.id,
    refetchInterval: 60000, // Refresh every minute
  });

  // Determine if live monitoring is actively running
  // Show indicator ONLY when:
  // 1. Within smart monitoring window of departure (8h for domestic, 12h for international)
  // 2. Flight has NOT landed yet
  const isActivelyMonitoring = useMemo(() => {
    if (!flightTracking) return false;
    
    // If flight has landed, monitoring is complete
    if (flightTracking.actualArrivalUtc) return false;
    
    try {
      const scheduledDeparture = parseISO(flightTracking.scheduledDepartureUtc);
      const now = new Date();
      const hoursUntilDeparture = differenceInHours(scheduledDeparture, now);
      
      // Use smart monitoring window (8h domestic, 12h international)
      const monitoringWindow = timelineData?.liveMonitoring?.monitoringWindow || 8;
      return hoursUntilDeparture <= monitoringWindow;
    } catch {
      return false;
    }
  }, [flightTracking, timelineData?.liveMonitoring?.monitoringWindow]);
  
  
  useEffect(() => {
    if (!isInFlight) return;
    
    // Update current UTC time every second when flight is in the air
    const timer = setInterval(() => {
      setCurrentTimeUtc(parseISO(new Date().toISOString()));
    }, 1000);
    
    return () => clearInterval(timer);
  }, [isInFlight]);
  
  // Countdown timer - shows "Departs in" before departure, "Arrives in" after
  // Also tracks time since arrival for recently landed flights
  // And calculates flight status (on time / delayed / early)
  useEffect(() => {
    if (!flightTracking) {
      setCountdownDisplay(null);
      setCountdownType('departs');
      setHasLanded(false);
      setHasDeparted(false);
      setTimeSinceArrival(null);
      setFlightStatusTag(null);
      return;
    }
    
    // Helper to normalize Aviationstack timestamps (may have space instead of T)
    const normalizeTimestamp = (ts: string | null | undefined): Date | null => {
      if (!ts || typeof ts !== 'string') return null;
      try {
        // Aviationstack sometimes returns "2025-12-23 06:15" format, normalize to ISO
        const trimmed = ts.trim();
        if (!trimmed) return null;
        
        // Replace any whitespace between date and time with T
        const normalized = trimmed.replace(/\s+/g, 'T');
        const parsed = parseISO(normalized);
        
        // Validate the parsed date is valid
        if (isNaN(parsed.getTime())) return null;
        return parsed;
      } catch {
        return null;
      }
    };
    
    // CRITICAL: Determine if flight has ACTUALLY departed based on flightStatus, not just actualDepartureUtc
    // APIs often mirror scheduled times into actualDepartureUtc even when flight hasn't departed
    const status = flightTracking.flightStatus?.toLowerCase() || 'scheduled';
    const departureStatuses = ['in_air', 'departed', 'active', 'en-route', 'enroute', 'airborne'];
    const landedStatuses = ['landed', 'arrived'];
    
    const flightActuallyDeparted = departureStatuses.includes(status) || landedStatuses.includes(status);
    const flightActuallyLanded = landedStatuses.includes(status);
    
    // Additional check: if we have actualDepartureUtc, verify it's in the past
    const now = new Date();
    let confirmedDeparted = flightActuallyDeparted;
    if (!confirmedDeparted && flightTracking.actualDepartureUtc) {
      const actualDep = normalizeTimestamp(flightTracking.actualDepartureUtc);
      // Only trust actualDepartureUtc if it's clearly in the past (at least 5 min ago)
      if (actualDep && (now.getTime() - actualDep.getTime()) > 5 * 60 * 1000) {
        confirmedDeparted = true;
      }
    }
    
    setHasDeparted(confirmedDeparted);
    
    // Calculate flight status (on time / delayed / early) based on scheduled vs estimated arrival
    const calculateFlightStatus = () => {
      const scheduled = flightTracking.scheduledArrivalUtc;
      const estimated = flightTracking.estimatedArrivalUtc;
      const actual = flightTracking.actualArrivalUtc;
      
      // For landed flights that are more than 60 minutes old, don't show delay status
      // This prevents stale/incorrect delay badges from showing on historical flights
      if (actual) {
        const actualTime = normalizeTimestamp(actual);
        if (actualTime && (now.getTime() - actualTime.getTime()) > 60 * 60 * 1000) {
          // Flight landed more than 1 hour ago - clear delay badge
          setFlightStatusTag(null);
          return;
        }
      }
      
      if (!scheduled) {
        setFlightStatusTag(null);
        return;
      }
      
      const scheduledTime = normalizeTimestamp(scheduled);
      if (!scheduledTime) {
        setFlightStatusTag(null);
        return;
      }
      
      // Use actual arrival if landed, otherwise use estimated
      const compareTime = actual ? normalizeTimestamp(actual) : (estimated ? normalizeTimestamp(estimated) : null);
      
      if (!compareTime) {
        // No estimated time available - assume on time
        setFlightStatusTag({ label: 'On Time', variant: 'ontime' });
        return;
      }
      
      const diffMinutes = Math.round((compareTime.getTime() - scheduledTime.getTime()) / (1000 * 60));
      
      // Sanity check: delays > 12 hours are likely data issues, not real delays
      // Commercial flights don't typically have 12+ hour delays while still operating
      if (Math.abs(diffMinutes) > 12 * 60) {
        setFlightStatusTag(null);
        return;
      }
      
      if (diffMinutes <= 0) {
        if (diffMinutes < -5) {
          setFlightStatusTag({ label: `${Math.abs(diffMinutes)} min early`, variant: 'early' });
        } else {
          setFlightStatusTag({ label: 'On Time', variant: 'ontime' });
        }
      } else {
        if (diffMinutes >= 60) {
          const hours = Math.floor(diffMinutes / 60);
          const mins = diffMinutes % 60;
          setFlightStatusTag({ label: `Delayed ${hours}h ${mins}m`, variant: 'delayed' });
        } else {
          setFlightStatusTag({ label: `Delayed ${diffMinutes} min`, variant: 'delayed' });
        }
      }
    };
    
    // Check if flight has actually landed
    if (flightActuallyLanded || flightTracking.actualArrivalUtc) {
      const actualArr = normalizeTimestamp(flightTracking.actualArrivalUtc);
      // Only mark as landed if actual arrival is in the past
      if (actualArr && now.getTime() > actualArr.getTime()) {
        setHasLanded(true);
        setHasDeparted(true);
        setCountdownDisplay(null);
        calculateFlightStatus();
        
        const updateTimeSinceArrival = () => {
          const elapsedMs = new Date().getTime() - actualArr.getTime();
          if (elapsedMs < 0) {
            setTimeSinceArrival(null);
            return;
          }
          const totalMinutes = Math.floor(elapsedMs / (1000 * 60));
          const totalHours = Math.floor(totalMinutes / 60);
          
          if (totalMinutes < 60) {
            // Less than 1 hour - show minutes
            setTimeSinceArrival(`${totalMinutes}m ago`);
          } else if (totalHours < 24) {
            // Less than 24 hours - show hours and minutes
            const hours = Math.floor(totalMinutes / 60);
            const mins = totalMinutes % 60;
            setTimeSinceArrival(`${hours}h ${mins}m ago`);
          } else {
            // More than 24 hours - don't show time elapsed, just indicate flight completed
            // This prevents confusing displays like "107h 32m ago"
            setTimeSinceArrival(null);
          }
        };
        
        updateTimeSinceArrival();
        const timer = setInterval(updateTimeSinceArrival, 60000);
        return () => clearInterval(timer);
      }
    }
    
    setHasLanded(false);
    setTimeSinceArrival(null);
    calculateFlightStatus();
    
    // Determine which time to count down to: departure or arrival
    let targetTime: Date | null = null;
    let type: 'departs' | 'arrives' = 'departs';
    
    if (confirmedDeparted) {
      // Flight has departed - countdown to arrival
      type = 'arrives';
      targetTime = normalizeTimestamp(flightTracking.estimatedArrivalUtc) || 
                   normalizeTimestamp(flightTracking.scheduledArrivalUtc);
    } else {
      // Flight hasn't departed - countdown to departure
      type = 'departs';
      targetTime = normalizeTimestamp(flightTracking.estimatedDepartureUtc) || 
                   normalizeTimestamp(flightTracking.scheduledDepartureUtc);
    }
    
    setCountdownType(type);
    
    if (!targetTime) {
      setCountdownDisplay(null);
      return;
    }
    
    const updateCountdown = () => {
      try {
        const currentNow = new Date();
        const remainingMs = targetTime!.getTime() - currentNow.getTime();
        
        if (remainingMs <= 0) {
          // Time has passed but status not updated yet
          setCountdownDisplay(type === 'departs' ? 'Departing...' : 'Arriving...');
          return;
        }
        
        const totalSeconds = Math.floor(remainingMs / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        
        // Format as HH:MM:SS
        const formatted = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        setCountdownDisplay(formatted);
      } catch {
        setCountdownDisplay(null);
      }
    };
    
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    
    return () => clearInterval(timer);
  }, [flightTracking?.estimatedArrivalUtc, flightTracking?.scheduledArrivalUtc, flightTracking?.actualArrivalUtc, flightTracking?.flightStatus, flightTracking?.estimatedDepartureUtc, flightTracking?.scheduledDepartureUtc, flightTracking?.actualDepartureUtc]);

  // If booking was deleted (404) or doesn't exist, don't render anything
  if (error || !booking) return null;

  // Map common airport codes to city names for auto-fill
  const airportToCityMap: { [key: string]: string } = {
    'CAI': 'Cairo', 'LXR': 'Luxor', 'SSH': 'Sharm El Sheikh', 'HRG': 'Hurghada',
    'IST': 'Istanbul', 'SAW': 'Istanbul', 'ESB': 'Ankara', 'AYT': 'Antalya',
    'DXB': 'Dubai', 'AUH': 'Abu Dhabi', 'DOH': 'Doha', 'JED': 'Jeddah',
    'LHR': 'London', 'LGW': 'London', 'CDG': 'Paris', 'ORY': 'Paris',
    'JFK': 'New York', 'LAX': 'Los Angeles', 'SFO': 'San Francisco',
    'FRA': 'Frankfurt', 'MUC': 'Munich', 'FCO': 'Rome', 'BCN': 'Barcelona',
  };

  const getAirportCity = (airportCode: string): string => {
    const code = airportCode.trim().toUpperCase();
    return airportToCityMap[code] || airportCode;
  };

  // Extract local time from timezone-aware datetime string (e.g., "2025-12-23 06:15+02:00" → "6:15 AM")
  const formatFlightTime = (timeString: string): string => {
    if (!timeString) return '';
    
    // If already in AM/PM format, return as-is
    if (/\d{1,2}:\d{2}\s*(AM|PM|am|pm)/i.test(timeString)) {
      return timeString;
    }
    
    // Extract time portion (H:MM or HH:MM) from formats like "2025-12-23 06:15+02:00" or "6:15"
    const timeMatch = timeString.match(/(\d{1,2}):(\d{2})/);
    if (!timeMatch) return timeString; // Return original if no match
    
    const [, hours, minutes] = timeMatch;
    const hour = parseInt(hours);
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    
    return `${displayHour}:${minutes} ${period}`;
  };

  // Convert UTC timestamp to airport timezone
  const formatUtcToLocal = (utcTimestamp: string, timezone: string): string => {
    if (!utcTimestamp) return '';
    try {
      const utcDate = parseISO(utcTimestamp);
      const zonedDate = toZonedTime(utcDate, timezone);
      return format(zonedDate, 'h:mm a');
    } catch {
      return '';
    }
  };

  // Calculate flight progress and remaining time
  const getFlightProgress = () => {
    if (!flightTracking || !isInFlight) return null;
    
    try {
      // Get actual or scheduled departure/arrival times (already in proper UTC from backend)
      const departureUtc = flightTracking.actualDepartureUtc || flightTracking.scheduledDepartureUtc;
      const arrivalUtc = flightTracking.actualArrivalUtc || flightTracking.estimatedArrivalUtc || flightTracking.scheduledArrivalUtc;
      
      // Defensive: return pending state if missing arrival time
      if (!departureUtc) return null;
      if (!arrivalUtc) {
        return {
          progressPercent: 0,
          totalDuration: 'Calculating...',
          remainingTime: 'Awaiting arrival update',
          hasLanded: false,
          isPending: true
        };
      }
      
      // Parse UTC timestamps (backend has already converted from Aviationstack pseudo-UTC)
      const departureTime = parseISO(departureUtc);
      const arrivalTime = parseISO(arrivalUtc);
      const now = currentTimeUtc; // Use UTC-normalized current time
      
      // Validate parsed dates
      if (isNaN(departureTime.getTime()) || isNaN(arrivalTime.getTime())) {
        console.error('Invalid date in flight tracking:', { departureUtc, arrivalUtc });
        return null;
      }
      
      // Total flight duration in seconds
      const totalDuration = differenceInSeconds(arrivalTime, departureTime);
      if (totalDuration <= 0) return null;
      
      // Elapsed time since departure in seconds
      const elapsed = differenceInSeconds(now, departureTime);
      
      // Don't show if flight hasn't departed yet
      if (elapsed < 0) return null;
      
      // Remaining time in seconds
      const remaining = differenceInSeconds(arrivalTime, now);
      
      // Progress percentage (capped at 100%)
      const progressPercent = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
      
      // Format durations
      const formatDuration = (seconds: number) => {
        const absSeconds = Math.abs(seconds);
        const hours = Math.floor(absSeconds / 3600);
        const minutes = Math.floor((absSeconds % 3600) / 60);
        return { hours, minutes };
      };
      
      const totalDur = formatDuration(totalDuration);
      const remainingDur = formatDuration(Math.max(0, remaining));
      
      // Better UX for imminent landing
      let remainingText = `${remainingDur.hours}h ${remainingDur.minutes}m`;
      if (remaining <= 0) {
        remainingText = 'Landing now';
      } else if (remaining < 300) { // Less than 5 minutes
        remainingText = 'Landing soon';
      }
      
      return {
        progressPercent,
        totalDuration: `${totalDur.hours}h ${totalDur.minutes}m`,
        remainingTime: remainingText,
        hasLanded: remaining <= 0,
        isPending: false
      };
    } catch (error) {
      console.error('Error calculating flight progress:', error);
      return null;
    }
  };

  const flightProgress = getFlightProgress();

  const handleFlightSelect = (flight: any) => {
    setEditForm({
      ...editForm,
      airline: flight.airline || "",
      flightNumber: flight.flightNumber || "",
      departureAirport: flight.departureAirport?.iata || "",
      arrivalAirport: flight.arrivalAirport?.iata || "",
      departureTime: formatFlightTime(flight.departureTime),
      arrivalTime: formatFlightTime(flight.arrivalTime),
      airlineIata: flight.airlineIata || "", // Store airline IATA for logo
      aircraft: flight.aircraft || "", // Store aircraft info
    });
    setShowFlightSearchDialog(false);
    setSearchResults([]);
  };

  const details = booking.details || {};
  // Only treat confirmations with hyphen + timestamp as auto-generated (e.g., ACT-1763069723447)
  // Real confirmations like "CONF73YHTX" or "Z39XCR" should be shown as-is
  const isGeneratedConfirmation = /^(ACT|CONF)-\d{13}$/.test(booking.confirmationNumber || '');
  const displayConfirmation = isGeneratedConfirmation ? 'TBD' : booking.confirmationNumber;
  
  // Parse flight details - support both nested (AI parser) and flat (manual entry) structures
  // Nested structure: details.departure.airport, details.arrival.airport
  // Flat structure (legacy): details.departureAirport, details.arrivalAirport, details.fromAirport, details.toAirport
  const departureAirport = details.departure?.airport || details.departureAirport || details.fromAirport || booking.departureAirport || '';
  const arrivalAirport = details.arrival?.airport || details.arrivalAirport || details.toAirport || booking.arrivalAirport || '';
  const departureCity = details.departure?.city || ''; // AI-extracted city name
  const arrivalCity = details.arrival?.city || ''; // AI-extracted city name
  
  // Get raw times and format them to AM/PM
  const rawDepartureTime = booking.startTime || details.departure?.time || details.departureTime || booking.departureTime || '';
  const rawArrivalTime = details.arrival?.time || details.arrivalTime || booking.arrivalTime || '';
  const departureTime = formatFlightTime(rawDepartureTime);
  const arrivalTime = formatFlightTime(rawArrivalTime);
  const airline = details.airline || booking.airline || '';
  const flightNumber = details.flightNumber || booking.flightNumber || '';
  const airlineIata = details.airlineIata || '';
  const aircraft = details.aircraftName || details.aircraft || ''; // Prefer translated name over code
  const extractedDuration = details.duration || ''; // AI-extracted duration
  
  // Airline logo URL (Travelpayouts free API)
  const airlineLogoUrl = airlineIata 
    ? `http://img.wway.io/pics/root/${airlineIata}@png?exar=1&rs=fit:100:100`
    : null;
  
  // Airline branding colors
  const airlineColors: { [key: string]: string } = {
    'Turkish Airlines': 'from-red-600 to-red-700',
    'EgyptAir': 'from-blue-600 to-indigo-700',
    'Ryanair': 'from-blue-500 to-sky-600',
    'United': 'from-blue-600 to-blue-700',
    'Emirates': 'from-red-500 to-red-600',
    'default': 'from-sky-500 to-blue-600',
  };
  
  const gradientClass = airlineColors[airline] || airlineColors['default'];
  
  // Extract delay information from tracking data
  // Use actual times if available, fall back to estimated (common for delays)
  // CRITICAL: Validate that actual/estimated times are within valid window of scheduled time
  // to prevent displaying corrupted data from different flight dates (same flight number)
  const validateTimeAgainstSchedule = (timeStr: string | null | undefined, scheduledStr: string | null | undefined) => {
    if (!timeStr || !scheduledStr) return null;
    try {
      const time = new Date(timeStr).getTime();
      const scheduled = new Date(scheduledStr).getTime();
      const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
      const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
      
      // Calculate difference: negative = before scheduled, positive = after scheduled
      const diff = time - scheduled;
      
      // Valid window: [-3h, +12h] from scheduled departure
      // Reject if more than 3h BEFORE scheduled (likely previous day's flight)
      // Reject if more than 12h AFTER scheduled (too late to be valid)
      if (diff < -THREE_HOURS_MS || diff > TWELVE_HOURS_MS) {
        console.warn(`[Flight Card] Rejecting corrupted time data: ${timeStr} is ${(diff / (60 * 60 * 1000)).toFixed(1)}h from scheduled ${scheduledStr}`);
        return null;
      }
      return timeStr;
    } catch {
      return null;
    }
  };
  
  const scheduledDepForValidation = flightTracking?.scheduledDepartureUtc;
  const validatedActualDep = validateTimeAgainstSchedule(
    flightTracking?.actualDepartureUtc, 
    scheduledDepForValidation
  );
  const validatedEstimatedDep = validateTimeAgainstSchedule(
    flightTracking?.estimatedDepartureUtc, 
    scheduledDepForValidation
  );
  
  // Also validate arrival times (arrival should be after departure)
  const validateArrivalTime = (arrivalStr: string | null | undefined, scheduledDepStr: string | null | undefined) => {
    if (!arrivalStr || !scheduledDepStr) return null;
    try {
      const arrival = new Date(arrivalStr).getTime();
      const scheduledDep = new Date(scheduledDepStr).getTime();
      
      // Arrival must be after departure
      if (arrival < scheduledDep) {
        console.warn(`[Flight Card] Rejecting corrupted arrival data: ${arrivalStr} is before departure ${scheduledDepStr}`);
        return null;
      }
      return arrivalStr;
    } catch {
      return null;
    }
  };
  
  const validatedActualArr = validateArrivalTime(
    flightTracking?.actualArrivalUtc,
    scheduledDepForValidation
  );
  const validatedEstimatedArr = validateArrivalTime(
    flightTracking?.estimatedArrivalUtc,
    scheduledDepForValidation
  );
  
  const delayMinutes = (validatedActualDep || validatedEstimatedDep) ? (flightTracking?.delayMinutes || 0) : 0;
  const actualDepartureUtc = validatedActualDep || validatedEstimatedDep;
  const actualArrivalUtc = validatedActualArr || validatedEstimatedArr;
  const trackedFlightStatus = flightTracking?.flightStatus;
  
  // Calculate duration if we have both times
  const calculateDuration = () => {
    if (!departureTime || !arrivalTime || !booking.startDate) return null;
    
    try {
      const depDateTime = parseISO(`${booking.startDate}T${convertTo24Hour(departureTime)}`);
      
      // Use endDate if available, otherwise use startDate
      let arrivalDate = booking.endDate || booking.startDate;
      let arrDateTime = parseISO(`${arrivalDate}T${convertTo24Hour(arrivalTime)}`);
      
      // If arrival is before departure on the same day, it must be the next day
      if (!booking.endDate && arrDateTime <= depDateTime) {
        arrDateTime = addDays(arrDateTime, 1);
      }
      
      const minutes = differenceInMinutes(arrDateTime, depDateTime);
      
      // Handle negative durations (shouldn't happen but safety check)
      if (minutes < 0) {
        return null;
      }
      
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours}h ${mins}m`;
    } catch {
      return null;
    }
  };

  const convertTo24Hour = (time: string) => {
    const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return '12:00';
    let [, hours, minutes, period] = match;
    let hour = parseInt(hours);
    if (period.toUpperCase() === 'PM' && hour !== 12) hour += 12;
    if (period.toUpperCase() === 'AM' && hour === 12) hour = 0;
    return `${hour.toString().padStart(2, '0')}:${minutes}`;
  };

  // Intelligent flight status determination based on current time and flight schedule
  const getIntelligentStatus = () => {
    // PRIORITY 1: Check real-time flight tracking status (most accurate)
    if (trackedFlightStatus) {
      const trackingStatus = trackedFlightStatus.toLowerCase();
      if (trackingStatus === 'landed' || trackingStatus === 'arrived') return 'Arrived';
      if (trackingStatus === 'enroute' || trackingStatus === 'en-route' || 
          trackingStatus === 'in_air' || trackingStatus === 'airborne' ||
          trackingStatus === 'active' || trackingStatus === 'departed') return 'In Flight';
      if (trackingStatus === 'cancelled') return 'Cancelled';
    }
    
    // PRIORITY 2: If we have actual arrival time in tracking and it's in the past, flight has arrived
    if (actualArrivalUtc) {
      try {
        const arrTime = new Date(actualArrivalUtc.replace(/\s+/g, 'T'));
        if (!isNaN(arrTime.getTime()) && new Date() > arrTime) {
          return 'Arrived';
        }
      } catch {}
    }
    
    // PRIORITY 3: Check booking details status
    if (booking?.details?.status) {
      const apiStatus = booking.details.status.toLowerCase();
      // Map API status to display status
      if (apiStatus === 'arrived' || apiStatus === 'landed') return 'Arrived';
      if (apiStatus === 'delayed') return 'Delayed';
      if (apiStatus === 'cancelled') return 'Cancelled';
      if (apiStatus === 'scheduled' || apiStatus === 'confirmed') {
        // Even if API says "scheduled", check if time has passed
        // (API might not have updated yet)
      }
    }

    // Time-based intelligent detection
    try {
      const now = new Date();
      const flightDate = booking?.date;
      
      if (!flightDate) return booking?.status === 'confirmed' ? 'Scheduled' : booking?.status;

      // Get the most accurate times available (prefer actual > estimated > scheduled)
      const departureTime = booking?.details?.departure?.actualTime || 
                           booking?.details?.departure?.estimatedTime || 
                           booking?.details?.departure?.time;
      const arrivalTime = booking?.details?.arrival?.actualTime || 
                         booking?.details?.arrival?.estimatedTime || 
                         booking?.details?.arrival?.time;

      if (departureTime && arrivalTime) {
        // Parse departure time
        const depTime24 = departureTime.includes('AM') || departureTime.includes('PM') 
          ? convertTo24Hour(departureTime) 
          : departureTime;
        const [depHour, depMin] = depTime24.split(':').map(Number);
        const departureDateTime = new Date(flightDate);
        departureDateTime.setHours(depHour, depMin, 0, 0);

        // Parse arrival time (handle next-day arrivals)
        const arrTime24 = arrivalTime.includes('AM') || arrivalTime.includes('PM')
          ? convertTo24Hour(arrivalTime)
          : arrivalTime;
        const [arrHour, arrMin] = arrTime24.split(':').map(Number);
        let arrivalDateTime = new Date(booking?.details?.arrival?.date || flightDate);
        arrivalDateTime.setHours(arrHour, arrMin, 0, 0);

        // If arrival time is earlier than departure, it's next day
        if (arrivalDateTime < departureDateTime) {
          arrivalDateTime = addDays(arrivalDateTime, 1);
        }

        // Add 30-minute buffer after scheduled arrival for "Arrived" status
        const arrivalBuffer = new Date(arrivalDateTime.getTime() + 30 * 60000);

        // Determine status based on current time
        if (now < departureDateTime) {
          return 'Scheduled';
        } else if (now >= departureDateTime && now < arrivalBuffer) {
          return 'In Flight';
        } else {
          return 'Arrived';
        }
      }
    } catch (error) {
      console.error('Error calculating intelligent status:', error);
    }

    // Fallback to booking status
    return booking?.status === 'confirmed' ? 'Scheduled' : booking?.status;
  };

  // Get the intelligent status
  const displayStatus = getIntelligentStatus();

  // Prefer backend timezone-aware duration, then AI-extracted, then calculated
  const duration = booking.durationText || extractedDuration || calculateDuration();

  const statusColors = {
    'Scheduled': "bg-green-500 text-white",
    'confirmed': "bg-green-500 text-white",
    'In Flight': "bg-sky-500 text-white",
    'Arrived': "bg-blue-600 text-white",
    'Delayed': "bg-yellow-500 text-white",
    'Cancelled': "bg-red-500 text-white",
  };

  // Guard: if no valid booking, don't render
  if (!effectiveBookingId || !booking) {
    return null;
  }

  return (
    <Card className="border-sky-200 dark:border-sky-800" data-testid={`card-flight-${effectiveBookingId}`}>
      {/* Airline Brand Bar */}
      <div className={`h-1.5 bg-gradient-to-r ${gradientClass}`} />
      
      <CardHeader className="pb-3 pr-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            {/* Route Header with Animated Plane and Action Icons */}
            <div className="flex items-center gap-2 mb-1 justify-between">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Plane className={`h-5 w-5 text-sky-600 dark:text-sky-400 transform rotate-45 transition-transform hover:translate-x-1 hover:-translate-y-1`} />
                </div>
                <h3 className="text-xl font-bold">
                  {departureAirport} → {arrivalAirport}
                </h3>
              </div>
              
              {/* Action Buttons - Mobile Optimized */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditForm({
                      confirmationNumber: booking.confirmationNumber || "",
                      airline: details.airline || "",
                      flightNumber: details.flightNumber || "",
                      departureAirport: departureAirport,
                      arrivalAirport: arrivalAirport,
                      departureTime: departureTime,
                      arrivalTime: arrivalTime,
                      baggage: details.baggage || "",
                      class: details.class || "",
                      gate: details.gate || "",
                      terminal: details.terminal || "",
                      notes: booking.notes || "",
                      airlineIata: airlineIata,
                      aircraft: aircraft,
                      cost: details.cost || details.totalCost || "",
                      currency: details.currency || "USD",
                    });
                    setShowEditDialog(true);
                  }}
                  className="h-7 w-7 p-0 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                  data-testid={`button-edit-flight-${bookingId}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                {booking.tripId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDecoupleDialog(true)}
                    className="h-7 w-7 p-0 bg-orange-50 dark:bg-orange-950 border border-orange-300 dark:border-orange-700 text-orange-600 hover:text-orange-700 hover:bg-orange-100 dark:hover:bg-orange-900"
                    data-testid={`button-decouple-flight-${bookingId}`}
                    title="Remove from this trip"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
                {!booking.tripId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAssignDialog(true)}
                    className="h-7 w-7 p-0 bg-green-50 dark:bg-green-950 border border-green-300 dark:border-green-700 text-green-600 hover:text-green-700 hover:bg-green-100 dark:hover:bg-green-900"
                    data-testid={`button-assign-flight-${bookingId}`}
                    title="Assign to trip"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                  className="h-7 w-7 p-0 bg-red-50 dark:bg-red-950 border border-red-300 dark:border-red-700 text-red-600 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-900"
                  data-testid={`button-delete-flight-${bookingId}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            
            {/* Airline, Flight Number, and Status Badge */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {airlineLogoUrl && (
                  <img 
                    src={airlineLogoUrl} 
                    alt={airline || 'Airline'} 
                    className="h-10 w-auto object-contain"
                    onError={(e) => {
                      // Hide image if it fails to load
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
                <div className="flex flex-col">
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {flightNumber} {airline && `(${airline})`}
                  </p>
                </div>
                <Badge className={statusColors[displayStatus as keyof typeof statusColors] || statusColors['Scheduled']}>
                  {displayStatus}
                </Badge>
                {/* Flight Status Tag - On Time / Delayed / Early - Persists through landing */}
                {flightStatusTag && (
                  <Badge 
                    className={`flex items-center gap-1 font-medium shadow-sm ${
                      flightStatusTag.variant === 'ontime' 
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white' 
                        : flightStatusTag.variant === 'early'
                        ? 'bg-green-500 hover:bg-green-600 text-white'
                        : 'bg-amber-500 hover:bg-amber-600 text-white'
                    }`}
                    data-testid="badge-flight-status"
                  >
                    {flightStatusTag.variant === 'ontime' && <CheckCircle className="h-3 w-3" />}
                    {flightStatusTag.variant === 'early' && <TrendingUp className="h-3 w-3" />}
                    {flightStatusTag.variant === 'delayed' && <AlertCircle className="h-3 w-3" />}
                    {flightStatusTag.label}
                  </Badge>
                )}
                {isActivelyMonitoring && !hasLanded && (
                  <Badge className="bg-sky-500 text-white animate-pulse flex items-center gap-1 relative">
                    <div className="h-2 w-2 bg-white rounded-full animate-ping absolute left-1 top-1/2 -translate-y-1/2" />
                    <div className="h-2 w-2 bg-white rounded-full mr-1" />
                    Live
                  </Badge>
                )}
                {/* Flight Arrived Badge with time since arrival - only show when there's a time to display */}
                {/* For flights > 24h old, the main status badge already shows "Arrived" */}
                {hasLanded && timeSinceArrival && (
                  <Badge className="bg-blue-600 text-white flex items-center gap-1" data-testid="badge-arrived">
                    🛬 Arrived <span className="font-normal opacity-90">({timeSinceArrival})</span>
                  </Badge>
                )}
                {/* Countdown Timer - Shows "Departs in" or "Arrives in" based on flight status */}
                {countdownDisplay && !hasLanded && (
                  <Badge 
                    className={`font-mono flex items-center gap-1.5 ${
                      countdownType === 'departs' 
                        ? 'bg-violet-600 text-white' 
                        : 'bg-indigo-600 text-white'
                    }`} 
                    data-testid="badge-countdown"
                  >
                    <Clock className="h-3 w-3" />
                    <span className="text-xs">
                      {countdownType === 'departs' ? 'Departs in' : 'Arrives in'} {countdownDisplay}
                    </span>
                  </Badge>
                )}
                {/* Show existing expense link OR add expense button */}
                {bookingExpenses.length > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      // Navigate to expense detail page
                      const expense = bookingExpenses[0];
                      window.location.href = `/expenses?bookingId=${effectiveBookingId}`;
                    }}
                    className="h-6 px-2 text-xs bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                    data-testid="button-view-expense"
                  >
                    <Receipt className="h-3 w-3 mr-1" />
                    ${bookingExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddExpenseDialog(true)}
                    className="h-6 px-2 text-xs"
                    data-testid="button-add-expense"
                  >
                    <PlusCircle className="h-3 w-3 mr-1" />
                    Add Expense
                  </Button>
                )}
                {trackingData?.flights?.some((f: any) => f.bookingId === effectiveBookingId) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMonitoringModal(true)}
                    className="h-6 px-2 text-xs bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300"
                    data-testid="button-monitoring-alerts"
                  >
                    <Bell className="h-3 w-3 mr-1" />
                    Monitoring & Alerts
                  </Button>
                )}
              </div>
              
              {/* Check-in Status Alert (TripIt-style) */}
              {booking?.checkInStatus && (
                <div className={`mt-2 rounded-lg border-2 ${
                  booking.checkInStatus === 'checked_in'
                    ? 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-800'
                    : 'bg-sky-50 dark:bg-sky-900/20 border-sky-300 dark:border-sky-800'
                }`}>
                  <div className="p-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1">
                      <div className={`mt-0.5 p-1.5 rounded-md ${
                        booking.checkInStatus === 'checked_in'
                          ? 'bg-green-100 dark:bg-green-800'
                          : 'bg-sky-100 dark:bg-sky-800'
                      }`}>
                        <Plane className={`h-4 w-4 ${
                          booking.checkInStatus === 'checked_in'
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-sky-600 dark:text-sky-400'
                        }`} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <h4 className={`font-semibold text-sm ${
                            booking.checkInStatus === 'checked_in'
                              ? 'text-green-900 dark:text-green-100'
                              : 'text-sky-900 dark:text-sky-100'
                          }`}>
                            {booking.checkInStatus === 'checked_in' 
                              ? `✓ Checked In for ${flightNumber}`
                              : `Check-in Available for ${flightNumber}`
                            }
                          </h4>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          {booking.checkInStatus === 'checked_in'
                            ? `Checked in on ${booking.checkedInAt ? (() => {
                                const tz = booking.departureTimezone || 'UTC';
                                try {
                                  const zonedDate = toZonedTime(parseISO(booking.checkedInAt), tz);
                                  return format(zonedDate, 'MMM d, h:mm a');
                                } catch {
                                  return format(parseISO(booking.checkedInAt), 'MMM d, h:mm a');
                                }
                              })() : 'recently'}`
                            : `Check-in may be available for ${flightNumber}, departing ${departureAirport} ${booking.startDate ? format(parseISO(booking.startDate), 'MMM d, yyyy') : ''} ${booking.startTime || ''}. Conf# ${booking.confirmationNumber}`
                          }
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={booking.checkInStatus === 'checked_in' ? 'outline' : 'default'}
                      onClick={() => {
                        const newStatus = booking.checkInStatus === 'checked_in' ? 'available' : 'checked_in';
                        updateCheckInStatusMutation.mutate(newStatus);
                      }}
                      disabled={updateCheckInStatusMutation.isPending}
                      className={`whitespace-nowrap text-xs px-3 h-8 ${
                        booking.checkInStatus === 'checked_in'
                          ? 'border-green-300 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-900/20'
                          : 'bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600'
                      }`}
                      data-testid="button-check-in-status"
                    >
                      {updateCheckInStatusMutation.isPending ? (
                        "Updating..."
                      ) : booking.checkInStatus === 'checked_in' ? (
                        "Undo"
                      ) : (
                        "Mark as Checked In"
                      )}
                    </Button>
                  </div>
                </div>
              )}
              
              {/* Gate & Terminal from lookup */}
              {(details.gate || details.terminal) && (
                <div className="flex items-center gap-3 text-xs text-gray-600 dark:text-gray-400">
                  {details.gate && (
                    <span className="font-medium">Gate {details.gate}</span>
                  )}
                  {details.terminal && (
                    <span>Terminal {details.terminal}</span>
                  )}
                </div>
              )}
              
              {/* Arrival Information (shown when flight has landed) */}
              {trackedFlightStatus === 'landed' && (flightTracking?.arrivalGate || flightTracking?.arrivalTerminal || flightTracking?.baggageClaim || flightTracking?.actualArrivalUtc) && (
                <div className="mt-3 rounded-lg border-2 bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-800">
                  <div className="p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="p-1 rounded-md bg-blue-100 dark:bg-blue-800">
                        <Plane className="h-4 w-4 text-blue-600 dark:text-blue-400 rotate-45" />
                      </div>
                      <h4 className="font-semibold text-sm text-blue-900 dark:text-blue-100">
                        🛬 Flight Arrived
                      </h4>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {flightTracking.actualArrivalUtc && (
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span className="text-gray-700 dark:text-gray-300">
                            Landed at {formatUtcToLocal(flightTracking.actualArrivalUtc, booking.arrivalTimezone || 'UTC')}
                            {booking.arrivalTimezoneAbbr && ` (${booking.arrivalTimezoneAbbr})`}
                          </span>
                        </div>
                      )}
                      {(flightTracking.arrivalGate || flightTracking.arrivalTerminal) && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span className="text-gray-700 dark:text-gray-300">
                            {flightTracking.arrivalGate && `Gate ${flightTracking.arrivalGate}`}
                            {flightTracking.arrivalGate && flightTracking.arrivalTerminal && ' • '}
                            {flightTracking.arrivalTerminal && `Terminal ${flightTracking.arrivalTerminal}`}
                          </span>
                        </div>
                      )}
                      {flightTracking.baggageClaim && (
                        <div className="flex items-center gap-2">
                          <Luggage className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span className="text-gray-700 dark:text-gray-300">
                            Baggage Claim: {flightTracking.baggageClaim}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Confirmation Number */}
            <div className="mt-2 flex items-center gap-2">
              {isEditing ? (
                <div className="flex gap-2 items-center">
                  <Input
                    value={editedConfirmation}
                    onChange={(e) => setEditedConfirmation(e.target.value.toUpperCase())}
                    placeholder="Confirmation"
                    className="h-7 w-32 font-mono text-xs"
                    data-testid="input-confirmation"
                  />
                  <Button 
                    size="sm" 
                    onClick={() => updateConfirmationMutation.mutate(editedConfirmation)}
                    disabled={updateConfirmationMutation.isPending}
                    className="h-7 px-2"
                  >
                    <Save className="h-3 w-3" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setIsEditing(false)}
                    className="h-7 px-2"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <>
                  <span className="text-xs text-gray-500">Confirmation:</span>
                  <code className={`text-xs font-mono px-2 py-0.5 rounded ${
                    isGeneratedConfirmation
                      ? 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 italic'
                      : 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-sky-200'
                  }`}>
                    {displayConfirmation || 'Please add'}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditedConfirmation(booking.confirmationNumber);
                      setIsEditing(true);
                    }}
                    className="h-6 w-6 p-0"
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* Date */}
        {booking.startDate && (
          <div className="text-sm text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">
            {format(parseISO(booking.startDate), 'EEE, MMM d')}
          </div>
        )}

        {/* Timeline View */}
        <div className="space-y-4">
          {/* Departure */}
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div className="w-3 h-3 rounded-full bg-sky-500 dark:bg-sky-400" />
              {arrivalTime && <div className="w-0.5 h-12 bg-sky-300 dark:bg-sky-600" />}
            </div>
            <div className="flex-1">
              <div className="text-sm text-gray-600 dark:text-gray-300">
                Depart {departureAirport} {booking.startDate && format(parseISO(booking.startDate), 'MMM d')}
              </div>
              {actualDepartureUtc && formatUtcToLocal(actualDepartureUtc, booking.departureTimezone || 'UTC') !== departureTime ? (
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-gray-500 dark:text-gray-400">Scheduled:</span>
                    <div className="text-lg font-medium text-gray-400 dark:text-gray-500 line-through">
                      {departureTime || '—'}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-gray-500 dark:text-gray-400">Actual:</span>
                    <div className="text-2xl font-bold text-orange-600 dark:text-orange-400" data-testid="text-actual-departure">
                      {formatUtcToLocal(actualDepartureUtc, booking.departureTimezone || 'UTC')}
                    </div>
                    {booking.departureTimezoneAbbr && (
                      <div className="text-xs text-gray-400 dark:text-gray-500">
                        ({booking.departureTimezoneAbbr})
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-baseline gap-1">
                  <div className="text-2xl font-bold">{departureTime || '—'}</div>
                  {booking.departureTimezoneAbbr && (
                    <div className="text-xs text-gray-400 dark:text-gray-500">
                      ({booking.departureTimezoneAbbr})
                    </div>
                  )}
                </div>
              )}
              <a 
                href={`https://www.google.com/maps/search/${departureAirport}+airport`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-sky-600 dark:text-sky-400 hover:underline mt-1 inline-block"
              >
                Show {departureAirport} map
              </a>
              {/* Estimated Boarding Time - Only show when within boarding window (35 min domestic, 65 min international) */}
              {(() => {
                // Only show boarding info when within the boarding window
                if (!flightTracking?.scheduledDepartureUtc || hasDeparted || hasLanded) {
                  return null;
                }
                
                try {
                  const depUtc = flightTracking.estimatedDepartureUtc || flightTracking.scheduledDepartureUtc;
                  const normalized = depUtc.replace(/\s+/g, 'T');
                  const depTime = new Date(normalized);
                  
                  if (isNaN(depTime.getTime())) {
                    return null;
                  }
                  
                  // Determine if international flight
                  const depCode = departureAirport?.toUpperCase() || '';
                  const arrCode = arrivalAirport?.toUpperCase() || '';
                  
                  const usAirports = new Set([
                    'ATL', 'LAX', 'ORD', 'DFW', 'DEN', 'JFK', 'SFO', 'SEA', 'LAS', 'MCO',
                    'EWR', 'CLT', 'PHX', 'IAH', 'MIA', 'BOS', 'MSP', 'FLL', 'DTW', 'PHL',
                    'LGA', 'BWI', 'SLC', 'SAN', 'IAD', 'DCA', 'MDW', 'TPA', 'PDX', 'HNL',
                    'STL', 'BNA', 'AUS', 'OAK', 'MSY', 'RDU', 'SJC', 'SMF', 'SNA', 'DAL',
                    'HOU', 'SAT', 'CLE', 'IND', 'CMH', 'PIT', 'CVG', 'MCI', 'OGG', 'ABQ',
                    'ANC', 'BUF', 'BUR', 'JAX', 'OKC', 'MEM', 'RNO', 'ONT', 'ORF', 'TUS',
                    'ELP', 'OMA', 'BOI', 'SDF', 'RIC', 'PBI', 'RSW', 'CHS', 'GRR', 'LIT'
                  ]);
                  
                  const isDepUS = usAirports.has(depCode);
                  const isArrUS = usAirports.has(arrCode);
                  const isDomestic = isDepUS && isArrUS;
                  
                  // Boarding window: 35 min for domestic, 65 min for international
                  const boardingMinutes = isDomestic ? 35 : 65;
                  const boardingStartTime = new Date(depTime.getTime() - boardingMinutes * 60 * 1000);
                  const now = new Date();
                  
                  // Only show if we're within the boarding window (after boarding starts, before departure)
                  if (now < boardingStartTime || now >= depTime) {
                    return null;
                  }
                  
                  // Format boarding time in departure airport timezone
                  const tz = booking.departureTimezone || 'UTC';
                  const formattedBoardingTime = boardingStartTime.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: tz
                  });
                  
                  return (
                    <div className="mt-2 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/30 px-2 py-1 rounded-md border border-amber-200 dark:border-amber-800 inline-flex" data-testid="text-boarding-time">
                      <Clock className="h-3 w-3" />
                      <span className="font-medium">
                        Boarding: ~{formattedBoardingTime}
                      </span>
                    </div>
                  );
                } catch {
                  return null;
                }
              })()}
            </div>
            {duration && !flightProgress && (
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Duration {duration}
              </div>
            )}
          </div>

          {/* In-Flight Progress Tracker */}
          {flightProgress && (
            <div className={`flex items-start gap-3 py-3 -mx-4 px-4 rounded-lg border ${
              flightProgress.hasLanded || hasLanded
                ? 'bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 border-green-200 dark:border-green-800'
                : 'bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-950/30 dark:to-blue-950/30 border-sky-200 dark:border-sky-800'
            }`}>
              <div className="flex flex-col items-center pt-1">
                <Plane className={`h-5 w-5 rotate-90 ${
                  flightProgress.hasLanded || hasLanded 
                    ? 'text-green-600 dark:text-green-400' 
                    : 'text-sky-600 dark:text-sky-400 animate-pulse'
                }`} />
              </div>
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className={`font-semibold flex items-center gap-2 ${
                    flightProgress.hasLanded || hasLanded
                      ? 'text-green-700 dark:text-green-300'
                      : 'text-sky-700 dark:text-sky-300'
                  }`}>
                    {flightProgress.hasLanded || hasLanded ? '🛬 Landed' : '✈️ In Flight'}
                  </span>
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400 bg-white/60 dark:bg-gray-800/60 px-2 py-1 rounded">
                    Total: {flightProgress.totalDuration}
                  </span>
                </div>
                
                {/* Animated Progress Bar with Plane */}
                <div className="relative">
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-visible shadow-inner">
                    <div 
                      className="bg-gradient-to-r from-sky-500 via-blue-500 to-blue-600 h-full transition-all duration-1000 ease-linear relative rounded-full"
                      style={{ width: `${flightProgress.progressPercent}%` }}
                    >
                      {/* Shimmer effect */}
                      <div className="absolute inset-0 bg-white/30 animate-pulse rounded-full" />
                      
                      {/* Animated plane at the tip */}
                      <div className="absolute -right-1 top-1/2 -translate-y-1/2">
                        <div className="relative">
                          <Plane className="h-4 w-4 text-white drop-shadow-lg rotate-90 animate-bounce" style={{ animationDuration: '2s' }} />
                          {/* Glow effect */}
                          <div className="absolute inset-0 bg-white/50 blur-sm rounded-full animate-pulse" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 dark:text-gray-300 font-medium">
                    {Math.round(flightProgress.progressPercent)}% complete
                  </span>
                  <span className="font-bold text-sky-700 dark:text-sky-400" data-testid="text-remaining-time">
                    {flightProgress.hasLanded ? '✅ Landing' : `⏱️ ${flightProgress.remainingTime} left`}
                  </span>
                </div>
                
                {/* Live Flight Stats - Altitude, Speed, Heading from position data */}
                {flightTracking?.currentPosition && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sky-200/50 dark:border-sky-700/50 mt-1.5">
                    {flightTracking.currentPosition.altitude != null && (
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">Altitude</span>
                        <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
                          {Math.round(flightTracking.currentPosition.altitude * 3.281).toLocaleString()} ft
                        </span>
                      </div>
                    )}
                    {flightTracking.currentPosition.velocity != null && (
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">Speed</span>
                        <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
                          {Math.round(flightTracking.currentPosition.velocity * 2.237)} mph
                        </span>
                      </div>
                    )}
                    {flightTracking.currentPosition.heading != null && (
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">Heading</span>
                        <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
                          {(() => {
                            const h = flightTracking.currentPosition.heading;
                            if (h >= 337.5 || h < 22.5) return 'N';
                            if (h >= 22.5 && h < 67.5) return 'NE';
                            if (h >= 67.5 && h < 112.5) return 'E';
                            if (h >= 112.5 && h < 157.5) return 'SE';
                            if (h >= 157.5 && h < 202.5) return 'S';
                            if (h >= 202.5 && h < 247.5) return 'SW';
                            if (h >= 247.5 && h < 292.5) return 'W';
                            return 'NW';
                          })()} ({Math.round(flightTracking.currentPosition.heading)}°)
                        </span>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Live monitoring status with animation - only show when actively monitoring */}
                {isActivelyMonitoring && (
                  <div className="flex flex-col items-center gap-0.5 pt-2 border-t border-sky-200/50 dark:border-sky-700/50 mt-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex items-center justify-center">
                        {/* Pulsing outer ring */}
                        <div className="absolute w-2 h-2 bg-green-500 dark:bg-green-400 rounded-full animate-ping opacity-75" />
                        {/* Solid inner dot */}
                        <div className="w-1.5 h-1.5 bg-green-500 dark:bg-green-400 rounded-full relative z-10" />
                      </div>
                      <span className="text-[11px] font-semibold text-green-600 dark:text-green-400 tracking-wide">
                        Live Monitoring
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 dark:text-gray-500 italic">
                      Updates every 15 min
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Arrival */}
          {arrivalTime && (
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-sky-500 dark:bg-sky-400" />
              </div>
              <div className="flex-1">
                <div className="text-sm text-gray-600 dark:text-gray-300">
                  Arrive {arrivalAirport} {(() => {
                    // Calculate arrival date from actual/estimated/scheduled time in local timezone
                    const arrivalUtcStr = actualArrivalUtc || flightTracking?.estimatedArrivalUtc || flightTracking?.scheduledArrivalUtc;
                    
                    // VALIDATION: Ensure arrival is not before departure
                    let validArrivalUtc = arrivalUtcStr;
                    if (arrivalUtcStr && flightTracking?.scheduledDepartureUtc) {
                      const arrivalTs = new Date(arrivalUtcStr).getTime();
                      const departureTs = new Date(flightTracking.scheduledDepartureUtc).getTime();
                      // If arrival is before departure, arrival data is corrupted
                      if (arrivalTs < departureTs) {
                        validArrivalUtc = null;
                      }
                    }
                    
                    if (validArrivalUtc) {
                      try {
                        // Use arrivalTimezone if available, otherwise use UTC
                        const timezone = booking.arrivalTimezone || 'UTC';
                        const localArrival = toZonedTime(parseISO(validArrivalUtc), timezone);
                        return format(localArrival, 'MMM d');
                      } catch {
                        // Fallback: parse the UTC time directly and format
                        try {
                          return format(parseISO(validArrivalUtc), 'MMM d');
                        } catch {
                          // Final fallback: derive date from departure + duration
                          return booking.startDate ? format(parseISO(booking.startDate), 'MMM d') : '';
                        }
                      }
                    }
                    // No valid UTC arrival - derive from departure date (same day for most domestic)
                    return booking.startDate ? format(parseISO(booking.startDate), 'MMM d') : '';
                  })()}
                </div>
                {actualArrivalUtc && formatUtcToLocal(actualArrivalUtc, booking.arrivalTimezone || 'UTC') !== arrivalTime ? (
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Scheduled:</span>
                      <div className="text-lg font-medium text-gray-400 dark:text-gray-500 line-through">
                        {arrivalTime}
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Actual:</span>
                      <div className="text-2xl font-bold text-orange-600 dark:text-orange-400" data-testid="text-actual-arrival">
                        {formatUtcToLocal(actualArrivalUtc, booking.arrivalTimezone || 'UTC')}
                      </div>
                      {booking.arrivalTimezoneAbbr && (
                        <div className="text-xs text-gray-400 dark:text-gray-500">
                          ({booking.arrivalTimezoneAbbr})
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <div className="text-2xl font-bold">{arrivalTime}</div>
                    {booking.arrivalTimezoneAbbr && (
                      <div className="text-xs text-gray-400 dark:text-gray-500">
                        ({booking.arrivalTimezoneAbbr})
                      </div>
                    )}
                  </div>
                )}
                <a 
                  href={`https://www.google.com/maps/search/${arrivalAirport}+airport`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-sky-600 dark:text-sky-400 hover:underline mt-1 inline-block"
                >
                  Show {arrivalAirport} map
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Details */}
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between"
          >
            <span className="text-sm font-medium">Flight Details</span>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>

          {isExpanded && (
            <div className="mt-3 space-y-3 text-sm">
              {/* Airline & Flight Number (always show) */}
              {(airline || flightNumber) && (
                <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-200">
                    {airline} {flightNumber}
                  </span>
                </div>
              )}

              {/* Aircraft Type */}
              {aircraft && (
                <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-200">
                    Aircraft: {aircraft}
                  </span>
                </div>
              )}

              {/* Route */}
              {(departureAirport || arrivalAirport) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-gray-400" />
                  <a 
                    href={`https://www.google.com/maps/search/${departureAirport}+airport`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {departureAirport}
                  </a>
                  <span className="text-gray-400">→</span>
                  <a 
                    href={`https://www.google.com/maps/search/${arrivalAirport}+airport`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {arrivalAirport}
                  </a>
                </div>
              )}

              {/* Gate & Terminal */}
              {(details.gate || details.terminal) && (
                <div className="flex items-center gap-4">
                  {details.gate && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-gray-400" />
                      <span>Gate {details.gate}</span>
                    </div>
                  )}
                  {details.terminal && (
                    <span className="text-gray-600 dark:text-gray-300">
                      Terminal {details.terminal}
                    </span>
                  )}
                </div>
              )}

              {/* Baggage */}
              {details.baggage && (
                <div className="flex items-center gap-2">
                  <Luggage className="h-4 w-4 text-gray-400" />
                  <span>{details.baggage}</span>
                </div>
              )}

              {/* Class */}
              {details.class && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-gray-400" />
                  <span>{details.class}</span>
                </div>
              )}

              {/* Duration if available */}
              {duration && (
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <span>Flight time: {duration}</span>
                </div>
              )}

              {/* Cost - Read from either 'cost' (manual edit) or 'totalCost' (AI import) */}
              {(details.cost || details.totalCost) && parseFloat(String(details.cost || details.totalCost)) > 0 && (
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                  <span>Cost: {details.currency || 'USD'} {parseFloat(String(details.cost || details.totalCost)).toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notes Section */}
        {booking.notes && (
          <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-md">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              <strong>Notes:</strong> {booking.notes}
            </p>
          </div>
        )}
      </CardContent>

      {/* Edit Flight Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Flight Details</DialogTitle>
            <DialogDescription>
              Update flight information and add notes
            </DialogDescription>
          </DialogHeader>

          {/* Flight Search Button */}
          <Button
            variant="outline"
            onClick={() => {
              setSearchForm({
                departureCity: getAirportCity(departureAirport),
                arrivalCity: getAirportCity(arrivalAirport),
                date: booking.startDate || "",
                airline: "",
              });
              setShowFlightSearchDialog(true);
            }}
            className="w-full mb-2"
            data-testid="button-search-flights"
          >
            <Search className="h-4 w-4 mr-2" />
            Search Real-Time Flights
          </Button>

          <div className="grid gap-4 py-4">
            {/* Confirmation Number */}
            <div className="grid gap-2">
              <Label htmlFor="confirmation">Confirmation Number</Label>
              <Input
                id="confirmation"
                value={editForm.confirmationNumber}
                onChange={(e) => setEditForm({ ...editForm, confirmationNumber: e.target.value.toUpperCase() })}
                placeholder="ABC123"
                data-testid="input-edit-confirmation"
              />
            </div>

            {/* Airline and Flight Number */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="airline">Airline</Label>
                <Input
                  id="airline"
                  value={editForm.airline}
                  onChange={(e) => setEditForm({ ...editForm, airline: e.target.value })}
                  placeholder="Turkish Airlines"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="flightNumber">Flight Number</Label>
                <Input
                  id="flightNumber"
                  value={editForm.flightNumber}
                  onChange={(e) => setEditForm({ ...editForm, flightNumber: e.target.value.toUpperCase() })}
                  placeholder="TK 290"
                />
              </div>
            </div>

            {/* Airports */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="departureAirport">Departure Airport</Label>
                <Input
                  id="departureAirport"
                  value={editForm.departureAirport}
                  onChange={(e) => setEditForm({ ...editForm, departureAirport: e.target.value.toUpperCase() })}
                  placeholder="SFO"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="arrivalAirport">Arrival Airport</Label>
                <Input
                  id="arrivalAirport"
                  value={editForm.arrivalAirport}
                  onChange={(e) => setEditForm({ ...editForm, arrivalAirport: e.target.value.toUpperCase() })}
                  placeholder="IST"
                />
              </div>
            </div>

            {/* Times */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="departureTime">Departure Time</Label>
                <Input
                  id="departureTime"
                  value={editForm.departureTime}
                  onChange={(e) => setEditForm({ ...editForm, departureTime: e.target.value })}
                  placeholder="1:10 PM"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="arrivalTime">Arrival Time</Label>
                <Input
                  id="arrivalTime"
                  value={editForm.arrivalTime}
                  onChange={(e) => setEditForm({ ...editForm, arrivalTime: e.target.value })}
                  placeholder="11:10 AM"
                />
              </div>
            </div>

            {/* Baggage and Class */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="baggage">Baggage Allowance</Label>
                <Input
                  id="baggage"
                  value={editForm.baggage}
                  onChange={(e) => setEditForm({ ...editForm, baggage: e.target.value })}
                  placeholder="2 pieces x 23 kg"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="class">Class</Label>
                <Input
                  id="class"
                  value={editForm.class}
                  onChange={(e) => setEditForm({ ...editForm, class: e.target.value })}
                  placeholder="Economy Class (H)"
                />
              </div>
            </div>

            {/* Gate and Terminal */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="gate">Gate</Label>
                <Input
                  id="gate"
                  value={editForm.gate}
                  onChange={(e) => setEditForm({ ...editForm, gate: e.target.value.toUpperCase() })}
                  placeholder="B22"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="terminal">Terminal</Label>
                <Input
                  id="terminal"
                  value={editForm.terminal}
                  onChange={(e) => setEditForm({ ...editForm, terminal: e.target.value.toUpperCase() })}
                  placeholder="International"
                />
              </div>
            </div>

            {/* Cost and Currency */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cost">Cost (optional)</Label>
                <Input
                  id="cost"
                  type="number"
                  step="0.01"
                  placeholder="e.g., 450.00"
                  value={editForm.cost}
                  onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                  data-testid="input-edit-cost"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  placeholder="USD"
                  maxLength={3}
                  value={editForm.currency || "USD"}
                  onChange={(e) => setEditForm({ ...editForm, currency: e.target.value.toUpperCase() })}
                  data-testid="input-edit-currency"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="grid gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                placeholder="Add any additional notes about this flight..."
                rows={3}
                data-testid="input-edit-notes"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              disabled={updateFlightMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                console.log("🔵 Save button clicked, editForm:", editForm);
                updateFlightMutation.mutate(editForm);
              }}
              disabled={updateFlightMutation.isPending}
              data-testid="button-save-flight"
            >
              {updateFlightMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Flight Booking?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this flight ({departureAirport} → {arrivalAirport})? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBookingMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteBookingMutation.mutate()}
              disabled={deleteBookingMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-delete-flight"
            >
              {deleteBookingMutation.isPending ? "Deleting..." : "Delete Flight"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Decouple Confirmation Dialog */}
      <AlertDialog open={showDecoupleDialog} onOpenChange={setShowDecoupleDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Flight from Trip?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the flight ({departureAirport} → {arrivalAirport}) from this trip, 
              but it will still be saved in your account. You can add it to another trip later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={decoupleBookingMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => decoupleBookingMutation.mutate()}
              disabled={decoupleBookingMutation.isPending}
              className="bg-orange-600 hover:bg-orange-700"
              data-testid="button-confirm-decouple-flight"
            >
              {decoupleBookingMutation.isPending ? "Removing..." : "Remove from Trip"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Assign to Trip Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Flight to Trip</DialogTitle>
            <DialogDescription>
              Select a trip to add this flight ({departureAirport} → {arrivalAirport}) to.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="trip-select">Select Trip</Label>
            <select
              id="trip-select"
              className="w-full mt-2 p-2 border rounded-md bg-background"
              value={selectedTripId || ''}
              onChange={(e) => setSelectedTripId(e.target.value ? parseInt(e.target.value) : null)}
              data-testid="select-assign-trip"
            >
              <option value="">-- Select a trip --</option>
              {availableTrips.map((trip: any) => (
                <option key={trip.id} value={trip.id}>
                  {trip.name || trip.cityName} ({trip.startDate} - {trip.endDate})
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAssignDialog(false)}
              disabled={assignToTripMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedTripId) {
                  assignToTripMutation.mutate(selectedTripId);
                }
              }}
              disabled={!selectedTripId || assignToTripMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
              data-testid="button-confirm-assign-flight"
            >
              {assignToTripMutation.isPending ? "Assigning..." : "Assign to Trip"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Flight Search Dialog */}
      <Dialog open={showFlightSearchDialog} onOpenChange={setShowFlightSearchDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Search Real-Time Flights</DialogTitle>
            <DialogDescription>
              Search for flights by route and select one to auto-fill details
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Search Form */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="search-departure">Departure City</Label>
                <Input
                  id="search-departure"
                  value={searchForm.departureCity}
                  onChange={(e) => setSearchForm({ ...searchForm, departureCity: e.target.value })}
                  placeholder="Cairo"
                  data-testid="input-search-departure-city"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="search-arrival">Arrival City</Label>
                <Input
                  id="search-arrival"
                  value={searchForm.arrivalCity}
                  onChange={(e) => setSearchForm({ ...searchForm, arrivalCity: e.target.value })}
                  placeholder="Luxor"
                  data-testid="input-search-arrival-city"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="search-date">Date</Label>
                <Input
                  id="search-date"
                  type="date"
                  value={searchForm.date}
                  onChange={(e) => setSearchForm({ ...searchForm, date: e.target.value })}
                  data-testid="input-search-date"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="search-airline">Airline (Optional)</Label>
                <Input
                  id="search-airline"
                  value={searchForm.airline}
                  onChange={(e) => setSearchForm({ ...searchForm, airline: e.target.value })}
                  placeholder="EgyptAir"
                  data-testid="input-search-airline"
                />
              </div>
            </div>

            <Button
              onClick={() => searchFlightsMutation.mutate(searchForm)}
              disabled={searchFlightsMutation.isPending || !searchForm.departureCity || !searchForm.arrivalCity || !searchForm.date}
              className="w-full"
              data-testid="button-execute-search"
            >
              <Search className="h-4 w-4 mr-2" />
              {searchFlightsMutation.isPending ? "Searching..." : "Search Flights"}
            </Button>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="mt-4">
                <h3 className="font-semibold mb-3">Available Flights ({searchResults.length})</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {searchResults.map((flight, index) => (
                    <Card
                      key={index}
                      className="p-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                      onClick={() => handleFlightSelect(flight)}
                      data-testid={`flight-result-${index}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Plane className="h-4 w-4 text-sky-600" />
                            <span className="font-semibold">
                              {flight.airline} {flight.flightNumber}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                            <span>{flight.departureAirport?.iata || 'N/A'}</span>
                            <span>→</span>
                            <span>{flight.arrivalAirport?.iata || 'N/A'}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm">
                            {formatFlightTime(flight.departureTime)}
                          </div>
                          <div className="text-sm text-gray-500">
                            {formatFlightTime(flight.arrivalTime)}
                          </div>
                        </div>
                      </div>
                      {flight.aircraft && (
                        <div className="text-xs text-gray-500 mt-2">
                          Aircraft: {flight.aircraft}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {searchFlightsMutation.isError && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                <p className="text-sm text-red-600 dark:text-red-400">
                  Failed to search flights. Please try again.
                </p>
              </div>
            )}

            {searchResults.length === 0 && !searchFlightsMutation.isPending && !searchFlightsMutation.isError && searchFlightsMutation.isSuccess && (
              <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md">
                <p className="text-sm text-yellow-600 dark:text-yellow-400">
                  No flights found for this route on the selected date. Try a different date or route.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowFlightSearchDialog(false);
                setSearchResults([]);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpenseDialog} onOpenChange={setShowAddExpenseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense to Flight</DialogTitle>
            <DialogDescription>
              Add cost information for {departureAirport} → {arrivalAirport}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="expense-amount">Amount *</Label>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                placeholder="150.00"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                data-testid="input-expense-amount"
              />
            </div>

            <div>
              <Label htmlFor="expense-currency">Currency</Label>
              <Input
                id="expense-currency"
                placeholder="USD"
                maxLength={3}
                value={expenseForm.currency}
                onChange={(e) => setExpenseForm({ ...expenseForm, currency: e.target.value.toUpperCase() })}
                data-testid="input-expense-currency"
              />
              <p className="text-xs text-gray-500 mt-1">3-letter code (e.g., USD, EUR, GBP)</p>
            </div>

            <div>
              <Label htmlFor="expense-description">Description (optional)</Label>
              <Textarea
                id="expense-description"
                placeholder="Flight ticket, baggage fees, etc."
                value={expenseForm.description}
                onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                data-testid="input-expense-description"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddExpenseDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const flightCategory = expenseCategories.find(c => c.code === 'flights');
                if (!flightCategory) {
                  toast({ 
                    title: "Error", 
                    description: "Flight expense category not found",
                    variant: "destructive" 
                  });
                  return;
                }

                createExpenseMutation.mutate({
                  amount: parseFloat(expenseForm.amount),
                  currency: expenseForm.currency,
                  description: expenseForm.description || `${departureAirport} → ${arrivalAirport} flight`,
                  categoryId: flightCategory.id,
                  expenseDate: booking?.startDate || new Date().toISOString().split('T')[0],
                  source: 'manual',
                  bookingId: effectiveBookingId,
                  tripId: booking?.tripId || null,
                  journeyId: booking?.journeyId || null,
                });
              }}
              disabled={!expenseForm.amount || createExpenseMutation.isPending}
              data-testid="button-save-expense"
            >
              {createExpenseMutation.isPending ? "Saving..." : "Add Expense"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Flight Monitoring Modal */}
      {trackingData?.flights?.some((f: any) => f.bookingId === effectiveBookingId) && (
        <FlightMonitoringModal
          open={showMonitoringModal}
          onOpenChange={setShowMonitoringModal}
          trackingId={trackingData?.flights?.find((f: any) => f.bookingId === effectiveBookingId)?.id || null}
          flightInfo={{
            airline: airline || '',
            flightNumber: flightNumber || '',
            route: `${departureAirport} → ${arrivalAirport}`,
          }}
        />
      )}
    </Card>
  );
}
