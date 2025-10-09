import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import SEOHead from "@/components/seo-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card } from "@/components/ui/card";
import { 
  Search, 
  Calendar as CalendarIcon, 
  Image as ImageIcon,
  Sparkles,
  X,
  MapPin,
  ChevronRight,
  Check,
  Loader2
} from "lucide-react";
import { format } from "date-fns";
import type { City } from "@shared/schema";

interface UnsplashPhoto {
  id: string;
  urls: {
    regular: string;
    small: string;
  };
  user: {
    name: string;
    links: {
      html: string;
    };
  };
  description: string | null;
}

interface POIImage {
  id: number;
  name: string;
  imageUrl: string;
  description: string;
  category?: string;
  uniqueKey?: string;
}

type Step = 'city' | 'dates' | 'image' | 'ai-choice';

export default function Explore() {
  const [, navigate] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState<Step>('city');
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedImage, setSelectedImage] = useState<POIImage | null>(null);
  const [imageSearchQuery, setImageSearchQuery] = useState("");
  const [aiGenerated, setAiGenerated] = useState<boolean>(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  // Fetch POI images from the selected city (destinations only, matching Tripsy)
  const { data: destinationPOIs, isLoading: isLoadingPOIs } = useQuery<POIImage[]>({
    queryKey: [`/api/destinations/${selectedCity?.id}`],
    enabled: currentStep === 'image' && !!selectedCity && !!selectedCity.id,
  });

  // Only use destination POI images (major landmarks/attractions)
  const poiImages = (destinationPOIs || []).map((poi, index) => ({ 
    ...poi, 
    uniqueKey: poi.id ? `dest-${poi.id}` : `dest-${index}` 
  }));

  const createTripMutation = useMutation({
    mutationFn: async (tripData: any) => {
      const response = await apiRequest("POST", "/api/trips", tripData);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "✨ Trip created!",
        description: "Your trip has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trips"] });
      // Redirect to trip detail page
      navigate(`/trips/${data.id}`);
    },
  });

  const filteredCities = cities.filter(city =>
    city.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    city.country.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCitySelect = (city: City) => {
    setSelectedCity(city);
    setImageSearchQuery(city.name); // Pre-fill image search with city name
    setCurrentStep('dates');
    // Auto-open start date picker when entering dates step
    setTimeout(() => setStartDateOpen(true), 100);
  };

  const handleStartDateSelect = (date: Date | undefined) => {
    setStartDate(date);
    if (date) {
      // Close start date picker and open end date picker
      setStartDateOpen(false);
      setTimeout(() => setEndDateOpen(true), 200);
    }
  };

  const handleEndDateSelect = (date: Date | undefined) => {
    setEndDate(date);
    if (date) {
      setEndDateOpen(false);
    }
  };

  const handleDatesConfirm = () => {
    if (!startDate) {
      toast({
        title: "Select dates",
        description: "Please select at least a start date for your trip.",
        variant: "destructive",
      });
      return;
    }
    setCurrentStep('image');
  };

  const handleImageSelect = (poi: POIImage) => {
    setSelectedImage(poi);
    setCurrentStep('ai-choice');
  };

  const handleCreateTrip = () => {
    if (!selectedCity || !selectedImage) return;

    const tripData = {
      userId: user?.uid || "anonymous",
      name: `${selectedCity.name} Trip`,
      description: `Trip to ${selectedCity.name}, ${selectedCity.country}`,
      cityId: selectedCity.id,
      cityName: selectedCity.name,
      startDate: startDate ? format(startDate, "yyyy-MM-dd") : null,
      endDate: endDate ? format(endDate, "yyyy-MM-dd") : null,
      imageUrl: selectedImage.imageUrl,
      imageAuthor: selectedImage.name, // Use POI name as author/credit
      aiGenerated,
      destinations: [],
    };

    createTripMutation.mutate(tripData);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <SEOHead />
      
      {/* Header */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-200 dark:border-slate-700">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (currentStep === 'city') {
                  navigate("/");
                } else if (currentStep === 'dates') {
                  setCurrentStep('city');
                } else if (currentStep === 'image') {
                  setCurrentStep('dates');
                } else if (currentStep === 'ai-choice') {
                  setCurrentStep('image');
                }
              }}
              data-testid="button-back"
            >
              <X className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {currentStep === 'city' && "Choose Destination"}
              {currentStep === 'dates' && "Select Dates"}
              {currentStep === 'image' && "Choose Image"}
              {currentStep === 'ai-choice' && "Planning Style"}
            </h1>
          </div>
          {currentStep === 'ai-choice' && (
            <Button
              onClick={handleCreateTrip}
              disabled={createTripMutation.isPending}
              className="bg-sky-500 hover:bg-sky-600"
              data-testid="button-create-trip"
            >
              {createTripMutation.isPending ? "Creating..." : "Create Trip"}
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Step 1: City Selection */}
        {currentStep === 'city' && (
          <div className="space-y-6">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                placeholder="Search for a city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 h-14 text-lg bg-white dark:bg-slate-800 border-gray-300 dark:border-slate-600"
                data-testid="input-search-city"
                autoFocus
              />
            </div>

            <div className="grid gap-3">
              {filteredCities.slice(0, 20).map((city) => (
                <Card
                  key={city.id}
                  className="p-4 cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] bg-white dark:bg-slate-800"
                  onClick={() => handleCitySelect(city)}
                  data-testid={`card-city-${city.id}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-sky-100 dark:bg-sky-900 flex items-center justify-center">
                        <MapPin className="h-6 w-6 text-sky-600 dark:text-sky-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{city.name}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{city.country}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Date Selection */}
        {currentStep === 'dates' && selectedCity && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <p className="text-gray-600 dark:text-gray-300 flex items-center justify-center gap-2">
                <MapPin className="h-4 w-4" />
                {selectedCity.name}, {selectedCity.country}
              </p>
            </div>

            <div className="grid gap-4">
              <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left h-14 bg-white dark:bg-slate-800"
                    data-testid="button-start-date"
                  >
                    <CalendarIcon className="mr-3 h-5 w-5" />
                    {startDate ? format(startDate, "PPP") : "Start Date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={handleStartDateSelect}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left h-14 bg-white dark:bg-slate-800"
                    data-testid="button-end-date"
                  >
                    <CalendarIcon className="mr-3 h-5 w-5" />
                    {endDate ? format(endDate, "PPP") : "End Date (Optional)"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={handleEndDateSelect}
                    defaultMonth={startDate}
                    initialFocus
                    disabled={(date) => startDate ? date < startDate : false}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <Button
              onClick={handleDatesConfirm}
              className="w-full h-14 bg-sky-500 hover:bg-sky-600 text-lg"
              data-testid="button-continue-dates"
            >
              Continue
            </Button>
          </div>
        )}

        {/* Step 3: Image Selection - POI Images */}
        {currentStep === 'image' && selectedCity && (
          <div className="space-y-6">
            <div className="text-center mb-4">
              <p className="text-gray-600 dark:text-gray-300">
                Select a photo from {selectedCity.name}
              </p>
            </div>

            {isLoadingPOIs ? (
              <div className="space-y-4">
                <div className="text-center py-8">
                  <Loader2 className="h-10 w-10 text-sky-500 mx-auto mb-3 animate-spin" />
                  <p className="text-gray-600 dark:text-gray-300 font-medium">
                    Finding beautiful photos from {selectedCity.name}...
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                    This may take a few seconds
                  </p>
                </div>
                
                {/* Skeleton loading cards */}
                <div className="grid grid-cols-2 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div
                      key={i}
                      className="relative rounded-2xl overflow-hidden bg-gray-200 dark:bg-slate-700 animate-pulse"
                      style={{ height: '320px' }}
                    >
                      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-gray-300 dark:from-slate-600 to-transparent">
                        <div className="h-4 bg-gray-300 dark:bg-slate-600 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-300 dark:bg-slate-600 rounded w-1/2"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : poiImages.length === 0 ? (
              <div className="text-center py-12">
                <ImageIcon className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">
                  No landmark images found for {selectedCity.name}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto p-1">
                {poiImages.map((poi) => (
                  <div
                    key={poi.uniqueKey}
                    className="relative rounded-2xl overflow-hidden cursor-pointer group shadow-md hover:shadow-xl transition-shadow bg-gray-100 dark:bg-slate-800"
                    onClick={() => handleImageSelect(poi)}
                    data-testid={`card-image-${poi.uniqueKey}`}
                  >
                    <img
                      src={poi.imageUrl}
                      alt={poi.name}
                      className="w-full h-auto object-contain max-h-80 group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors pointer-events-none" />
                    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none">
                      <p className="text-white text-base font-semibold leading-tight">
                        {poi.name}
                      </p>
                      {poi.category && (
                        <p className="text-white/90 text-sm capitalize mt-1">{poi.category}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 4: AI Choice */}
        {currentStep === 'ai-choice' && selectedImage && selectedCity && (
          <div className="space-y-6">
            <div className="relative">
              <div 
                className="relative h-48 rounded-2xl overflow-hidden mb-2"
                style={{
                  backgroundImage: `url(${selectedImage.imageUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-4 left-4 text-white">
                  <h2 className="text-2xl font-bold">{selectedCity.name}</h2>
                  <p className="text-sm opacity-90">
                    {startDate && format(startDate, "MMM d")}
                    {endDate && ` - ${format(endDate, "MMM d, yyyy")}`}
                    {!endDate && startDate && `, ${format(startDate, "yyyy")}`}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentStep('image')}
                className="text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950"
                data-testid="button-change-photo"
              >
                <ImageIcon className="h-4 w-4 mr-2" />
                Change Photo
              </Button>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                How would you like to plan your trip?
              </h3>

              <Card
                className={`p-6 cursor-pointer transition-all ${
                  aiGenerated 
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950' 
                    : 'hover:border-sky-300 bg-white dark:bg-slate-800'
                }`}
                onClick={() => setAiGenerated(true)}
                data-testid="card-ai-generated"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-900 flex items-center justify-center shrink-0">
                    <Sparkles className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-900 dark:text-white">AI-Generated Itinerary</h4>
                      {aiGenerated && <Check className="h-5 w-5 text-sky-600" />}
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      Let AI create a complete itinerary with activities, restaurants, and recommendations
                    </p>
                  </div>
                </div>
              </Card>

              <Card
                className={`p-6 cursor-pointer transition-all ${
                  !aiGenerated 
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950' 
                    : 'hover:border-sky-300 bg-white dark:bg-slate-800'
                }`}
                onClick={() => setAiGenerated(false)}
                data-testid="card-manual-planning"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center shrink-0">
                    <ImageIcon className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-900 dark:text-white">Manual Planning</h4>
                      {!aiGenerated && <Check className="h-5 w-5 text-sky-600" />}
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      Build your own itinerary from scratch with full control
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
