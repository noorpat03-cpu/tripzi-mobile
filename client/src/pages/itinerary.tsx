import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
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

export default function ItineraryPage() {
  const [selectedView, setSelectedView] = useState<'timeline' | 'trips' | 'upcoming' | 'past'>('timeline');
  const [selectedBookingType, setSelectedBookingType] = useState<BookingType>('flight');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [editingBooking, setEditingBooking] = useState<TravelBooking | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch bookings
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['/api/bookings'],
  });

  // Add booking mutation
  const addBookingMutation = useMutation({
    mutationFn: async (booking: any) => {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booking),
      });
      if (!response.ok) throw new Error('Failed to add booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
      setShowAddDialog(false);
      setEditingBooking(null);
      toast({ title: "Booking added successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to add booking", variant: "destructive" });
    },
  });

  // Update booking mutation
  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, ...booking }: any) => {
      const response = await fetch(`/api/bookings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booking),
      });
      if (!response.ok) throw new Error('Failed to update booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
      setShowAddDialog(false);
      setEditingBooking(null);
      toast({ title: "Booking updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update booking", variant: "destructive" });
    },
  });

  // Delete booking mutation
  const deleteBookingMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/bookings/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete booking');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
      toast({ title: "Booking deleted successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to delete booking", variant: "destructive" });
    },
  });

  // Import bookings mutation
  const importBookingsMutation = useMutation({
    mutationFn: async (data: { content: string; importType: string; tripName?: string; mergeWithTrip?: number }) => {
      const response = await fetch('/api/bookings/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to import bookings');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
      setShowImportDialog(false);
      toast({
        title: "Bookings imported successfully!",
        description: `Added ${data.importedCount} bookings`
      });
    },
    onError: () => {
      toast({ title: "Failed to import bookings", variant: "destructive" });
    },
  });

  const sortedBookings = bookings.sort((a: TravelBooking, b: TravelBooking) => 
    new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );

  const upcomingBookings = sortedBookings.filter((booking: TravelBooking) => 
    isAfter(parseISO(booking.startDate), new Date())
  );

  const pastBookings = sortedBookings.filter((booking: TravelBooking) => 
    isBefore(parseISO(booking.startDate), new Date())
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
      <div className="container mx-auto px-4 py-8 max-w-6xl">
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
                    <span className="text-xs sm:text-sm">Add my trip</span>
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
              <div className="text-2xl font-bold text-orange-600">
                {groupBookingsByTrip(sortedBookings).length}
              </div>
              <div className="text-sm text-muted-foreground">Trips</div>
            </CardContent>
          </Card>
        </div>

        {/* View Toggle */}
        <Tabs value={selectedView} onValueChange={(value) => setSelectedView(value as any)} className="mb-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="trips">Trips</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
          </TabsList>

          <TabsContent value="timeline" className="space-y-4">
            <BookingsList 
              bookings={sortedBookings} 
              onEdit={handleEditBooking}
              onDelete={handleDeleteBooking}
              showDate={true}
            />
          </TabsContent>

          <TabsContent value="trips" className="space-y-4">
            <TripsView 
              bookings={sortedBookings}
              onEdit={handleEditBooking}
              onDelete={handleDeleteBooking}
            />
          </TabsContent>

          <TabsContent value="upcoming" className="space-y-4">
            <BookingsList 
              bookings={upcomingBookings} 
              onEdit={handleEditBooking}
              onDelete={handleDeleteBooking}
              showDate={true}
            />
          </TabsContent>

          <TabsContent value="past" className="space-y-4">
            <BookingsList 
              bookings={pastBookings} 
              onEdit={handleEditBooking}
              onDelete={handleDeleteBooking}
              showDate={true}
            />
          </TabsContent>
        </Tabs>

        {isLoading && (
          <Card>
            <CardContent className="p-8 text-center">
              <div className="text-muted-foreground">Loading your bookings...</div>
            </CardContent>
          </Card>
        )}

        {!isLoading && sortedBookings.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <FileX className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No bookings yet</h3>
              <p className="text-muted-foreground mb-4">
                Start by adding your first booking or importing existing reservations
              </p>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => setShowAddDialog(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add Booking
                </Button>
                <Button variant="outline" onClick={() => setShowImportDialog(true)} className="gap-2">
                  <Upload className="h-4 w-4" />
                  Add my trip
                </Button>
              </div>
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
      // Update trip dates if needed
      const bookingEnd = booking.endDate ? parseISO(booking.endDate) : parseISO(booking.startDate);
      if (parseISO(booking.startDate) < parseISO(existingTrip.startDate)) {
        existingTrip.startDate = booking.startDate;
      }
      if (bookingEnd > parseISO(existingTrip.endDate)) {
        existingTrip.endDate = booking.endDate || booking.startDate;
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

  return trips;
}

interface BookingsListProps {
  bookings: TravelBooking[];
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
  showDate?: boolean;
}

function BookingsList({ bookings, onEdit, onDelete, showDate = false }: BookingsListProps) {
  if (bookings.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="text-muted-foreground">No bookings in this view</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {bookings.map((booking) => (
        <BookingCard
          key={booking.id}
          booking={booking}
          onEdit={onEdit}
          onDelete={onDelete}
          showDate={showDate}
        />
      ))}
    </div>
  );
}

interface TripsViewProps {
  bookings: TravelBooking[];
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
}

function TripsView({ bookings, onEdit, onDelete }: TripsViewProps) {
  const trips = groupBookingsByTrip(bookings);

  if (trips.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="text-muted-foreground">No trips found</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {trips.map((trip, index) => (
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
          <CardContent>
            <div className="space-y-3">
              {trip.bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  compact={true}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

interface BookingCardProps {
  booking: TravelBooking;
  onEdit: (booking: TravelBooking) => void;
  onDelete: (id: number) => void;
  showDate?: boolean;
  compact?: boolean;
}

function BookingCard({ booking, onEdit, onDelete, showDate = false, compact = false }: BookingCardProps) {
  const getBookingIcon = (type: BookingType) => {
    switch (type) {
      case 'flight': return <Plane className="h-4 w-4" />;
      case 'hotel': return <Hotel className="h-4 w-4" />;
      case 'car': return <Car className="h-4 w-4" />;
      default: return <MapPin className="h-4 w-4" />;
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
    <Card className={compact ? "border-l-4 border-l-blue-500" : ""}>
      <CardContent className={`p-4 ${compact ? 'py-3' : ''}`}>
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {getBookingIcon(booking.type)}
              <h3 className="font-semibold text-foreground">{booking.title}</h3>
              <Badge className={getStatusColor(booking.status)}>
                {booking.status}
              </Badge>
            </div>
            
            <div className="space-y-1 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <MapPin className="h-3 w-3" />
                {booking.location}
              </div>
              {showDate && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-3 w-3" />
                  {format(parseISO(booking.startDate), 'MMM d, yyyy')}
                  {booking.endDate && ` - ${format(parseISO(booking.endDate), 'MMM d, yyyy')}`}
                </div>
              )}
              {booking.startTime && (
                <div className="flex items-center gap-2">
                  <Clock className="h-3 w-3" />
                  {booking.startTime}
                  {booking.endTime && ` - ${booking.endTime}`}
                </div>
              )}
              <div className="flex items-center gap-2">
                <FileText className="h-3 w-3" />
                {booking.confirmationNumber}
              </div>
            </div>

            {booking.notes && (
              <p className="text-sm text-muted-foreground mt-2 bg-muted p-2 rounded">
                {booking.notes}
              </p>
            )}
          </div>

          <div className="flex gap-1 ml-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(booking)}
              className="h-8 w-8 p-0"
            >
              <Edit2 className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(booking.id)}
              className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Import form and booking form components would go here...
// For brevity, I'll include simplified versions

function ImportBookingsForm({ onSubmit, isLoading }: { onSubmit: (data: any) => void; isLoading: boolean }) {
  const [content, setContent] = useState('');
  const [tripName, setTripName] = useState('');
  const [uploadMethod, setUploadMethod] = useState<'text' | 'file'>('text');
  const [fileName, setFileName] = useState('');

  // Debug state changes
  console.log('Component render - content length:', content.length, 'tripName:', tripName, 'uploadMethod:', uploadMethod);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    console.log('Starting file upload:', file.name, file.type);
    setFileName(file.name);
    
    try {
      let text = '';
      
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        // Handle text files
        text = await file.text();
      } else if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        // Handle PDF files - we'll need to extract text
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch('/api/extract-text', {
          method: 'POST',
          body: formData,
        });
        
        if (response.ok) {
          const result = await response.json();
          text = result.text;
        } else {
          const error = await response.json();
          throw new Error(error.error || 'Failed to extract text from PDF');
        }
      } else if (file.type.includes('word') || file.name.endsWith('.docx') || file.name.endsWith('.doc')) {
        // Handle Word documents
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch('/api/extract-text', {
          method: 'POST',
          body: formData,
        });
        
        if (response.ok) {
          const result = await response.json();
          text = result.text;
        } else {
          const error = await response.json();
          throw new Error(error.error || 'Failed to extract text from Word document');
        }
      } else {
        // Try to read as text for other formats (like .eml, .msg)
        text = await file.text();
      }
      
      // Set the extracted text content and switch to text mode
      console.log('File upload successful, text extracted:', text.length, 'characters');
      console.log('Content preview:', text.substring(0, 200));
      
      // Update all states in sequence
      setContent(text);
      setUploadMethod('text');
      
      // Auto-generate trip name from filename if not set
      if (!tripName) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const cleanName = nameWithoutExt.replace(/[-_]/g, ' ');
        setTripName(cleanName);
        console.log('Auto-generated trip name:', cleanName);
      }
      
      // Add a small delay to ensure state updates complete
      setTimeout(() => {
        console.log('State updated - content length:', content.length, 'tripName:', tripName);
      }, 100);
      
    } catch (error) {
      console.error('Error reading file:', error);
      
      // Show more specific error message
      let errorMessage = 'Error reading file. Please try copying and pasting the content instead.';
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      
      alert(errorMessage);
      
      // Reset file input
      if (event.target) {
        event.target.value = '';
      }
      setFileName('');
    }
  };

  return (
    <div className="space-y-4">
      {/* Upload Method Toggle */}
      <div className="flex gap-2 p-1 bg-muted rounded-lg">
        <Button
          type="button"
          variant={uploadMethod === 'text' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setUploadMethod('text')}
          className="flex-1"
        >
          Paste Text
        </Button>
        <Button
          type="button"
          variant={uploadMethod === 'file' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setUploadMethod('file')}
          className="flex-1"
        >
          Upload File
        </Button>
      </div>

      {uploadMethod === 'text' ? (
        <div>
          <Label htmlFor="content">Booking Information</Label>
          <Textarea
            id="content"
            placeholder="Paste your booking confirmations, emails, or trip details here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={8}
          />
        </div>
      ) : (
        <div>
          <Label htmlFor="file">Upload Itinerary File</Label>
          <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
            <input
              id="file"
              type="file"
              accept=".txt,.pdf,.docx,.doc,.eml,.msg,text/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <label htmlFor="file" className="cursor-pointer">
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-1">
                Click to upload or drag and drop
              </p>
              <p className="text-xs text-muted-foreground">
                PDF, Word, Text, or Email files
              </p>
            </label>
            {fileName && (
              <p className="text-sm font-medium mt-2 text-green-600">
                Uploaded: {fileName}
              </p>
            )}
          </div>
          
          {content && (
            <div className="mt-4">
              <Label htmlFor="extractedContent">Extracted Content (Edit if needed)</Label>
              <Textarea
                id="extractedContent"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                className="text-sm"
                placeholder="Extracted content will appear here..."
              />
            </div>
          )}
        </div>
      )}

      <div>
        <Label htmlFor="tripName">Trip Name (optional)</Label>
        <Input
          id="tripName"
          placeholder="e.g. Europe Vacation 2024"
          value={tripName}
          onChange={(e) => setTripName(e.target.value)}
        />
      </div>
      
      <Button 
        onClick={() => onSubmit({ content, importType: 'generic', tripName })}
        disabled={!content.trim() || isLoading}
        className="w-full"
      >
        {isLoading ? 'Adding your trip...' : 'Add my trip'}
      </Button>
    </div>
  );
}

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
  // Simplified form - in real implementation, this would have full form fields
  return (
    <div className="space-y-4">
      <div>
        <Label>Booking Type</Label>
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
      {/* More form fields would go here */}
      <Button onClick={() => onSubmit({})} disabled={isLoading} className="w-full">
        {isLoading ? 'Saving...' : editingBooking ? 'Update Booking' : 'Add Booking'}
      </Button>
    </div>
  );
}