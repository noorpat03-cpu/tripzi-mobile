import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Plane, 
  MapPin, 
  Clock, 
  AlertTriangle, 
  CheckCircle,
  XCircle,
  Navigation,
  Gauge,
  Edit2,
  Save,
  X
} from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface FlightTrackingData {
  id: number;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  flightStatus: string;
  delayMinutes?: number;
  gate?: string;
  terminal?: string;
  lastPosition?: {
    latitude: number;
    longitude: number;
    altitude: number;
    velocity: number;
    heading: number;
    timestamp: number;
  };
  scheduledDepartureUtc: string;
  scheduledArrivalUtc: string;
  estimatedDepartureUtc?: string;
  estimatedArrivalUtc?: string;
  actualDepartureUtc?: string;
  actualArrivalUtc?: string;
}

interface FlightAlert {
  id: number;
  alertType: string;
  severity: string;
  title: string;
  message: string;
  aiSummary?: string;
  createdAt: string;
}

interface FlightTrackingCardProps {
  bookingId: number;
}

const statusColors = {
  scheduled: "bg-blue-500",
  delayed: "bg-yellow-500",
  boarding: "bg-green-500",
  departed: "bg-purple-500",
  in_air: "bg-sky-500",
  landed: "bg-emerald-500",
  cancelled: "bg-red-500",
  diverted: "bg-orange-500",
};

const severityColors = {
  info: "border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-100",
  warning: "border-yellow-500 bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-100",
  critical: "border-red-500 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100",
};

