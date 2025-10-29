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
import { format, differenceInMinutes } from "date-fns";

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
      
      // Get all flights for this city (both arriving and departing)
      const cityFlights = city.bookings
        .filter(b => b.type === 'flight')
        .sort((a, b) => {
          // Sort by start time
          const aTime = a.startTime || a.startDate || '';
          const bTime = b.startTime || b.startDate || '';
          return aTime.localeCompare(bTime);
        });
      
      // Display all flights for this city
      if (cityFlights.length > 0) {
        cityFlights.forEach(booking => {
          const details = booking.details || {};
          const departureAirport = details.departure?.airport || '';
          const arrivalAirport = details.arrival?.airport || '';
          const fromCity = getCityFromAirport(departureAirport);
          const toCity = getCityFromAirport(arrivalAirport);
          
          // Check for connections/stopovers
          const connections = details.connections || [];
          const stopoverInfo = connections.length > 0 
            ? `(${connections.length} stop${connections.length > 1 ? 's' : ''})` 
            : '(Direct)';
          
          text += `✈️ Flight ${stopoverInfo}\n`;
          text += `${fromCity} → ${toCity}\n`;
          text += `${booking.title}\n`;
          
          // Get departure and arrival times
          const departureTime = booking.startTime || details.departure?.time || '';
          const arrivalTime = details.arrival?.time || '';
          
          // Calculate flight duration using correct dates
          if (departureTime && arrivalTime && booking.startDate) {
            try {
              // Helper to convert 12-hour to 24-hour format
              const convertTo24Hour = (time: string): string => {
                const match = time.match(/(\d+):(\d+)\s*(am|pm)/i);
                if (!match) return time;
                let [, hours, minutes, period] = match;
                let hour = parseInt(hours);
                if (period.toLowerCase() === 'pm' && hour !== 12) hour += 12;
                if (period.toLowerCase() === 'am' && hour === 12) hour = 0;
                return `${hour.toString().padStart(2, '0')}:${minutes}`;
              };
              
              const depTime24 = convertTo24Hour(departureTime);
              const arrTime24 = convertTo24Hour(arrivalTime);
              
              // Use endDate for arrival (if available), otherwise use startDate
              const arrivalDate = details.arrival?.date || booking.endDate || booking.startDate;
              
              // Parse times with correct dates
              const depDateTime = new Date(`${booking.startDate}T${depTime24}`);
              const arrDateTime = new Date(`${arrivalDate}T${arrTime24}`);
              
              const durationMinutes = differenceInMinutes(arrDateTime, depDateTime);
              const hours = Math.floor(durationMinutes / 60);
              const minutes = durationMinutes % 60;
              const durationStr = minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
              
              text += `Depart: ${departureTime}\n`;
              text += `Arrive: ${arrivalTime}\n`;
              text += `Duration: ${durationStr}\n`;
            } catch (error) {
              // If parsing fails, just show the times
              if (departureTime) text += `Depart: ${departureTime}\n`;
              if (arrivalTime) text += `Arrive: ${arrivalTime}\n`;
            }
          } else {
            if (departureTime) text += `Depart: ${departureTime}\n`;
            if (arrivalTime) text += `Arrive: ${arrivalTime}\n`;
          }
          text += `\n`;
        });
      }
      
      // 2. IN-CITY BOOKINGS (hotels, activities, cars, trains)
      const inCityBookings = city.bookings.filter(b => 
        b.type === 'hotel' || b.type === 'activity' || b.type === 'car' || b.type === 'train'
      );
      
      // Sort in-city bookings chronologically
      inCityBookings.sort((a, b) => {
        const aDate = a.checkInDate || a.activityDate || a.pickupDate || a.departureTime || city.startDate;
        const bDate = b.checkInDate || b.activityDate || b.pickupDate || b.departureTime || city.startDate;
        return new Date(aDate).getTime() - new Date(bDate).getTime();
      });
      
      // Group by type for cleaner display
      const hotels = inCityBookings.filter(b => b.type === 'hotel');
      const activities = inCityBookings.filter(b => b.type === 'activity');
      const cars = inCityBookings.filter(b => b.type === 'car');
      const trains = inCityBookings.filter(b => b.type === 'train');
      
      if (hotels.length > 0) {
        text += `🏨 Hotels\n`;
        hotels.forEach(booking => {
          text += `${booking.title}\n`;
          if (booking.checkInDate) {
            text += `Check-in: ${format(new Date(booking.checkInDate), 'MMM d, h:mm a')}\n`;
          }
          if (booking.checkOutDate) {
            text += `Check-out: ${format(new Date(booking.checkOutDate), 'MMM d, h:mm a')}\n`;
          }
          text += `\n`;
        });
      }
      
      if (activities.length > 0) {
        text += `🎯 Activities\n`;
        activities.forEach(booking => {
          text += `${booking.title}\n`;
          if (booking.activityDate) {
            text += `${format(new Date(booking.activityDate), 'EEE, MMM d, h:mm a')}\n`;
          }
          text += `\n`;
        });
      }
      
      if (cars.length > 0) {
        text += `🚗 Car Rentals\n`;
        cars.forEach(booking => {
          text += `${booking.title}\n`;
          if (booking.pickupDate) {
            text += `Pick-up: ${format(new Date(booking.pickupDate), 'MMM d, h:mm a')}\n`;
          }
          if (booking.departureDate) {
            text += `Drop-off: ${format(new Date(booking.departureDate), 'MMM d, h:mm a')}\n`;
          }
          text += `\n`;
        });
      }
      
      if (trains.length > 0) {
        text += `🚄 Trains\n`;
        trains.forEach(booking => {
          const details = booking.details || {};
          const fromStation = details.departureStation || details.fromStation || '';
          const toStation = details.arrivalStation || details.toStation || '';
          
          if (fromStation && toStation) {
            text += `${fromStation} → ${toStation}\n`;
          }
          text += `${booking.title}\n`;
          if (booking.departureTime) {
            text += `Depart: ${format(new Date(booking.departureTime), 'h:mm a')}\n`;
          }
          if (booking.arrivalTime) {
            text += `Arrive: ${format(new Date(booking.arrivalTime), 'MMM d, h:mm a')}\n`;
          }
          text += `\n`;
        });
      }
      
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
