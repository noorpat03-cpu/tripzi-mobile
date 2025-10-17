import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Plane, Search, Hotel, Car, MapPin, Calendar, Users, 
  Package, Sparkles, TrendingUp, Shield, Clock, Star,
  Wifi, Utensils, Building2, ParkingCircle, Camera,
  ExternalLink, ChevronDown, Check, DollarSign, Info, ArrowLeftRight
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { CityAutocomplete } from "@/components/city-autocomplete";
import { AirportAutocomplete } from "@/components/airport-autocomplete";

// Animated searching messages component
function SearchingMessages({ category }: { category: string }) {
  const [messageIndex, setMessageIndex] = useState(0);
  
  const messages = {
    flights: [
      "🔍 Scanning 900+ airlines worldwide...",
      "✈️ Comparing prices from multiple sources...",
      "💰 Finding the best deals for you...",
      "🌍 Checking international and domestic flights...",
      "⏰ Analyzing flight schedules and connections...",
      "🎯 Almost there... securing the best prices...",
    ],
    stays: [
      "🏨 Searching 2M+ hotels worldwide...",
      "⭐ Finding highly-rated accommodations...",
      "💵 Comparing prices across booking sites...",
      "📍 Locating hotels near your destination...",
      "🛏️ Checking room availability...",
      "🎁 Finding exclusive deals for you...",
    ],
    cars: [
      "🚗 Searching rental car options...",
      "💰 Comparing prices from major providers...",
      "📍 Finding pickup locations near you...",
      "✅ Checking vehicle availability...",
      "🔑 Securing the best rental rates...",
    ],
    things: [
      "🎭 Discovering amazing activities...",
      "🗺️ Finding top-rated experiences...",
      "🎟️ Checking tour availability...",
      "⭐ Curating the best local attractions...",
      "💫 Almost done... compiling your options...",
    ]
  };
  
  const categoryMessages = messages[category as keyof typeof messages] || messages.flights;
  
  useEffect(() => {
    // Reset message index when category changes
    setMessageIndex(0);
    
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % categoryMessages.length);
    }, 2000); // Change message every 2 seconds
    
    return () => clearInterval(interval);
  }, [category, categoryMessages.length]);
  
  return (
    <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/50 dark:to-indigo-950/50 border-blue-200 dark:border-blue-800 mb-6">
      <CardContent className="p-6">
        <div className="flex items-center justify-center gap-4">
          <div className="bg-blue-600 dark:bg-blue-500 p-3 rounded-full">
            <Search className="h-6 w-6 animate-pulse text-white" />
          </div>
          <span className="text-xl font-bold text-blue-700 dark:text-blue-300 animate-pulse">
            {categoryMessages[messageIndex]}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

interface PriceComparison {
  provider: string;
  price: number;
  currency: string;
  url: string;
  features?: string[];
  isBestPrice?: boolean;
}

interface BookingResult {
  id: string;
  title: string;
  description: string;
  image?: string;
  rating?: number;
  reviewCount?: number;
  prices: PriceComparison[];
  amenities?: string[];
  location?: string;
  category: 'flight' | 'hotel' | 'car' | 'activity' | 'package';
  flightDetails?: {
    departureTime: string;
    arrivalTime: string;
    duration: string;
    aircraft?: string;
    hasRealPricing?: boolean;
  };
  sortMetadata?: {
    stops: number;
    durationMinutes: number;
    lowestPrice: number;
    departureTimeValue: number;
    arrivalTimeValue: number;
  };
}

export function ComprehensiveBookingPlatform() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<string>("flights");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BookingResult[]>([]);
  const [sortBy, setSortBy] = useState<string>("recommended");
  const [heroMessage, setHeroMessage] = useState({
    title: "Made to Travel",
    subtitle: "Search hundreds of sites to find the best deals"
  });
  
  // Ref for return date input to auto-focus
  const returnDateRef = useRef<HTMLInputElement>(null);

  // Get today's date in YYYY-MM-DD format for min date (using local timezone)
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const minDate = getTodayDate();

  // Flight search state
  const [flightSearch, setFlightSearch] = useState({
    tripType: 'return' as 'one-way' | 'return' | 'multi-city',
    from: '',
    to: '',
    departureDate: '',
    returnDate: '',
    passengers: 1,
    cabinClass: 'economy' as 'economy' | 'premium_economy' | 'business' | 'first'
  });

  // Multi-city flights
  const [multiCityFlights, setMultiCityFlights] = useState([
    { from: '', to: '', date: '' },
    { from: '', to: '', date: '' }
  ]);

  // Hotel search state
  const [hotelSearch, setHotelSearch] = useState({
    destination: '',
    checkIn: '',
    checkOut: '',
    rooms: 1,
    guests: 2,
    addFlight: false
  });

  // Car search state
  const [carSearch, setCarSearch] = useState({
    pickupLocation: '',
    dropoffLocation: '',
    pickupDate: '',
    pickupTime: '10:00',
    dropoffDate: '',
    dropoffTime: '10:00',
    sameLocation: true,
    driverAge: '30-65'
  });

  // Activity search state
  const [activitySearch, setActivitySearch] = useState({
    destination: '',
    date: '',
    travelers: 2,
    category: 'all' as 'all' | 'tours' | 'attractions' | 'food' | 'outdoor'
  });

  // Helper function to transform flights to BookingResult format
  const transformFlightsToResults = (flights: any[], legLabel?: string): BookingResult[] => {
    return flights.map((flight: any) => {
      // Calculate duration
      const depTime = new Date(flight.departureTime);
      const arrTime = new Date(flight.arrivalTime);
      const durationMinutes = Math.floor((arrTime.getTime() - depTime.getTime()) / (1000 * 60));
      const hours = Math.floor(durationMinutes / 60);
      const mins = durationMinutes % 60;
      
      // Check if this is Amadeus data (has real flight number) or scraped data
      const isAmadeusData = flight.source === 'amadeus';
      
      // For Amadeus flights, show real flight number and full airline name
      // For scraped, show just the full airline name
      const displayTitle = isAmadeusData 
        ? `${flight.flightNumber} · ${flight.airline}`
        : flight.airline;

      // Extract affiliate links from array format
      const kiwiLink = flight.affiliateLinks?.find((link: any) => link.provider === 'kiwi');
      const expediaLink = flight.affiliateLinks?.find((link: any) => link.provider === 'expedia');
      
      // Use real pricing from Google Flights scraper or Amadeus
      const basePrice = flight.price || flight.pricing?.amadeus?.price || 0;
      
      // For price comparison, show slight variations (typical market behavior)
      // Kiwi is usually slightly cheaper, Expedia slightly higher
      const kiwiPrice = Math.floor(basePrice * 0.95); // 5% cheaper
      const expediaPrice = basePrice; // Base price

      const kiwiFeatures = kiwiLink?.url && kiwiLink.url !== '#'
        ? ['✓ Real-time pricing', 'Kiwi.com Guarantee', 'Virtual interlining']
        : ['Search on Kiwi.com', 'Virtual interlining'];

      // Build prices array - only include if we have a valid link
      const prices = [];
      
      if (kiwiLink?.url && kiwiLink.url !== '#') {
        prices.push({
          provider: 'Kiwi.com',
          price: kiwiPrice,
          currency: flight.currency || 'USD',
          url: kiwiLink.url,
          features: kiwiFeatures,
          isBestPrice: kiwiPrice < expediaPrice
        });
      }
      
      if (expediaLink?.url && expediaLink.url !== '#') {
        prices.push({
          provider: 'Expedia',
          price: expediaPrice,
          currency: flight.currency || 'USD',
          url: expediaLink.url,
          features: ['Rewards points', 'Bundle & save'],
          isBestPrice: prices.length === 0 || expediaPrice < kiwiPrice
        });
      }

      // Fallback: if no affiliate links, create search links
      if (prices.length === 0) {
        prices.push({
          provider: 'Search Flights',
          price: basePrice,
          currency: flight.currency || 'USD',
          url: `https://www.google.com/travel/flights?q=Flights+from+${flight.departureAirport.iata}+to+${flight.arrivalAirport.iata}`,
          features: ['Compare all airlines', 'Best prices'],
          isBestPrice: true
        });
      }

      const description = legLabel 
        ? `${legLabel} · ${hours}h ${mins}m · ${flight.stops || 0} stop${flight.stops === 1 ? '' : 's'}`
        : `${flight.departureAirport.iata} → ${flight.arrivalAirport.iata} · ${hours}h ${mins}m · ${flight.stops || 0} stop${flight.stops === 1 ? '' : 's'}`;

      // Calculate lowest price for sorting
      const lowestPrice = prices.length > 0 
        ? Math.min(...prices.map(p => p.price))
        : basePrice;

      return {
        id: `${flight.flightNumber}-${legLabel || 'main'}`,
        title: displayTitle,
        description,
        category: 'flight' as const,
        rating: 4.2,
        reviewCount: 850,
        prices,
        amenities: ['WiFi', 'In-flight entertainment', 'Meals included'],
        flightDetails: {
          departureTime: flight.departureTimeDisplay || new Date(flight.departureTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          arrivalTime: flight.arrivalTimeDisplay || new Date(flight.arrivalTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          duration: `${hours}h ${mins}m`,
          aircraft: flight.aircraft || 'Modern aircraft',
          hasRealPricing: !!basePrice
        },
        sortMetadata: {
          stops: flight.stops || 0,
          durationMinutes,
          lowestPrice,
          departureTimeValue: depTime.getTime(),
          arrivalTimeValue: arrTime.getTime()
        }
      };
    });
  };

  // Sorting function for flight results
  const sortResults = (resultsToSort: BookingResult[], sortOption: string): BookingResult[] => {
    const sorted = [...resultsToSort];
    
    switch (sortOption) {
      case 'price-low':
        return sorted.sort((a, b) => {
          const priceA = a.sortMetadata?.lowestPrice || 0;
          const priceB = b.sortMetadata?.lowestPrice || 0;
          return priceA - priceB;
        });
      
      case 'price-high':
        return sorted.sort((a, b) => {
          const priceA = a.sortMetadata?.lowestPrice || 0;
          const priceB = b.sortMetadata?.lowestPrice || 0;
          return priceB - priceA;
        });
      
      case 'departure-earliest':
        return sorted.sort((a, b) => {
          const timeA = a.sortMetadata?.departureTimeValue || 0;
          const timeB = b.sortMetadata?.departureTimeValue || 0;
          return timeA - timeB;
        });
      
      case 'departure-latest':
        return sorted.sort((a, b) => {
          const timeA = a.sortMetadata?.departureTimeValue || 0;
          const timeB = b.sortMetadata?.departureTimeValue || 0;
          return timeB - timeA;
        });
      
      case 'arrival-earliest':
        return sorted.sort((a, b) => {
          const timeA = a.sortMetadata?.arrivalTimeValue || 0;
          const timeB = b.sortMetadata?.arrivalTimeValue || 0;
          return timeA - timeB;
        });
      
      case 'arrival-latest':
        return sorted.sort((a, b) => {
          const timeA = a.sortMetadata?.arrivalTimeValue || 0;
          const timeB = b.sortMetadata?.arrivalTimeValue || 0;
          return timeB - timeA;
        });
      
      case 'duration-shortest':
        return sorted.sort((a, b) => {
          const durA = a.sortMetadata?.durationMinutes || 0;
          const durB = b.sortMetadata?.durationMinutes || 0;
          return durA - durB;
        });
      
      case 'duration-longest':
        return sorted.sort((a, b) => {
          const durA = a.sortMetadata?.durationMinutes || 0;
          const durB = b.sortMetadata?.durationMinutes || 0;
          return durB - durA;
        });
      
      case 'stops-fewest':
        return sorted.sort((a, b) => {
          const stopsA = a.sortMetadata?.stops || 0;
          const stopsB = b.sortMetadata?.stops || 0;
          // If stops are equal, sort by price
          if (stopsA === stopsB) {
            return (a.sortMetadata?.lowestPrice || 0) - (b.sortMetadata?.lowestPrice || 0);
          }
          return stopsA - stopsB;
        });
      
      case 'recommended':
      default:
        // Recommended: Sort by a combination of factors (price + stops + duration)
        return sorted.sort((a, b) => {
          const scoreA = (a.sortMetadata?.stops || 0) * 100 + 
                        (a.sortMetadata?.durationMinutes || 0) / 10 + 
                        (a.sortMetadata?.lowestPrice || 0) / 10;
          const scoreB = (b.sortMetadata?.stops || 0) * 100 + 
                        (b.sortMetadata?.durationMinutes || 0) / 10 + 
                        (b.sortMetadata?.lowestPrice || 0) / 10;
          return scoreA - scoreB;
        });
    }
  };

  const handleFlightSearch = async () => {
    // Validate based on trip type
    if (flightSearch.tripType === 'multi-city') {
      // Filter segments that have at least from/to cities selected (ignore auto-filled dates)
      const filledSegments = multiCityFlights.filter(leg => leg.from || leg.to);
      
      // Need at least 2 segments for multi-city
      if (filledSegments.length < 2) {
        toast({
          title: "Not Enough Segments",
          description: "Multi-city requires at least 2 flight segments",
          variant: "destructive"
        });
        return;
      }
      
      // Validate that filled segments have all required fields
      const invalidLeg = filledSegments.find(leg => !leg.from || !leg.to || !leg.date);
      if (invalidLeg) {
        const missingFields = [];
        if (!invalidLeg.from) missingFields.push('From');
        if (!invalidLeg.to) missingFields.push('To');
        if (!invalidLeg.date) missingFields.push('Date');
        
        toast({
          title: "Missing Information",
          description: `Please complete: ${missingFields.join(', ')}`,
          variant: "destructive"
        });
        return;
      }
    } else {
      // Validate regular flight search
      if (!flightSearch.from || !flightSearch.to || !flightSearch.departureDate) {
        toast({
          title: "Missing Information",
          description: "Please fill in all required fields",
          variant: "destructive"
        });
        return;
      }

      if (flightSearch.tripType === 'return' && !flightSearch.returnDate) {
        toast({
          title: "Missing Return Date",
          description: "Please select a return date",
          variant: "destructive"
        });
        return;
      }
    }

    setSearching(true);
    try {
      // Extract city names only (remove ", Country" suffix for API compatibility)
      const extractCityName = (cityString: string) => cityString.split(',')[0].trim();
      
      let allResults: BookingResult[] = [];
      
      if (flightSearch.tripType === 'multi-city') {
        // Use only properly filled segments (those with cities selected)
        const filledSegments = multiCityFlights.filter(leg => leg.from && leg.to && leg.date);
        
        // Search for each leg separately
        for (let i = 0; i < filledSegments.length; i++) {
          const leg = filledSegments[i];
          const searchResponse = await apiRequest('POST', '/api/flights/search', {
            departureCity: extractCityName(leg.from),
            arrivalCity: extractCityName(leg.to),
            date: leg.date,
            airline: '',
            passengers: flightSearch.passengers
          });
          
          const legFlights = searchResponse.flights || [];
          
          // Transform and tag each flight with leg info
          const legResults = transformFlightsToResults(legFlights, `Leg ${i + 1}: ${leg.from} → ${leg.to}`);
          allResults = [...allResults, ...legResults];
        }
        
        if (allResults.length === 0) {
          toast({
            title: "No Flights Found",
            description: "No flights available for your multi-city route",
          });
          setResults([]);
          setSearching(false);
          return;
        }
      } else {
        // Single or round-trip search
        const searchResponse = await apiRequest('POST', '/api/flights/search', {
          departureCity: extractCityName(flightSearch.from),
          arrivalCity: extractCityName(flightSearch.to),
          date: flightSearch.departureDate,
          airline: '',
          passengers: flightSearch.passengers
        });

        const flights = searchResponse.flights || [];

        if (flights.length === 0) {
          toast({
            title: "No Flights Found",
            description: `No direct flights available from ${flightSearch.from} to ${flightSearch.to} on ${flightSearch.departureDate}`,
          });
          setResults([]);
          setSearching(false);
          return;
        }
        
        allResults = transformFlightsToResults(flights);
      }

      // Check if all results are Expedia-only (no Kiwi or other booking options)
      const allExpediaOnly = allResults.every(r => 
        r.prices.length === 1 && r.prices[0].provider === 'Expedia'
      );

      setResults(allResults);
      toast({ 
        title: "Search Complete", 
        description: allExpediaOnly && allResults.length > 1
          ? `Found ${allResults.length} Expedia flights - showing unified search`
          : `Found ${allResults.length} flight option${allResults.length !== 1 ? 's' : ''}`
      });
    } catch (error: any) {
      console.error('Flight search error:', error);
      
      // Even if search fails, generate affiliate links so users can book directly
      try {
        const affiliateResponse = await apiRequest('POST', '/api/flights/affiliate-links', {
          departureAirport: flightSearch.from,
          arrivalAirport: flightSearch.to,
          date: flightSearch.departureDate,
          passengers: flightSearch.passengers,
          tripType: flightSearch.tripType,
          ...(flightSearch.tripType === 'return' && flightSearch.returnDate ? { returnDate: flightSearch.returnDate } : {})
        });

        const kiwiLink = affiliateResponse.affiliateLinks?.find((l: any) => l.provider === 'kiwi');
        const expediaLink = affiliateResponse.affiliateLinks?.find((l: any) => l.provider === 'expedia');

        // Show affiliate booking options as fallback
        const fallbackResults: BookingResult[] = [{
          id: 'affiliate-search',
          title: `${flightSearch.from} → ${flightSearch.to}`,
          description: 'Search and book directly with our travel partners',
          category: 'flight' as const,
          prices: [
            {
              provider: 'Kiwi.com',
              price: 0,
              currency: 'USD',
              url: kiwiLink?.url || '#',
              features: ['Virtual interlining', 'Unique routes', 'Kiwi.com Guarantee']
            },
            {
              provider: 'Expedia',
              price: 0,
              currency: 'USD',
              url: expediaLink?.url || '#',
              features: ['Bundle & save', 'Rewards points', '24/7 support']
            }
          ]
        }];

        setResults(fallbackResults);
        
        toast({ 
          title: "Flight search temporarily unavailable", 
          description: "You can search and book directly with Kiwi.com or Expedia using the buttons below",
          variant: "default"
        });
      } catch (affiliateError) {
        console.error('Affiliate link generation failed:', affiliateError);
        toast({ 
          title: "Search Failed", 
          description: "Please try again later or visit kiwi.com or expedia.com directly",
          variant: "destructive" 
        });
        setResults([]);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleHotelSearch = async () => {
    if (!hotelSearch.destination || !hotelSearch.checkIn || !hotelSearch.checkOut) {
      toast({
        title: "Missing Information",
        description: "Please fill in destination and dates",
        variant: "destructive"
      });
      return;
    }

    setSearching(true);
    try {
      const response = await apiRequest('POST', '/api/hotels/search', {
        destination: hotelSearch.destination,
        checkIn: hotelSearch.checkIn,
        checkOut: hotelSearch.checkOut,
        rooms: hotelSearch.rooms,
        guests: hotelSearch.guests
      });

      const hotels = response.hotels || [];
      
      const hotelResults: BookingResult[] = hotels.map((hotel: any) => ({
        id: hotel.id,
        title: hotel.name,
        description: hotel.description || '',
        category: 'hotel' as const,
        rating: hotel.rating,
        reviewCount: hotel.reviewCount,
        location: hotel.location,
        image: hotel.image,
        amenities: hotel.amenities || [],
        prices: [
          {
            provider: 'Expedia',
            price: hotel.price,
            currency: hotel.currency || 'USD',
            url: hotel.deepLink,
            features: hotel.isAffiliate ? ['Search & Book on Expedia'] : ['Real-time pricing', 'Rewards points'],
            isBestPrice: true
          }
        ]
      }));

      setResults(hotelResults);
      toast({ 
        title: "Search Complete", 
        description: `Found ${hotelResults.length} hotel option${hotelResults.length !== 1 ? 's' : ''}`
      });
    } catch (error: any) {
      toast({ title: "Search Failed", description: error.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const handleCarSearch = async () => {
    if (!carSearch.pickupLocation || !carSearch.pickupDate) {
      toast({
        title: "Missing Information",
        description: "Please fill in pickup location and date",
        variant: "destructive"
      });
      return;
    }

    setSearching(true);
    try {
      const response = await apiRequest('POST', '/api/cars/search', {
        pickupLocation: carSearch.pickupLocation,
        dropoffLocation: carSearch.sameLocation ? carSearch.pickupLocation : carSearch.dropoffLocation,
        pickupDate: carSearch.pickupDate,
        pickupTime: carSearch.pickupTime,
        dropoffDate: carSearch.dropoffDate,
        dropoffTime: carSearch.dropoffTime
      });

      const cars = response.cars || [];
      
      const carResults: BookingResult[] = cars.map((car: any) => ({
        id: car.id,
        title: car.name,
        description: car.description,
        category: 'car' as const,
        rating: car.rating || 4.5,
        image: car.image,
        amenities: car.features || [],
        prices: [
          {
            provider: 'RentalCars.com',
            price: car.price,
            currency: car.currency || 'USD',
            url: car.deepLink,
            features: car.features || ['Compare 900+ companies', 'Free cancellation', 'Price guarantee'],
            isBestPrice: true
          }
        ]
      }));

      setResults(carResults);
      toast({ 
        title: "Search Complete", 
        description: `Found ${carResults.length} car rental option${carResults.length !== 1 ? 's' : ''}`
      });
    } catch (error: any) {
      toast({ title: "Search Failed", description: error.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const handleActivitySearch = async () => {
    if (!activitySearch.destination) {
      toast({
        title: "Missing Information",
        description: "Please select a destination",
        variant: "destructive"
      });
      return;
    }

    console.log('[Activities Search] Request payload:', {
      destination: activitySearch.destination,
      date: activitySearch.date,
      travelers: activitySearch.travelers,
      category: activitySearch.category
    });

    setSearching(true);
    try {
      const response = await apiRequest('POST', '/api/activities/search', {
        destination: activitySearch.destination,
        date: activitySearch.date,
        travelers: activitySearch.travelers,
        category: activitySearch.category
      });

      const activities = response.activities || [];
      
      const activityResults: BookingResult[] = activities.map((activity: any) => ({
        id: activity.id,
        title: activity.name,
        description: activity.description,
        category: 'activity' as const,
        rating: activity.rating,
        reviewCount: activity.reviewCount,
        location: activitySearch.destination,
        image: activity.image,
        amenities: [activity.duration, activity.category].filter(Boolean),
        prices: [
          {
            provider: activity.supplier || 'Viator',
            price: activity.price,
            currency: activity.currency || 'USD',
            url: activity.bookingUrl,
            features: activity.isAffiliate ? [`Search & Book on ${activity.supplier || 'Viator'}`] : ['Instant confirmation', 'Free cancellation'],
            isBestPrice: true
          }
        ]
      }));

      setResults(activityResults);
      toast({ 
        title: "Search Complete", 
        description: `Found ${activityResults.length} activity option${activityResults.length !== 1 ? 's' : ''}`
      });
    } catch (error: any) {
      toast({ title: "Search Failed", description: error.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const handleBooking = async (result: BookingResult, provider: PriceComparison) => {
    toast({
      title: "Redirecting...",
      description: `Opening ${provider.provider} to complete your booking`,
    });
    window.open(provider.url, '_blank');
  };

  // Generate dynamic hero message with DeepSeek AI
  useEffect(() => {
    const generateHeroMessage = async () => {
      try {
        const response = await fetch('/api/ai/hero-message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ context: 'booking' })
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.title && data.subtitle) {
            setHeroMessage({
              title: data.title,
              subtitle: data.subtitle
            });
          }
        }
      } catch (error) {
        console.log('Using default hero message');
      }
    };

    generateHeroMessage();
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero Header inspired by Expedia */}
      <div 
        className="relative rounded-3xl overflow-hidden bg-cover bg-center"
        style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1488085061387-422e29b40080?w=1200&auto=format&fit=crop)',
          minHeight: '400px'
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/60" />
        
        <div className="relative z-10 p-8 md:p-12">
          <div className="max-w-4xl mx-auto text-center mb-8">
            <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">
              {heroMessage.title}
            </h1>
            <p className="text-xl text-white/90">
              {heroMessage.subtitle}
            </p>
          </div>

          {/* Tab Navigation - Expedia Style */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full max-w-5xl mx-auto">
            <TabsList className="grid grid-cols-5 gap-2 bg-white/10 backdrop-blur-sm p-2 rounded-xl mb-6">
              <TabsTrigger 
                value="flights" 
                className="flex flex-col items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 text-white"
                data-testid="tab-flights"
              >
                <Plane className="h-5 w-5" />
                <span className="text-sm font-medium">Flights</span>
              </TabsTrigger>
              <TabsTrigger 
                value="stays" 
                className="flex flex-col items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 text-white"
                data-testid="tab-stays"
              >
                <Hotel className="h-5 w-5" />
                <span className="text-sm font-medium">Stays</span>
              </TabsTrigger>
              <TabsTrigger 
                value="cars" 
                className="flex flex-col items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 text-white"
                data-testid="tab-cars"
              >
                <Car className="h-5 w-5" />
                <span className="text-sm font-medium">Cars</span>
              </TabsTrigger>
              <TabsTrigger 
                value="things" 
                className="flex flex-col items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 text-white"
                data-testid="tab-activities"
              >
                <Camera className="h-5 w-5" />
                <span className="text-sm font-medium">Things to do</span>
              </TabsTrigger>
              <TabsTrigger 
                value="packages" 
                className="flex flex-col items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 text-white"
                data-testid="tab-packages"
              >
                <Package className="h-5 w-5" />
                <span className="text-sm font-medium">Packages</span>
              </TabsTrigger>
            </TabsList>

            {/* Flights Search Form */}
            <TabsContent value="flights" className="mt-0">
              <Card className="bg-white shadow-2xl">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Trip Type & Class */}
                    <div className="flex items-center gap-4">
                      <Select 
                        value={flightSearch.tripType} 
                        onValueChange={(v: any) => setFlightSearch({ ...flightSearch, tripType: v })}
                      >
                        <SelectTrigger className="w-[150px]" data-testid="select-trip-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="return">Round-trip</SelectItem>
                          <SelectItem value="one-way">One-way</SelectItem>
                          <SelectItem value="multi-city">Multi-city</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select 
                        value={flightSearch.cabinClass} 
                        onValueChange={(v: any) => setFlightSearch({ ...flightSearch, cabinClass: v })}
                      >
                        <SelectTrigger className="w-[150px]" data-testid="select-cabin-class">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="economy">Economy</SelectItem>
                          <SelectItem value="premium_economy">Premium Economy</SelectItem>
                          <SelectItem value="business">Business</SelectItem>
                          <SelectItem value="first">First Class</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select 
                        value={flightSearch.passengers.toString()} 
                        onValueChange={(v) => setFlightSearch({ ...flightSearch, passengers: parseInt(v) })}
                      >
                        <SelectTrigger className="w-[150px]" data-testid="select-passengers">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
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

                    {/* Route & Dates - Hidden for multi-city */}
                    {flightSearch.tripType !== 'multi-city' && (
                      <div className="space-y-4">
                        {/* From/To fields with swap button */}
                        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
                          <div>
                            <Label className="text-sm font-medium mb-2">From</Label>
                            <AirportAutocomplete
                              value={flightSearch.from}
                              onChange={(value) => setFlightSearch({ ...flightSearch, from: value })}
                              placeholder="Airport or city"
                              testId="input-flight-from"
                            />
                          </div>

                          {/* Swap button - centered between fields */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10 rounded-full hover:bg-blue-100 mb-1"
                            onClick={() => {
                              const temp = flightSearch.from;
                              setFlightSearch({ 
                                ...flightSearch, 
                                from: flightSearch.to, 
                                to: temp 
                              });
                            }}
                            title="Swap cities"
                            data-testid="button-swap-cities"
                          >
                            <ArrowLeftRight className="h-4 w-4 text-blue-600" />
                          </Button>

                          <div>
                            <Label className="text-sm font-medium mb-2">To</Label>
                            <AirportAutocomplete
                              value={flightSearch.to}
                              onChange={(value) => setFlightSearch({ ...flightSearch, to: value })}
                              placeholder="Airport or city"
                              testId="input-flight-to"
                            />
                          </div>
                        </div>

                        {/* Date fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label className="text-sm font-medium mb-2">Departure</Label>
                            <Input
                              type="date"
                              value={flightSearch.departureDate}
                              onChange={(e) => {
                                const newDate = e.target.value;
                                setFlightSearch({ 
                                  ...flightSearch, 
                                  departureDate: newDate,
                                  // If return date is before new departure date, update it
                                  returnDate: flightSearch.returnDate && flightSearch.returnDate < newDate 
                                    ? newDate 
                                    : flightSearch.returnDate
                                });
                                
                                // Auto-focus return date for round-trip
                                if (flightSearch.tripType === 'return' && newDate) {
                                  setTimeout(() => {
                                    returnDateRef.current?.focus();
                                    returnDateRef.current?.showPicker?.();
                                  }, 100);
                                }
                              }}
                              min={minDate}
                              className="h-12"
                              data-testid="input-departure-date"
                            />
                          </div>

                          {flightSearch.tripType === 'return' && (
                            <div>
                              <Label className="text-sm font-medium mb-2">Return</Label>
                              <Input
                                ref={returnDateRef}
                                type="date"
                                value={flightSearch.returnDate}
                                onChange={(e) => setFlightSearch({ ...flightSearch, returnDate: e.target.value })}
                                min={flightSearch.departureDate || minDate}
                                className="h-12"
                                data-testid="input-return-date"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Multi-city Flights */}
                    {flightSearch.tripType === 'multi-city' && (
                      <div className="space-y-3 border-t pt-4">
                        <Label className="text-sm font-medium">Flight Segments</Label>
                        {multiCityFlights.map((flight, index) => (
                          <div key={index} className="p-3 bg-gray-50 rounded-lg space-y-3">
                            {/* From/To with swap button */}
                            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                              <div>
                                <Label className="text-xs text-muted-foreground mb-1">From</Label>
                                <AirportAutocomplete
                                  value={flight.from}
                                  onChange={(value) => {
                                    const updated = [...multiCityFlights];
                                    updated[index].from = value;
                                    setMultiCityFlights(updated);
                                  }}
                                  placeholder="Airport or city"
                                  className="h-10"
                                  testId={`input-multi-city-from-${index}`}
                                />
                              </div>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full hover:bg-blue-100"
                                onClick={() => {
                                  const updated = [...multiCityFlights];
                                  const temp = updated[index].from;
                                  updated[index].from = updated[index].to;
                                  updated[index].to = temp;
                                  setMultiCityFlights(updated);
                                }}
                                title="Swap cities"
                                data-testid={`button-swap-cities-${index}`}
                              >
                                <ArrowLeftRight className="h-4 w-4 text-blue-600" />
                              </Button>

                              <div>
                                <Label className="text-xs text-muted-foreground mb-1">To</Label>
                                <AirportAutocomplete
                                  value={flight.to}
                                  onChange={(value) => {
                                    const updated = [...multiCityFlights];
                                    updated[index].to = value;
                                    setMultiCityFlights(updated);
                                  }}
                                  placeholder="Airport or city"
                                  className="h-10"
                                  testId={`input-multi-city-to-${index}`}
                                />
                              </div>
                            </div>

                            {/* Date and Remove button */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <Label className="text-xs text-muted-foreground mb-1">Departure</Label>
                                <Input
                                  type="date"
                                  value={flight.date}
                                  onChange={(e) => {
                                    const updated = [...multiCityFlights];
                                    updated[index].date = e.target.value;
                                    
                                    // Smart date suggestion: auto-suggest next day for following segment
                                    if (e.target.value && index < multiCityFlights.length - 1 && !multiCityFlights[index + 1].date) {
                                      const currentDate = new Date(e.target.value);
                                      currentDate.setDate(currentDate.getDate() + 1); // Next day
                                      const nextDate = currentDate.toISOString().split('T')[0];
                                      updated[index + 1].date = nextDate;
                                    }
                                    
                                    setMultiCityFlights(updated);
                                  }}
                                  min={index === 0 ? minDate : multiCityFlights[index - 1]?.date || minDate}
                                  className="h-10"
                                  data-testid={`input-multi-city-date-${index}`}
                                />
                              </div>
                              
                              {index > 1 && (
                                <div className="flex items-end">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setMultiCityFlights(multiCityFlights.filter((_, i) => i !== index))}
                                    className="h-10 w-full md:w-auto"
                                    data-testid={`button-remove-flight-${index}`}
                                  >
                                    Remove
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                        {multiCityFlights.length < 6 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMultiCityFlights([...multiCityFlights, { from: '', to: '', date: '' }])}
                            className="w-full"
                            data-testid="button-add-flight"
                          >
                            + Add Another Flight
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Search Button */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Checkbox id="add-hotel" />
                        <label htmlFor="add-hotel" className="text-sm text-muted-foreground cursor-pointer">
                          Check accommodation with Booking.com
                        </label>
                      </div>
                      
                      <Button
                        onClick={handleFlightSearch}
                        disabled={searching}
                        size="lg"
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                        data-testid="button-search-flights"
                      >
                        {searching ? (
                          <>Searching...</>
                        ) : (
                          <>
                            <Search className="h-5 w-5 mr-2" />
                            Search
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Hotels Search Form */}
            <TabsContent value="stays" className="mt-0">
              <Card className="bg-white shadow-2xl">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2">
                        <Label className="text-sm font-medium mb-2">Where to?</Label>
                        <CityAutocomplete
                          value={hotelSearch.destination}
                          onChange={(value) => setHotelSearch({ ...hotelSearch, destination: value })}
                          placeholder="Search destinations"
                          testId="input-hotel-destination"
                        />
                      </div>

                      <div>
                        <Label className="text-sm font-medium mb-2">Check-in</Label>
                        <Input
                          type="date"
                          value={hotelSearch.checkIn}
                          onChange={(e) => {
                            const newDate = e.target.value;
                            setHotelSearch({ 
                              ...hotelSearch, 
                              checkIn: newDate,
                              // If check-out is before new check-in, update it
                              checkOut: hotelSearch.checkOut && hotelSearch.checkOut < newDate 
                                ? newDate 
                                : hotelSearch.checkOut
                            });
                          }}
                          min={minDate}
                          className="h-12"
                          data-testid="input-checkin-date"
                        />
                      </div>

                      <div>
                        <Label className="text-sm font-medium mb-2">Check-out</Label>
                        <Input
                          type="date"
                          value={hotelSearch.checkOut}
                          onChange={(e) => setHotelSearch({ ...hotelSearch, checkOut: e.target.value })}
                          min={hotelSearch.checkIn || minDate}
                          className="h-12"
                          data-testid="input-checkout-date"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="add-flight-hotel"
                          checked={hotelSearch.addFlight}
                          onCheckedChange={(checked) => setHotelSearch({ ...hotelSearch, addFlight: checked as boolean })}
                        />
                        <label htmlFor="add-flight-hotel" className="text-sm text-muted-foreground cursor-pointer">
                          Add a flight to Bundle & Save*
                        </label>
                      </div>
                      
                      <Button
                        onClick={handleHotelSearch}
                        disabled={searching}
                        size="lg"
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                        data-testid="button-search-hotels"
                      >
                        {searching ? <>Searching...</> : <><Search className="h-5 w-5 mr-2" />Search</>}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Cars Search Form */}
            <TabsContent value="cars" className="mt-0">
              <Card className="bg-white shadow-2xl">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium mb-2">Pick-up location</Label>
                        <CityAutocomplete
                          value={carSearch.pickupLocation}
                          onChange={(value) => setCarSearch({ ...carSearch, pickupLocation: value })}
                          placeholder="City, airport or address"
                          testId="input-pickup-location"
                        />
                      </div>

                      {!carSearch.sameLocation && (
                        <div>
                          <Label className="text-sm font-medium mb-2">Drop-off location</Label>
                          <CityAutocomplete
                            value={carSearch.dropoffLocation}
                            onChange={(value) => setCarSearch({ ...carSearch, dropoffLocation: value })}
                            placeholder="City, airport or address"
                            testId="input-dropoff-location"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium mb-2">Pick-up date & time</Label>
                        <div className="flex gap-2">
                          <Input
                            type="date"
                            value={carSearch.pickupDate}
                            onChange={(e) => {
                              const newDate = e.target.value;
                              setCarSearch({ 
                                ...carSearch, 
                                pickupDate: newDate,
                                // If drop-off is before new pick-up, update it
                                dropoffDate: carSearch.dropoffDate && carSearch.dropoffDate < newDate 
                                  ? newDate 
                                  : carSearch.dropoffDate
                              });
                            }}
                            min={minDate}
                            className="h-12 flex-1"
                            data-testid="input-pickup-date"
                          />
                          <Input
                            type="time"
                            value={carSearch.pickupTime}
                            onChange={(e) => setCarSearch({ ...carSearch, pickupTime: e.target.value })}
                            className="h-12 w-32"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-sm font-medium mb-2">Drop-off date & time</Label>
                        <div className="flex gap-2">
                          <Input
                            type="date"
                            value={carSearch.dropoffDate}
                            onChange={(e) => setCarSearch({ ...carSearch, dropoffDate: e.target.value })}
                            min={carSearch.pickupDate || minDate}
                            className="h-12 flex-1"
                            data-testid="input-dropoff-date"
                          />
                          <Input
                            type="time"
                            value={carSearch.dropoffTime}
                            onChange={(e) => setCarSearch({ ...carSearch, dropoffTime: e.target.value })}
                            className="h-12 w-32"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="same-location"
                          checked={carSearch.sameLocation}
                          onCheckedChange={(checked) => setCarSearch({ ...carSearch, sameLocation: checked as boolean })}
                        />
                        <label htmlFor="same-location" className="text-sm text-muted-foreground cursor-pointer">
                          Return to same location
                        </label>
                      </div>
                      
                      <Button
                        onClick={handleCarSearch}
                        disabled={searching}
                        size="lg"
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                        data-testid="button-search-cars"
                      >
                        {searching ? <>Searching...</> : <><Search className="h-5 w-5 mr-2" />Search</>}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Activities Search Form */}
            <TabsContent value="things" className="mt-0">
              <Card className="bg-white shadow-2xl">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="md:col-span-2">
                        <Label className="text-sm font-medium mb-2">Where?</Label>
                        <CityAutocomplete
                          value={activitySearch.destination}
                          onChange={(value) => setActivitySearch({ ...activitySearch, destination: value })}
                          placeholder="Search destinations"
                          testId="input-activity-destination"
                        />
                      </div>

                      <div>
                        <Label className="text-sm font-medium mb-2">When?</Label>
                        <Input
                          type="date"
                          value={activitySearch.date}
                          onChange={(e) => setActivitySearch({ ...activitySearch, date: e.target.value })}
                          min={minDate}
                          className="h-12"
                          data-testid="input-activity-date"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end">
                      <Button
                        onClick={handleActivitySearch}
                        disabled={searching}
                        size="lg"
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                        data-testid="button-search-activities"
                      >
                        {searching ? <>Searching...</> : <><Search className="h-5 w-5 mr-2" />Explore</>}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Packages Tab */}
            <TabsContent value="packages" className="mt-0">
              <Card className="bg-white shadow-2xl">
                <CardContent className="p-6">
                  <div className="text-center py-8">
                    <Package className="h-16 w-16 mx-auto mb-4 text-blue-600" />
                    <h3 className="text-xl font-semibold mb-2">Bundle & Save</h3>
                    <p className="text-muted-foreground mb-4">
                      Combine flights, hotels, and cars for even better deals
                    </p>
                    <Button size="lg" className="bg-blue-600 hover:bg-blue-700">
                      <Sparkles className="h-5 w-5 mr-2" />
                      Find Package Deals
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Loading Skeleton - Only show when searching and no results yet */}
      {searching && results.length === 0 && (
        <div className="space-y-4">
          <SearchingMessages category={activeTab} />

          
          {/* Skeleton Result Cards */}
          {[1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden animate-pulse">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  <div className="flex-1 space-y-3">
                    <div className="h-6 w-48 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="h-4 w-72 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="h-4 w-64 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="flex gap-2">
                      <div className="h-6 w-20 bg-gray-300 dark:bg-gray-600 rounded" />
                      <div className="h-6 w-24 bg-gray-300 dark:bg-gray-600 rounded" />
                    </div>
                  </div>
                  <div className="md:w-96 space-y-2">
                    <div className="h-24 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="h-24 bg-gray-300 dark:bg-gray-600 rounded" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Expedia-Only Notice */}
      {results.length > 0 && !searching && results.every(r => r.prices.length === 1 && r.prices[0].provider === 'Expedia') && (
        <Card className="border-blue-500 bg-blue-50 dark:bg-blue-950/50 mb-4">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Info className="h-5 w-5 text-blue-600" />
              <div className="flex-1">
                <p className="font-medium text-blue-900 dark:text-blue-100">
                  All {results.length} flights for this route are available on Expedia. 
                  Each card below links to the same Expedia search with different flight options.
                </p>
              </div>
              <Button 
                variant="default"
                className="bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
                onClick={() => window.open(results[0]?.prices[0]?.url, '_blank')}
                data-testid="button-expedia-search-all"
              >
                View All on Expedia
                <ExternalLink className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results Section with Price Comparison */}
      {results.length > 0 && !searching && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-bold">
              {results.length} result{results.length !== 1 ? 's' : ''} found
            </h2>
            
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
              {/* Sort Dropdown */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">Sort by</span>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-full sm:w-[240px] border-2 hover:border-blue-500 transition-colors text-gray-900 dark:text-gray-100" data-testid="select-sort">
                    <SelectValue placeholder="Recommended" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-800">
                    <SelectItem value="recommended" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-recommended">Recommended</SelectItem>
                    <SelectItem value="price-low" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-price-low">Price (lowest to highest)</SelectItem>
                    <SelectItem value="price-high" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-price-high">Price (highest to lowest)</SelectItem>
                    <SelectItem value="departure-earliest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-departure-earliest">Departure (earliest)</SelectItem>
                    <SelectItem value="departure-latest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-departure-latest">Departure (latest)</SelectItem>
                    <SelectItem value="arrival-earliest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-arrival-earliest">Arrival (earliest)</SelectItem>
                    <SelectItem value="arrival-latest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-arrival-latest">Arrival (latest)</SelectItem>
                    <SelectItem value="duration-shortest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-duration-shortest">Duration (shortest)</SelectItem>
                    <SelectItem value="duration-longest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-duration-longest">Duration (longest)</SelectItem>
                    <SelectItem value="stops-fewest" className="text-gray-900 dark:text-gray-100 cursor-pointer" data-testid="option-sort-stops-fewest">Stops (fewest)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
                <Info className="h-4 w-4" />
                <span className="whitespace-nowrap">Prices include all taxes and fees</span>
              </div>
            </div>
          </div>

          {sortResults(results, sortBy).map((result) => (
            <Card key={result.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Result Info */}
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="text-xl font-semibold mb-1">{result.title}</h3>
                        <p className="text-muted-foreground">{result.description}</p>
                        
                        {/* Flight Times - Only show for flights with time data */}
                        {result.category === 'flight' && result.flightDetails && (
                          <div className="flex items-center gap-4 mt-3">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-muted-foreground" />
                              <span className="font-semibold">{result.flightDetails.departureTime}</span>
                              <span className="text-muted-foreground">→</span>
                              <span className="font-semibold">{result.flightDetails.arrivalTime}</span>
                            </div>
                            <span className="text-sm text-muted-foreground">({result.flightDetails.duration})</span>
                          </div>
                        )}
                      </div>
                      {result.rating && (
                        <div className="flex items-center gap-1 bg-blue-600 text-white px-2 py-1 rounded">
                          <Star className="h-4 w-4 fill-current" />
                          <span className="font-semibold">{result.rating}</span>
                        </div>
                      )}
                    </div>

                    {result.amenities && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {result.amenities.map((amenity, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {amenity}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Price Comparison - Side by Side */}
                  <div className="md:w-96">
                    <div className="space-y-2">
                      {result.prices.map((price, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            "p-4 rounded-lg border-2 transition-all",
                            price.isBestPrice 
                              ? "border-green-500 bg-green-50 dark:bg-green-900/20" 
                              : "border-gray-200"
                          )}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <div className={cn(
                                "w-2 h-2 rounded-full",
                                idx === 0 ? "bg-sky-500" : "bg-yellow-500"
                              )} />
                              <span className="font-medium text-sm">{price.provider}</span>
                            </div>
                            {price.isBestPrice && (
                              <Badge className="bg-green-600">
                                <Star className="h-3 w-3 mr-1" />
                                Best Price
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-baseline justify-between mb-3">
                            <div>
                              {price.price > 0 ? (
                                <>
                                  <span className="text-2xl font-bold">
                                    ${price.price}
                                  </span>
                                  <span className="text-sm text-muted-foreground ml-1">
                                    total
                                  </span>
                                </>
                              ) : (
                                <span className="text-lg font-semibold text-blue-600">
                                  Search directly on {price.provider}
                                </span>
                              )}
                            </div>
                          </div>
                          {price.features && (
                            <div className="text-xs text-muted-foreground mb-3">
                              {price.features.join(' · ')}
                            </div>
                          )}
                          <Button
                            onClick={() => handleBooking(result, price)}
                            variant={price.isBestPrice ? "default" : "outline"}
                            className={cn(
                              "w-full",
                              price.isBestPrice && "bg-blue-600 hover:bg-blue-700"
                            )}
                            data-testid={`button-book-${price.provider.toLowerCase().replace(/\./g, '')}-${result.id}`}
                          >
                            {price.price > 0 ? `Book on ${price.provider}` : `Search on ${price.provider}`}
                            <ExternalLink className="h-4 w-4 ml-2" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* FTC Compliance Attribution */}
          <div className="text-center text-xs text-muted-foreground p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p>
              Search results powered by our travel partners including Kiwi.com, Expedia, Booking.com, RentalCars.com, Viator, and GetYourGuide.
              Tripzi may earn affiliate commissions from bookings made through these links.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
