import { useState, useEffect } from "react";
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
  Sparkles,
  X,
  MapPin,
  Loader2,
  Globe,
  Upload
} from "lucide-react";
import { format } from "date-fns";

interface CitySearchResult {
  id: number | null;
  name: string;
  description: string;
  country: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  imageUrl: string | null;
  source: string;
  inDatabase: boolean;
  placeId: string | null;
}

interface POIImage {
  id: number;
  name: string;
  imageUrl: string;
  description: string;
  category?: string;
  uniqueKey?: string;
}

interface SelectedCityData {
  id: number;
  name: string;
  country: string;
  imageUrl?: string;
}

type Step = 'city' | 'dates' | 'image' | 'ai-choice';

export default function AddTrip() {
  const [, navigate] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState<Step>('city');
  const [citySearch, setCitySearch] = useState("");
  const [citySearchResults, setCitySearchResults] = useState<CitySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCity, setSelectedCity] = useState<SelectedCityData | null>(null);
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedImage, setSelectedImage] = useState<POIImage | null>(null);
  const [aiGenerated, setAiGenerated] = useState<boolean>(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [customImageFile, setCustomImageFile] = useState<File | null>(null);
  const [customImagePreview, setCustomImagePreview] = useState<string | null>(null);
  const [customImageAttribution, setCustomImageAttribution] = useState<string>('');
  const [isCreatingCity, setIsCreatingCity] = useState(false);

  // Debounced city search
  useEffect(() => {
    const searchCities = async () => {
      if (citySearch.length < 2) {
        setCitySearchResults([]);
        return;
      }

      setIsSearching(true);
      try {
        const response = await fetch(`/api/search/cities?q=${encodeURIComponent(citySearch)}`);
        const results = await response.json();
        setCitySearchResults(results);
      } catch (error) {
        console.error('City search error:', error);
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(searchCities, 300);
    return () => clearTimeout(debounce);
  }, [citySearch]);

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
      // apiRequest already returns JSON data and throws on error
      const data = await apiRequest("POST", "/api/trips", tripData);
      console.log('[CreateTrip] Trip created:', data);
      return data;
    },
    onSuccess: (data) => {
      console.log('[CreateTrip] onSuccess called with data:', data);
      queryClient.invalidateQueries({ queryKey: ["/api/trips"] });
      
      // If AI-generated, navigate to Rachel with trip context
      if (data.aiGenerated) {
        // Store trip info for Rachel to use
        const tripContext = {
          tripId: data.id,
          city: data.cityName,
          country: selectedCity?.country,
          startDate: data.startDate,
          endDate: data.endDate,
        };
        sessionStorage.setItem('rachelTripContext', JSON.stringify(tripContext));
        
        toast({
          title: "🌟 Taking you to Rachel AI",
          description: `Let Rachel help you plan your ${data.cityName} trip!`,
        });
        
        console.log('[CreateTrip] Navigating to Rachel with trip:', data.id);
        navigate('/ai-travel-agent');
      } else {
        // Manual trip - navigate to trip detail page
        toast({
          title: "✨ Trip created!",
          description: "Your trip has been created successfully.",
        });
        console.log('[CreateTrip] Navigating to:', `/trips/${data.id}`);
        navigate(`/trips/${data.id}`);
      }
    },
    onError: (error: Error) => {
      console.error('[CreateTrip] onError called:', error);
      toast({
        title: "Error creating trip",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCitySelect = async (cityResult: CitySearchResult) => {
    // If city is not in database, create it first
    if (!cityResult.inDatabase && cityResult.placeId) {
      setIsCreatingCity(true);
      try {
        const response = await apiRequest("POST", "/api/cities/create-from-google", {
          placeId: cityResult.placeId,
        });
        const newCity = await response.json();
        
        setSelectedCity({
          id: newCity.id,
          name: newCity.name,
          country: newCity.country,
          imageUrl: newCity.imageUrl
        });
        
        toast({
          title: "🌍 City added!",
          description: `${newCity.name} has been added to your destinations.`,
        });
      } catch (error) {
        console.error('Error creating city:', error);
        toast({
          title: "Error",
          description: "Failed to add city. Please try again.",
          variant: "destructive",
        });
        setIsCreatingCity(false);
        return;
      } finally {
        setIsCreatingCity(false);
      }
    } else {
      setSelectedCity({
        id: cityResult.id!,
        name: cityResult.name,
        country: cityResult.country,
        imageUrl: cityResult.imageUrl || undefined
      });
    }

    // Clear search and move to dates step
    setCitySearch("");
    setCitySearchResults([]);
    setCurrentStep('dates');
    setTimeout(() => setStartDateOpen(true), 100);
  };

  const handleStartDateSelect = (date: Date | undefined) => {
    setStartDate(date);
    if (date) {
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
    setCustomImageFile(null);
    setCustomImagePreview(null);
    setCurrentStep('ai-choice');
  };

  const handleCustomImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      // Compress image before using it
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          // Create canvas to resize image
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 800;
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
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

          // Convert to JPEG with quality 0.7 for smaller file size
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          setCustomImageFile(file);
          setCustomImagePreview(compressedDataUrl);
          setSelectedImage({
            id: 0,
            name: file.name,
            imageUrl: compressedDataUrl,
            uniqueKey: `custom-${Date.now()}`
          });
          setCurrentStep('ai-choice');
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateTrip = () => {
    if (!selectedCity || !selectedImage) return;

    // Capture city and AI flag in stable variables before mutation
    // (prevents null reference if component unmounts during mutation)
    const cityData = {
      name: selectedCity.name,
      country: selectedCity.country,
    };
    const isAiGenerated = aiGenerated;

    // Format dates without timezone conversion (use local date as-is)
    const formatLocalDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const tripData = {
      userId: user?.uid || "anonymous",
      name: `${selectedCity.name} Trip`,
      description: `Trip to ${selectedCity.name}, ${selectedCity.country}`,
      cityId: selectedCity.id,
      cityName: selectedCity.name,
      startDate: startDate ? formatLocalDate(startDate) : null,
      endDate: endDate ? formatLocalDate(endDate) : null,
      imageUrl: selectedImage.imageUrl,
      imageAuthor: customImageFile 
        ? (customImageAttribution.trim() || null)  // Use custom attribution or null if empty
        : selectedImage.name,  // Use Unsplash author name for API images
      aiGenerated: isAiGenerated,  // Set based on user's choice
      destinations: [],
    };

    // Pass city data as context for onSuccess handler
    createTripMutation.mutate(tripData, {
      onSuccess: (data) => {
        console.log('[CreateTrip] onSuccess called with data:', data);
        queryClient.invalidateQueries({ queryKey: ["/api/trips"] });
        
        // If AI-generated, navigate to Rachel with trip context
        if (data.aiGenerated) {
          // Store trip info for Rachel to use (use stable cityData)
          const tripContext = {
            tripId: data.id,
            city: cityData.name,
            country: cityData.country,
            startDate: data.startDate,
            endDate: data.endDate,
          };
          sessionStorage.setItem('rachelTripContext', JSON.stringify(tripContext));
          
          toast({
            title: "🌟 Taking you to Rachel AI",
            description: `Let Rachel help you plan your ${cityData.name} trip!`,
          });
          
          console.log('[CreateTrip] Navigating to Rachel with trip:', data.id);
          navigate('/ai-travel-agent');
        } else {
          // Manual trip - navigate to trip detail page
          toast({
            title: "✨ Trip created!",
            description: "Your trip has been created successfully.",
          });
          console.log('[CreateTrip] Navigating to:', `/trips/${data.id}`);
          navigate(`/trips/${data.id}`);
        }
      }
    });
  };

  const handleBack = () => {
    if (currentStep === 'dates') {
      setCurrentStep('city');
      setSelectedCity(null);
    } else if (currentStep === 'image') {
      setCurrentStep('dates');
    } else if (currentStep === 'ai-choice') {
      setCurrentStep('image');
      setSelectedImage(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <SEOHead />
      
      {/* Header */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-200 dark:border-slate-700 ios-safe-header">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between container-safe">
          <div className="flex items-center gap-3">
            <Button 
              data-testid="button-close-add-trip" 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate("/")}
            >
              <X className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold text-sky-600 dark:text-sky-400">Add Trip</h1>
          </div>
          
          {/* Progress indicator */}
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full transition-colors ${currentStep === 'city' ? 'bg-sky-600' : 'bg-gray-300'}`} />
            <div className={`h-2 w-2 rounded-full transition-colors ${currentStep === 'dates' ? 'bg-sky-600' : 'bg-gray-300'}`} />
            <div className={`h-2 w-2 rounded-full transition-colors ${currentStep === 'image' ? 'bg-sky-600' : 'bg-gray-300'}`} />
            <div className={`h-2 w-2 rounded-full transition-colors ${currentStep === 'ai-choice' ? 'bg-sky-600' : 'bg-gray-300'}`} />
          </div>
        </div>
      </div>

      {/* City Selection Step with Autocomplete */}
      {currentStep === 'city' && (
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <Globe className="h-12 w-12 text-sky-600 mx-auto mb-4" />
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Where are you going?
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Type any city in the world
            </p>
          </div>

          <div className="max-w-xl mx-auto mb-8">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <Input
                data-testid="input-city-autocomplete"
                type="text"
                placeholder="Search cities worldwide..."
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                className="pl-12 pr-4 h-14 text-lg"
                autoFocus
              />
              {isSearching && (
                <Loader2 className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5 animate-spin" />
              )}
            </div>

            {/* Search Results Dropdown */}
            {citySearchResults.length > 0 && (
              <Card className="mt-2 max-h-80 overflow-y-auto">
                {citySearchResults.map((city, index) => (
                  <button
                    key={`${city.source}-${city.placeId || city.id}-${index}`}
                    data-testid={`button-city-${city.name.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => handleCitySelect(city)}
                    disabled={isCreatingCity}
                    className="w-full p-4 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors border-b border-gray-100 dark:border-slate-700 last:border-0 disabled:opacity-50"
                  >
                    <MapPin className="h-5 w-5 text-sky-600 flex-shrink-0" />
                    <div className="text-left flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">{city.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{city.description}</p>
                    </div>
                    {!city.inDatabase && (
                      <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">+ Add</span>
                    )}
                  </button>
                ))}
              </Card>
            )}

            {citySearch.length >= 2 && citySearchResults.length === 0 && !isSearching && (
              <Card className="mt-2 p-8 text-center">
                <p className="text-gray-500 dark:text-gray-400">No cities found. Try a different search.</p>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Dates Selection Step */}
      {currentStep === 'dates' && selectedCity && (
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <CalendarIcon className="h-12 w-12 text-sky-600 mx-auto mb-4" />
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              When is your trip to {selectedCity.name}?
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Select your travel dates
            </p>
          </div>

          <div className="max-w-xl mx-auto space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Start Date */}
              <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    data-testid="button-start-date"
                    variant="outline"
                    className="h-14 justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span className="text-gray-500">Start date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={handleStartDateSelect}
                    disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              {/* End Date */}
              <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    data-testid="button-end-date"
                    variant="outline"
                    className="h-14 justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : <span className="text-gray-500">End date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={handleEndDateSelect}
                    disabled={(date) => {
                      const today = new Date(new Date().setHours(0, 0, 0, 0));
                      if (startDate) {
                        return date < startDate || date < today;
                      }
                      return date < today;
                    }}
                    defaultMonth={startDate || new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex gap-3">
              <Button
                data-testid="button-back-from-dates"
                variant="outline"
                size="lg"
                onClick={handleBack}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                data-testid="button-continue-to-images"
                size="lg"
                onClick={handleDatesConfirm}
                disabled={!startDate}
                className="flex-1"
              >
                Continue
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Image Selection Step */}
      {currentStep === 'image' && selectedCity && (
        <div className="max-w-6xl mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Choose a background image
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Select an image that represents your trip
            </p>
          </div>

          {isLoadingPOIs ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-8 w-8 text-sky-600 animate-spin" />
              <p className="text-gray-600 dark:text-gray-400">Loading images...</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {/* Upload Custom Image Card */}
                <label 
                  htmlFor="custom-image-upload"
                  className="cursor-pointer"
                  data-testid="label-upload-custom-image"
                >
                  <Card className="hover:shadow-xl transition-all duration-200 hover:scale-105 overflow-hidden border-2 border-dashed border-sky-400">
                    <div className="relative h-48 flex flex-col items-center justify-center bg-sky-50 dark:bg-sky-900/20">
                      <Upload className="h-12 w-12 text-sky-600 mb-2" />
                      <p className="font-medium text-sm text-sky-600">Upload Custom Image</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Your own photo</p>
                    </div>
                  </Card>
                  <input
                    id="custom-image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCustomImageUpload}
                    data-testid="input-custom-image"
                  />
                </label>

                {poiImages.map((poi) => (
                  <Card
                    key={poi.uniqueKey}
                    data-testid={`card-poi-${poi.id}`}
                    className="cursor-pointer hover:shadow-xl transition-all duration-200 hover:scale-105 overflow-hidden group"
                    onClick={() => handleImageSelect(poi)}
                  >
                    <div className="relative h-48">
                      <img
                        src={poi.imageUrl}
                        alt={poi.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <p className="font-medium text-sm line-clamp-2">{poi.name}</p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <Button
                data-testid="button-back-from-images"
                variant="outline"
                size="lg"
                onClick={handleBack}
                className="w-full"
              >
                Back
              </Button>
            </div>
          )}
        </div>
      )}

      {/* AI Choice Step */}
      {currentStep === 'ai-choice' && selectedCity && selectedImage && (
        <div className="max-w-2xl mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <Sparkles className="h-12 w-12 text-sky-600 mx-auto mb-4" />
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Plan your trip
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              How would you like to create your itinerary?
            </p>
          </div>

          {/* Custom Image Attribution Input */}
          {customImageFile && (
            <Card className="mb-6 p-4 border-sky-200 dark:border-sky-800">
              <div className="flex gap-4">
                <img 
                  src={customImagePreview || selectedImage.imageUrl} 
                  alt="Uploaded trip image" 
                  className="w-24 h-24 object-cover rounded-lg"
                />
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Photo Credit (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., John Doe, Unsplash, or leave blank"
                    value={customImageAttribution}
                    onChange={(e) => setCustomImageAttribution(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                    data-testid="input-image-attribution"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {customImageAttribution 
                      ? `Will display as: "Photo of ${customImageAttribution}"`
                      : 'If blank, will not show attribution'
                    }
                  </p>
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <Card
              data-testid="card-ai-generated"
              className={`cursor-pointer p-6 border-2 transition-all ${
                aiGenerated ? 'border-sky-600 bg-sky-50 dark:bg-sky-900/20' : 'border-gray-200 hover:border-sky-400'
              }`}
              onClick={() => setAiGenerated(true)}
            >
              <div className="flex items-start gap-4">
                <Sparkles className={`h-6 w-6 ${aiGenerated ? 'text-sky-600' : 'text-gray-400'}`} />
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-1">AI Generated</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Let AI create a personalized itinerary for you
                  </p>
                </div>
              </div>
            </Card>

            <Card
              data-testid="card-manual"
              className={`cursor-pointer p-6 border-2 transition-all ${
                !aiGenerated ? 'border-sky-600 bg-sky-50 dark:bg-sky-900/20' : 'border-gray-200 hover:border-sky-400'
              }`}
              onClick={() => setAiGenerated(false)}
            >
              <div className="flex items-start gap-4">
                <MapPin className={`h-6 w-6 ${!aiGenerated ? 'text-sky-600' : 'text-gray-400'}`} />
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Manual</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Build your own itinerary from scratch
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <div className="flex gap-3">
            <Button
              data-testid="button-back-from-ai-choice"
              variant="outline"
              size="lg"
              onClick={handleBack}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              data-testid="button-create-trip"
              size="lg"
              onClick={handleCreateTrip}
              disabled={createTripMutation.isPending}
              className="flex-1"
            >
              {createTripMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Trip'
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Creating City Overlay */}
      {isCreatingCity && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="p-8 text-center">
            <Loader2 className="h-12 w-12 text-sky-600 animate-spin mx-auto mb-4" />
            <p className="text-gray-900 dark:text-white font-medium">Adding city to your destinations...</p>
          </Card>
        </div>
      )}
    </div>
  );
}
