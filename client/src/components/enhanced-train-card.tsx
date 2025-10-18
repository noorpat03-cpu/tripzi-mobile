import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Train, 
  Clock, 
  MapPin,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  X
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface EnhancedTrainCardProps {
  bookingId: number;
}

export function EnhancedTrainCard({ bookingId }: EnhancedTrainCardProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);

  const { data: booking, error } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('DELETE', `/api/travel-bookings/${bookingId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({ title: "Train booking deleted successfully" });
      setShowDeleteDialog(false);
    },
  });

  const decoupleMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', `/api/travel-bookings/${bookingId}/decouple`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({ title: "Train booking removed from trip" });
      setShowDecoupleDialog(false);
    },
  });

  if (error) {
    return null;
  }

  if (!booking) {
    return (
      <Card className="p-4 bg-gray-50 dark:bg-gray-900/50">
        <div className="text-sm text-gray-500">Loading...</div>
      </Card>
    );
  }

  const details = booking.details || {};
  const trainOperator = details.trainOperator || 'Train';
  const trainNumber = details.trainNumber || '';
  const departureStation = details.departureStation || details.trainDepartureStation || booking.location;
  const arrivalStation = details.arrivalStation || details.trainArrivalStation || '';
  const departureTime = booking.startTime || details.departureTime || '';
  const arrivalTime = details.arrivalTime || booking.endTime || '';
  const duration = details.duration || '';
  const seatNumber = details.seatNumber || '';
  const carNumber = details.carNumber || '';
  const cost = details.cost || details.totalCost || '';
  const passengers = details.passengers || '';

  return (
    <>
      <Card className="overflow-hidden hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-800">
        <div className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="bg-blue-500 rounded-full p-2.5">
                <Train className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
                  {trainOperator} {trainNumber}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {departureStation}
                </p>
              </div>
            </div>
            <Badge className="bg-green-500 text-white">
              {booking.status || 'confirmed'}
            </Badge>
          </div>

          {/* Route Summary */}
          <div className="space-y-3 mb-4">
            {/* Departure */}
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                  {departureStation}
                </div>
                {departureTime && (
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    Departs: {departureTime}
                  </div>
                )}
              </div>
            </div>

            {/* Arrow & Duration */}
            {duration && (
              <div className="flex items-center gap-2 pl-7">
                <div className="h-8 w-0.5 bg-blue-300 dark:bg-blue-700"></div>
                <Clock className="h-3 w-3 text-gray-500" />
                <span className="text-xs text-gray-600 dark:text-gray-400">{duration}</span>
              </div>
            )}

            {/* Arrival */}
            {arrivalStation && (
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {arrivalStation}
                  </div>
                  {arrivalTime && (
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      Arrives: {arrivalTime}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Confirmation & Date */}
          <div className="flex items-center justify-between text-sm border-t border-blue-200 dark:border-blue-800 pt-3">
            <div>
              <span className="text-gray-600 dark:text-gray-400">Confirmation: </span>
              <span className="font-medium text-gray-900 dark:text-gray-100 bg-yellow-100 dark:bg-yellow-900/30 px-2 py-0.5 rounded">
                {booking.confirmationNumber}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-blue-600 dark:text-blue-400"
              data-testid="button-toggle-details"
            >
              {isExpanded ? "Hide" : "Show"} Details
              {isExpanded ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
            </Button>
          </div>

          {/* Expanded Details */}
          {isExpanded && (
            <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-800 space-y-3">
              <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm mb-3">
                Train Details
              </h4>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                {booking.startDate && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Travel Date</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">
                      {format(parseISO(booking.startDate), 'MMMM d, yyyy')}
                    </div>
                  </div>
                )}
                
                {seatNumber && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Seat</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{seatNumber}</div>
                  </div>
                )}
                
                {carNumber && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Coach</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{carNumber}</div>
                  </div>
                )}
                
                {cost && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Cost</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{cost}</div>
                  </div>
                )}
                
                {passengers && (
                  <div className="col-span-2">
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Passengers</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{passengers}</div>
                  </div>
                )}
              </div>

              {booking.notes && (
                <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
                  <div className="text-gray-600 dark:text-gray-400 text-xs mb-1">Notes</div>
                  <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {booking.notes}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 mt-4 pt-3 border-t border-blue-200 dark:border-blue-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDecoupleDialog(true)}
                  className="flex-1"
                  data-testid="button-remove-from-trip"
                >
                  <X className="h-3 w-3 mr-1" />
                  Remove from Trip
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteDialog(true)}
                  data-testid="button-delete"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Train Booking?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this train booking. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate()}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Decouple Confirmation Dialog */}
      <AlertDialog open={showDecoupleDialog} onOpenChange={setShowDecoupleDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Trip?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the train booking from the current trip. The booking will be saved but unassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => decoupleMutation.mutate()}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
