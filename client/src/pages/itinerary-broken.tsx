import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Plane, Hotel, Car, MapPin, Calendar, Clock, FileText, Edit2, Trash2, Download, Share2, Upload, FileX, Home, ArrowLeft } from "lucide-react";
import { format, parseISO, isAfter, isBefore } from "date-fns";
import { Link } from "wouter";

// Travel booking types
type BookingType = 'flight' | 'hotel' | 'car' | 'activity' | 'restaurant' | 'transport';

interface TravelBooking {
  id: number;
  type: BookingType;
  title: string;
  confirmationNumber: string;
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  location: string;
  notes?: string;
  details: Record<string, any>;
  status: 'confirmed' | 'pending' | 'cancelled';
  createdAt: string;
}

// Form schemas for different booking types
const flightSchema = z.object({
  title: z.string().min(1, "Flight title required"),
  confirmationNumber: z.string().min(1, "Confirmation number required"),
  airline: z.string().min(1, "Airline required"),
  flightNumber: z.string().min(1, "Flight number required"),
  departure: z.object({
    airport: z.string().min(1, "Departure airport required"),
    city: z.string().min(1, "Departure city required"),
    date: z.string().min(1, "Departure date required"),
    time: z.string().min(1, "Departure time required"),
  }),
  arrival: z.object({
    airport: z.string().min(1, "Arrival airport required"),
    city: z.string().min(1, "Arrival city required"),
    date: z.string().min(1, "Arrival date required"),
    time: z.string().min(1, "Arrival time required"),
  }),
  seat: z.string().optional(),
  notes: z.string().optional(),
});

const hotelSchema = z.object({
  title: z.string().min(1, "Hotel name required"),
  confirmationNumber: z.string().min(1, "Confirmation number required"),
  checkInDate: z.string().min(1, "Check-in date required"),
  checkOutDate: z.string().min(1, "Check-out date required"),
  address: z.string().min(1, "Hotel address required"),
  city: z.string().min(1, "City required"),
  roomType: z.string().optional(),
  guestCount: z.number().min(1, "Guest count required"),
  notes: z.string().optional(),
});

const carSchema = z.object({
  title: z.string().min(1, "Car rental company required"),
  confirmationNumber: z.string().min(1, "Confirmation number required"),
  pickupDate: z.string().min(1, "Pickup date required"),
  returnDate: z.string().min(1, "Return date required"),
  pickupLocation: z.string().min(1, "Pickup location required"),
  returnLocation: z.string().min(1, "Return location required"),
  carType: z.string().optional(),
  notes: z.string().optional(),
});

