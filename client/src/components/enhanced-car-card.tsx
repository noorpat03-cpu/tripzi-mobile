import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Car, ChevronDown, ChevronUp, Pencil, Trash2, X, DollarSign, PlusCircle, Receipt } from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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

interface EnhancedCarCardProps {
  bookingId: number;
}

export function EnhancedCarCard({ bookingId }: EnhancedCarCardProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showAddExpenseDialog, setShowAddExpenseDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    confirmationNumber: "",
    carType: "",
    company: "",
    pickupLocation: "",
    dropoffLocation: "",
    pickupDate: "",
    pickupTime: "",
    returnDate: "",
    returnTime: "",
    cost: "",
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

  const editMutation = useMutation({
    mutationFn: async (data: typeof editForm) => {
      const payload = {
        title: data.carType || booking.title,
        confirmationNumber: data.confirmationNumber,
        location: data.pickupLocation,
        startDate: data.pickupDate,
        startTime: data.pickupTime,
        endDate: data.returnDate,
        endTime: data.returnTime,
        notes: data.notes,
        details: {
          carType: data.carType,
          company: data.company,
          pickupLocation: data.pickupLocation,
          dropoffLocation: data.dropoffLocation,
          cost: data.cost,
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
      toast({ title: "Car rental updated successfully" });
    },
  });

  // Populate edit form when dialog opens
  const handleEditClick = () => {
    const details = booking?.details || {};
    setEditForm({
      confirmationNumber: booking?.confirmationNumber || "",
      carType: details.carType || booking?.title || "",
      company: details.company || "",
      pickupLocation: details.pickupLocation || booking?.location || "",
      dropoffLocation: details.dropoffLocation || "",
      pickupDate: booking?.startDate || "",
      pickupTime: booking?.startTime || "",
      returnDate: booking?.endDate || "",
      returnTime: booking?.endTime || "",
      cost: details.cost || "",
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

              {/* Expenses Section */}
              {bookingExpenses.length > 0 && (
                <div className="mt-3 pt-3 border-t border-purple-200 dark:border-purple-800">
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
              <div className="flex gap-2 mt-4 pt-3 border-t border-purple-200 dark:border-purple-800">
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

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Car Rental</DialogTitle>
            <DialogDescription>
              Update your car rental booking details
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Confirmation Number */}
            <div className="space-y-2">
              <Label htmlFor="confirmation">Confirmation Number</Label>
              <Input
                id="confirmation"
                value={editForm.confirmationNumber}
                onChange={(e) => setEditForm({ ...editForm, confirmationNumber: e.target.value })}
                placeholder="ABC123"
              />
            </div>

            {/* Car Type */}
            <div className="space-y-2">
              <Label htmlFor="carType">Car Type</Label>
              <Input
                id="carType"
                value={editForm.carType}
                onChange={(e) => setEditForm({ ...editForm, carType: e.target.value })}
                placeholder="Economy, SUV, Luxury, etc."
              />
            </div>

            {/* Rental Company */}
            <div className="space-y-2">
              <Label htmlFor="company">Rental Company</Label>
              <Input
                id="company"
                value={editForm.company}
                onChange={(e) => setEditForm({ ...editForm, company: e.target.value })}
                placeholder="Hertz, Enterprise, Avis, etc."
              />
            </div>

            {/* Pickup Location */}
            <div className="space-y-2">
              <Label htmlFor="pickupLocation">Pickup Location</Label>
              <Input
                id="pickupLocation"
                value={editForm.pickupLocation}
                onChange={(e) => setEditForm({ ...editForm, pickupLocation: e.target.value })}
                placeholder="Airport, City Center, etc."
              />
            </div>

            {/* Drop-off Location */}
            <div className="space-y-2">
              <Label htmlFor="dropoffLocation">Drop-off Location (if different)</Label>
              <Input
                id="dropoffLocation"
                value={editForm.dropoffLocation}
                onChange={(e) => setEditForm({ ...editForm, dropoffLocation: e.target.value })}
                placeholder="Leave empty if same as pickup"
              />
            </div>

            {/* Pickup Date and Time */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pickupDate">Pickup Date</Label>
                <Input
                  id="pickupDate"
                  type="date"
                  value={editForm.pickupDate}
                  onChange={(e) => setEditForm({ ...editForm, pickupDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pickupTime">Pickup Time</Label>
                <Input
                  id="pickupTime"
                  type="time"
                  value={editForm.pickupTime}
                  onChange={(e) => setEditForm({ ...editForm, pickupTime: e.target.value })}
                />
              </div>
            </div>

            {/* Return Date and Time */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="returnDate">Return Date</Label>
                <Input
                  id="returnDate"
                  type="date"
                  value={editForm.returnDate}
                  onChange={(e) => setEditForm({ ...editForm, returnDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="returnTime">Return Time</Label>
                <Input
                  id="returnTime"
                  type="time"
                  value={editForm.returnTime}
                  onChange={(e) => setEditForm({ ...editForm, returnTime: e.target.value })}
                />
              </div>
            </div>

            {/* Cost */}
            <div className="space-y-2">
              <Label htmlFor="cost">Total Cost</Label>
              <Input
                id="cost"
                value={editForm.cost}
                onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                placeholder="$250"
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                placeholder="Additional details, insurance info, driver requirements, etc."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => editMutation.mutate(editForm)}
              disabled={editMutation.isPending}
            >
              {editMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpenseDialog} onOpenChange={setShowAddExpenseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense to Car Rental</DialogTitle>
            <DialogDescription>
              Add cost information for {booking?.title || "this car rental"}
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
                placeholder="Rental charges, fuel, insurance, etc."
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
                  description: expenseForm.description || `${booking?.title || "Car Rental"} booking`,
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
