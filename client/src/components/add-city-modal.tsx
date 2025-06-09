import { useState, useEffect, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Plus, MapPin, Loader2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { insertCitySchema } from "@shared/schema";
import type { InsertCity } from "@shared/schema";
import { z } from "zod";

const extendedCitySchema = insertCitySchema;

const currencyOptions = [
  { value: "USD", label: "US Dollar (USD)" },
  { value: "EUR", label: "Euro (EUR)" },
  { value: "GBP", label: "British Pound (GBP)" },
  { value: "JPY", label: "Japanese Yen (JPY)" },
  { value: "CAD", label: "Canadian Dollar (CAD)" },
  { value: "AUD", label: "Australian Dollar (AUD)" },
  { value: "CHF", label: "Swiss Franc (CHF)" },
  { value: "CNY", label: "Chinese Yuan (CNY)" },
  { value: "INR", label: "Indian Rupee (INR)" },
  { value: "MAD", label: "Moroccan Dirham (MAD)" },
  { value: "PKR", label: "Pakistani Rupee (PKR)" },
  { value: "AED", label: "UAE Dirham (AED)" },
  { value: "SGD", label: "Singapore Dollar (SGD)" },
  { value: "KRW", label: "South Korean Won (KRW)" },
  { value: "THB", label: "Thai Baht (THB)" },
  { value: "MYR", label: "Malaysian Ringgit (MYR)" },
];

const languageOptions = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "pt", label: "Portuguese" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "zh", label: "Chinese" },
  { value: "ar", label: "Arabic" },
  { value: "hi", label: "Hindi" },
  { value: "ur", label: "Urdu" },
  { value: "th", label: "Thai" },
  { value: "vi", label: "Vietnamese" },
];

interface AddCityModalProps {
  onCityAdded?: () => void;
}

