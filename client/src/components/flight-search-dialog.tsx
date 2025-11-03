import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Plane, Search, Loader2, Clock, MapPin, Check, ChevronsUpDown, ExternalLink, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface FlightResult {
  flightNumber: string;
  airline: string;
  airlineIata: string;
  departureAirport: {
    name: string;
    iata: string;
    icao: string;
  };
  arrivalAirport: {
    name: string;
    iata: string;
    icao: string;
  };
  departureTime: string;
  arrivalTime: string;
  aircraft: string;
  status: string;
}

interface FlightSearchDialogProps {
  onFlightSelect: (flightData: any) => void;
  isLoading?: boolean;
}

export function FlightSearchDialog({ onFlightSelect, isLoading = false }: FlightSearchDialogProps) {
  const [searchParams, setSearchParams] = useState({
    departureCity: '',
    arrivalCity: '',
    date: '',
    airline: '',
    flightNumber: ''
  });
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FlightResult[]>([]);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [searchDetails, setSearchDetails] = useState<any>(null);
  const [affiliateLinks, setAffiliateLinks] = useState<any>(null);
  const { toast } = useToast();

  // City autocomplete state
  const [departureCities, setDepartureCities] = useState<any[]>([]);
  const [arrivalCities, setArrivalCities] = useState<any[]>([]);
  const [departureOpen, setDepartureOpen] = useState(false);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [departureSearch, setDepartureSearch] = useState('');
  const [arrivalSearch, setArrivalSearch] = useState('');

  // Fetch departure cities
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

  // Fetch arrival cities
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

    if (!searchParams.departureCity || !searchParams.arrivalCity || !searchParams.date) {
      toast({
        title: "Missing Information",
        description: "Please fill in departure city, arrival city, and date",
        variant: "destructive"
      });
      return;
    }

    setSearching(true);
    setSearchPerformed(false);

    try {
      const response = await apiRequest('POST', '/api/flights/search', searchParams) as { flights: FlightResult[], searchDetails: any };

      setSearchResults(response.flights || []);
      setSearchDetails(response.searchDetails || null);
      setSearchPerformed(true);

      // Fetch affiliate links after successful search
      if (response.flights && response.flights.length > 0) {
        const firstFlight = response.flights[0];
        fetchAffiliateLinks(
          firstFlight.departureAirport.iata,
          firstFlight.arrivalAirport.iata,
          searchParams.date
        );
      }

      if (response.flights && response.flights.length === 0) {
        toast({
          title: "No Flights Found",
          description: `No flights found from ${searchParams.departureCity} to ${searchParams.arrivalCity} on ${searchParams.date}`,
        });
      }
    } catch (error: any) {
      toast({
        title: "Search Failed",
        description: error.message || "Failed to search flights. Please try again or add manually.",
        variant: "destructive"
      });
      setSearchResults([]);
      setSearchPerformed(true);
    } finally {
      setSearching(false);
    }
  };

  const fetchAffiliateLinks = async (departureAirport: string, arrivalAirport: string, date: string) => {
    try {
      const response = await apiRequest('POST', '/api/flights/affiliate-links', {
        departureAirport,
        arrivalAirport,
        date,
        passengers: 1,
        tripType: 'one-way'
      });
      setAffiliateLinks(response);
    } catch (error) {
      console.error('Error fetching affiliate links:', error);
    }
  };

  const handleSelectFlight = (flight: FlightResult) => {
    // Extract date from ISO timestamp without timezone conversion
    // Parse the timestamp and extract YYYY-MM-DD directly to preserve the original date
    let formattedDate = searchParams.date; // Fallback to search date
    
    if (flight.departureTime) {
      // Extract date portion from ISO string (e.g., "2024-11-06T14:30:00Z" -> "2024-11-06")
      // This preserves the date as-is without timezone conversion
      const isoString = flight.departureTime;
      const datePart = isoString.split('T')[0];
      if (datePart && /^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        formattedDate = datePart;
      }
    }
    
    // Format flight data for booking
    const flightData = {
      type: 'flight',
      title: `${flight.departureAirport.iata} to ${flight.arrivalAirport.iata}`,
      confirmationNumber: flight.flightNumber,
      startDate: formattedDate,
      startTime: formatTime(flight.departureTime),
      location: `${flight.departureAirport.iata} → ${flight.arrivalAirport.iata}`,
      details: {
        airline: flight.airline,
        airlineIata: flight.airlineIata,
        flightNumber: flight.flightNumber,
        departure: {
          airport: flight.departureAirport.iata,
          time: formatTime(flight.departureTime)
        },
        arrival: {
          airport: flight.arrivalAirport.iata,
          time: formatTime(flight.arrivalTime)
        },
        aircraft: flight.aircraft
      }
    };

    onFlightSelect(flightData);
  };

  const formatTime = (timeString: string) => {
    if (!timeString) return '';
    const date = new Date(timeString);
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const getAirlineLogoUrl = (iata: string) => {
    if (!iata) return null;
    return `http://img.wway.io/pics/root/${iata}@png?exar=1&rs=fit:100:100`;
  };

  return (
    <div className="space-y-6">
      {/* Search Form */}
      <form onSubmit={handleSearch} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="departureCity">From City</Label>
            <Popover open={departureOpen} onOpenChange={setDepartureOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={departureOpen}
                  className="w-full justify-between"
                  data-testid="input-departure-city"
                >
                  {searchParams.departureCity || "Select departure city..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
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
                    <CommandEmpty>No city found. Type to search...</CommandEmpty>
                    <CommandGroup>
                      {departureCities.map((city: any) => (
                        <CommandItem
                          key={city.id}
                          value={city.name}
                          onSelect={() => {
                            setSearchParams({ ...searchParams, departureCity: city.name });
                            setDepartureOpen(false);
                            setDepartureSearch('');
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              searchParams.departureCity === city.name ? "opacity-100" : "opacity-0"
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
          <div>
            <Label htmlFor="arrivalCity">To City</Label>
            <Popover open={arrivalOpen} onOpenChange={setArrivalOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={arrivalOpen}
                  className="w-full justify-between"
                  data-testid="input-arrival-city"
                >
                  {searchParams.arrivalCity || "Select arrival city..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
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
                    <CommandEmpty>No city found. Type to search...</CommandEmpty>
                    <CommandGroup>
                      {arrivalCities.map((city: any) => (
                        <CommandItem
                          key={city.id}
                          value={city.name}
                          onSelect={() => {
                            setSearchParams({ ...searchParams, arrivalCity: city.name });
                            setArrivalOpen(false);
                            setArrivalSearch('');
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              searchParams.arrivalCity === city.name ? "opacity-100" : "opacity-0"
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={searchParams.date}
              onChange={(e) => setSearchParams({ ...searchParams, date: e.target.value })}
              data-testid="input-flight-date"
            />
          </div>
          <div>
            <Label htmlFor="airline">Airline (Optional)</Label>
            <Input
              id="airline"
              placeholder="e.g., United"
              value={searchParams.airline}
              onChange={(e) => setSearchParams({ ...searchParams, airline: e.target.value })}
              data-testid="input-airline-filter"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="flightNumber">Flight Number (Optional - for faster search)</Label>
          <Input
            id="flightNumber"
            placeholder="e.g., UA2855"
            value={searchParams.flightNumber}
            onChange={(e) => setSearchParams({ ...searchParams, flightNumber: e.target.value.toUpperCase() })}
            data-testid="input-flight-number"
            className="font-mono"
          />
          <p className="text-xs text-gray-500 mt-1">
            Providing a flight number will search for that specific flight, making results much faster
          </p>
        </div>

        <Button 
          type="submit" 
          className="w-full" 
          disabled={searching}
          data-testid="button-search-flights"
        >
          {searching ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Searching...
            </>
          ) : (
            <>
              <Search className="h-4 w-4 mr-2" />
              Search Flights
            </>
          )}
        </Button>
      </form>

      {/* Search Results */}
      {searchPerformed && (
        <div className="space-y-3">
          <h3 className="font-semibold text-lg">
            {searchResults.length > 0 
              ? `Found ${searchResults.length} flight${searchResults.length !== 1 ? 's' : ''}`
              : 'No flights found'}
          </h3>
          
          {searchResults.length === 0 && (
            <div className="text-sm text-muted-foreground bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
              {searchDetails?.filterMessage ? (
                <>
                  <p className="mb-3"><strong>{searchDetails.filterMessage}</strong></p>
                  <p className="font-medium">💡 Try removing the airline filter or use "Add Manually" to enter your flight details</p>
                </>
              ) : (
                <>
                  <p className="mb-2"><strong>No direct flights found.</strong> This could be because:</p>
                  <ul className="list-disc list-inside space-y-1 ml-2 mb-3">
                    <li>Airlines haven't published schedules yet (many publish 30-60 days out)</li>
                    <li>No direct flights exist for this route (try connecting flights)</li>
                    <li>Limited API coverage for this specific route/date</li>
                  </ul>
                  <p className="font-medium">💡 Use "Add Manually" to enter your flight details instead</p>
                </>
              )}
            </div>
          )}
          
          {searchResults.map((flight, index) => (
            <Card key={index} className="p-4 hover:border-sky-500 transition-colors">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  {/* Airline & Flight Number */}
                  <div className="flex items-center gap-3">
                    {flight.airlineIata && (
                      <img 
                        src={getAirlineLogoUrl(flight.airlineIata) || ''} 
                        alt={flight.airline}
                        className="w-10 h-10 object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <div>
                      <div className="font-semibold">{flight.airline}</div>
                      <div className="text-sm text-muted-foreground">{flight.flightNumber}</div>
                    </div>
                  </div>

                  {/* Route & Times */}
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-sky-500" />
                      <div>
                        <div className="font-medium">{flight.departureAirport.iata}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatTime(flight.departureTime)}
                        </div>
                      </div>
                    </div>

                    <Plane className="h-4 w-4 text-muted-foreground rotate-90" />

                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-green-500" />
                      <div>
                        <div className="font-medium">{flight.arrivalAirport.iata}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatTime(flight.arrivalTime)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Aircraft Info */}
                  {flight.aircraft && (
                    <div className="text-xs text-muted-foreground">
                      <Clock className="h-3 w-3 inline mr-1" />
                      {flight.aircraft}
                    </div>
                  )}
                </div>

                <Button 
                  size="sm" 
                  onClick={() => handleSelectFlight(flight)}
                  disabled={isLoading}
                  data-testid={`button-select-flight-${index}`}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Select'
                  )}
                </Button>
              </div>

              {/* Affiliate Booking Options - White-Labeled */}
              {affiliateLinks && (
                <div className="mt-4 pt-4 border-t border-dashed">
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    ✨ Want to book this flight?
                  </p>
                  <div className="flex gap-2">
                    {affiliateLinks.affiliateLinks?.map((link: any, linkIndex: number) => {
                      const isKiwi = link.provider === 'kiwi';
                      const isExpedia = link.provider === 'expedia';
                      
                      return (
                        <Button
                          key={linkIndex}
                          variant={isKiwi ? "default" : "outline"}
                          size="sm"
                          className={isKiwi ? "bg-sky-600 hover:bg-sky-700" : ""}
                          onClick={() => window.open(link.url, '_blank')}
                          data-testid={`button-affiliate-${link.provider}-${index}`}
                        >
                          {isKiwi && <TrendingUp className="h-3 w-3 mr-1" />}
                          {isExpedia && <ExternalLink className="h-3 w-3 mr-1" />}
                          {link.displayText}
                        </Button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2">
                    {affiliateLinks.attribution?.kiwi} • {affiliateLinks.attribution?.expedia}
                  </p>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