export function FlightTrackingCard({ bookingId }: FlightTrackingCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedConfirmation, setEditedConfirmation] = useState("");

  // Fetch the booking data to show basic flight info
  const { data: booking, refetch: refetchBooking } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
  });

  const { data: tracking, isLoading: trackingLoading } = useQuery<FlightTrackingData>({
    queryKey: [`/api/bookings/${bookingId}/flight-tracking`],
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const { data: alerts = [] } = useQuery<FlightAlert[]>({
    queryKey: [`/api/bookings/${bookingId}/flight-alerts`],
    refetchInterval: 30000,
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
      refetchBooking();
      setIsEditing(false);
    },
  });

  const handleSaveConfirmation = () => {
    if (editedConfirmation.trim()) {
      updateConfirmationMutation.mutate(editedConfirmation.trim());
    }
  };

  const startEditing = () => {
    setEditedConfirmation(booking?.confirmationNumber || "");
    setIsEditing(true);
  };

  if (trackingLoading) {
    return (
      <Card className="border-sky-200 dark:border-sky-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plane className="h-5 w-5" />
            Loading flight tracking...
          </CardTitle>
        </CardHeader>
      </Card>
    );
  }

  // If no tracking data, show basic flight card from booking info
  if (!tracking && booking) {
    const isGeneratedConfirmation = booking.confirmationNumber?.startsWith('CONF');
    const flightDetails = booking.details || {};
    
    return (
      <Card className="border-sky-200 dark:border-sky-800">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Plane className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              {booking.title}
            </CardTitle>
            {!isEditing && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={startEditing}
                data-testid="button-edit-confirmation"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {/* Flight Route */}
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <MapPin className="h-4 w-4" />
              <span>{booking.location}</span>
            </div>
            
            {/* Departure Time */}
            {booking.startDate && (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <Clock className="h-4 w-4" />
                <span>
                  {format(new Date(booking.startDate), "MMM d, yyyy")}
                  {booking.startTime && ` at ${booking.startTime}`}
                </span>
              </div>
            )}

            {/* Confirmation Number */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Confirmation Number
              </div>
              {isEditing ? (
                <div className="flex gap-2">
                  <Input
                    value={editedConfirmation}
                    onChange={(e) => setEditedConfirmation(e.target.value.toUpperCase())}
                    placeholder="Enter confirmation number"
                    className="font-mono"
                    data-testid="input-confirmation-number"
                  />
                  <Button 
                    size="sm" 
                    onClick={handleSaveConfirmation}
                    disabled={updateConfirmationMutation.isPending}
                    data-testid="button-save-confirmation"
                  >
                    <Save className="h-4 w-4" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setIsEditing(false)}
                    data-testid="button-cancel-edit"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <code className={`text-sm font-mono px-2 py-1 rounded ${
                    isGeneratedConfirmation 
                      ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200' 
                      : 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-sky-200'
                  }`}>
                    {booking.confirmationNumber}
                  </code>
                  {isGeneratedConfirmation && (
                    <Badge variant="outline" className="text-xs">
                      Add real confirmation
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Flight Details */}
            {flightDetails.airline && (
              <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {flightDetails.airline} {flightDetails.flightNumber}
                </div>
              </div>
            )}

            <Badge variant="outline" className="mt-2">
              Tracking not available
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!tracking) {
    return null;
  }

  const flightId = `${tracking.airline}${tracking.flightNumber}`;
  const isInFlight = tracking.flightStatus === 'in_air' || tracking.flightStatus === 'departed';

  return (
    <Card className="border-sky-200 dark:border-sky-800" data-testid="card-flight-tracking">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            Flight {flightId}
          </CardTitle>
          <Badge 
            className={`${statusColors[tracking.flightStatus as keyof typeof statusColors] || 'bg-gray-500'} text-white`}
            data-testid="badge-flight-status"
          >
            {tracking.flightStatus.replace('_', ' ').toUpperCase()}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Flight Route */}
        <div className="flex items-center justify-between">
          <div className="text-center">
            <div className="text-2xl font-bold" data-testid="text-departure-airport">{tracking.departureAirport}</div>
            <div className="text-sm text-muted-foreground">
              {format(new Date(tracking.scheduledDepartureUtc), 'HH:mm')}
            </div>
          </div>
          
          <div className="flex-1 px-4">
            <div className="relative">
              <div className="h-0.5 bg-gradient-to-r from-sky-500 to-sky-600 dark:from-sky-400 dark:to-sky-500"></div>
              <Plane className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-sky-600 dark:text-sky-400 rotate-90" />
            </div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold" data-testid="text-arrival-airport">{tracking.arrivalAirport}</div>
            <div className="text-sm text-muted-foreground">
              {format(new Date(tracking.scheduledArrivalUtc), 'HH:mm')}
            </div>
          </div>
        </div>

        {/* Delay Information */}
        {tracking.delayMinutes && tracking.delayMinutes > 0 && (
          <Alert className="border-yellow-500 bg-yellow-50 dark:bg-yellow-950" data-testid="alert-delay">
            <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
            <AlertDescription className="text-yellow-900 dark:text-yellow-100">
              Delayed by {tracking.delayMinutes} minutes
              {tracking.estimatedDepartureUtc && (
                <span className="ml-2">
                  • New departure: {format(new Date(tracking.estimatedDepartureUtc), 'HH:mm')}
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Gate & Terminal */}
        {(tracking.gate || tracking.terminal) && (
          <div className="flex gap-4 text-sm">
            {tracking.gate && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span data-testid="text-gate">Gate {tracking.gate}</span>
              </div>
            )}
            {tracking.terminal && (
              <div className="flex items-center gap-2">
                <span data-testid="text-terminal">Terminal {tracking.terminal}</span>
              </div>
            )}
          </div>
        )}

        {/* Confirmation Number (with tracking) */}
        {booking && (
          <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Confirmation Number
              </div>
              {!isEditing && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={startEditing}
                  className="h-6 px-2"
                  data-testid="button-edit-confirmation-tracking"
                >
                  <Edit2 className="h-3 w-3" />
                </Button>
              )}
            </div>
            {isEditing ? (
              <div className="flex gap-2">
                <Input
                  value={editedConfirmation}
                  onChange={(e) => setEditedConfirmation(e.target.value.toUpperCase())}
                  placeholder="Enter confirmation number"
                  className="font-mono h-8"
                  data-testid="input-confirmation-number-tracking"
                />
                <Button 
                  size="sm" 
                  onClick={handleSaveConfirmation}
                  disabled={updateConfirmationMutation.isPending}
                  className="h-8"
                  data-testid="button-save-confirmation-tracking"
                >
                  <Save className="h-3 w-3" />
                </Button>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={() => setIsEditing(false)}
                  className="h-8"
                  data-testid="button-cancel-edit-tracking"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <code className={`text-xs font-mono px-2 py-1 rounded inline-block ${
                booking.confirmationNumber?.startsWith('CONF')
                  ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200' 
                  : 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-sky-200'
              }`}>
                {booking.confirmationNumber}
              </code>
            )}
          </div>
        )}

        {/* Live Position (if in-flight) */}
        {isInFlight && tracking.lastPosition && (
          <div className="bg-sky-50 dark:bg-sky-950 rounded-lg p-3 space-y-3" data-testid="div-live-position">
            <div className="font-semibold text-sky-900 dark:text-sky-100 flex items-center gap-2">
              <Navigation className="h-4 w-4" />
              Live Position
            </div>
            
            {/* Live Map */}
            <div className="relative w-full h-64 rounded-lg overflow-hidden border border-sky-200 dark:border-sky-800">
              <iframe
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${tracking.lastPosition.longitude - 0.5},${tracking.lastPosition.latitude - 0.5},${tracking.lastPosition.longitude + 0.5},${tracking.lastPosition.latitude + 0.5}&layer=mapnik&marker=${tracking.lastPosition.latitude},${tracking.lastPosition.longitude}`}
                className="w-full h-full"
                title="Live flight position map"
                data-testid="iframe-live-map"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Altitude:</span>{' '}
                <span className="font-medium" data-testid="text-altitude">
                  {Math.round(tracking.lastPosition.altitude)}m
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Speed:</span>{' '}
                <span className="font-medium" data-testid="text-speed">
                  {Math.round(tracking.lastPosition.velocity)} m/s
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Coordinates:</span>{' '}
                <span className="font-medium" data-testid="text-coordinates">
                  {tracking.lastPosition.latitude.toFixed(4)}, {tracking.lastPosition.longitude.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Recent Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold text-sm">Recent Alerts</div>
            {alerts.slice(0, 3).map((alert) => (
              <Alert 
                key={alert.id} 
                className={severityColors[alert.severity as keyof typeof severityColors]}
                data-testid={`alert-${alert.alertType}`}
              >
                {alert.severity === 'critical' ? (
                  <XCircle className="h-4 w-4" />
                ) : alert.severity === 'warning' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                <AlertDescription>
                  <div className="font-semibold">{alert.title}</div>
                  {alert.aiSummary ? (
                    <div className="mt-1 text-sm">{alert.aiSummary}</div>
                  ) : (
                    <div className="mt-1 text-sm">{alert.message}</div>
                  )}
                  <div className="mt-1 text-xs opacity-75">
                    {format(new Date(alert.createdAt), 'MMM d, HH:mm')}
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
