import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Car, ChevronDown, ChevronUp, Pencil, Trash2, X } from "lucide-react";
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

interface EnhancedCarCardProps {
  bookingId: number;
}

export function EnhancedCarCard({ bookingId }: EnhancedCarCardProps) {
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
      toast({ title: "Car rental deleted successfully" });
      setShowDeleteDialog(false);
    },
  });

  const decoupleMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('PATCH', `/api/travel-bookings/${bookingId}/trip`, { tripId: null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({ title: "Car rental removed from trip" });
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
  const carType = details.carType || booking.title || 'Car Rental';
  const pickupLocation = details.pickupLocation || booking.location || 'Pickup location';
  const dropoffLocation = details.dropoffLocation || 'Same location';

  return (
    <>
      <Card className="overflow-hidden hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30 border-purple-200 dark:border-purple-800">
        <div className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="bg-purple-500 rounded-full p-2.5">
                <Car className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
                  {carType}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {pickupLocation}
                </p>
              </div>
            </div>
            <Badge className="bg-green-500 text-white">
              {booking.status || 'confirmed'}
            </Badge>
          </div>

          {/* Rental Period */}
          <div className="space-y-2 mb-4">
            {booking.startDate && (
              <div className="text-sm">
                <span className="text-gray-600 dark:text-gray-400">Pickup: </span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {format(parseISO(booking.startDate), 'MMM d, yyyy')}
                  {booking.startTime && ` at ${booking.startTime}`}
                </span>
              </div>
            )}
            {booking.endDate && (
              <div className="text-sm">
                <span className="text-gray-600 dark:text-gray-400">Return: </span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {format(parseISO(booking.endDate), 'MMM d, yyyy')}
                  {booking.endTime && ` at ${booking.endTime}`}
                </span>
              </div>
            )}
          </div>

          {/* Confirmation */}
          <div className="flex items-center justify-between text-sm border-t border-purple-200 dark:border-purple-800 pt-3">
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
              className="text-purple-600 dark:text-purple-400"
              data-testid="button-toggle-details"
            >
              {isExpanded ? "Hide" : "Show"} Details
              {isExpanded ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
            </Button>
          </div>

          {/* Expanded Details */}
          {isExpanded && (
            <div className="mt-4 pt-4 border-t border-purple-200 dark:border-purple-800 space-y-3">
              <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm mb-3">
                Rental Details
              </h4>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                {dropoffLocation && dropoffLocation !== pickupLocation && (
                  <div className="col-span-2">
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Drop-off Location</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{dropoffLocation}</div>
                  </div>
                )}
                
                {details.company && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Rental Company</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{details.company}</div>
                  </div>
                )}
                
                {details.cost && (
                  <div>
                    <div className="text-gray-600 dark:text-gray-400 text-xs">Cost</div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{details.cost}</div>
                  </div>
                )}
              </div>

              {booking.notes && (
                <div className="mt-3 pt-3 border-t border-purple-200 dark:border-purple-800">
                  <div className="text-gray-600 dark:text-gray-400 text-xs mb-1">Notes</div>
                  <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {booking.notes}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 mt-4 pt-3 border-t border-purple-200 dark:border-purple-800">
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
            <AlertDialogTitle>Delete Car Rental?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this car rental booking ({carType}). This action cannot be undone.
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
              This will remove the car rental from the current trip. The booking will be saved but unassigned.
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
