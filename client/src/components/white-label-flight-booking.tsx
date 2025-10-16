import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { 
  Plane, Search, Loader2, Clock, MapPin, Users, Calendar,
  ArrowRightLeft, Filter, ChevronDown, ChevronUp, Check,
  Wifi, Utensils, TrendingUp, Star, Briefcase, Shield,
  Timer, AlertCircle, ExternalLink, DollarSign, Sparkles
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface SearchFilters {
  tripType: 'one-way' | 'round-trip';
  departureCity: string;
  arrivalCity: string;
  departureDate: string;
  returnDate: string;
  passengers: number;
  cabinClass: 'economy' | 'premium_economy' | 'business' | 'first';
  maxStops: number;
  airlines: string[];
  priceRange: [number, number];
  departureTimeRange: string;
  arrivalTimeRange: string;
  flexibleDates: boolean;
}

interface FlightOffer {
  id: string;
  airline: string;
  airlineCode: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string;
  arrivalTime: string;
  duration: number;
  stops: number;
  layovers?: string[];
  aircraft: string;
  prices: {
    kiwi?: number;
    expedia?: number;
    best?: number;
    currency: string;
  };
  amenities: string[];
  baggage: {
    carry: string;
    checked: string;
  };
  seatsLeft?: number;
  carbonEmissions?: number;
}

export function WhiteLabelFlightBooking() {
  const { toast } = useToast();
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FlightOffer[]>([]);
  const [filters, setFilters] = useState<SearchFilters>({
    tripType: 'one-way',
    departureCity: '',
    arrivalCity: '',
    departureDate: '',
    returnDate: '',
    passengers: 1,
    cabinClass: 'economy',
    maxStops: 2,
    airlines: [],
    priceRange: [0, 5000],
    departureTimeRange: 'any',
    arrivalTimeRange: 'any',
    flexibleDates: false
  });
  
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure'>('price');
  const [expandedFlight, setExpandedFlight] = useState<string | null>(null);

  // City autocomplete state
  const [departureCities, setDepartureCities] = useState<any[]>([]);
  const [arrivalCities, setArrivalCities] = useState<any[]>([]);
  const [departureOpen, setDepartureOpen] = useState(false);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [departureSearch, setDepartureSearch] = useState('');
  const [arrivalSearch, setArrivalSearch] = useState('');

  // Fetch cities with debounce
  useEffect(() => {
    if (departureSearch.length < 2) {
      setDepartureCities([]);
      return;
    }
    
    const fetchCities = async () => {
      try {
        const response = await fetch(`/api/search/cities?q=${encodeURIComponent(departureSearch)}`);
        const data = await response.json();
        setDepartureCities(data);
      } catch (error) {
        console.error('Error fetching departure cities:', error);
      }
    };

    const timeoutId = setTimeout(fetchCities, 300);
    return () => clearTimeout(timeoutId);
  }, [departureSearch]);

  useEffect(() => {
    if (arrivalSearch.length < 2) {
      setArrivalCities([]);
      return;
    }
    
    const fetchCities = async () => {
      try {
        const response = await fetch(`/api/search/cities?q=${encodeURIComponent(arrivalSearch)}`);
        const data = await response.json();
        setArrivalCities(data);
      } catch (error) {
        console.error('Error fetching arrival cities:', error);
      }
    };

    const timeoutId = setTimeout(fetchCities, 300);
    return () => clearTimeout(timeoutId);
  }, [arrivalSearch]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!filters.departureCity || !filters.arrivalCity || !filters.departureDate) {
      toast({
        title: "Missing Information",
        description: "Please fill in departure city, arrival city, and departure date",
        variant: "destructive"
      });
      return;
    }

    if (filters.tripType === 'round-trip' && !filters.returnDate) {
      toast({
        title: "Missing Return Date",
        description: "Please select a return date for round-trip flights",
        variant: "destructive"
      });
      return;
    }

    setSearching(true);
    setSearchResults([]);

    try {
      // Call real flight search API
      const response = await fetch('/api/flights/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departureCity: filters.departureCity,
          arrivalCity: filters.arrivalCity,
          date: filters.departureDate,
          passengers: filters.passengers
        })
      });

      if (!response.ok) {
        throw new Error('Flight search failed');
      }

      const data = await response.json();
      
      // Transform API response to FlightOffer format
      const transformedResults: FlightOffer[] = data.flights.map((flight: any) => {
        // Determine best price between Kiwi and Expedia
        const kiwiPrice = flight.affiliateLinks?.find((l: any) => l.provider === 'kiwi')?.price || flight.price;
        const expediaPrice = flight.affiliateLinks?.find((l: any) => l.provider === 'expedia')?.price || flight.price;
        const bestPrice = Math.min(kiwiPrice, expediaPrice);

        return {
          id: flight.flightNumber || `flight-${Math.random()}`,
          airline: flight.airline || 'Unknown',
          airlineCode: flight.airlineIata || flight.airline?.substring(0, 2) || 'XX',
          flightNumber: flight.flightNumber,
          departureAirport: flight.departureAirport?.iata || flight.departureAirport,
          arrivalAirport: flight.arrivalAirport?.iata || flight.arrivalAirport,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          duration: flight.duration,
          stops: flight.stops || 0,
          aircraft: flight.aircraft || '',
          prices: {
            kiwi: kiwiPrice,
            expedia: expediaPrice,
            best: bestPrice,
            currency: flight.currency || 'USD'
          },
          amenities: [],
          baggage: {
            carry: '7kg',
            checked: '23kg'
          },
          carbonEmissions: 0
        };
      });
      
      setSearchResults(transformedResults);
      
      toast({
        title: "Search Complete",
        description: `Found ${transformedResults.length} flight options`,
      });
    } catch (error: any) {
      toast({
        title: "Search Failed",
        description: error.message || "Failed to search flights",
        variant: "destructive"
      });
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleBookFlight = async (flight: FlightOffer, provider: 'kiwi' | 'expedia') => {
    try {
      const payload: any = {
        departureAirport: flight.departureAirport,
        arrivalAirport: flight.arrivalAirport,
        date: filters.departureDate,
        passengers: filters.passengers,
        tripType: filters.tripType
      };

      // Include return date for round-trip flights
      if (filters.tripType === 'round-trip' && filters.returnDate) {
        payload.returnDate = filters.returnDate;
      }

      const response = await apiRequest('POST', '/api/flights/affiliate-links', payload);

      const link = response.affiliateLinks?.find((l: any) => l.provider === provider);
      if (link) {
        window.open(link.url, '_blank');
      }
    } catch (error) {
      console.error('Error getting booking link:', error);
      toast({
        title: "Booking Error",
        description: "Unable to open booking page. Please try again.",
        variant: "destructive"
      });
    }
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const formatTime = (dateTimeString: string) => {
    // Parse ISO datetime string and format as time
    // Input: "2025-12-23T06:15:00.000Z" or "2025-12-23T06:15:00" or "6:15 AM"
    // Output: "6:15 AM"
    
    try {
      // If it's already a formatted time string (contains AM/PM), return as-is
      if (dateTimeString.includes('AM') || dateTimeString.includes('PM')) {
        return dateTimeString;
      }
      
      // Parse time directly from ISO string to avoid timezone conversion
      // Match HH:MM from ISO datetime (e.g., "2025-12-23T06:15:00")
      const timeMatch = dateTimeString.match(/T(\d{2}):(\d{2})/);
      if (timeMatch) {
        const hours = parseInt(timeMatch[1]);
        const minutes = parseInt(timeMatch[2]);
        const period = hours >= 12 ? 'PM' : 'AM';
        const displayHours = hours % 12 || 12;
        
        return `${displayHours}:${String(minutes).padStart(2, '0')} ${period}`;
      }
      
      // Fallback: return the original string
      return dateTimeString;
    } catch (error) {
      // Fallback: return the original string
      return dateTimeString;
    }
  };

  const getAirlineLogoUrl = (code: string) => {
    return `https://img.wway.io/pics/root/${code}@png?exar=1&rs=fit:100:100`;
  };

  return (
    <div className="space-y-6">
      {/* Advanced Search Form */}
      <Card className="bg-white dark:bg-gray-800">
        <CardContent className="p-6">
          <form onSubmit={handleSearch} className="space-y-6">
            {/* Trip Type Toggle */}
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant={filters.tripType === 'one-way' ? 'default' : 'outline'}
                onClick={() => setFilters({ ...filters, tripType: 'one-way' })}
                className="flex-1"
                data-testid="button-trip-type-oneway"
              >
                One-way
              </Button>
              <Button
                type="button"
                variant={filters.tripType === 'round-trip' ? 'default' : 'outline'}
                onClick={() => setFilters({ ...filters, tripType: 'round-trip' })}
                className="flex-1"
                data-testid="button-trip-type-roundtrip"
              >
                Round-trip
              </Button>
            </div>

            {/* Main Search Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* From City */}
              <div>
                <Label>From</Label>
                <Popover open={departureOpen} onOpenChange={setDepartureOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between h-12"
                      data-testid="input-departure-city"
                    >
                      <div className="flex items-center gap-2">
                        <Plane className="h-4 w-4 text-muted-foreground" />
                        <span>{filters.departureCity || "Select city..."}</span>
                      </div>
                      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput 
                        placeholder="Search city..." 
                        value={departureSearch}
                        onValueChange={setDepartureSearch}
                      />
                      <CommandList>
                        <CommandEmpty>No city found</CommandEmpty>
                        <CommandGroup>
                          {departureCities.map((city: any) => (
                            <CommandItem
                              key={city.id}
                              value={city.name}
                              onSelect={() => {
                                setFilters({ ...filters, departureCity: city.name });
                                setDepartureOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  filters.departureCity === city.name ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {city.name}, {city.country}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* To City */}
              <div>
                <Label>To</Label>
                <Popover open={arrivalOpen} onOpenChange={setArrivalOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between h-12"
                      data-testid="input-arrival-city"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{filters.arrivalCity || "Select city..."}</span>
                      </div>
                      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput 
                        placeholder="Search city..." 
                        value={arrivalSearch}
                        onValueChange={setArrivalSearch}
                      />
                      <CommandList>
                        <CommandEmpty>No city found</CommandEmpty>
                        <CommandGroup>
                          {arrivalCities.map((city: any) => (
                            <CommandItem
                              key={city.id}
                              value={city.name}
                              onSelect={() => {
                                setFilters({ ...filters, arrivalCity: city.name });
                                setArrivalOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  filters.arrivalCity === city.name ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {city.name}, {city.country}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Departure Date</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={filters.departureDate}
                    onChange={(e) => setFilters({ ...filters, departureDate: e.target.value })}
                    className="pl-10 h-12"
                    data-testid="input-departure-date"
                  />
                </div>
              </div>
              
              {filters.tripType === 'round-trip' && (
                <div>
                  <Label>Return Date</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="date"
                      value={filters.returnDate}
                      onChange={(e) => setFilters({ ...filters, returnDate: e.target.value })}
                      className="pl-10 h-12"
                      data-testid="input-return-date"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Passengers & Class */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Passengers</Label>
                <Select 
                  value={filters.passengers.toString()} 
                  onValueChange={(v) => setFilters({ ...filters, passengers: parseInt(v) })}
                >
                  <SelectTrigger className="h-12" data-testid="select-passengers">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map(num => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} {num === 1 ? 'Passenger' : 'Passengers'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Cabin Class</Label>
                <Select 
                  value={filters.cabinClass} 
                  onValueChange={(v: any) => setFilters({ ...filters, cabinClass: v })}
                >
                  <SelectTrigger className="h-12" data-testid="select-cabin-class">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-muted-foreground" />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="economy">Economy</SelectItem>
                    <SelectItem value="premium_economy">Premium Economy</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                    <SelectItem value="first">First Class</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Advanced Filters Toggle */}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="w-full"
              data-testid="button-toggle-filters"
            >
              <Filter className="h-4 w-4 mr-2" />
              {showAdvancedFilters ? 'Hide' : 'Show'} Advanced Filters
              {showAdvancedFilters ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
            </Button>

            {/* Advanced Filters */}
            {showAdvancedFilters && (
              <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Maximum Stops</Label>
                    <span className="text-sm text-muted-foreground">
                      {filters.maxStops === 0 ? 'Nonstop' : filters.maxStops === 1 ? '1 stop' : `Up to ${filters.maxStops} stops`}
                    </span>
                  </div>
                  <Slider
                    value={[filters.maxStops]}
                    onValueChange={([v]) => setFilters({ ...filters, maxStops: v })}
                    max={2}
                    step={1}
                    className="w-full"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Flexible Dates (±3 days)</Label>
                    <p className="text-xs text-muted-foreground">Find cheaper flights nearby</p>
                  </div>
                  <Switch
                    checked={filters.flexibleDates}
                    onCheckedChange={(checked) => setFilters({ ...filters, flexibleDates: checked })}
                  />
                </div>
              </div>
            )}

            {/* Search Button */}
            <Button 
              type="submit" 
              className="w-full h-14 text-lg bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700"
              disabled={searching}
              data-testid="button-search-flights"
            >
              {searching ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Searching hundreds of sites...
                </>
              ) : (
                <>
                  <Search className="h-5 w-5 mr-2" />
                  Search Flights
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Loading Skeleton */}
      {searching && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-lg font-medium">Searching for the best flight deals...</span>
          </div>
          
          {/* Skeleton Flight Cards */}
          {[1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden border-2">
              <div className="h-2 bg-gradient-to-r from-sky-500/30 to-blue-600/30 animate-pulse" />
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    <div className="space-y-2">
                      <div className="h-5 w-32 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 mb-6">
                  <div className="text-center space-y-2">
                    <div className="h-8 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  </div>
                  
                  <div className="flex-1 relative">
                    <div className="flex items-center justify-center gap-2">
                      <div className="flex-1 h-px bg-gray-300 dark:bg-gray-600" />
                      <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      <div className="flex-1 h-px bg-gray-300 dark:bg-gray-600" />
                    </div>
                    <Plane className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 rotate-90 animate-pulse" />
                  </div>
                  
                  <div className="text-center space-y-2">
                    <div className="h-8 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Search Results */}
      {searchResults.length > 0 && !searching && (
        <div className="space-y-4">
          {/* Sort Options */}
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">
              {searchResults.length} flight{searchResults.length !== 1 ? 's' : ''} found
            </h3>
            <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="price">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    Best Price
                  </div>
                </SelectItem>
                <SelectItem value="duration">
                  <div className="flex items-center gap-2">
                    <Timer className="h-4 w-4" />
                    Shortest Duration
                  </div>
                </SelectItem>
                <SelectItem value="departure">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Earliest Departure
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Flight Cards - Rich, White-Labeled Design */}
          {searchResults.map((flight) => (
            <Card 
              key={flight.id} 
              className="overflow-hidden border-2 hover:border-sky-500 transition-all"
            >
              {/* Airline Brand Bar */}
              <div className="h-2 bg-gradient-to-r from-sky-500 to-blue-600" />
              
              <CardContent className="p-6">
                {/* Main Flight Info */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-4">
                    <img 
                      src={getAirlineLogoUrl(flight.airlineCode)} 
                      alt={flight.airline}
                      className="w-16 h-16 object-contain"
                      onError={(e) => e.currentTarget.style.display = 'none'}
                    />
                    <div>
                      <div className="font-bold text-lg">{flight.airline}</div>
                      <div className="text-sm text-muted-foreground">{flight.flightNumber}</div>
                      <div className="text-xs text-muted-foreground">{flight.aircraft}</div>
                    </div>
                  </div>
                  
                  {flight.seatsLeft && flight.seatsLeft < 10 && (
                    <Badge variant="destructive" className="animate-pulse">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Only {flight.seatsLeft} seats left
                    </Badge>
                  )}
                </div>

                {/* Flight Timeline */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold">{formatTime(flight.departureTime)}</div>
                    <div className="text-sm font-medium">{flight.departureAirport}</div>
                  </div>
                  
                  <div className="flex-1 relative">
                    <div className="flex items-center justify-center gap-2">
                      <div className="flex-1 h-px bg-gray-300" />
                      <div className="text-center">
                        <div className="text-sm font-medium text-muted-foreground">
                          {formatDuration(flight.duration)}
                        </div>
                        {flight.stops === 0 ? (
                          <Badge variant="secondary" className="mt-1 bg-green-100 text-green-700">
                            Nonstop
                          </Badge>
                        ) : (
                          <div className="text-xs text-muted-foreground mt-1">
                            {flight.stops} stop{flight.stops > 1 ? 's' : ''}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 h-px bg-gray-300" />
                    </div>
                    <Plane className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-5 w-5 text-sky-600 rotate-90" />
                  </div>
                  
                  <div className="text-center">
                    <div className="text-2xl font-bold">{formatTime(flight.arrivalTime)}</div>
                    <div className="text-sm font-medium">{flight.arrivalAirport}</div>
                  </div>
                </div>

                {/* Amenities */}
                <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
                  {flight.amenities.includes('wifi') && (
                    <div className="flex items-center gap-1">
                      <Wifi className="h-4 w-4" />
                      <span>WiFi</span>
                    </div>
                  )}
                  {flight.amenities.includes('meals') && (
                    <div className="flex items-center gap-1">
                      <Utensils className="h-4 w-4" />
                      <span>Meals</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <Shield className="h-4 w-4" />
                    <span>{flight.baggage.checked} checked</span>
                  </div>
                </div>

                <Separator className="my-4" />

                {/* Pricing - Side-by-Side Comparison */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-4 w-4 text-yellow-500" />
                    <span className="text-sm font-medium">Compare prices from our partners:</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Kiwi.com Option */}
                    {flight.prices.kiwi && (
                      <div className={cn(
                        "p-4 rounded-lg border-2 transition-all",
                        flight.prices.kiwi === flight.prices.best 
                          ? "border-green-500 bg-green-50 dark:bg-green-900/20" 
                          : "border-gray-200"
                      )}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-sky-500" />
                            <span className="font-medium text-sm">Kiwi.com</span>
                          </div>
                          {flight.prices.kiwi === flight.prices.best && (
                            <Badge className="bg-green-600">
                              <Star className="h-3 w-3 mr-1" />
                              Best Price
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2 mb-3">
                          <span className="text-2xl font-bold">
                            ${flight.prices.kiwi}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            per person
                          </span>
                        </div>
                        <Button
                          onClick={() => handleBookFlight(flight, 'kiwi')}
                          className="w-full bg-sky-600 hover:bg-sky-700"
                          data-testid={`button-book-kiwi-${flight.id}`}
                        >
                          Book on Kiwi.com
                          <ExternalLink className="h-4 w-4 ml-2" />
                        </Button>
                      </div>
                    )}

                    {/* Expedia Option */}
                    {flight.prices.expedia && (
                      <div className={cn(
                        "p-4 rounded-lg border-2 transition-all",
                        flight.prices.expedia === flight.prices.best 
                          ? "border-green-500 bg-green-50 dark:bg-green-900/20" 
                          : "border-gray-200"
                      )}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-yellow-500" />
                            <span className="font-medium text-sm">Expedia</span>
                          </div>
                          {flight.prices.expedia === flight.prices.best && (
                            <Badge className="bg-green-600">
                              <Star className="h-3 w-3 mr-1" />
                              Best Price
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2 mb-3">
                          <span className="text-2xl font-bold">
                            ${flight.prices.expedia}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            per person
                          </span>
                        </div>
                        <Button
                          onClick={() => handleBookFlight(flight, 'expedia')}
                          variant="outline"
                          className="w-full border-yellow-500 hover:bg-yellow-50"
                          data-testid={`button-book-expedia-${flight.id}`}
                        >
                          Book on Expedia
                          <ExternalLink className="h-4 w-4 ml-2" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Expandable Details */}
                {expandedFlight === flight.id && (
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <div className="text-sm">
                      <h4 className="font-semibold mb-2">Flight Details</h4>
                      <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                        <div>Baggage Allowance:</div>
                        <div>{flight.baggage.carry} carry-on, {flight.baggage.checked} checked</div>
                        
                        {flight.carbonEmissions && (
                          <>
                            <div>Carbon Emissions:</div>
                            <div>{flight.carbonEmissions}kg CO₂</div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedFlight(expandedFlight === flight.id ? null : flight.id)}
                  className="w-full mt-4"
                >
                  {expandedFlight === flight.id ? 'Show less' : 'Show more details'}
                  {expandedFlight === flight.id ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
                </Button>
              </CardContent>
            </Card>
          ))}

          {/* FTC-Compliant Attribution Footer */}
          <div className="text-center text-xs text-muted-foreground p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p>
              Flight search results powered by Kiwi.com & Expedia. 
              Tripzi may earn affiliate commissions from bookings made through these links.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
