import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Plane, 
  Clock, 
  MapPin,
  ChevronDown,
  ChevronUp,
  Edit2,
  Save,
  X,
  Luggage,
  User
} from "lucide-react";
import { format, parseISO, differenceInMinutes } from "date-fns";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface EnhancedFlightCardProps {
  bookingId: number;
}

export function EnhancedFlightCard({ bookingId }: EnhancedFlightCardProps) {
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
  
  // Parse flight details
  const departureAirport = details.departure?.airport || details.fromAirport || '';
  const arrivalAirport = details.arrival?.airport || details.toAirport || '';
  const departureTime = booking.startTime || details.departure?.time || '';
  const arrivalTime = details.arrival?.time || '';
  const airline = details.airline || '';
  const flightNumber = details.flightNumber || '';
  
  // Airline branding colors
  const airlineColors: { [key: string]: string } = {
    'Turkish Airlines': 'from-red-600 to-red-700',
    'EgyptAir': 'from-blue-600 to-indigo-700',
    'Ryanair': 'from-blue-500 to-sky-600',
    'United': 'from-blue-600 to-blue-700',
    'Emirates': 'from-red-500 to-red-600',
    'default': 'from-sky-500 to-blue-600',
  };
  
  const gradientClass = airlineColors[airline] || airlineColors['default'];
  
  // Calculate duration if we have both times
  const calculateDuration = () => {
    if (!departureTime || !arrivalTime || !booking.startDate) return null;
    
    try {
      const depDateTime = parseISO(`${booking.startDate}T${convertTo24Hour(departureTime)}`);
      const arrDateTime = parseISO(`${booking.endDate || booking.startDate}T${convertTo24Hour(arrivalTime)}`);
      const minutes = differenceInMinutes(arrDateTime, depDateTime);
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours}h ${mins}m`;
    } catch {
      return null;
    }
  };

  const convertTo24Hour = (time: string) => {
    const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return '12:00';
    let [, hours, minutes, period] = match;
    let hour = parseInt(hours);
    if (period.toUpperCase() === 'PM' && hour !== 12) hour += 12;
    if (period.toUpperCase() === 'AM' && hour === 12) hour = 0;
    return `${hour.toString().padStart(2, '0')}:${minutes}`;
  };

  const duration = calculateDuration();

  const statusColors = {
    scheduled: "bg-green-500 text-white",
    confirmed: "bg-green-500 text-white",
    delayed: "bg-yellow-500 text-white",
    cancelled: "bg-red-500 text-white",
  };

  return (
    <Card className="border-sky-200 dark:border-sky-800 overflow-hidden" data-testid={`card-flight-${bookingId}`}>
      {/* Airline Brand Bar */}
      <div className={`h-1.5 bg-gradient-to-r ${gradientClass}`} />
      
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            {/* Route Header with Animated Plane */}
            <div className="flex items-center gap-2 mb-1">
              <div className="relative">
                <Plane className={`h-5 w-5 text-sky-600 dark:text-sky-400 transform rotate-45 transition-transform hover:translate-x-1 hover:-translate-y-1`} />
              </div>
              <h3 className="text-xl font-bold">
                {departureAirport} → {arrivalAirport}
              </h3>
            </div>
            
            {/* Airline and Flight Number */}
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {flightNumber} {airline && `(${airline})`}
            </p>
            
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
          <Badge className={statusColors[booking.status as keyof typeof statusColors] || statusColors.scheduled}>
            {booking.status === 'confirmed' ? 'Scheduled' : booking.status}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {/* Date */}
        {booking.startDate && (
          <div className="text-sm text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">
            {format(parseISO(booking.startDate), 'EEE, MMM d')}
          </div>
        )}

        {/* Timeline View */}
        <div className="space-y-4">
          {/* Departure */}
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div className="w-3 h-3 rounded-full bg-sky-500 dark:bg-sky-400" />
              {arrivalTime && <div className="w-0.5 h-12 bg-sky-300 dark:bg-sky-600" />}
            </div>
            <div className="flex-1">
              <div className="text-sm text-gray-600 dark:text-gray-300">
                Depart {departureAirport} {booking.startDate && format(parseISO(booking.startDate), 'MMM d')}
              </div>
              <div className="text-2xl font-bold">{departureTime || '—'}</div>
              <button className="text-sm text-sky-600 dark:text-sky-400 hover:underline mt-1">
                Show {departureAirport} map
              </button>
            </div>
            {duration && (
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Duration {duration}
              </div>
            )}
          </div>

          {/* Arrival */}
          {arrivalTime && (
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-sky-500 dark:bg-sky-400" />
              </div>
              <div className="flex-1">
                <div className="text-sm text-gray-600 dark:text-gray-300">
                  Arrive {arrivalAirport} {booking.endDate && format(parseISO(booking.endDate), 'MMM d')}
                  {booking.endDate !== booking.startDate && ' (+1 day)'}
                </div>
                <div className="text-2xl font-bold">{arrivalTime}</div>
                <button className="text-sm text-sky-600 dark:text-sky-400 hover:underline mt-1">
                  Show {arrivalAirport} map
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Details */}
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full justify-between"
          >
            <span className="text-sm font-medium">Flight Details</span>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>

          {isExpanded && (
            <div className="mt-3 space-y-3 text-sm">
              {/* Airline & Flight Number (always show) */}
              {(airline || flightNumber) && (
                <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-200">
                    {airline} {flightNumber}
                  </span>
                </div>
              )}

              {/* Route */}
              {(departureAirport || arrivalAirport) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-gray-400" />
                  <a 
                    href={`https://www.google.com/maps/search/${departureAirport}+airport`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {departureAirport}
                  </a>
                  <span className="text-gray-400">→</span>
                  <a 
                    href={`https://www.google.com/maps/search/${arrivalAirport}+airport`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {arrivalAirport}
                  </a>
                </div>
              )}

              {/* Gate & Terminal */}
              {(details.gate || details.terminal) && (
                <div className="flex items-center gap-4">
                  {details.gate && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-gray-400" />
                      <span>Gate {details.gate}</span>
                    </div>
                  )}
                  {details.terminal && (
                    <span className="text-gray-600 dark:text-gray-300">
                      Terminal {details.terminal}
                    </span>
                  )}
                </div>
              )}

              {/* Baggage */}
              {details.baggage && (
                <div className="flex items-center gap-2">
                  <Luggage className="h-4 w-4 text-gray-400" />
                  <span>{details.baggage}</span>
                </div>
              )}

              {/* Class */}
              {details.class && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-gray-400" />
                  <span>{details.class}</span>
                </div>
              )}

              {/* Duration if available */}
              {duration && (
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <span>Flight time: {duration}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
