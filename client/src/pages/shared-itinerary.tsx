import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Plane, 
  Hotel, 
  Car, 
  Calendar, 
  Clock, 
  MapPin, 
  User,
  ExternalLink,
  Home
} from "lucide-react";
import { Link } from "wouter";
import PurviceLogo from "@/components/purvice-logo";
import type { TravelBooking } from "@shared/schema";

// Get URL parameters
function getUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  return {
    userId: urlParams.get('user'),
    tripsType: urlParams.get('trips')
  };
}

// Booking type icons
const getBookingIcon = (type: string) => {
  switch (type) {
    case 'flight': return <Plane className="h-4 w-4" />;
    case 'hotel': return <Hotel className="h-4 w-4" />;
    case 'car': return <Car className="h-4 w-4" />;
    default: return <Calendar className="h-4 w-4" />;
  }
};

// Booking type colors
const getBookingColor = (type: string) => {
  switch (type) {
    case 'flight': return 'bg-blue-500';
    case 'hotel': return 'bg-green-500';
    case 'car': return 'bg-orange-500';
    default: return 'bg-purple-500';
  }
};

// Trip group component for shared view
function SharedTripGroup({ tripGroup }: {
  tripGroup: { trip: any; bookings: TravelBooking[] };
}) {
  const sortedBookings = tripGroup.bookings.sort((a, b) => {
    const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
    const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
    return dateA.getTime() - dateB.getTime();
  });

  return (
    <Card className="p-6 bg-slate-50 dark:bg-slate-900">
      <div className="mb-4">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calendar className="h-5 w-5 text-red-600" />
          {tripGroup.trip?.name || 'Travel Itinerary'}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {sortedBookings.length} booking{sortedBookings.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="space-y-3">
        {sortedBookings.map((booking) => (
          <div key={booking.id} className="border rounded-lg p-4 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <div className={`p-2 rounded-lg ${getBookingColor(booking.type)} text-white`}>
                    {getBookingIcon(booking.type)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{booking.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Confirmation: {booking.confirmationNumber}
                    </p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(booking.startDate).toLocaleDateString()}</span>
                  </div>
                  {booking.startTime && (
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                      <Clock className="h-4 w-4" />
                      <span>{booking.startTime}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <MapPin className="h-4 w-4" />
                    <span>{booking.location}</span>
                  </div>
                </div>
                
                {booking.notes && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 italic">
                    {booking.notes}
                  </p>
                )}
              </div>
              
              <Badge variant="outline" className="ml-3">
                {booking.status}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function SharedItineraryPage() {
  const { userId, tripsType } = getUrlParams();
  const [isValidShare, setIsValidShare] = useState(false);

  // Validate share parameters
  useEffect(() => {
    if (userId && tripsType === 'public') {
      setIsValidShare(true);
    }
  }, [userId, tripsType]);

  // Fetch public bookings for the shared user
  const { data: bookings = [], isLoading, error } = useQuery<TravelBooking[]>({
    queryKey: ['/api/travel-bookings/public', userId],
    queryFn: async () => {
      const response = await fetch(`/api/travel-bookings/public?userId=${userId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch shared itinerary');
      }
      return response.json();
    },
    enabled: isValidShare && !!userId,
    retry: false
  });

  // Group bookings by trip
  const groupBookingsByTrip = (bookings: TravelBooking[]) => {
    const grouped: Record<string, { trip: any; bookings: TravelBooking[] }> = {};
    
    bookings.forEach(booking => {
      const tripKey = booking.tripId?.toString() || 'individual';
      
      if (!grouped[tripKey]) {
        grouped[tripKey] = {
          trip: booking.tripId ? { name: booking.details?.tripName || `Trip ${booking.tripId}` } : { name: 'Individual Bookings' },
          bookings: []
        };
      }
      
      grouped[tripKey].bookings.push(booking);
    });
    
    return Object.values(grouped);
  };

  const tripGroups = groupBookingsByTrip(bookings);

  if (!isValidShare) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center">
          <div className="mb-6">
            <ExternalLink className="h-16 w-16 mx-auto text-slate-400 mb-4" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Invalid Share Link</h1>
            <p className="text-slate-600 dark:text-slate-400">
              This shared itinerary link is not valid or has expired.
            </p>
          </div>
          
          <Link href="/">
            <Button className="w-full bg-red-600 hover:bg-red-700">
              <Home className="h-4 w-4 mr-2" />
              Go to Purvice Home
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading shared itinerary...</p>
        </div>
      </div>
    );
  }

  if (error || bookings.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center">
          <div className="mb-6">
            <Calendar className="h-16 w-16 mx-auto text-slate-400 mb-4" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">No Trips Found</h1>
            <p className="text-slate-600 dark:text-slate-400">
              This user hasn't shared any travel itineraries yet.
            </p>
          </div>
          
          <Link href="/">
            <Button className="w-full bg-red-600 hover:bg-red-700">
              <Home className="h-4 w-4 mr-2" />
              Go to Purvice Home
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <PurviceLogo className="h-8 w-8" />
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">Shared Travel Itinerary</h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Powered by Purvice - The World's Most Advanced AI Travel Platform
                </p>
              </div>
            </div>
            
            <Link href="/">
              <Button variant="outline" size="sm">
                <Home className="h-4 w-4 mr-2" />
                Purvice Home
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <User className="h-5 w-5 text-red-600" />
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Travel Plans</h2>
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            {tripGroups.length} trip{tripGroups.length !== 1 ? 's' : ''} • {bookings.length} total booking{bookings.length !== 1 ? 's' : ''}
          </p>
        </div>

        <Separator className="mb-8" />

        {/* Trip Groups */}
        <div className="space-y-6">
          {tripGroups.map((tripGroup, index) => (
            <SharedTripGroup key={index} tripGroup={tripGroup} />
          ))}
        </div>

        {/* Footer */}
        <div className="mt-12 text-center">
          <Card className="p-6 bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950 dark:to-orange-950 border-red-200 dark:border-red-800">
            <div className="flex items-center justify-center gap-3 mb-3">
              <PurviceLogo className="h-6 w-6" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Your Own Travel Plans</h3>
            </div>
            <p className="text-slate-600 dark:text-slate-400 mb-4">
              Import bookings, get AI-powered recommendations, and organize your trips like a pro.
            </p>
            <Link href="/auth">
              <Button className="bg-red-600 hover:bg-red-700">
                Get Started with Purvice
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}