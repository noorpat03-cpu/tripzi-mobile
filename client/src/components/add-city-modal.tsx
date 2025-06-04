import { useState } from "react";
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
import { Plus, MapPin, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { insertCitySchema } from "@shared/schema";
import type { InsertCity } from "@shared/schema";
import { z } from "zod";

const extendedCitySchema = insertCitySchema.extend({
  timezone: z.string().min(1, "Timezone is required"),
});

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
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof extendedCitySchema>>({
    resolver: zodResolver(extendedCitySchema),
    defaultValues: {
      name: "",
      country: "",
      countryCode: "",
      currency: "USD",
      language: "en",
      latitude: 0,
      longitude: 0,
      timezone: "",
      description: "",
      imageUrl: "",
      landmarks: "",
    },
  });

  const addCityMutation = useMutation({
    mutationFn: async (cityData: InsertCity) => {
      const response = await apiRequest("POST", "/api/cities", cityData);
      return response.json();
    },
    onSuccess: (newCity) => {
      toast({
        title: "City Added Successfully",
        description: `${newCity.name} has been added to your available destinations.`,
      });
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

  const handleSubmit = (data: z.infer<typeof extendedCitySchema>) => {
    const cityData: InsertCity = {
      name: data.name,
      country: data.country,
      countryCode: data.countryCode.toUpperCase(),
      currency: data.currency,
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
                      <Input 
                        placeholder="e.g., Dubai" 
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
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., United Arab Emirates" 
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