export default function ItineraryPage() {
  const [selectedTab, setSelectedTab] = useState("timeline");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [selectedBookingType, setSelectedBookingType] = useState<BookingType>("flight");
  const [editingBooking, setEditingBooking] = useState<TravelBooking | null>(null);
  const [importPreview, setImportPreview] = useState<TravelBooking[]>([]);
  const queryClient = useQueryClient();

  // Fetch travel bookings
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["/api/travel-bookings"],
    queryFn: () => fetch("/api/travel-bookings").then(res => res.json()),
  });

  // Add booking mutation
  const addBookingMutation = useMutation({
    mutationFn: async (bookingData: any) => {
      const response = await fetch("/api/travel-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingData),
      });
      if (!response.ok) throw new Error("Failed to add booking");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-bookings"] });
      setShowAddDialog(false);
      setEditingBooking(null);
    },
  });

  // Update booking mutation
  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, ...bookingData }: any) => {
      const response = await fetch(`/api/travel-bookings/${id}`, {
        method: "PUT", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingData),
      });
      if (!response.ok) throw new Error("Failed to update booking");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-bookings"] });
      setShowAddDialog(false);
      setEditingBooking(null);
    },
  });

  // Delete booking mutation
  const deleteBookingMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/travel-bookings/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete booking");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-bookings"] });
    },
  });

  // Enhanced import bookings mutation with trip management
  const importBookingsMutation = useMutation({
    mutationFn: async (importData: any) => {
      if (importData.useTrip && importData.tripName) {
        // Create new trip with bookings
        const response = await fetch("/api/bookings/import-with-trip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tripName: importData.tripName,
            bookings: importData.bookings
          }),
        });
        if (!response.ok) throw new Error("Failed to create trip with bookings");
        return response.json();
      } else if (importData.useTrip && importData.tripId) {
        // Add bookings to existing trip
        const bookingsWithTrip = importData.bookings.map((booking: any) => ({
          ...booking,
          tripId: importData.tripId
        }));
        
        const responses = await Promise.all(
          bookingsWithTrip.map((booking: any) =>
            fetch("/api/travel-bookings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(booking),
            })
          )
        );
        
        const results = await Promise.all(responses.map(r => r.json()));
        return { bookings: results };
      } else if (importData.bookings) {
        // Import bookings without trip organization
        const responses = await Promise.all(
          importData.bookings.map((booking: any) =>
            fetch("/api/travel-bookings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(booking),
            })
          )
        );
        
        const results = await Promise.all(responses.map(r => r.json()));
        return { bookings: results };
      } else {
        // Legacy import flow
        const response = await fetch("/api/travel-bookings/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(importData),
        });
        if (!response.ok) throw new Error("Failed to import bookings");
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/travel-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trips"] });
      setShowImportDialog(false);
      setImportPreview([]);
    },
  });

  // Sort bookings by date
  const sortedBookings = bookings.sort((a: TravelBooking, b: TravelBooking) => {
    return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
  });

  // Group bookings by trip/date range
  const groupedBookings = groupBookingsByTrip(sortedBookings);

  // Get upcoming and past bookings
  const now = new Date();
  const upcomingBookings = sortedBookings.filter((booking: TravelBooking) => 
    isAfter(parseISO(booking.startDate), now)
  );
  const pastBookings = sortedBookings.filter((booking: TravelBooking) => 
    isBefore(parseISO(booking.endDate || booking.startDate), now)
  );

  const handleEditBooking = (booking: TravelBooking) => {
    setEditingBooking(booking);
    setSelectedBookingType(booking.type);
    setShowAddDialog(true);
  };

  const handleDeleteBooking = (id: number) => {
    if (confirm("Are you sure you want to delete this booking?")) {
      deleteBookingMutation.mutate(id);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col gap-4 mb-8">
          {/* Navigation */}
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className="gap-2">
                <Home className="h-4 w-4" />
                Home
              </Button>
            </Link>
          </div>
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-2">
                Travel Itinerary
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground">
                Organize and track all your travel bookings in one place
              </p>
            </div>
            
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <Button variant="outline" className="gap-2 flex-1 sm:flex-none">
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Export</span>
              </Button>
              <Button variant="outline" className="gap-2 flex-1 sm:flex-none">
                <Share2 className="h-4 w-4" />
                <span className="hidden sm:inline">Share</span>
              </Button>
              <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="gap-2 flex-1 sm:flex-none">
                    <Upload className="h-4 w-4" />
                    <span className="hidden sm:inline">Import</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Import Travel Bookings</DialogTitle>
                  </DialogHeader>
                  <ImportBookingsForm
                    onSubmit={(data) => importBookingsMutation.mutate(data)}
                    isLoading={importBookingsMutation.isPending}
                  />
                </DialogContent>
              </Dialog>
              <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                <DialogTrigger asChild>
                  <Button className="gap-2 flex-1 sm:flex-none">
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">Add Booking</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editingBooking ? "Edit Booking" : "Add New Booking"}
                    </DialogTitle>
                  </DialogHeader>
                  <AddBookingForm
                    bookingType={selectedBookingType}
                    onBookingTypeChange={setSelectedBookingType}
                    onSubmit={(data) => {
                    if (editingBooking) {
                      updateBookingMutation.mutate({ id: editingBooking.id, ...data });
                    } else {
                      addBookingMutation.mutate(data);
                    }
                  }}
                  editingBooking={editingBooking}
                  isLoading={addBookingMutation.isPending || updateBookingMutation.isPending}
                />
              </DialogContent>
            </Dialog>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-foreground">{sortedBookings.length}</div>
              <div className="text-sm text-muted-foreground">Total Bookings</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-blue-600">{upcomingBookings.length}</div>
              <div className="text-sm text-muted-foreground">Upcoming</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">{pastBookings.length}</div>
              <div className="text-sm text-muted-foreground">Completed</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-purple-600">{groupedBookings.length}</div>
              <div className="text-sm text-muted-foreground">Trips</div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="trips">Trips</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
          </TabsList>

          <TabsContent value="timeline" className="space-y-4">
            <TimelineView bookings={sortedBookings} onEdit={handleEditBooking} onDelete={handleDeleteBooking} />
          </TabsContent>

          <TabsContent value="trips" className="space-y-4">
            <TripsView tripGroups={groupedBookings} onEdit={handleEditBooking} onDelete={handleDeleteBooking} />
          </TabsContent>

          <TabsContent value="upcoming" className="space-y-4">
            <BookingsListView bookings={upcomingBookings} onEdit={handleEditBooking} onDelete={handleDeleteBooking} />
          </TabsContent>

          <TabsContent value="past" className="space-y-4">
            <BookingsListView bookings={pastBookings} onEdit={handleEditBooking} onDelete={handleDeleteBooking} />
          </TabsContent>
        </Tabs>

        {isLoading && (
          <div className="text-center py-8">
            <div className="text-muted-foreground">Loading your travel bookings...</div>
          </div>
        )}

        {!isLoading && sortedBookings.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Plane className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Travel Bookings Yet</h3>
              <p className="text-muted-foreground mb-4">
                Start organizing your trips by adding your flight, hotel, and car rental confirmations
              </p>
              <Button onClick={() => setShowAddDialog(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                Add Your First Booking
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

// Helper function to group bookings by trip
function groupBookingsByTrip(bookings: TravelBooking[]) {
  const trips: { startDate: string; endDate: string; bookings: TravelBooking[] }[] = [];
  
  bookings.forEach(booking => {
    // Find existing trip that this booking could belong to
    const existingTrip = trips.find(trip => {
      const bookingStart = parseISO(booking.startDate);
      const tripStart = parseISO(trip.startDate);
      const tripEnd = parseISO(trip.endDate);
      
      // Check if booking falls within 7 days of existing trip
      const daysDiff = Math.abs((bookingStart.getTime() - tripStart.getTime()) / (1000 * 60 * 60 * 24));
      return daysDiff <= 7;
    });
    
    if (existingTrip) {
      existingTrip.bookings.push(booking);
      // Update trip date range
      const bookingEnd = booking.endDate || booking.startDate;
      if (booking.startDate < existingTrip.startDate) {
        existingTrip.startDate = booking.startDate;
      }
      if (bookingEnd > existingTrip.endDate) {
        existingTrip.endDate = bookingEnd;
      }
    } else {
      // Create new trip
      trips.push({
        startDate: booking.startDate,
        endDate: booking.endDate || booking.startDate,
        bookings: [booking]
      });
    }
  });
  
  return trips.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

// Timeline View Component
function TimelineView({ bookings, onEdit, onDelete }: {
  bookings: TravelBooking[];
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="space-y-4">
      {bookings.map((booking, index) => (
        <BookingCard 
          key={booking.id} 
          booking={booking} 
          onEdit={onEdit}
          onDelete={onDelete}
          showDate={index === 0 || format(parseISO(booking.startDate), 'yyyy-MM-dd') !== format(parseISO(bookings[index - 1].startDate), 'yyyy-MM-dd')}
        />
      ))}
    </div>
  );
}

// Trips View Component
function TripsView({ tripGroups, onEdit, onDelete }: {
  tripGroups: { startDate: string; endDate: string; bookings: TravelBooking[] }[];
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="space-y-6">
      {tripGroups.map((trip, index) => (
        <Card key={index}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Trip {index + 1}
              <Badge variant="outline">
                {format(parseISO(trip.startDate), 'MMM d')} - {format(parseISO(trip.endDate), 'MMM d, yyyy')}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {trip.bookings.map(booking => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onEdit={onEdit}
                onDelete={onDelete}
                compact={true}
              />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// Bookings List View Component
function BookingsListView({ bookings, onEdit, onDelete }: {
  bookings: TravelBooking[];
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="space-y-4">
      {bookings.map(booking => (
        <BookingCard 
          key={booking.id} 
          booking={booking} 
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

// Booking Card Component
function BookingCard({ 
  booking, 
  onEdit, 
  onDelete, 
  showDate = true, 
  compact = false 
}: {
  booking: TravelBooking;
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
  showDate?: boolean;
  compact?: boolean;
}) {
  const getBookingIcon = (type: BookingType) => {
    switch (type) {
      case 'flight': return <Plane className="h-5 w-5" />;
      case 'hotel': return <Hotel className="h-5 w-5" />;
      case 'car': return <Car className="h-5 w-5" />;
      default: return <MapPin className="h-5 w-5" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-green-100 text-green-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-2">
      {showDate && !compact && (
        <div className="text-sm font-medium text-muted-foreground">
          {format(parseISO(booking.startDate), 'EEEE, MMMM d, yyyy')}
        </div>
      )}
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <div className="text-blue-600">
                {getBookingIcon(booking.type)}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-foreground truncate">{booking.title}</h3>
                  <Badge variant="outline" className={getStatusColor(booking.status)}>
                    {booking.status}
                  </Badge>
                </div>
                
                <div className="space-y-1 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    {format(parseISO(booking.startDate), 'MMM d, yyyy')}
                    {booking.startTime && ` at ${booking.startTime}`}
                    {booking.endDate && ` - ${format(parseISO(booking.endDate), 'MMM d, yyyy')}`}
                    {booking.endTime && ` at ${booking.endTime}`}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    {booking.location}
                  </div>
                  
                  {booking.confirmationNumber && (
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Confirmation: {booking.confirmationNumber}
                    </div>
                  )}
                </div>
                
                {booking.notes && (
                  <div className="mt-2 text-sm text-muted-foreground">
                    {booking.notes}
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => onEdit(booking)}>
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onDelete(booking.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Add Booking Form Component
function AddBookingForm({ 
  bookingType, 
  onBookingTypeChange, 
  onSubmit, 
  editingBooking,
  isLoading 
}: {
  bookingType: BookingType;
  onBookingTypeChange: (type: BookingType) => void;
  onSubmit: (data: any) => void;
  editingBooking: TravelBooking | null;
  isLoading: boolean;
}) {
  const getSchema = () => {
    switch (bookingType) {
      case 'flight': return flightSchema;
      case 'hotel': return hotelSchema;
      case 'car': return carSchema;
      default: return z.object({
        title: z.string().min(1, "Title required"),
        confirmationNumber: z.string().min(1, "Confirmation number required"),
        startDate: z.string().min(1, "Date required"),
        location: z.string().min(1, "Location required"),
        notes: z.string().optional(),
      });
    }
  };

  const form = useForm({
    resolver: zodResolver(getSchema()),
    defaultValues: editingBooking ? getDefaultValues(editingBooking) : {},
  });

  const handleSubmit = (data: any) => {
    const bookingData = formatBookingData(data, bookingType);
    onSubmit(bookingData);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        {/* Booking Type Selector */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Booking Type</label>
          <Select value={bookingType} onValueChange={onBookingTypeChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="flight">Flight</SelectItem>
              <SelectItem value="hotel">Hotel</SelectItem>
              <SelectItem value="car">Car Rental</SelectItem>
              <SelectItem value="activity">Activity</SelectItem>
              <SelectItem value="restaurant">Restaurant</SelectItem>
              <SelectItem value="transport">Transport</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Dynamic form fields based on booking type */}
        {bookingType === 'flight' && <FlightForm form={form} />}
        {bookingType === 'hotel' && <HotelForm form={form} />}
        {bookingType === 'car' && <CarForm form={form} />}
        {(bookingType === 'activity' || bookingType === 'restaurant' || bookingType === 'transport') && (
          <GenericForm form={form} />
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={() => form.reset()}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? "Saving..." : editingBooking ? "Update Booking" : "Add Booking"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

// Flight Form Fields
function FlightForm({ form }: { form: any }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Flight Title</FormLabel>
              <FormControl>
                <Input placeholder="e.g., NYC to LAX" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmationNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirmation Number</FormLabel>
              <FormControl>
                <Input placeholder="e.g., ABC123" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="airline"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Airline</FormLabel>
              <FormControl>
                <Input placeholder="e.g., American Airlines" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="flightNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Flight Number</FormLabel>
              <FormControl>
                <Input placeholder="e.g., AA123" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <Separator />
      <h4 className="font-semibold">Departure</h4>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="departure.airport"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Airport Code</FormLabel>
              <FormControl>
                <Input placeholder="e.g., JFK" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="departure.city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>City</FormLabel>
              <FormControl>
                <Input placeholder="e.g., New York" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="departure.date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="departure.time"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Time</FormLabel>
              <FormControl>
                <Input type="time" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <Separator />
      <h4 className="font-semibold">Arrival</h4>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="arrival.airport"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Airport Code</FormLabel>
              <FormControl>
                <Input placeholder="e.g., LAX" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="arrival.city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>City</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Los Angeles" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="arrival.date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="arrival.time"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Time</FormLabel>
              <FormControl>
                <Input type="time" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="seat"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Seat (Optional)</FormLabel>
            <FormControl>
              <Input placeholder="e.g., 12A" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (Optional)</FormLabel>
            <FormControl>
              <Textarea placeholder="Additional notes..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

// Hotel Form Fields
function HotelForm({ form }: { form: any }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Hotel Name</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Hilton Garden Inn" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmationNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirmation Number</FormLabel>
              <FormControl>
                <Input placeholder="e.g., HTL123456" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="checkInDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Check-in Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="checkOutDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Check-out Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Hotel Address</FormLabel>
            <FormControl>
              <Input placeholder="e.g., 123 Main St" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>City</FormLabel>
              <FormControl>
                <Input placeholder="e.g., New York" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="guestCount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Number of Guests</FormLabel>
              <FormControl>
                <Input type="number" min="1" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="roomType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Room Type (Optional)</FormLabel>
            <FormControl>
              <Input placeholder="e.g., King Suite" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (Optional)</FormLabel>
            <FormControl>
              <Textarea placeholder="Additional notes..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

// Car Form Fields
function CarForm({ form }: { form: any }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Car Rental Company</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Hertz" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmationNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirmation Number</FormLabel>
              <FormControl>
                <Input placeholder="e.g., CAR123456" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="pickupDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pickup Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="returnDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Return Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="pickupLocation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pickup Location</FormLabel>
              <FormControl>
                <Input placeholder="e.g., JFK Airport" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="returnLocation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Return Location</FormLabel>
              <FormControl>
                <Input placeholder="e.g., LAX Airport" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="carType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Car Type (Optional)</FormLabel>
            <FormControl>
              <Input placeholder="e.g., Economy, SUV" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (Optional)</FormLabel>
            <FormControl>
              <Textarea placeholder="Additional notes..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

// Generic Form Fields
function GenericForm({ form }: { form: any }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Dinner at Restaurant" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmationNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirmation Number</FormLabel>
              <FormControl>
                <Input placeholder="e.g., RES123456" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="startDate"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Date</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="location"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Location</FormLabel>
            <FormControl>
              <Input placeholder="e.g., Central Park, NYC" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (Optional)</FormLabel>
            <FormControl>
              <Textarea placeholder="Additional notes..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

// Helper functions
function getDefaultValues(booking: TravelBooking) {
  if (booking.type === 'flight') {
    return {
      title: booking.title,
      confirmationNumber: booking.confirmationNumber,
      airline: booking.details.airline,
      flightNumber: booking.details.flightNumber,
      departure: booking.details.departure,
      arrival: booking.details.arrival,
      seat: booking.details.seat,
      notes: booking.notes,
    };
  }
  // Add other booking types...
  return {};
}

function formatBookingData(data: any, type: BookingType) {
  const baseData = {
    type,
    status: 'confirmed' as const,
  };

  if (type === 'flight') {
    return {
      ...baseData,
      title: data.title,
      confirmationNumber: data.confirmationNumber,
      startDate: data.departure.date,
      endDate: data.arrival.date,
      startTime: data.departure.time,
      endTime: data.arrival.time,
      location: `${data.departure.city} → ${data.arrival.city}`,
      notes: data.notes,
      details: {
        airline: data.airline,
        flightNumber: data.flightNumber,
        departure: data.departure,
        arrival: data.arrival,
        seat: data.seat,
      },
    };
  }

  if (type === 'hotel') {
    return {
      ...baseData,
      title: data.title,
      confirmationNumber: data.confirmationNumber,
      startDate: data.checkInDate,
      endDate: data.checkOutDate,
      location: `${data.address}, ${data.city}`,
      notes: data.notes,
      details: {
        address: data.address,
        city: data.city,
        roomType: data.roomType,
        guestCount: data.guestCount,
      },
    };
  }

  if (type === 'car') {
    return {
      ...baseData,
      title: data.title,
      confirmationNumber: data.confirmationNumber,
      startDate: data.pickupDate,
      endDate: data.returnDate,
      location: `${data.pickupLocation} → ${data.returnLocation}`,
      notes: data.notes,
      details: {
        pickupLocation: data.pickupLocation,
        returnLocation: data.returnLocation,
        carType: data.carType,
      },
    };
  }

  // Generic booking
  return {
    ...baseData,
    title: data.title,
    confirmationNumber: data.confirmationNumber,
    startDate: data.startDate,
    location: data.location,
    notes: data.notes,
    details: {},
  };
}

// Import schema for parsing text/file content
const importSchema = z.object({
  content: z.string().min(1, "Import content required"),
  importType: z.enum(["text", "email", "file"]),
});

// Enhanced Import Bookings Form with Trip Management
function ImportBookingsForm({ 
  onSubmit, 
  isLoading 
}: { 
  onSubmit: (data: any) => void;
  isLoading: boolean;
}) {
  const [importType, setImportType] = useState<"text" | "email" | "file">("text");
  const [fileContent, setFileContent] = useState("");
  const [showTripOptions, setShowTripOptions] = useState(false);
  const [tripName, setTripName] = useState("");
  const [createNewTrip, setCreateNewTrip] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState<number | null>(null);
  const [parsedBookings, setParsedBookings] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const form = useForm({
    resolver: zodResolver(importSchema),
    defaultValues: {
      content: "",
      importType: "text" as const,
    },
  });

  // Fetch existing trips for merging options
  const { data: existingTrips = [] } = useQuery({
    queryKey: ["/api/trips"],
    enabled: showTripOptions && !createNewTrip
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setFileContent(content);
        form.setValue("content", content);
      };
      reader.readAsText(file);
    }
  };

  const handleParseBookings = async (data: any) => {
    setIsProcessing(true);
    try {
      const response = await fetch("/api/bookings/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: data.content,
          importType: data.importType
        })
      });

      if (!response.ok) throw new Error("Failed to parse bookings");
      
      const bookings = await response.json();
      setParsedBookings(bookings);
      
      if (bookings.length > 0) {
        // Auto-generate trip name from destinations and dates
        const destinations = Array.from(new Set(bookings.map((b: any) => b.location).filter(Boolean)));
        const dates = bookings.map((b: any) => b.startDate).filter(Boolean).sort();
        const startDate = dates[0];
        const suggestedName = destinations.length > 0 && startDate 
          ? `${destinations.slice(0, 2).join(' & ')} - ${format(parseISO(startDate), 'MMM yyyy')}`
          : `Trip - ${format(new Date(), 'MMM dd, yyyy')}`;
        
        setTripName(suggestedName);
        setShowTripOptions(true);
      }
    } catch (error) {
      console.error("Parse error:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFinalImport = async () => {
    if (parsedBookings.length === 0) return;

    try {
      if (createNewTrip && tripName.trim()) {
        // Create new trip with bookings using enhanced API
        await onSubmit({
          tripName: tripName.trim(),
          bookings: parsedBookings,
          useTrip: true
        });
      } else if (!createNewTrip && selectedTrip) {
        // Add bookings to existing trip
        await onSubmit({
          tripId: selectedTrip,
          bookings: parsedBookings,
          useTrip: true
        });
      } else {
        // Import without trip organization
        await onSubmit({
          bookings: parsedBookings,
          useTrip: false
        });
      }

      // Reset form
      form.reset();
      setFileContent("");
      setTripName("");
      setParsedBookings([]);
      setShowTripOptions(false);
      setCreateNewTrip(true);
      setSelectedTrip(null);
    } catch (error) {
      console.error("Final import error:", error);
    }
  };

  const handleSubmit = (data: any) => {
    if (showTripOptions) {
      handleFinalImport();
    } else {
      handleParseBookings({
        ...data,
        importType,
      });
    }
  };

  return (
    <div className="space-y-6">
      {!showTripOptions ? (
        <>
          <div className="text-sm text-muted-foreground">
            Import your travel bookings from confirmation emails, text files, or paste booking details directly.
          </div>

          {/* Import Type Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Import Source</label>
            <Tabs value={importType} onValueChange={(value) => setImportType(value as any)}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="text">Text/Notes</TabsTrigger>
                <TabsTrigger value="email">Email</TabsTrigger>
                <TabsTrigger value="file">File Upload</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              {importType === "file" ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Upload File</label>
                  <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
                    <FileX className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Upload booking confirmations (.txt, .pdf, .html)
                    </p>
                    <input
                      type="file"
                      accept=".txt,.pdf,.html,.eml"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload"
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => document.getElementById('file-upload')?.click()}
                    >
                      Choose File
                    </Button>
                    {fileContent && (
                      <div className="text-sm text-muted-foreground mt-2">
                        File loaded successfully ({fileContent.length} characters)
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {importType === "email" 
                          ? "Paste Email Content" 
                          : "Paste Booking Details"
                        }
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder={
                            importType === "email"
                              ? "Paste your booking confirmation email here..."
                              : "Paste your booking details here (flight numbers, hotel reservations, etc.)"
                          }
                          className="min-h-[200px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <div className="bg-muted/50 p-4 rounded-lg">
                <h4 className="font-medium mb-2">Supported Formats:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Flight confirmations with airline, flight numbers, dates</li>
                  <li>• Hotel bookings with check-in/out dates and addresses</li>
                  <li>• Car rental reservations with pickup/return details</li>
                  <li>• Activity bookings with dates and locations</li>
                  <li>• Restaurant reservations with date, time, and location</li>
                </ul>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="submit" disabled={isProcessing || isLoading}>
                  {isProcessing ? "Processing..." : "Add my trip"}
                </Button>
              </div>
            </form>
          </Form>
        </>
      ) : (
        <>
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-semibold mb-2">Organize Your Bookings</h3>
              <p className="text-sm text-muted-foreground">
                Found {parsedBookings.length} booking{parsedBookings.length !== 1 ? 's' : ''}. 
                How would you like to organize them?
              </p>
            </div>

            {/* Booking Preview */}
            <div className="bg-muted/30 p-4 rounded-lg max-h-48 overflow-y-auto">
              <h4 className="text-sm font-medium mb-2">Parsed Bookings:</h4>
              <div className="space-y-2">
                {parsedBookings.map((booking, index) => (
                  <div key={index} className="text-sm bg-background p-2 rounded border">
                    <div className="font-medium">{booking.title}</div>
                    <div className="text-muted-foreground">
                      {booking.type} • {booking.location} • {format(parseISO(booking.startDate), 'MMM d, yyyy')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Trip Organization Options */}
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={createNewTrip ? "default" : "outline"}
                  onClick={() => setCreateNewTrip(true)}
                  className="flex-1"
                >
                  Create New Trip
                </Button>
                <Button
                  type="button"
                  variant={!createNewTrip ? "default" : "outline"}
                  onClick={() => setCreateNewTrip(false)}
                  className="flex-1"
                >
                  Add to Existing Trip
                </Button>
              </div>

              {createNewTrip ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Trip Name</label>
                  <Input
                    value={tripName}
                    onChange={(e) => setTripName(e.target.value)}
                    placeholder="Enter a name for your trip"
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Give your trip a memorable name to easily find it later
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Select Existing Trip</label>
                  <Select value={selectedTrip?.toString()} onValueChange={(value) => setSelectedTrip(parseInt(value))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a trip to add bookings to" />
                    </SelectTrigger>
                    <SelectContent>
                      {existingTrips.map((trip: any) => (
                        <SelectItem key={trip.id} value={trip.id.toString()}>
                          {trip.name}
                          <span className="text-muted-foreground ml-2">
                            ({format(parseISO(trip.startDate), 'MMM yyyy')})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowTripOptions(false);
                  setParsedBookings([]);
                  setTripName("");
                }}
              >
                Back to Import
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleFinalImport()}
                  disabled={isLoading}
                >
                  Import Without Trip
                </Button>
                <Button
                  type="button"
                  onClick={() => handleFinalImport()}
                  disabled={isLoading || (createNewTrip && !tripName.trim()) || (!createNewTrip && !selectedTrip)}
                >
                  {isLoading ? "Importing..." : 
                   createNewTrip ? "Create Trip & Import" : "Add to Trip"}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}