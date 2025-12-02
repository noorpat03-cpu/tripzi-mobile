import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  ChevronDown,
  ChevronUp,
  MapPin,
  Calendar,
  Plane,
  Hotel,
  Activity,
  Cloud,
  Clock,
  TrainFront,
  Car,
  Camera,
  Pencil,
  Check,
  X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { EnhancedFlightCard } from "./enhanced-flight-card";
import { EnhancedHotelCard } from "./enhanced-hotel-card";
import { EnhancedTrainCard } from "./enhanced-train-card";
import { EnhancedCarCard } from "./enhanced-car-card";
import { EnhancedActivityCard } from "./enhanced-activity-card";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TripParentCardProps {
  tripId: number;
  tripName: string;
  startDate: string;
  endDate: string;
  bookings: any[];
}

interface DateGroup {
  date: string;
  bookings: any[];
}

export function TripParentCard({ tripId, tripName, startDate, endDate, bookings }: TripParentCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'flight' | 'hotel' | 'train' | 'car' | 'activity'>('all');
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [newTripName, setNewTripName] = useState(tripName);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Mutation to rename trip
  const renameMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiRequest('PATCH', `/api/trips/${tripId}`, { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      queryClient.invalidateQueries({ queryKey: [`/api/trips/${tripId}`] });
      toast({
        title: "Trip renamed",
        description: "Your trip has been renamed successfully.",
      });
      setShowRenameDialog(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to rename",
        description: error.message || "Could not rename trip. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Helper to extract city name from location string
  const extractCityName = (location: string): string => {
    if (!location) return 'Unknown';
    
    // Split by both regular and Arabic commas
    const parts = location.split(/[,،]/).map(p => p.trim());
    
    // Common patterns: "Address, City, State/Province, Country" or "Address, City"
    // City names are simple words, addresses contain numbers/symbols
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      
      // Skip parts with numbers or plus signs (addresses/postal codes)
      if (/[0-9+]/.test(part)) {
        continue;
      }
      
      // Skip very short parts (country codes)
      if (part.length < 3) {
        continue;
      }
      
      // Skip parts that are clearly not cities
      if (/Governorate|Province|State|County/i.test(part)) {
        continue;
      }
      
      // This is likely the city name
      return part;
    }
    
    // Fallback to second part (often city) or first part
    return parts[1] || parts[0];
  };

  // Helper to map airport codes to city names
  const airportToCity: { [key: string]: string } = {
    'LXR': 'Luxor',
    'CAI': 'Cairo',
    'IST': 'Istanbul',
    'BOS': 'Boston',
    'ASW': 'Aswan',
    'SSH': 'Sharm El Sheikh',
    'HRG': 'Hurghada',
    'AUH': 'Abu Dhabi',
    'DXB': 'Dubai',
    'JFK': 'New York',
    'LAX': 'Los Angeles',
    'LHR': 'London',
    'CDG': 'Paris',
  };

  // Helper to parse time strings to minutes for sorting
  const parseTimeToMinutes = (timeStr: string | null | undefined): number => {
    if (!timeStr) return 1440; // No time = end of day
    const ampmMatch = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampmMatch) {
      let hours = parseInt(ampmMatch[1], 10);
      const minutes = parseInt(ampmMatch[2], 10);
      const isPM = ampmMatch[3].toUpperCase() === 'PM';
      if (isPM && hours !== 12) hours += 12;
      if (!isPM && hours === 12) hours = 0;
      return hours * 60 + minutes;
    }
    const militaryMatch = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (militaryMatch) {
      return parseInt(militaryMatch[1], 10) * 60 + parseInt(militaryMatch[2], 10);
    }
    return 1440;
  };

  // Get booking time with fallbacks
  const getBookingTime = (booking: any): string | null => {
    if (booking.startTime) return booking.startTime;
    if (booking.type === 'flight') {
      return booking.details?.departure?.time || booking.departure_time || booking.departureTime || null;
    }
    if (booking.type === 'hotel') {
      return booking.details?.checkInTime || booking.checkInTime || null;
    }
    return booking.start_time || null;
  };

  // Get city name from booking
  const getBookingCity = (booking: any): string => {
    if (booking.type === 'hotel') {
      return extractCityName(booking.location || booking.title);
    } else if (booking.type === 'flight') {
      const departureCity = booking.details?.departure?.city || '';
      if (departureCity) return extractCityName(departureCity);
      const fromAirport = booking.details?.fromAirport || booking.details?.departure?.airport || '';
      return airportToCity[fromAirport] || fromAirport || 'In Transit';
    } else if (booking.type === 'car') {
      if (booking.location) return extractCityName(booking.location);
      const pickupCity = booking.details?.pickupCity || booking.details?.pickupLocation || '';
      return pickupCity ? extractCityName(pickupCity) : 'Unknown';
    } else if (booking.type === 'train') {
      const arrivalCity = booking.details?.arrivalCity || booking.details?.arrivalStation || booking.location || '';
      return arrivalCity ? extractCityName(arrivalCity) : 'Unknown';
    } else if (booking.type === 'activity') {
      return booking.location ? extractCityName(booking.location) : 'Unknown';
    }
    return 'Unknown';
  };

  // Group bookings by DATE (not city) for chronological timeline
  const groupBookingsByDate = (): DateGroup[] => {
    const dateGroups: { [date: string]: DateGroup } = {};
    const timelineItems: any[] = [];
    
    bookings.forEach((booking) => {
      // Add the main booking event
      timelineItems.push({
        ...booking,
        _sortDate: booking.startDate,
        _sortTime: getBookingTime(booking),
        _eventType: booking.type === 'hotel' ? 'hotel_checkin' : booking.type,
        _city: getBookingCity(booking),
      });
      
      // For hotels, also add a checkout event on the endDate
      if (booking.type === 'hotel' && booking.endDate && booking.endDate !== booking.startDate) {
        timelineItems.push({
          ...booking,
          _sortDate: booking.endDate,
          _sortTime: '06:00 AM', // Checkout typically in the morning before flights
          _eventType: 'hotel_checkout',
          _city: getBookingCity(booking),
          _isCheckout: true,
        });
      }
    });
    
    // Sort all timeline items by date, then by time
    timelineItems.sort((a, b) => {
      const dateCompare = a._sortDate.localeCompare(b._sortDate);
      if (dateCompare !== 0) return dateCompare;
      
      const timeA = parseTimeToMinutes(a._sortTime);
      const timeB = parseTimeToMinutes(b._sortTime);
      if (timeA !== timeB) return timeA - timeB;
      
      // Same date and time - hotels checkout before flights depart
      const typePriority: { [key: string]: number } = {
        'hotel_checkout': 0, // Checkout first
        'flight': 1,
        'train': 2,
        'car': 3,
        'activity': 4,
        'hotel_checkin': 5,
        'restaurant': 6,
      };
      return (typePriority[a._eventType] || 99) - (typePriority[b._eventType] || 99);
    });
    
    // Group sorted items by date
    timelineItems.forEach((item) => {
      const date = item._sortDate;
      if (!dateGroups[date]) {
        dateGroups[date] = { date, bookings: [] };
      }
      dateGroups[date].bookings.push(item);
    });
    
    // Return groups sorted by date
    return Object.values(dateGroups).sort((a, b) => a.date.localeCompare(b.date));
  };
  
  // Memoize date grouping to prevent infinite re-renders
  const dateGroups = useMemo(() => groupBookingsByDate(), [bookings]);
  const totalFlights = bookings.filter(b => b.type === 'flight').length;
  const totalHotels = bookings.filter(b => b.type === 'hotel').length;
  const totalTrains = bookings.filter(b => b.type === 'train').length;
  const totalCars = bookings.filter(b => b.type === 'car').length;
  const totalActivities = bookings.filter(b => b.type === 'activity').length;
  const cities = Array.from(new Set(dateGroups.flatMap(g => g.bookings.map((b: any) => b._city)).filter(Boolean)));
  
  return (
    <>
      <Card className="border-2 border-sky-400 dark:border-sky-600 overflow-hidden shadow-xl bg-gradient-to-br from-white to-sky-50 dark:from-slate-800 dark:to-slate-900">
        {/* Trip Header Gradient */}
        <div className="h-3 bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-600" />
        
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-900">
                  <MapPin className="h-6 w-6 text-sky-600 dark:text-sky-400" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                      {tripName}
                    </h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 hover:bg-sky-100 dark:hover:bg-sky-900"
                      onClick={() => {
                        setNewTripName(tripName);
                        setShowRenameDialog(true);
                      }}
                      data-testid="button-rename-trip"
                    >
                      <Pencil className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-sm text-gray-600 dark:text-gray-300">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {startDate && endDate ? (
                        `${format(parseISO(startDate), 'MMM d')} - ${format(parseISO(endDate), 'MMM d, yyyy')}`
                      ) : (
                        'Dates not set'
                      )}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Trip Stats - Mediterranean Card Style (Clickable Filters) */}
              <div className="flex gap-1.5 sm:gap-2 flex-wrap mt-3">
                {/* Cities */}
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800">
                  <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-sm font-medium">{cities.length} cities</span>
                </div>
                
                {/* Flights */}
                {totalFlights > 0 && (
                  <button
                    onClick={() => {
                      if (filterType === 'flight' && isExpanded) {
                        setFilterType('all');
                        setIsExpanded(false);
                      } else {
                        setFilterType('flight');
                        setIsExpanded(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                      filterType === 'flight' && isExpanded
                        ? 'bg-indigo-100 dark:bg-indigo-800 border-2 border-indigo-400 dark:border-indigo-600 ring-2 ring-indigo-200 dark:ring-indigo-700'
                        : 'bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-800'
                    }`}
                    data-testid="button-filter-flights"
                  >
                    <Plane className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-sm font-medium">{totalFlights}</span>
                  </button>
                )}

                {/* Trains */}
                {totalTrains > 0 && (
                  <button
                    onClick={() => {
                      if (filterType === 'train' && isExpanded) {
                        setFilterType('all');
                        setIsExpanded(false);
                      } else {
                        setFilterType('train');
                        setIsExpanded(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                      filterType === 'train' && isExpanded
                        ? 'bg-purple-100 dark:bg-purple-800 border-2 border-purple-400 dark:border-purple-600 ring-2 ring-purple-200 dark:ring-purple-700'
                        : 'bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-800'
                    }`}
                    data-testid="button-filter-trains"
                  >
                    <TrainFront className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    <span className="text-sm font-medium">{totalTrains}</span>
                  </button>
                )}

                {/* Hotels */}
                {totalHotels > 0 && (
                  <button
                    onClick={() => {
                      if (filterType === 'hotel' && isExpanded) {
                        setFilterType('all');
                        setIsExpanded(false);
                      } else {
                        setFilterType('hotel');
                        setIsExpanded(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                      filterType === 'hotel' && isExpanded
                        ? 'bg-emerald-100 dark:bg-emerald-800 border-2 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-200 dark:ring-emerald-700'
                        : 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-800'
                    }`}
                    data-testid="button-filter-hotels"
                  >
                    <Hotel className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-sm font-medium">{totalHotels}</span>
                  </button>
                )}

                {/* Cars */}
                {totalCars > 0 && (
                  <button
                    onClick={() => {
                      if (filterType === 'car' && isExpanded) {
                        setFilterType('all');
                        setIsExpanded(false);
                      } else {
                        setFilterType('car');
                        setIsExpanded(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                      filterType === 'car' && isExpanded
                        ? 'bg-amber-100 dark:bg-amber-800 border-2 border-amber-400 dark:border-amber-600 ring-2 ring-amber-200 dark:ring-amber-700'
                        : 'bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-800'
                    }`}
                    data-testid="button-filter-cars"
                  >
                    <Car className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium">{totalCars}</span>
                  </button>
                )}

                {/* Activities */}
                {totalActivities > 0 && (
                  <button
                    onClick={() => {
                      if (filterType === 'activity' && isExpanded) {
                        setFilterType('all');
                        setIsExpanded(false);
                      } else {
                        setFilterType('activity');
                        setIsExpanded(true);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                      filterType === 'activity' && isExpanded
                        ? 'bg-orange-100 dark:bg-orange-800 border-2 border-orange-400 dark:border-orange-600 ring-2 ring-orange-200 dark:ring-orange-700'
                        : 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-800'
                    }`}
                    data-testid="button-filter-activities"
                  >
                    <Camera className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    <span className="text-sm font-medium">{totalActivities}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        
        {/* Toggle Footer - Mobile-Friendly */}
        <div className="border-t border-gray-200 dark:border-gray-700">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (isExpanded) {
                setIsExpanded(false);
                setFilterType('all');
              } else {
                setIsExpanded(true);
                setFilterType('all');
              }
            }}
            className="w-full min-h-[44px] flex items-center justify-between px-4 rounded-none hover:bg-gray-50 dark:hover:bg-gray-800"
            data-testid="button-toggle-trip-details"
          >
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
              {isExpanded ? 'Hide Details' : 'View All Details'}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-5 w-5 text-gray-500" />
            ) : (
              <ChevronDown className="h-5 w-5 text-gray-500" />
            )}
          </Button>
        </div>
      </Card>
      
      {/* Child Date Cards - Chronological Timeline */}
      {isExpanded && (
        <div className="space-y-6 ml-6 border-l-2 border-sky-200 dark:border-sky-800 pl-6">
          {dateGroups
            .filter(group => {
              if (filterType === 'all') return true;
              return group.bookings.some((b: any) => b.type === filterType || b._eventType === filterType);
            })
            .map((group, index) => (
              <DateCard 
                key={`${group.date}-${index}`} 
                group={group}
                filterType={filterType}
              />
            ))}
        </div>
      )}

      {/* Rename Dialog */}
      <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Trip</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Enter new trip name"
              value={newTripName}
              onChange={(e) => setNewTripName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newTripName.trim()) {
                  renameMutation.mutate(newTripName.trim());
                }
              }}
              data-testid="input-rename-trip"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowRenameDialog(false)}
                disabled={renameMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (newTripName.trim()) {
                    renameMutation.mutate(newTripName.trim());
                  }
                }}
                disabled={!newTripName.trim() || renameMutation.isPending}
                data-testid="button-save-rename"
              >
                {renameMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DateCard({ group, filterType = 'all' }: { group: DateGroup; filterType?: 'all' | 'flight' | 'hotel' | 'train' | 'car' | 'activity' }) {
  const [isExpanded, setIsExpanded] = useState(true);
  
  // Filter bookings by type (bookings are already sorted chronologically from parent)
  const filteredBookings = group.bookings.filter((booking: any) => {
    if (filterType === 'all') return true;
    return booking.type === filterType;
  });
  
  // Get unique cities for this date
  const citiesForDate = Array.from(new Set(group.bookings.map((b: any) => b._city).filter(Boolean)));
  
  return (
    <Card className="border-sky-200 dark:border-sky-800">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-sky-500" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {format(parseISO(group.date), 'EEEE, MMM d')}
                </h3>
                {citiesForDate.length > 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {citiesForDate.join(' → ')}
                  </p>
                )}
              </div>
            </div>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="min-h-[44px] min-w-[44px]"
            data-testid="button-toggle-date-details"
          >
            {isExpanded ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </Button>
        </div>
      </CardHeader>
      
      {isExpanded && (
        <CardContent className="pt-0 space-y-4">
          {filteredBookings.map((booking: any, index: number) => {
            // Handle hotel checkout as a special display
            if (booking._isCheckout) {
              return (
                <div key={`checkout-${booking.id}-${index}`} className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <Hotel className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-medium text-amber-900 dark:text-amber-100">Check-out</p>
                    <p className="text-sm text-amber-700 dark:text-amber-300">{booking.title}</p>
                  </div>
                </div>
              );
            }
            
            // Regular booking cards
            if (booking.type === 'flight') {
              return <EnhancedFlightCard key={`${booking.id}-${index}`} booking={booking} showActions={true} />;
            } else if (booking.type === 'hotel') {
              return <EnhancedHotelCard key={`${booking.id}-${index}`} booking={booking} showActions={true} />;
            } else if (booking.type === 'train') {
              return <EnhancedTrainCard key={`${booking.id}-${index}`} booking={booking} showActions={true} />;
            } else if (booking.type === 'car') {
              return <EnhancedCarCard key={`${booking.id}-${index}`} booking={booking} showActions={true} />;
            } else if (booking.type === 'activity') {
              return <EnhancedActivityCard key={`${booking.id}-${index}`} booking={booking} showActions={true} />;
            }
            return null;
          })}
        </CardContent>
      )}
    </Card>
  );
}

function CityDateCard({ group, filterType = 'all' }: { group: DateGroup; filterType?: 'all' | 'flight' | 'hotel' | 'train' | 'car' | 'activity' }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [useFahrenheit, setUseFahrenheit] = useState(() => {
    const saved = localStorage.getItem('preferredTempUnit');
    return saved === 'F';
  });
  
  // Fetch city data to get city ID
  const { data: cities, isLoading: citiesLoading, isError: citiesError } = useQuery<any[]>({
    queryKey: ['/api/cities'],
  });
  
  // Find matching city by name (try exact match, then partial match, then airport code)
  const city = cities?.find(c => {
    const groupCityLower = group.cityName.toLowerCase().trim();
    const cityNameLower = c.name.toLowerCase();
    
    // Exact match
    if (cityNameLower === groupCityLower) return true;
    
    // Partial match (city name contains search term or vice versa)
    if (cityNameLower.includes(groupCityLower) || groupCityLower.includes(cityNameLower)) return true;
    
    // Airport code to city mapping (common cases)
    const airportToCity: {[key: string]: string} = {
      'iah': 'houston',
      'sfo': 'san francisco',
      'jfk': 'new york',
      'lax': 'los angeles',
      'ord': 'chicago',
      'dfw': 'dallas',
      'den': 'denver',
      'atl': 'atlanta',
      'mia': 'miami',
      'sea': 'seattle',
      'bos': 'boston',
      'lhr': 'london',
      'cdg': 'paris',
      'fra': 'frankfurt',
      'nrt': 'tokyo',
      'dxb': 'dubai',
      'cai': 'cairo',
    };
    
    const mappedCity = airportToCity[groupCityLower];
    if (mappedCity && cityNameLower.includes(mappedCity)) return true;
    
    return false;
  });
  
  // Extract coordinates from bookings (prioritize hotels, then activities)
  const coordinatesFromBookings = group.bookings
    .filter(b => b.details?.coordinates?.latitude && b.details?.coordinates?.longitude)
    .map(b => ({
      latitude: b.details.coordinates.latitude,
      longitude: b.details.coordinates.longitude,
      bookingType: b.type
    }));
  
  // Use first available coordinates (prioritize hotels)
  const coordinates = coordinatesFromBookings.sort((a, b) => {
    const priority: {[key: string]: number} = { hotel: 1, activity: 2, car: 3, flight: 4, train: 5 };
    return (priority[a.bookingType] || 99) - (priority[b.bookingType] || 99);
  })[0];
  
  // Fetch weather data from city database if we have a city ID
  const { data: cityWeatherData, isLoading: cityWeatherLoading, isError: cityWeatherError } = useQuery<{
    currency: string;
    currencySymbol: string;
    temperature: number | null;
    weatherDescription: string;
    localTime: string;
    timezone: string;
  }>({
    queryKey: [`/api/cities/${city?.id}/weather`],
    enabled: !!city?.id,
    refetchInterval: 60000, // Refresh every minute for live time
    retry: 2, // Retry failed requests
  });
  
  // Fetch weather data from coordinates if no city match and we have coordinates
  const { data: coordWeatherData, isLoading: coordWeatherLoading, isError: coordWeatherError } = useQuery<{
    currency: string;
    currencySymbol: string;
    temperature: number | null;
    weatherDescription: string;
    localTime: string;
    timezone: string;
    cityName?: string;
  }>({
    queryKey: [`/api/geo-context/coordinates`, coordinates?.latitude, coordinates?.longitude],
    enabled: !city?.id && !!coordinates?.latitude && !!coordinates?.longitude,
    refetchInterval: 60000,
    retry: 2,
  });
  
  // Prioritize city weather data, fall back to coordinate-based data
  const weatherData = cityWeatherData || coordWeatherData;
  const weatherLoading = cityWeatherLoading || coordWeatherLoading;
  const weatherError = cityWeatherError && coordWeatherError;
  
  // Temperature conversion
  const displayTemp = weatherData?.temperature !== null && weatherData?.temperature !== undefined
    ? useFahrenheit 
      ? Math.round((weatherData.temperature * 9/5) + 32)
      : Math.round(weatherData.temperature)
    : null;
  
  const tempUnit = useFahrenheit ? '°F' : '°C';
  
  // Helper to parse time strings like "5:00 AM" or "14:30" into minutes since midnight
  const parseTimeToMinutes = (timeStr: string | null | undefined): number => {
    if (!timeStr) return 0;
    
    // Handle AM/PM format (e.g., "5:00 AM", "8:05 PM")
    const ampmMatch = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampmMatch) {
      let hours = parseInt(ampmMatch[1], 10);
      const minutes = parseInt(ampmMatch[2], 10);
      const isPM = ampmMatch[3].toUpperCase() === 'PM';
      
      if (isPM && hours !== 12) hours += 12;
      if (!isPM && hours === 12) hours = 0;
      
      return hours * 60 + minutes;
    }
    
    // Handle 24-hour format (e.g., "14:30")
    const militaryMatch = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (militaryMatch) {
      const hours = parseInt(militaryMatch[1], 10);
      const minutes = parseInt(militaryMatch[2], 10);
      return hours * 60 + minutes;
    }
    
    return 0;
  };

  // Helper to extract time from booking (with fallbacks for different field locations)
  const getBookingTime = (booking: any): string | null => {
    // Try direct startTime field first
    if (booking.startTime) return booking.startTime;
    
    // For flights, check nested departure time
    if (booking.type === 'flight') {
      const depTime = booking.details?.departure?.time || 
                      booking.departure_time ||
                      booking.departureTime;
      if (depTime) return depTime;
    }
    
    // For hotels, check check-in time
    if (booking.type === 'hotel') {
      const checkInTime = booking.details?.checkInTime ||
                          booking.checkInTime ||
                          booking.check_in_time;
      if (checkInTime) return checkInTime;
    }
    
    // Generic fallback
    return booking.start_time || null;
  };

  // Sort and filter bookings chronologically with logical travel order
  const sortedBookings = [...group.bookings]
    .filter(booking => {
      // If filterType is 'all', show all bookings
      if (filterType === 'all') return true;
      // Otherwise, only show bookings of the selected type
      return booking.type === filterType;
    })
    .sort((a, b) => {
      // First, compare by date
      const dateCompare = a.startDate.localeCompare(b.startDate);
      if (dateCompare !== 0) return dateCompare;
      
      // Same date - compare by time (for flights especially important for multi-leg)
      const timeA = parseTimeToMinutes(getBookingTime(a));
      const timeB = parseTimeToMinutes(getBookingTime(b));
      
      if (timeA !== timeB) {
        return timeA - timeB;
      }
      
      // Same date and time - prioritize by type (flights before hotels)
      const typePriority: { [key: string]: number } = {
        'flight': 1,
        'hotel': 2,
        'activity': 3,
        'restaurant': 4,
        'car': 5
      };
      const priorityA = typePriority[a.type] || 99;
      const priorityB = typePriority[b.type] || 99;
      
      return priorityA - priorityB;
    });
  
  return (
    <Card className="border-sky-200 dark:border-sky-800">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-sky-500" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {group.cityName}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {format(parseISO(group.startDate), 'MMM d')}
                  {group.endDate !== group.startDate && ` - ${format(parseISO(group.endDate), 'MMM d')}`}
                </p>
              </div>
            </div>
            
            {/* City Info Bar - Currency, Temperature, Weather, Time */}
            <div className="mt-2 ml-5 flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              {(citiesLoading || weatherLoading) && (
                <span className="text-xs text-gray-400 animate-pulse">Loading city info...</span>
              )}
              
              {citiesError && !citiesLoading && (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  Unable to load city catalog
                </span>
              )}
              
              {/* Don't show "City info not found" - just hide the weather bar if city isn't in database */}
              
              {weatherError && !weatherLoading && !citiesLoading && city && (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  Weather data unavailable
                </span>
              )}
              
              {weatherData && !weatherLoading && !weatherError && (
                <>
                  {/* Currency */}
                  <span className="font-semibold">{weatherData.currencySymbol} {weatherData.currency}</span>
                  
                  {/* Temperature (clickable to toggle C/F) */}
                  {displayTemp !== null && (
                    <>
                      <span className="text-gray-400">•</span>
                      <button
                        onClick={() => {
                          const newValue = !useFahrenheit;
                          setUseFahrenheit(newValue);
                          localStorage.setItem('preferredTempUnit', newValue ? 'F' : 'C');
                        }}
                        className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors font-medium cursor-pointer"
                        data-testid="button-toggle-temperature"
                      >
                        {displayTemp}{tempUnit}
                      </button>
                    </>
                  )}
                  
                  {/* Weather Description */}
                  {weatherData.weatherDescription && weatherData.weatherDescription !== 'N/A' && (
                    <>
                      <span className="text-gray-400">•</span>
                      <span className="flex items-center gap-1">
                        <Cloud className="h-4 w-4" />
                        {weatherData.weatherDescription}
                      </span>
                    </>
                  )}
                  
                  {/* Local Time */}
                  {weatherData.localTime && (
                    <>
                      <span className="text-gray-400">•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {weatherData.localTime}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      
      {isExpanded && (
        <CardContent className="space-y-3">
          {sortedBookings.map((booking) => (
            <div key={booking.id}>
              {booking.type === 'flight' ? (
                <EnhancedFlightCard bookingId={booking.id} />
              ) : booking.type === 'hotel' ? (
                <EnhancedHotelCard bookingId={booking.id} />
              ) : booking.type === 'train' ? (
                <EnhancedTrainCard bookingId={booking.id} />
              ) : booking.type === 'car' ? (
                <EnhancedCarCard bookingId={booking.id} />
              ) : (
                <EnhancedActivityCard bookingId={booking.id} />
              )}
            </div>
          ))}
        </CardContent>
      )}
    </Card>
  );
}
