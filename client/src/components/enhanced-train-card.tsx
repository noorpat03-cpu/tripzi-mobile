import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Train, 
  Clock, 
  MapPin,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  X,
  Save,
  DollarSign,
  PlusCircle,
  Receipt
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Expense, ExpenseCategory } from "@shared/schema";

// Extended Expense type with populated relations
interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

interface EnhancedTrainCardProps {
  bookingId: number;
}

export function EnhancedTrainCard({ bookingId }: EnhancedTrainCardProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);
  const [showAddExpenseDialog, setShowAddExpenseDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    confirmationNumber: "",
    trainOperator: "",
    trainNumber: "",
    departureStation: "",
    arrivalStation: "",
    departureTime: "",
    arrivalTime: "",
    duration: "",
    seatNumber: "",
    carNumber: "",
    cost: "",
    passengers: "",
    notes: "",
  });
  const [expenseForm, setExpenseForm] = useState({
    amount: "",
    currency: "USD",
    description: "",
  });

  const { data: booking, error } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
    retry: false,
  });

  // Query expenses linked to this booking
  const { data: bookingExpenses = [] } = useQuery<ExpenseWithRelations[]>({
    queryKey: ['/api/expenses', { bookingId }],
    enabled: !!bookingId,
  });

  // Query expense categories
  const { data: expenseCategories = [] } = useQuery<ExpenseCategory[]>({
    queryKey: ['/api/expense-categories'],
  });

  // Calculate per-currency totals for this booking (NEVER sum different currencies!)
  const currencyTotals = bookingExpenses.reduce((acc, expense) => {
    const currency = expense.currency || 'USD';
    const amount = expense.amount ? Number(expense.amount) : 0;
    acc[currency] = (acc[currency] || 0) + (isNaN(amount) ? 0 : amount);
    return acc;
  }, {} as Record<string, number>);
  const hasExpenses = bookingExpenses.length > 0;
  const uniqueCurrencies = Object.keys(currencyTotals);
  const hasMixedCurrencies = uniqueCurrencies.length > 1;

  // Create expense mutation
  const createExpenseMutation = useMutation({
    mutationFn: async (expenseData: any) => {
      return await apiRequest('POST', '/api/expenses', expenseData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/expenses', { bookingId }] });
      queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
      setShowAddExpenseDialog(false);
      setExpenseForm({ amount: "", currency: "USD", description: "" });
      toast({ title: "Expense added successfully!" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to add expense", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const updateTrainMutation = useMutation({
    mutationFn: async (data: any) => {
      const payload = {
        confirmationNumber: data.confirmationNumber,
        title: `${data.trainOperator} ${data.trainNumber}`.trim() || booking.title,
        location: data.departureStation || booking.location,
        startTime: data.departureTime,
        notes: data.notes,
        details: {
          trainOperator: data.trainOperator,
          trainNumber: data.trainNumber,
          departureStation: data.departureStation,
          arrivalStation: data.arrivalStation,
          departureTime: data.departureTime,
          arrivalTime: data.arrivalTime,
          duration: data.duration,
          seatNumber: data.seatNumber,
          carNumber: data.carNumber,
          cost: data.cost,
          passengers: data.passengers,
        },
      };
      return await apiRequest('PUT', `/api/travel-bookings/${bookingId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowEditDialog(false);
      toast({ title: "Train booking updated successfully" });
    },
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
      return await apiRequest('PATCH', `/api/travel-bookings/${bookingId}/trip`, { tripId: null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({ title: "Train booking removed from trip" });
      setShowDecoupleDialog(false);
    },
  });

  // Populate edit form when dialog opens
  const handleEditClick = () => {
    const details = booking?.details || {};
    setEditForm({
      confirmationNumber: booking?.confirmationNumber || "",
      trainOperator: details.trainOperator || "",
      trainNumber: details.trainNumber || "",
      departureStation: details.departureStation || details.trainDepartureStation || booking?.location || "",
      arrivalStation: details.arrivalStation || details.trainArrivalStation || "",
      departureTime: booking?.startTime || details.departureTime || "",
      arrivalTime: details.arrivalTime || booking?.endTime || "",
      duration: details.duration || "",
      seatNumber: details.seatNumber || "",
      carNumber: details.carNumber || "",
      cost: details.cost || details.totalCost || "",
      passengers: details.passengers || "",
      notes: booking?.notes || "",
    });
    setShowEditDialog(true);
  };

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
            <div className="flex flex-col gap-2 items-end">
              <Badge className="bg-green-500 text-white">
                {booking.status || 'confirmed'}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAddExpenseDialog(true)}
                className="h-6 px-2 text-xs"
                data-testid="button-add-expense"
              >
                <PlusCircle className="h-3 w-3 mr-1" />
                Add Expense
              </Button>
            </div>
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

              {/* Expenses Section */}
              {bookingExpenses.length > 0 && (
                <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
                  <Collapsible open={expensesExpanded} onOpenChange={setExpensesExpanded}>
                    <CollapsibleTrigger className="flex items-center justify-between w-full py-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded px-2 -mx-2">
                      <div className="flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-sm font-semibold">Expenses ({bookingExpenses.length})</span>
                      </div>
                      {expensesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-2 space-y-2">
                      {bookingExpenses.map((expense) => (
                        <div key={expense.id} className="flex justify-between items-start text-sm p-2 bg-gray-50 dark:bg-gray-800 rounded">
                          <div className="flex-1">
                            <div className="font-medium">{expense.description}</div>
                            {expense.source === 'booking_cost' && (
                              <div className="text-xs text-gray-500">Base Fare</div>
                            )}
                          </div>
                          <div className="text-right font-semibold">
                            {expense.currency} {Number(expense.amount).toFixed(2)}
                          </div>
                        </div>
                      ))}
                      {/* Total per currency */}
                      {Object.entries(currencyTotals).map(([currency, total]) => (
                        <div key={currency} className="flex justify-between items-center text-sm font-bold pt-2 border-t border-gray-200 dark:border-gray-700">
                          <span>Total</span>
                          <span>{currency} {total.toFixed(2)}</span>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 mt-4 pt-3 border-t border-blue-200 dark:border-blue-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleEditClick}
                  className="flex-1"
                  data-testid="button-edit"
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  Edit
                </Button>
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

      {/* Edit Train Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Train Details</DialogTitle>
            <DialogDescription>
              Update train information and booking details
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Confirmation Number */}
            <div className="grid gap-2">
              <Label htmlFor="confirmation">Confirmation Number</Label>
              <Input
                id="confirmation"
                value={editForm.confirmationNumber}
                onChange={(e) => setEditForm({ ...editForm, confirmationNumber: e.target.value.toUpperCase() })}
                placeholder="ABC123"
                data-testid="input-edit-confirmation"
              />
            </div>

            {/* Train Operator and Number */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="trainOperator">Train Operator</Label>
                <Input
                  id="trainOperator"
                  value={editForm.trainOperator}
                  onChange={(e) => setEditForm({ ...editForm, trainOperator: e.target.value })}
                  placeholder="OUIGO, Renfe, etc."
                  data-testid="input-edit-operator"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="trainNumber">Train Number</Label>
                <Input
                  id="trainNumber"
                  value={editForm.trainNumber}
                  onChange={(e) => setEditForm({ ...editForm, trainNumber: e.target.value })}
                  placeholder="06546"
                  data-testid="input-edit-number"
                />
              </div>
            </div>

            {/* Stations */}
            <div className="grid gap-2">
              <Label htmlFor="departureStation">Departure Station</Label>
              <Input
                id="departureStation"
                value={editForm.departureStation}
                onChange={(e) => setEditForm({ ...editForm, departureStation: e.target.value })}
                placeholder="Madrid - Puerta de Atocha"
                data-testid="input-edit-departure-station"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="arrivalStation">Arrival Station</Label>
              <Input
                id="arrivalStation"
                value={editForm.arrivalStation}
                onChange={(e) => setEditForm({ ...editForm, arrivalStation: e.target.value })}
                placeholder="Sevilla - Santa Justa"
                data-testid="input-edit-arrival-station"
              />
            </div>

            {/* Times */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="departureTime">Departure Time</Label>
                <Input
                  id="departureTime"
                  value={editForm.departureTime}
                  onChange={(e) => setEditForm({ ...editForm, departureTime: e.target.value })}
                  placeholder="14:05"
                  data-testid="input-edit-departure-time"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="arrivalTime">Arrival Time</Label>
                <Input
                  id="arrivalTime"
                  value={editForm.arrivalTime}
                  onChange={(e) => setEditForm({ ...editForm, arrivalTime: e.target.value })}
                  placeholder="16:45"
                  data-testid="input-edit-arrival-time"
                />
              </div>
            </div>

            {/* Duration */}
            <div className="grid gap-2">
              <Label htmlFor="duration">Duration</Label>
              <Input
                id="duration"
                value={editForm.duration}
                onChange={(e) => setEditForm({ ...editForm, duration: e.target.value })}
                placeholder="2h 40min"
                data-testid="input-edit-duration"
              />
            </div>

            {/* Seat and Car */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="seatNumber">Seat Number</Label>
                <Input
                  id="seatNumber"
                  value={editForm.seatNumber}
                  onChange={(e) => setEditForm({ ...editForm, seatNumber: e.target.value })}
                  placeholder="XL seat Coach 1"
                  data-testid="input-edit-seat"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="carNumber">Coach/Car Number</Label>
                <Input
                  id="carNumber"
                  value={editForm.carNumber}
                  onChange={(e) => setEditForm({ ...editForm, carNumber: e.target.value })}
                  placeholder="1"
                  data-testid="input-edit-car"
                />
              </div>
            </div>

            {/* Cost and Passengers */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cost">Cost</Label>
                <Input
                  id="cost"
                  value={editForm.cost}
                  onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                  placeholder="138€"
                  data-testid="input-edit-cost"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="passengers">Passengers</Label>
                <Input
                  id="passengers"
                  value={editForm.passengers}
                  onChange={(e) => setEditForm({ ...editForm, passengers: e.target.value })}
                  placeholder="3 (Names)"
                  data-testid="input-edit-passengers"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="grid gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                placeholder="Add any additional notes about this train journey..."
                rows={3}
                data-testid="input-edit-notes"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              disabled={updateTrainMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => updateTrainMutation.mutate(editForm)}
              disabled={updateTrainMutation.isPending}
              data-testid="button-save-train"
            >
              {updateTrainMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Train Booking?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this train booking ({trainOperator} {trainNumber}). This action cannot be undone.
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

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpenseDialog} onOpenChange={setShowAddExpenseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense to Train</DialogTitle>
            <DialogDescription>
              Add cost information for {booking?.title || "this train"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="expense-amount">Amount *</Label>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                placeholder="150.00"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                data-testid="input-expense-amount"
              />
            </div>

            <div>
              <Label htmlFor="expense-currency">Currency</Label>
              <Input
                id="expense-currency"
                placeholder="USD"
                maxLength={3}
                value={expenseForm.currency}
                onChange={(e) => setExpenseForm({ ...expenseForm, currency: e.target.value.toUpperCase() })}
                data-testid="input-expense-currency"
              />
              <p className="text-xs text-gray-500 mt-1">3-letter code (e.g., USD, EUR, GBP)</p>
            </div>

            <div>
              <Label htmlFor="expense-description">Description (optional)</Label>
              <Textarea
                id="expense-description"
                placeholder="Train ticket, seat reservation, etc."
                value={expenseForm.description}
                onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                data-testid="input-expense-description"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddExpenseDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const transportationCategory = expenseCategories.find(c => c.code === 'transportation');
                if (!transportationCategory) {
                  toast({ 
                    title: "Error", 
                    description: "Transportation expense category not found",
                    variant: "destructive" 
                  });
                  return;
                }

                createExpenseMutation.mutate({
                  amount: parseFloat(expenseForm.amount),
                  currency: expenseForm.currency,
                  description: expenseForm.description || `${booking?.title || "Train"} booking`,
                  categoryId: transportationCategory.id,
                  expenseDate: booking?.startDate || new Date().toISOString().split('T')[0],
                  source: 'manual',
                  bookingId: bookingId,
                  tripId: booking?.tripId || null,
                  journeyId: booking?.journeyId || null,
                });
              }}
              disabled={!expenseForm.amount || createExpenseMutation.isPending}
              data-testid="button-save-expense"
            >
              {createExpenseMutation.isPending ? "Saving..." : "Add Expense"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
