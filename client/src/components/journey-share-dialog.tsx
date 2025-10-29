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
import { Share2, Copy, Check, Users, UserPlus, Eye, Mail, Link as LinkIcon, MapPin, Plane, Hotel, Car, TrainFront, Camera, X, ChevronDown, ChevronRight, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { format, differenceInMinutes, parseISO, addDays } from "date-fns";

interface JourneyShareDialogProps {
  journeyId: number;
  journeyName: string;
}

interface Booking {
  id: number;
  type: string;
  title: string;
  tripId: number | null;
  startTime?: string;
  endTime?: string;
  checkInDate?: string;
  checkOutDate?: string;
  departureDate?: string;
  pickupDate?: string;
  activityDate?: string;
  startDate?: string;
  details?: Record<string, any>;
}

interface CityWithBookings {
  id: number;
  cityName: string;
  startDate: string;
  endDate: string;
  bookings: Booking[];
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
  const [expandedCities, setExpandedCities] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(true);
  const { toast } = useToast();

  // Fetch journey details
  const { data: journeyData } = useQuery({
    queryKey: [`/api/journeys/${journeyId}`],
    enabled: open,
  });

  // Group bookings by city and sort chronologically
  const citiesWithBookings: CityWithBookings[] = journeyData?.segments
    ?.map((segment: any) => ({
      id: segment.id,
      cityName: segment.cityName,
      startDate: segment.startDate,
      endDate: segment.endDate,
      bookings: segment.bookings || [],
    }))
    .sort((a: CityWithBookings, b: CityWithBookings) => 
      new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    ) || [];

  const allSegmentIds = citiesWithBookings.map(c => c.id);
  const allBookingIds = citiesWithBookings.flatMap(c => c.bookings.map(b => b.id));

  // Initialize selections when dialog opens
  useEffect(() => {
    if (open && citiesWithBookings.length > 0) {
      if (selectAll) {
        setSelectedSegments(allSegmentIds);
        setSelectedBookings(allBookingIds);
      }
    }
  }, [open, citiesWithBookings.length, selectAll]);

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

      console.log('[ShareDialog] Creating share link with payload:', {
        selectAll,
        selectedSegments,
        selectedBookings,
        payload
      });

      try {
        const response = await apiRequest(`/api/journeys/${journeyId}/share`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        console.log('[ShareDialog] Share link created successfully:', response);

        return response;
      } catch (error) {
        console.error('[ShareDialog] Error creating share link:', error);
        throw error;
      }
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
      const emailPayload = {
        emails,
        shareType,
        selectedSegmentIds: selectAll ? undefined : selectedSegments,
        selectedBookingIds: selectAll ? undefined : selectedBookings,
        maxUses,
        expiresInDays: expiresInDays ? parseInt(expiresInDays) : undefined,
      };
      
      console.log('[ShareDialog] Sending email invitations with payload:', {
        selectAll,
        selectedSegments,
        selectedBookings,
        emailPayload
      });
      
      const response = await apiRequest(`/api/journeys/${journeyId}/invite`, {
        method: 'POST',
        body: JSON.stringify(emailPayload),
      });
      
      console.log('[ShareDialog] Email invitations sent:', response);
      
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

  // Format journey data for native sharing (City-based logical flow)
  const formatJourneyForSharing = () => {
    if (!journeyData) return '';
    
    const journey = journeyData.journey;
    
    // Filter cities and bookings based on selection
    let filteredCities = citiesWithBookings;
    if (!selectAll) {
      filteredCities = citiesWithBookings
        .map(city => ({
          ...city,
          bookings: city.bookings.filter(b => selectedBookings.includes(b.id))
        }))
        .filter(city => city.bookings.length > 0);
    }
    
    // Build header (mobile-optimized)
    let text = '';
    text += `✈️ ${journey.name.toUpperCase()}\n\n`;
    
    // Add date range
    if (filteredCities.length > 0) {
      const startDate = new Date(filteredCities[0].startDate);
      const endDate = new Date(filteredCities[filteredCities.length - 1].endDate);
      text += `📅 ${format(startDate, 'MMM d, yyyy')} - ${format(endDate, 'MMM d, yyyy')}\n`;
      
      const cities = filteredCities.map(c => c.cityName).join(' → ');
      text += `🌍 ${cities}\n\n`;
    }
    
    // Airport to City mapping (for flight matching)
    const airportToCityMap: { [key: string]: string } = {
      'SFO': 'San Francisco', 'LAX': 'Los Angeles', 'JFK': 'New York', 'ORD': 'Chicago',
      'ATL': 'Atlanta', 'DFW': 'Dallas', 'DEN': 'Denver', 'LAS': 'Las Vegas',
      'IST': 'Istanbul', 'SAW': 'Istanbul', 'CAI': 'Cairo', 'LXR': 'Luxor',
      'ASW': 'Aswan', 'CMN': 'Casablanca', 'TNG': 'Tangier', 'MAD': 'Madrid',
      'SVQ': 'Sevilla', 'BCN': 'Barcelona', 'CDG': 'Paris', 'LHR': 'London',
      'FCO': 'Rome', 'DXB': 'Dubai', 'DOH': 'Doha', 'BOM': 'Mumbai',
      'DEL': 'Delhi', 'SIN': 'Singapore', 'HKG': 'Hong Kong', 'NRT': 'Tokyo',
      'ICN': 'Seoul', 'PEK': 'Beijing', 'SYD': 'Sydney', 'MEL': 'Melbourne',
    };
    
    const getCityFromAirport = (airportCode: string): string => {
      return airportToCityMap[airportCode] || airportCode;
    };
    
    // Collect all flights with processed data for matching
    const allFlights: Array<{booking: Booking, cityName: string, arrivalCity: string, departureCity: string}> = [];
    filteredCities.forEach((city) => {
      city.bookings.forEach((booking) => {
        if (booking.type === 'flight') {
          const details = booking.details || {};
          const arrivalAirport = details.arrival?.airport || '';
          const departureAirport = details.departure?.airport || '';
          const arrivalCity = getCityFromAirport(arrivalAirport);
          const departureCity = getCityFromAirport(departureAirport);
          
          allFlights.push({ booking, cityName: city.cityName, arrivalCity, departureCity });
        }
      });
    });
    
    // Format bookings organized BY CITY with logical flow
    filteredCities.forEach((city, cityIndex) => {
      // City header
      text += `📍 ${city.cityName.toUpperCase()}\n`;
      const cityStartDate = new Date(city.startDate);
      const cityEndDate = new Date(city.endDate);
      text += `${format(cityStartDate, 'EEE, MMM d')} - ${format(cityEndDate, 'EEE, MMM d, yyyy')}\n\n`;
      
      // Helper function to convert 12-hour time to 24-hour format
      const convertTo24Hour = (timeStr: string): string => {
        const match = timeStr.match(/(\d+):(\d+)\s*(am|pm)/i);
        if (!match) return timeStr.length === 5 ? timeStr : '00:00';
        let [, hours, minutes, period] = match;
        let hour = parseInt(hours);
        if (period.toLowerCase() === 'pm' && hour !== 12) hour += 12;
        if (period.toLowerCase() === 'am' && hour === 12) hour = 0;
        return `${hour.toString().padStart(2, '0')}:${minutes}`;
      };
      
      // Comprehensive airport timezone offset mapping (UTC hours)
      // Note: Standard time offsets (not accounting for DST)
      const airportTimezones: Record<string, number> = {
        // North America
        'SFO': -8, 'LAX': -8, 'SEA': -8, 'PDX': -8, 'LAS': -8, 'SAN': -8,
        'DEN': -7, 'PHX': -7,
        'ORD': -6, 'DFW': -6, 'IAH': -6, 'MSP': -6, 'ATL': -5, 'MIA': -5,
        'JFK': -5, 'EWR': -5, 'BOS': -5, 'PHL': -5, 'DCA': -5, 'IAD': -5,
        'YYZ': -5, 'YUL': -5, 'YVR': -8,
        // Europe  
        'LHR': 0, 'LGW': 0, 'LCY': 0, 'STN': 0, 'MAN': 0, 'EDI': 0, 'GLA': 0, 'BHX': 0,
        'CDG': 1, 'ORY': 1, 'AMS': 1, 'BRU': 1, 'FRA': 1, 'MUC': 1,
        'MAD': 1, 'BCN': 1, 'SVQ': 1, 'AGP': 1, 'PMI': 1,
        'FCO': 1, 'MXP': 1, 'VCE': 1, 'NAP': 1,
        'ZRH': 1, 'GVA': 1, 'VIE': 1, 'PRG': 1, 'WAW': 1, 'BUD': 1,
        'LIS': 0, 'OPO': 0, 'FAO': 0,
        'DUB': 0, 'ORK': 0,
        'CPH': 1, 'OSL': 1, 'STO': 1, 'ARN': 1, 'HEL': 2,
        'ATH': 2, 'BUH': 2, 'SOF': 2, 'IST': 3,
        // North Africa
        'CMN': 0, 'RAK': 0, 'ESU': 0, 'TNG': 0, // Morocco (UTC+0 winter, UTC+1 summer DST)
        'CAI': 2, 'LXR': 2, 'ASW': 2, 'HRG': 2, 'SSH': 2, // Egypt (UTC+2)
        'TUN': 1, 'ALG': 1, // Tunisia, Algeria
        // Middle East
        'DXB': 4, 'AUH': 4, 'SHJ': 4, // UAE
        'DOH': 3, 'BAH': 3, 'KWI': 3, 'RUH': 3, 'JED': 3, // GCC
        'TLV': 2, 'AMM': 2, 'BEY': 2, // Levant
        // Sub-Saharan Africa
        'JNB': 2, 'CPT': 2, 'DUR': 2, // South Africa
        'NBO': 3, 'MBA': 3, // Kenya
        'ADD': 3, 'DAR': 3, 'EBB': 3, // East Africa
        'LOS': 1, 'ACC': 0, 'ABJ': 0, // West Africa
        // Asia
        'BKK': 7, 'HKT': 7, 'CNX': 7, // Thailand
        'SIN': 8, 'KUL': 8, 'PEN': 8, // Malaysia/Singapore
        'HKG': 8, 'MFM': 8, // Hong Kong/Macau
        'PVG': 8, 'PEK': 8, 'CAN': 8, 'SZX': 8, // China
        'ICN': 9, 'GMP': 9, // South Korea
        'NRT': 9, 'HND': 9, 'KIX': 9, 'NGO': 9, // Japan
        'DEL': 5.5, 'BOM': 5.5, 'BLR': 5.5, 'MAA': 5.5, 'HYD': 5.5, // India
        'KTM': 5.75, 'RGN': 6.5, 'DAC': 6, 'CMB': 5.5, // South Asia
        'MNL': 8, 'CGK': 7, 'DPS': 8, 'HAN': 7, 'SGN': 7, // Southeast Asia
        // Australia & Pacific
        'SYD': 10, 'MEL': 10, 'BNE': 10, 'PER': 8,
        'AKL': 12, 'CHC': 12,
        // South America
        'GRU': -3, 'GIG': -3, 'BSB': -3, // Brazil
        'EZE': -3, 'AEP': -3, // Argentina
        'SCL': -4, 'LIM': -5, 'BOG': -5, // Chile, Peru, Colombia
      };
      
      // Get UTC offset for airport with intelligent fallback
      const getAirportOffset = (airportCode: string): number | null => {
        const code = airportCode.trim().toUpperCase();
        const offset = airportTimezones[code];
        
        // If airport found in mapping, return it
        if (offset !== undefined) {
          return offset;
        }
        
        // Return null for unmapped airports - don't guess!
        // Better to skip duration calculation than show wrong duration
        return null;
      };
      
      // Sanity check for flight durations
      const isReasonableDuration = (durationMinutes: number, depAirport: string, arrAirport: string): boolean => {
        // Ultra short-haul (< 2h): Likely domestic or regional
        // Short-haul (2-4h): Regional international
        // Medium-haul (4-8h): Continental
        // Long-haul (8-16h): Intercontinental
        // Ultra long-haul (16-20h): Extreme routes (NYC-Singapore)
        
        // Reject clearly impossible durations
        if (durationMinutes < 15) return false; // Too short
        if (durationMinutes > 1200) return false; // > 20h is suspicious
        
        // If both airports are mapped and in same region, check if duration makes sense
        const depOffset = airportTimezones[depAirport];
        const arrOffset = airportTimezones[arrAirport];
        
        if (depOffset !== undefined && arrOffset !== undefined) {
          const timezoneDiff = Math.abs(depOffset - arrOffset);
          
          // Same timezone or 1h apart = likely domestic/regional
          if (timezoneDiff <= 1 && durationMinutes > 360) return false; // > 6h for regional is suspicious
          
          // 2-4h timezone diff = regional international
          if (timezoneDiff <= 4 && durationMinutes > 480) return false; // > 8h is suspicious
        }
        
        return true;
      };
      
      // Helper to extract date/time for each booking type
      const getBookingDateTime = (booking: Booking): string => {
        const details = booking.details || {};
        let date = '';
        let time = '00:00';
        
        switch (booking.type) {
          case 'flight':
            date = booking.startDate || details.departure?.date || '';
            time = booking.startTime || details.departure?.time || '00:00';
            break;
          case 'hotel':
            date = booking.checkInDate || booking.startDate || '';
            time = '00:00'; // Hotels typically don't have specific times
            break;
          case 'activity':
            date = booking.activityDate || booking.startDate || '';
            time = booking.startTime || '00:00';
            break;
          case 'car':
            date = booking.pickupDate || booking.startDate || '';
            time = booking.startTime || '00:00';
            break;
          case 'train':
            date = booking.departureDate || booking.startDate || '';
            time = booking.departureTime || booking.startTime || '00:00';
            break;
          default:
            date = booking.startDate || '';
            time = booking.startTime || '00:00';
        }
        
        // Fallback to city start date if no booking date
        if (!date) {
          date = city.startDate;
        }
        
        const time24 = convertTo24Hour(time);
        return `${date}T${time24}`;
      };
      
      // CHRONOLOGICAL SORTING: Sort ALL bookings by date/time for true timeline
      const allBookings = [...city.bookings].sort((a, b) => {
        return getBookingDateTime(a).localeCompare(getBookingDateTime(b));
      });
      
      // Display all bookings in chronological order
      allBookings.forEach(booking => {
        const details = booking.details || {};
        
        // FLIGHT
        if (booking.type === 'flight') {
          const departureAirport = details.departure?.airport || '';
          const arrivalAirport = details.arrival?.airport || '';
          const fromCity = getCityFromAirport(departureAirport);
          const toCity = getCityFromAirport(arrivalAirport);
          
          // Check for connections/stopovers
          const connections = details.connections || [];
          const stopoverInfo = connections.length > 0 
            ? `(${connections.length} stop${connections.length > 1 ? 's' : ''})` 
            : '(Direct)';
          
          const departureTime = booking.startTime || details.departure?.time || '';
          const arrivalTime = details.arrival?.time || booking.endTime || '';
          
          // Calculate timezone-aware duration using UTC-based calculations
          let durationStr = '';
          if (departureTime && arrivalTime && booking.startDate && departureAirport && arrivalAirport) {
            try {
              const depTime24 = convertTo24Hour(departureTime);
              const arrTime24 = convertTo24Hour(arrivalTime);
              
              // Get timezone offsets for airports (null if unmapped)
              const depOffset = getAirportOffset(departureAirport);
              const arrOffset = getAirportOffset(arrivalAirport);
              
              // ONLY calculate duration if BOTH airports are mapped
              // Better to skip than show wrong duration!
              if (depOffset !== null && arrOffset !== null) {
                // Parse date components
                const [depYear, depMonth, depDay] = booking.startDate.split('-').map(Number);
                const [depHour, depMin] = depTime24.split(':').map(Number);
                
                // Determine arrival date
                let arrYear = depYear, arrMonth = depMonth, arrDay = depDay;
                if (booking.endDate && booking.endDate !== booking.startDate) {
                  const [endYear, endMonth, endDay] = booking.endDate.split('-').map(Number);
                  // Only use endDate if it's not before startDate (catches bad data like wrong year)
                  const startTimestamp = Date.UTC(depYear, depMonth - 1, depDay);
                  const endTimestamp = Date.UTC(endYear, endMonth - 1, endDay);
                  if (endTimestamp >= startTimestamp) {
                    arrYear = endYear;
                    arrMonth = endMonth;
                    arrDay = endDay;
                  }
                }
                
                const [arrHour, arrMin] = arrTime24.split(':').map(Number);
                
                // Create UTC timestamps by treating local times as if they were UTC
                // Then subtract the airport offset to get actual UTC
                // Formula: UTC = local_time_as_utc - airport_offset
                const depUtcMinutes = Date.UTC(depYear, depMonth - 1, depDay, depHour, depMin) / (1000 * 60) - (depOffset * 60);
                let arrUtcMinutes = Date.UTC(arrYear, arrMonth - 1, arrDay, arrHour, arrMin) / (1000 * 60) - (arrOffset * 60);
                
                // If arrival is before departure in UTC, add 24 hours to arrival
                // This handles overnight flights even when endDate is incorrectly set to same day
                if (arrUtcMinutes <= depUtcMinutes) {
                  arrUtcMinutes += 1440; // Add 24 hours in minutes
                }
                
                // Calculate duration in minutes
                const durationMinutes = arrUtcMinutes - depUtcMinutes;
                
                // AI-powered sanity check: verify duration makes sense for this route
                if (isReasonableDuration(durationMinutes, departureAirport, arrivalAirport)) {
                  const hours = Math.floor(durationMinutes / 60);
                  const mins = Math.floor(durationMinutes % 60);
                  durationStr = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
                }
              }
            } catch (error) {
              // Duration calculation failed - skip silently
            }
          }
          
          text += `✈️ Flight ${stopoverInfo}\n`;
          text += `${fromCity} → ${toCity}\n`;
          text += `${booking.title}\n`;
          if (booking.startDate) {
            const flightDate = parseISO(booking.startDate);
            text += `${format(flightDate, 'EEE, MMM d, yyyy')}\n`;
          }
          if (departureTime) text += `Depart: ${departureTime}`;
          if (arrivalTime) text += ` → Arrive: ${arrivalTime}`;
          if (durationStr) text += ` (${durationStr})`;
          if (departureTime || arrivalTime) text += `\n`;
          text += `\n`;
        }
        
        // HOTEL
        else if (booking.type === 'hotel') {
          text += `🏨 Hotel\n`;
          text += `${booking.title}\n`;
          if (booking.startDate) {
            const checkIn = parseISO(booking.startDate);
            const checkOut = booking.endDate ? parseISO(booking.endDate) : null;
            text += `${format(checkIn, 'EEE, MMM d')}`;
            if (checkOut) text += ` - ${format(checkOut, 'MMM d, yyyy')}`;
            text += `\n`;
          }
          text += `\n`;
        }
        
        // ACTIVITY
        else if (booking.type === 'activity') {
          text += `🎭 Activity\n`;
          text += `${booking.title}\n`;
          if (booking.startDate) {
            const actDate = parseISO(booking.startDate);
            text += `${format(actDate, 'EEE, MMM d, yyyy')}`;
            if (booking.startTime) text += ` at ${booking.startTime}`;
            text += `\n`;
          }
          text += `\n`;
        }
        
        // CAR RENTAL
        else if (booking.type === 'car') {
          text += `🚗 Car Rental\n`;
          text += `${booking.title}\n`;
          if (booking.startDate) {
            const pickupDate = parseISO(booking.startDate);
            const dropoffDate = booking.endDate ? parseISO(booking.endDate) : null;
            text += `${format(pickupDate, 'EEE, MMM d')}`;
            if (dropoffDate) text += ` - ${format(dropoffDate, 'MMM d, yyyy')}`;
            text += `\n`;
          }
          text += `\n`;
        }
        
        // TRAIN
        else if (booking.type === 'train') {
          const trainDep = details.departure?.time || booking.startTime || '';
          const trainArr = details.arrival?.time || '';
          
          text += `🚂 Train\n`;
          text += `${booking.title}\n`;
          if (booking.startDate) {
            const trainDate = parseISO(booking.startDate);
            text += `${format(trainDate, 'EEE, MMM d, yyyy')}\n`;
          }
          if (trainDep) text += `Depart: ${trainDep}`;
          if (trainArr) text += ` → Arrive: ${trainArr}`;
          if (trainDep || trainArr) text += `\n`;
          text += `\n`;
        }
      });
      
      // Add spacing between cities (except after last city)
      if (cityIndex < filteredCities.length - 1) {
        text += `\n`;
      }
    });
    
    // Footer
    text += `\nShared from Tripzi\n`;
    text += `${window.location.origin}\n`;
    
    return text;
  };

  // Native share using Web Share API (TripIt-style)
  const handleNativeShare = async () => {
    if (!navigator.share) {
      toast({
        title: "Share not supported",
        description: "Your browser doesn't support native sharing. Use the link option instead.",
        variant: "destructive",
      });
      return;
    }

    try {
      const shareText = formatJourneyForSharing();
      
      await navigator.share({
        title: journeyName,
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

  // Toggle city selection (selects/deselects city + all its bookings)
  const toggleCity = (cityId: number, bookingIds: number[]) => {
    setSelectAll(false);
    const isCitySelected = selectedSegments.includes(cityId);
    
    if (isCitySelected) {
      // Deselect city and all its bookings
      setSelectedSegments(prev => prev.filter(id => id !== cityId));
      setSelectedBookings(prev => prev.filter(id => !bookingIds.includes(id)));
    } else {
      // Select city and all its bookings
      setSelectedSegments(prev => [...prev, cityId]);
      setSelectedBookings(prev => [...prev, ...bookingIds.filter(id => !prev.includes(id))]);
    }
  };

  // Toggle individual booking within a city
  const toggleBooking = (bookingId: number, cityId: number, allCityBookingIds: number[]) => {
    setSelectAll(false);
    
    setSelectedBookings(prev => {
      const isBookingSelected = prev.includes(bookingId);
      
      if (isBookingSelected) {
        // Deselect booking
        const newBookings = prev.filter(id => id !== bookingId);
        
        // City should only be selected if ALL its bookings are selected
        // Since we just removed a booking, deselect the city
        setSelectedSegments(prevSegments => prevSegments.filter(id => id !== cityId));
        
        return newBookings;
      } else {
        // Select booking
        const newBookings = [...prev, bookingId];
        
        // Check if all bookings in the city are now selected - if so, select the city too
        const allCityBookingsSelected = allCityBookingIds.every(id => newBookings.includes(id));
        if (allCityBookingsSelected) {
          setSelectedSegments(prevSegments => {
            if (!prevSegments.includes(cityId)) {
              return [...prevSegments, cityId];
            }
            return prevSegments;
          });
        }
        
        return newBookings;
      }
    });
  };

  // Select all
  const handleSelectAll = () => {
    setSelectAll(true);
    setSelectedSegments(allSegmentIds);
    setSelectedBookings(allBookingIds);
    // Expand all cities to show what's selected
    setExpandedCities(allSegmentIds);
  };

  // Deselect all
  const handleDeselectAll = () => {
    setSelectAll(false);
    setSelectedSegments([]);
    setSelectedBookings([]);
  };

  // Toggle city expansion
  const toggleCityExpansion = (cityId: number) => {
    setExpandedCities(prev => 
      prev.includes(cityId) 
        ? prev.filter(id => id !== cityId)
        : [...prev, cityId]
    );
  };

  // Get booking icon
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

  // Get booking type color
  const getBookingTypeColor = (type: string) => {
    switch (type) {
      case 'flight': return 'text-indigo-600 dark:text-indigo-400';
      case 'hotel': return 'text-emerald-600 dark:text-emerald-400';
      case 'car': return 'text-purple-600 dark:text-purple-400';
      case 'train': return 'text-purple-600 dark:text-purple-400';
      case 'activity': return 'text-orange-600 dark:text-orange-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      setShareUrl('');
      setCopied(false);
      setMaxUses('');
      setExpiresInDays('');
      setEmails([]);
      setEmailInput('');
      setSelectAll(true);
      setShareMethod('link');
      setExpandedCities([]);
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
  const selectionCount = selectedSegments.length + selectedBookings.length;
  const isAllSelected = selectedSegments.length === allSegmentIds.length && selectedBookings.length === allBookingIds.length;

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

            {/* Selection - What to Share (Hierarchical City View) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>What to Share</Label>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={isAllSelected}
                    className="text-xs"
                  >
                    Select All
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDeselectAll}
                    disabled={selectionCount === 0}
                    className="text-xs"
                  >
                    Deselect All
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    ({selectionCount} items)
                  </span>
                </div>
              </div>

              <div className="border rounded-lg max-h-[350px] overflow-y-auto">
                {citiesWithBookings.map((city) => {
                  const isCitySelected = selectedSegments.includes(city.id);
                  const cityBookingIds = city.bookings.map(b => b.id);
                  const selectedCityBookingsCount = cityBookingIds.filter(id => selectedBookings.includes(id)).length;
                  const isExpanded = expandedCities.includes(city.id);
                  const hasBookings = city.bookings.length > 0;

                  return (
                    <div key={city.id} className="border-b last:border-b-0">
                      {/* City Header */}
                      <div className="p-3 bg-muted/30 flex items-center gap-2">
                        <Checkbox
                          id={`city-${city.id}`}
                          checked={isCitySelected}
                          onCheckedChange={() => toggleCity(city.id, cityBookingIds)}
                        />
                        <button
                          onClick={() => toggleCityExpansion(city.id)}
                          className="flex-1 flex items-center gap-2 text-left hover:bg-accent/50 p-1 rounded transition-colors"
                          disabled={!hasBookings}
                        >
                          {hasBookings && (
                            isExpanded ? <ChevronDown className="h-4 w-4 flex-shrink-0" /> : <ChevronRight className="h-4 w-4 flex-shrink-0" />
                          )}
                          <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <div className="flex-1">
                            <Label htmlFor={`city-${city.id}`} className="font-medium cursor-pointer">
                              {city.cityName}
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {new Date(city.startDate).toLocaleDateString()} - {new Date(city.endDate).toLocaleDateString()}
                            </p>
                          </div>
                          {hasBookings && (
                            <Badge variant="secondary" className="ml-auto">
                              {selectedCityBookingsCount}/{city.bookings.length}
                            </Badge>
                          )}
                        </button>
                      </div>

                      {/* City Bookings (Expanded) */}
                      {isExpanded && hasBookings && (
                        <div className="pl-8 pr-3 py-2 space-y-1 bg-background">
                          {city.bookings.map((booking) => {
                            const isBookingSelected = selectedBookings.includes(booking.id);
                            return (
                              <div key={booking.id} className="flex items-center gap-2 p-2 rounded hover:bg-accent/30">
                                <Checkbox
                                  id={`booking-${booking.id}`}
                                  checked={isBookingSelected}
                                  onCheckedChange={() => toggleBooking(booking.id, city.id, cityBookingIds)}
                                />
                                <div className={`flex items-center gap-2 flex-1 ${getBookingTypeColor(booking.type)}`}>
                                  {getBookingIcon(booking.type)}
                                  <Label htmlFor={`booking-${booking.id}`} className="text-sm cursor-pointer flex-1">
                                    {booking.title}
                                  </Label>
                                  <Badge variant="outline" className="text-xs">
                                    {booking.type}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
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

            {/* Native Share Button (TripIt-style - Simple & Easy) */}
            {'share' in navigator && (
              <>
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                      or
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handleNativeShare}
                  variant="default"
                  className="w-full gap-2"
                  data-testid="button-native-share"
                >
                  <MessageSquare className="h-4 w-4" />
                  Send via Text/Email
                </Button>
              </>
            )}

            <Button
              onClick={handleShare}
              disabled={!canShare || createShareMutation.isPending || sendEmailInvitationsMutation.isPending}
              className="w-full"
              variant={'share' in navigator ? "outline" : "default"}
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
