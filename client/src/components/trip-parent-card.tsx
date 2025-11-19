import { useState } from "react";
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
  X,
  Receipt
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Expense, ExpenseCategory } from "@shared/schema";

interface TripParentCardProps {
  tripId: number;
  tripName: string;
  startDate: string;
  endDate: string;
  bookings: any[];
}

interface CityGroup {
  cityName: string;
  startDate: string;
  endDate: string;
  bookings: any[];
}

interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

export function TripParentCard({ tripId, tripName, startDate, endDate, bookings }: TripParentCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'flight' | 'hotel' | 'train' | 'car' | 'activity'>('all');
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [newTripName, setNewTripName] = useState(tripName);
  const [expensesExpanded, setExpensesExpanded] = useState(true);
  const [categoryExpanded, setCategoryExpanded] = useState<Record<string, boolean>>({});
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Fetch trip expenses
  const { data: tripExpenses = [] } = useQuery<ExpenseWithRelations[]>({
    queryKey: ['/api/expenses', { tripId }],
    enabled: !!tripId,
  });
  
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
    
    console.log(`🔍 Extracting city from: "${location}"`);
    console.log(`📋 Parts:`, parts);
    
    // Common patterns: "Address, City, State/Province, Country" or "Address, City"
    // City names are simple words, addresses contain numbers/symbols
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      console.log(`  Checking part ${i}: "${part}"`);
      
      // Skip parts with numbers or plus signs (addresses/postal codes)
      if (/[0-9+]/.test(part)) {
        console.log(`    ❌ Has numbers/plus - skip`);
        continue;
      }
      
      // Skip very short parts (country codes)
      if (part.length < 3) {
        console.log(`    ❌ Too short - skip`);
        continue;
      }
      
      // Skip parts that are clearly not cities
      if (/Governorate|Province|State|County/i.test(part)) {
        console.log(`    ❌ Is Governorate/Province - skip`);
        continue;
      }
      
      // This is likely the city name
      console.log(`    ✅ Found city: "${part}"`);
      return part;
    }
    
    // Fallback to second part (often city) or first part
    const fallback = parts[1] || parts[0];
    console.log(`  ⚠️ No match, using fallback: "${fallback}"`);
    return fallback;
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

  // Group bookings by city and dates
  const groupBookingsByCity = (): CityGroup[] => {
    const cityGroups: { [key: string]: CityGroup } = {};
    
    bookings.forEach((booking) => {
      // Extract city from location or notes
      let cityName = 'Unknown';
      
      if (booking.type === 'hotel') {
        // Hotels define the city
        cityName = extractCityName(booking.location || booking.title);
      } else if (booking.type === 'flight') {
        // First check if AI extracted the city name, otherwise map airport code to city
        const arrivalCity = booking.details?.arrival?.city || '';
        if (arrivalCity) {
          // Use AI-extracted city (e.g., "Houston, TX, US")
          cityName = extractCityName(arrivalCity);
        } else {
          // Fallback: Use destination airport city, map to city name
          const toAirport = booking.details?.toAirport || booking.details?.arrival?.airport || '';
          cityName = airportToCity[toAirport] || toAirport || 'In Transit';
        }
      } else if (booking.type === 'car') {
        // Car rentals: Check location field first (simple), then drill into details
        if (booking.location) {
          cityName = extractCityName(booking.location);
        } else {
          const pickupCity = booking.details?.pickupCity || '';
          if (pickupCity) {
            cityName = extractCityName(pickupCity);
          } else {
            // Fallback: Try extracting from pickup location address
            const pickupLocation = booking.details?.pickupLocation || '';
            if (pickupLocation) {
              cityName = extractCityName(pickupLocation);
            }
          }
        }
      } else if (booking.type === 'train') {
        // Trains: Use arrival city or extract from location
        const arrivalCity = booking.details?.arrivalCity || booking.details?.arrivalStation || '';
        if (arrivalCity) {
          cityName = extractCityName(arrivalCity);
        } else if (booking.location) {
          cityName = extractCityName(booking.location);
        }
      } else if (booking.type === 'activity') {
        // Activities: Extract from location
        if (booking.location) {
          cityName = extractCityName(booking.location);
        }
      }
      
      const bookingDate = booking.startDate;
      const key = `${cityName}-${bookingDate}`;
      
      if (!cityGroups[key]) {
        cityGroups[key] = {
          cityName,
          startDate: bookingDate,
          endDate: booking.endDate || bookingDate,
          bookings: [],
        };
      }
      
      cityGroups[key].bookings.push(booking);
    });
    
    // Sort by start date
    return Object.values(cityGroups).sort((a, b) => 
      new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );
  };
  
  const cityGroups = groupBookingsByCity();
  const totalFlights = bookings.filter(b => b.type === 'flight').length;
  const totalHotels = bookings.filter(b => b.type === 'hotel').length;
  const totalTrains = bookings.filter(b => b.type === 'train').length;
  const totalCars = bookings.filter(b => b.type === 'car').length;
  const totalActivities = bookings.filter(b => b.type === 'activity').length;
  const cities = Array.from(new Set(cityGroups.map(g => g.cityName)));
  
  // Group expenses by category
  const expensesByCategory = tripExpenses.reduce((acc, expense) => {
    const categoryName = expense.category?.name || 'Other';
    if (!acc[categoryName]) {
      acc[categoryName] = [];
    }
    acc[categoryName].push(expense);
    return acc;
  }, {} as Record<string, ExpenseWithRelations[]>);
  
  // Calculate totals per category per currency
  const categoryTotals: Record<string, Record<string, number>> = {};
  Object.entries(expensesByCategory).forEach(([category, expenses]) => {
    categoryTotals[category] = expenses.reduce((acc, expense) => {
      const currency = expense.currency || 'USD';
      const amount = Number(expense.amount) || 0;
      acc[currency] = (acc[currency] || 0) + amount;
      return acc;
    }, {} as Record<string, number>);
  });
  
  // Calculate overall trip totals per currency
  const overallTotals = tripExpenses.reduce((acc, expense) => {
    const currency = expense.currency || 'USD';
    const amount = Number(expense.amount) || 0;
    acc[currency] = (acc[currency] || 0) + amount;
    return acc;
  }, {} as Record<string, number>);
  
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
              className="ml-4 flex items-center gap-2"
              data-testid="button-view-details"
            >
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {isExpanded ? 'Hide Details' : 'View All'}
              </span>
              {isExpanded ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </Button>
          </div>
        </CardHeader>
      </Card>
      
      {/* Trip Expenses Section */}
      <Collapsible open={expensesExpanded} onOpenChange={setExpensesExpanded} className="mt-4">
        <CollapsibleTrigger className="flex items-center justify-between w-full p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            <span className="font-semibold text-lg">Trip Expenses</span>
            {tripExpenses.length > 0 && (
              <Badge variant="outline">{tripExpenses.length} items</Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {Object.entries(overallTotals).map(([currency, total]) => (
              <span key={currency} className="font-bold">{currency} {total.toFixed(2)}</span>
            ))}
            {expensesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </CollapsibleTrigger>
        
        <CollapsibleContent className="pt-3 space-y-3">
          {tripExpenses.length === 0 ? (
            <div className="text-center text-gray-500 py-4">
              No expenses recorded for this trip yet
            </div>
          ) : (
            Object.entries(expensesByCategory).map(([categoryName, categoryExpenses]) => (
              <div key={categoryName} className="border border-gray-200 dark:border-gray-700 rounded-lg">
                <button
                  onClick={() => setCategoryExpanded({ ...categoryExpanded, [categoryName]: !categoryExpanded[categoryName] })}
                  className="flex items-center justify-between w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{categoryName}</span>
                    <Badge variant="outline">{categoryExpenses.length}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {Object.entries(categoryTotals[categoryName]).map(([currency, total]) => (
                      <span key={currency} className="font-semibold text-sm">{currency} {total.toFixed(2)}</span>
                    ))}
                    {categoryExpanded[categoryName] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </button>
                
                {categoryExpanded[categoryName] && (
                  <div className="px-3 pb-3 space-y-2 border-t border-gray-200 dark:border-gray-700">
                    {categoryExpenses.map((expense) => (
                      <div key={expense.id} className="flex justify-between items-start text-sm p-2 bg-gray-50 dark:bg-gray-800 rounded">
                        <div className="flex-1">
                          <div className="font-medium">{expense.title}</div>
                          <div className="text-xs text-gray-500">
                            {new Date(expense.expenseDate).toLocaleDateString()}
                            {expense.source === 'booking_cost' && ' • Base Fare'}
                          </div>
                        </div>
                        <div className="text-right font-semibold">
                          {expense.currency} {Number(expense.amount).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </CollapsibleContent>
      </Collapsible>
      
      {/* Child City Cards */}
      {isExpanded && (
        <div className="space-y-6 ml-6 border-l-2 border-sky-200 dark:border-sky-800 pl-6">
          {cityGroups
            .filter(group => {
              // If filterType is 'all', show all city groups
              if (filterType === 'all') return true;
              // Otherwise, only show city groups that have bookings of the selected type
              return group.bookings.some(b => b.type === filterType);
            })
            .map((group, index) => (
              <CityDateCard 
                key={`${group.cityName}-${index}`} 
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

function CityDateCard({ group, filterType = 'all' }: { group: CityGroup; filterType?: 'all' | 'flight' | 'hotel' | 'train' | 'car' | 'activity' }) {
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
  
  // Sort and filter bookings chronologically with logical travel order
  const sortedBookings = [...group.bookings]
    .filter(booking => {
      // If filterType is 'all', show all bookings
      if (filterType === 'all') return true;
      // Otherwise, only show bookings of the selected type
      return booking.type === filterType;
    })
    .sort((a, b) => {
      const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
      const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
      
      // If same date, prioritize by type (flights before hotels)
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