export default function AddCityModal({ onCityAdded }: AddCityModalProps) {
  const [open, setOpen] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState<Array<{name: string, country: string, countryCode: string, latitude: number, longitude: number}>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof extendedCitySchema>>({
    resolver: zodResolver(extendedCitySchema),
    defaultValues: {
      name: "",
      country: "",
      countryCode: "",
      currency: "USD",
      currencySymbol: "$",
      language: "en",
      latitude: 0,
      longitude: 0,
      timezone: "",
      description: "",
      imageUrl: "",
      landmarks: "",
    },
  });

  const validateCityMutation = useMutation({
    mutationFn: async ({ cityName, country }: { cityName: string; country?: string }) => {
      const response = await apiRequest("POST", "/api/cities/validate", { cityName, country });
      return response.json();
    },
    onSuccess: (data) => {
      form.setValue("name", data.name);
      form.setValue("country", data.country);
      form.setValue("latitude", data.latitude);
      form.setValue("longitude", data.longitude);
      form.setValue("timezone", data.timezone);
      form.setValue("currency", data.currency);
      form.setValue("currencySymbol", getCurrencySymbol(data.currency));
      form.setValue("language", data.language);
      form.setValue("countryCode", data.countryCode);
      
      toast({
        title: "City Validated",
        description: `${data.name} details have been automatically populated.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Validation Failed", 
        description: error.response?.data?.message || "Unable to validate city with Google Places API.",
        variant: "destructive",
      });
    },
  });

  const addCityMutation = useMutation({
    mutationFn: async (cityData: InsertCity) => {
      const response = await apiRequest("POST", "/api/cities", cityData);
      return response.json();
    },
    onSuccess: async (newCity) => {
      toast({
        title: "City Added Successfully",
        description: `${newCity.name} has been added. Fetching destinations and restaurants...`,
      });
      
      // Trigger fetching destinations and restaurants for the new city
      try {
        await Promise.all([
          apiRequest("GET", `/api/destinations/${newCity.id}`),
          apiRequest("GET", `/api/restaurants/${newCity.id}`)
        ]);
        
        toast({
          title: "City Data Complete",
          description: `${newCity.name} is ready with destinations and restaurants.`,
        });
      } catch (error) {
        console.error("Error fetching city data:", error);
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/cities"] });
      setOpen(false);
      form.reset();
      onCityAdded?.();
    },
    onError: (error) => {
      console.error("Error adding city:", error);
      toast({
        title: "Failed to Add City",
        description: "Please check your input and try again.",
        variant: "destructive",
      });
    },
  });

  const getCurrencySymbol = (currency: string): string => {
    const symbolMap: { [key: string]: string } = {
      "USD": "$", "EUR": "€", "GBP": "£", "JPY": "¥", "CAD": "C$",
      "AUD": "A$", "CHF": "CHF", "CNY": "¥", "INR": "₹", "PKR": "₨",
      "AED": "د.إ", "SGD": "S$", "KRW": "₩", "THB": "฿", "MYR": "RM",
      "MAD": "د.م.", "SAR": "ر.س", "EGP": "£", "TRY": "₺", "ZAR": "R",
      "NGN": "₦", "GHS": "₵", "KES": "KSh", "TND": "د.ت", "DZD": "د.ج"
    };
    return symbolMap[currency] || currency;
  };

  // Real-time city search function
  const searchCities = useCallback(async (query: string) => {
    if (query.length >= 3) {
      try {
        const response = await fetch(`/api/cities?search=${encodeURIComponent(query)}`);
        if (response.ok) {
          const cities = await response.json();
          setCitySuggestions(cities);
          setShowSuggestions(cities.length > 0);
        } else {
          setCitySuggestions([]);
          setShowSuggestions(false);
        }
      } catch (error) {
        console.error('City search failed:', error);
        setCitySuggestions([]);
        setShowSuggestions(false);
      }
    } else {
      setCitySuggestions([]);
      setShowSuggestions(false);
    }
  }, []);

  // Debounce implementation
  useEffect(() => {
    const timer = setTimeout(() => {
      const cityName = form.watch("name");
      if (cityName) {
        searchCities(cityName);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [form.watch("name"), searchCities]);

  const handleCitySuggestionClick = (suggestion: {name: string, country: string, countryCode: string, latitude: number, longitude: number}) => {
    form.setValue("name", suggestion.name);
    form.setValue("country", suggestion.country);
    form.setValue("countryCode", suggestion.countryCode);
    form.setValue("latitude", suggestion.latitude);
    form.setValue("longitude", suggestion.longitude);
    setShowSuggestions(false);
    setCitySuggestions([]);
    
    // Auto-validate the selected city
    validateCityMutation.mutate({ cityName: suggestion.name, country: suggestion.country });
  };

  const handleValidateCity = () => {
    const cityName = form.getValues("name");
    const country = form.getValues("country");
    
    if (!cityName) {
      toast({
        title: "City Name Required",
        description: "Please enter a city name to validate.",
        variant: "destructive",
      });
      return;
    }

    validateCityMutation.mutate({ cityName, country });
  };

  const handleSubmit = (data: z.infer<typeof extendedCitySchema>) => {
    // Validate that both city and country are properly filled
    if (!data.name.trim() || !data.country.trim()) {
      toast({
        title: "City and Country Required",
        description: "Please select a city from the suggestions or validate your input first.",
        variant: "destructive",
      });
      return;
    }

    // Validate that coordinates are set (indicating proper validation occurred)
    if (!data.latitude || !data.longitude || !data.countryCode) {
      toast({
        title: "City Validation Required",
        description: "Please select a city from the suggestions or click 'Validate City' to confirm the location.",
        variant: "destructive",
      });
      return;
    }

    const cityData: InsertCity = {
      name: data.name,
      country: data.country,
      countryCode: data.countryCode.toUpperCase(),
      currency: data.currency,
      currencySymbol: getCurrencySymbol(data.currency),
      language: data.language,
      latitude: data.latitude,
      longitude: data.longitude,
      timezone: data.timezone,
      description: data.description || `Discover the beauty and culture of ${data.name}, ${data.country}.`,
      imageUrl: data.imageUrl || `https://images.unsplash.com/photo-1600298881974-6be191ceeda1?w=800&h=600&fit=crop&q=80`,
      landmarks: data.landmarks || `${data.name} city center`,
    };

    addCityMutation.mutate(cityData);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="border-dashed border-gray-600 hover:border-yellow-500 text-gray-300 hover:text-yellow-500 transition-colors"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add New City
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-netflix-gray border-gray-600 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center text-xl">
            <MapPin className="h-5 w-5 mr-2 text-yellow-500" />
            Add New City
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City Name</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <Input 
                            placeholder="Type at least 3 characters for suggestions..." 
                            className="netflix-input pl-10"
                            {...field}
                            onFocus={() => {
                              if (field.value && field.value.length >= 3) {
                                searchCities(field.value);
                              }
                            }}
                            onBlur={() => {
                              // Delay hiding suggestions to allow clicks
                              setTimeout(() => setShowSuggestions(false), 200);
                            }}
                          />
                        </div>
                        {showSuggestions && citySuggestions.length > 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {citySuggestions.map((suggestion, index) => (
                              <div
                                key={index}
                                className="px-4 py-3 cursor-pointer hover:bg-gray-700 border-b border-gray-600 last:border-b-0 transition-colors"
                                onClick={() => handleCitySuggestionClick(suggestion)}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-white font-medium">{suggestion.name}</div>
                                    <div className="text-gray-400 text-sm">{suggestion.country}</div>
                                  </div>
                                  <MapPin className="h-4 w-4 text-gray-500" />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <div className="flex space-x-2">
                      <FormControl>
                        <Input 
                          placeholder="e.g., United Arab Emirates" 
                          className="netflix-input flex-1"
                          {...field} 
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleValidateCity}
                        disabled={validateCityMutation.isPending}
                        className="border-yellow-500 text-yellow-500 hover:bg-yellow-500/10"
                      >
                        {validateCityMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Validate"
                        )}
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="countryCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country Code</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., AE" 
                        className="netflix-input"
                        maxLength={2}
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timezone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Timezone</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Asia/Dubai" 
                        className="netflix-input"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="netflix-input">
                          <SelectValue placeholder="Select currency" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {currencyOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="language"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Primary Language</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="netflix-input">
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {languageOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="latitude"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Latitude</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        step="any"
                        placeholder="e.g., 25.2048" 
                        className="netflix-input"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="longitude"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Longitude</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        step="any"
                        placeholder="e.g., 55.2708" 
                        className="netflix-input"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Brief description of the city..."
                      className="netflix-input resize-none"
                      rows={3}
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="landmarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notable Landmarks (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., Burj Khalifa, Dubai Mall, Palm Jumeirah" 
                      className="netflix-input"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="imageUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Image URL (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="https://example.com/city-image.jpg" 
                      className="netflix-input"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={addCityMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-red-600 hover:bg-red-700"
                disabled={addCityMutation.isPending}
              >
                {addCityMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  "Add City"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}