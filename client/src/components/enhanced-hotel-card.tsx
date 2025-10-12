import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Hotel, 
  MapPin,
  ChevronDown,
  ChevronUp,
  Edit2,
  Save,
  X,
  Calendar,
  Clock
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface EnhancedHotelCardProps {
  bookingId: number;
}

export function EnhancedHotelCard({ bookingId }: EnhancedHotelCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedConfirmation, setEditedConfirmation] = useState("");

  const { data: booking } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
  });

  const updateConfirmationMutation = useMutation({
    mutationFn: async (confirmationNumber: string) => {
      return await apiRequest(`/api/travel-bookings/${bookingId}`, {
        method: 'PUT',
        body: JSON.stringify({ confirmationNumber }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      setIsEditing(false);
    },
  });

  if (!booking) return null;

  const details = booking.details || {};
  const isGeneratedConfirmation = booking.confirmationNumber?.startsWith('CONF');
  
  const statusColors = {
    confirmed: "bg-green-500 text-white",
    pending: "bg-yellow-500 text-white",
    cancelled: "bg-red-500 text-white",
  };

  return (
    <Card className="border-sky-200 dark:border-sky-800 overflow-hidden" data-testid={`card-hotel-${bookingId}`}>
      {/* Hotel Brand Bar */}
      <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-600" />
      
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            {/* Hotel Name */}
            <div className="flex items-center gap-2 mb-1">
              <Hotel className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-xl font-bold">{booking.title}</h3>
            </div>
            
            {/* Property Type */}
            {details.propertyType && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {details.propertyType}
              </p>
            )}
            
            {/* Confirmation Number */}
            <div className="mt-2 flex items-center gap-2">
              {isEditing ? (
                <div className="flex gap-2 items-center">
                  <Input
                    value={editedConfirmation}
                    onChange={(e) => setEditedConfirmation(e.target.value.toUpperCase())}
                    placeholder="Confirmation"
                    className="h-7 w-32 font-mono text-xs"
                    data-testid="input-confirmation"
                  />
                  <Button 
                    size="sm" 
                    onClick={() => updateConfirmationMutation.mutate(editedConfirmation)}
                    disabled={updateConfirmationMutation.isPending}
                    className="h-7 px-2"
                  >
                    <Save className="h-3 w-3" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setIsEditing(false)}
                    className="h-7 px-2"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <>
                  <span className="text-xs text-gray-500">Confirmation:</span>
                  <code className={`text-xs font-mono px-2 py-0.5 rounded ${
                    isGeneratedConfirmation
                      ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200'
                      : 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-sky-200'
                  }`}>
                    {booking.confirmationNumber}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditedConfirmation(booking.confirmationNumber);
                      setIsEditing(true);
                    }}
                    className="h-6 w-6 p-0"
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Status Badge */}
          <Badge className={statusColors[booking.status as keyof typeof statusColors] || statusColors.confirmed}>
            {booking.status}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {/* Check-in/Check-out Dates */}
        <div className="space-y-3 mb-4">
          {booking.startDate && (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Check-in: {format(parseISO(booking.startDate), 'EEE, MMM d, yyyy')}
                {details.checkInTime && ` at ${details.checkInTime}`}
              </span>
            </div>
          )}
          
          {booking.endDate && (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Check-out: {format(parseISO(booking.endDate), 'EEE, MMM d, yyyy')}
                {details.checkOutTime && ` at ${details.checkOutTime}`}
              </span>
            </div>
          )}
        </div>

        {/* Address */}
        {booking.location && (
          <div className="mb-4">
            <a 
              href={`https://www.google.com/maps/search/${encodeURIComponent(booking.location)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 text-sm text-sky-600 dark:text-sky-400 hover:underline"
            >
              <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span className="line-clamp-2">{booking.location}</span>
            </a>
          </div>
        )}

        {/* Expandable Details */}
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between"
            data-testid="button-toggle-hotel-details"
          >
            <span className="text-sm font-medium">Hotel Details</span>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>

          {isExpanded && (
            <div className="mt-3 space-y-3 text-sm">
              {/* Room Type */}
              {details.roomType && (
                <div className="flex items-center gap-2">
                  <Hotel className="h-4 w-4 text-gray-400" />
                  <span>Room: {details.roomType}</span>
                </div>
              )}

              {/* Guests */}
              {details.guests && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 dark:text-gray-300">
                    Guests: {details.guests}
                  </span>
                </div>
              )}

              {/* Amenities */}
              {details.amenities && (
                <div className="text-gray-600 dark:text-gray-300">
                  <strong>Amenities:</strong> {details.amenities}
                </div>
              )}

              {/* Notes */}
              {booking.notes && booking.notes !== 'Imported from TripIt' && (
                <div className="text-gray-600 dark:text-gray-300 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                  {booking.notes}
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
