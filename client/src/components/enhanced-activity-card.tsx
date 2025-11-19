import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Activity,
  Utensils,
  Car,
  MapPin,
  ChevronDown,
  ChevronUp,
  X,
  Calendar,
  Clock,
  Trash2,
  Pencil,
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

interface EnhancedActivityCardProps {
  bookingId: number;
}

export function EnhancedActivityCard({ bookingId }: EnhancedActivityCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);
  const [showAddExpenseDialog, setShowAddExpenseDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    location: "",
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    confirmationNumber: "",
    notes: "",
  });
  const [expenseForm, setExpenseForm] = useState({
    amount: "",
    currency: "USD",
    description: "",
  });
  
  const { toast } = useToast();

  const { data: booking } = useQuery<any>({
    queryKey: [`/api/travel-bookings/${bookingId}`],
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

  const updateBookingMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest('PUT', `/api/travel-bookings/${bookingId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowEditDialog(false);
      toast({
        title: "Success",
        description: "Booking updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update booking. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteBookingMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('DELETE', `/api/travel-bookings/${bookingId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowDeleteDialog(false);
      toast({
        title: "Success",
        description: "Booking deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete booking. Please try again.",
        variant: "destructive",
      });
    },
  });

  const decoupleBookingMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('PATCH', `/api/travel-bookings/${bookingId}/trip`, { tripId: null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      setShowDecoupleDialog(false);
      toast({
        title: "Success",
        description: "Booking removed from trip successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Decouple failed",
        description: error.message || "Failed to remove booking from trip. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (!booking) return null;

  const details = booking.details || {};
  
  // Get icon and gradient based on type
  const getTypeInfo = () => {
    switch (booking.type) {
      case 'restaurant':
        return {
          icon: <Utensils className="h-5 w-5 text-sky-600 dark:text-sky-400" />,
          gradient: 'from-orange-500 to-red-600',
          label: 'Restaurant'
        };
      case 'transport':
        return {
          icon: <Car className="h-5 w-5 text-sky-600 dark:text-sky-400" />,
          gradient: 'from-blue-500 to-indigo-600',
          label: 'Transport'
        };
      case 'activity':
      default:
        return {
          icon: <Activity className="h-5 w-5 text-sky-600 dark:text-sky-400" />,
          gradient: 'from-purple-500 to-pink-600',
          label: 'Activity'
        };
    }
  };

  const typeInfo = getTypeInfo();

  const statusColors = {
    confirmed: "bg-green-500 text-white",
    pending: "bg-yellow-500 text-white",
    cancelled: "bg-red-500 text-white",
  };

  return (
    <Card className="border-sky-200 dark:border-sky-800" data-testid={`card-${booking.type}-${bookingId}`}>
      {/* Type Brand Bar */}
      <div className={`h-1.5 bg-gradient-to-r ${typeInfo.gradient}`} />
      
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            {/* Title */}
            <div className="flex items-center gap-2 mb-1">
              {typeInfo.icon}
              <h3 className="text-xl font-bold">{booking.title}</h3>
            </div>
            
            {/* Type Badge */}
            <Badge variant="secondary" className="text-xs mb-2">
              {typeInfo.label}
            </Badge>
            
            {/* Confirmation Number */}
            {booking.confirmationNumber && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-gray-500">Confirmation:</span>
                <code className="text-xs font-mono px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-sky-200">
                  {booking.confirmationNumber}
                </code>
              </div>
            )}
          </div>

          {/* Status Badge and Expense Badge */}
          <div className="flex flex-col gap-2 items-end">
            {booking.status && (
              <Badge className={statusColors[booking.status as keyof typeof statusColors] || statusColors.confirmed}>
                {booking.status}
              </Badge>
            )}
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
      </CardHeader>

      <CardContent>
        {/* Date and Time */}
        <div className="space-y-3 mb-4">
          {booking.startDate && (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {format(parseISO(booking.startDate), 'EEE, MMM d, yyyy')}
                {booking.startTime && ` at ${booking.startTime}`}
              </span>
            </div>
          )}
          
          {booking.endDate && booking.endDate !== booking.startDate && (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Ends: {format(parseISO(booking.endDate), 'EEE, MMM d, yyyy')}
                {booking.endTime && ` at ${booking.endTime}`}
              </span>
            </div>
          )}
        </div>

        {/* Location */}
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
        {booking.notes && booking.notes !== 'Imported from TripIt' && (
          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="w-full justify-between"
              data-testid={`button-toggle-${booking.type}-details`}
            >
              <span className="text-sm font-medium">Details</span>
              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>

            {isExpanded && (
              <div className="mt-3 text-sm text-gray-600 dark:text-gray-300 p-2 bg-gray-50 dark:bg-gray-800 rounded">
                {booking.notes}
              </div>
            )}
          </div>
        )}

        {/* Expenses Section */}
        {bookingExpenses.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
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
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 flex gap-1.5 justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditForm({
                title: booking.title || "",
                location: booking.location || "",
                startDate: booking.startDate || "",
                startTime: booking.startTime || "",
                endDate: booking.endDate || "",
                endTime: booking.endTime || "",
                confirmationNumber: booking.confirmationNumber || "",
                notes: booking.notes || "",
              });
              setShowEditDialog(true);
            }}
            className="h-8 w-8 sm:h-9 sm:w-9 p-0 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
            data-testid={`button-edit-${booking.type}-${bookingId}`}
          >
            <Pencil className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          {booking.tripId && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDecoupleDialog(true)}
              className="h-8 w-8 sm:h-9 sm:w-9 p-0 bg-orange-50 dark:bg-orange-950 border border-orange-300 dark:border-orange-700 text-orange-600 hover:text-orange-700 hover:bg-orange-100 dark:hover:bg-orange-900"
              data-testid={`button-decouple-${booking.type}-${bookingId}`}
              title="Remove from this trip"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDeleteDialog(true)}
            className="h-8 w-8 sm:h-9 sm:w-9 p-0 bg-red-50 dark:bg-red-950 border border-red-300 dark:border-red-700 text-red-600 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-900"
            data-testid={`button-delete-${booking.type}-${bookingId}`}
          >
            <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        </div>
      </CardContent>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {typeInfo.label}</DialogTitle>
            <DialogDescription>
              Update booking details
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="Booking title"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-location">Location</Label>
              <Input
                id="edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                placeholder="Address or location"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start-date">Start Date</Label>
                <Input
                  id="edit-start-date"
                  type="date"
                  value={editForm.startDate}
                  onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-start-time">Start Time</Label>
                <Input
                  id="edit-start-time"
                  type="time"
                  value={editForm.startTime}
                  onChange={(e) => setEditForm({ ...editForm, startTime: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-end-date">End Date (optional)</Label>
                <Input
                  id="edit-end-date"
                  type="date"
                  value={editForm.endDate}
                  onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-end-time">End Time (optional)</Label>
                <Input
                  id="edit-end-time"
                  type="time"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm({ ...editForm, endTime: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-confirmation">Confirmation Number (optional)</Label>
              <Input
                id="edit-confirmation"
                value={editForm.confirmationNumber}
                onChange={(e) => setEditForm({ ...editForm, confirmationNumber: e.target.value.toUpperCase() })}
                placeholder="Confirmation number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea
                id="edit-notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                placeholder="Additional notes"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                updateBookingMutation.mutate({
                  title: editForm.title,
                  location: editForm.location,
                  startDate: editForm.startDate,
                  startTime: editForm.startTime,
                  endDate: editForm.endDate,
                  endTime: editForm.endTime,
                  confirmationNumber: editForm.confirmationNumber,
                  notes: editForm.notes,
                });
              }}
              disabled={updateBookingMutation.isPending}
            >
              {updateBookingMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {typeInfo.label}?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this booking? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteBookingMutation.mutate()}
              disabled={deleteBookingMutation.isPending}
            >
              {deleteBookingMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decouple Dialog */}
      <Dialog open={showDecoupleDialog} onOpenChange={setShowDecoupleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {typeInfo.label} from Trip?</DialogTitle>
            <DialogDescription>
              This will remove the booking from your trip but keep it in your bookings for later reassignment.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDecoupleDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => decoupleBookingMutation.mutate()}
              disabled={decoupleBookingMutation.isPending}
            >
              {decoupleBookingMutation.isPending ? "Removing..." : "Remove from Trip"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpenseDialog} onOpenChange={setShowAddExpenseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense to Activity</DialogTitle>
            <DialogDescription>
              Add cost information for {booking?.title || "this activity"}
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
                placeholder="Tour tickets, entrance fees, etc."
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
                const activityCategory = expenseCategories.find(c => c.code === 'activities');
                if (!activityCategory) {
                  toast({ 
                    title: "Error", 
                    description: "Activity expense category not found",
                    variant: "destructive" 
                  });
                  return;
                }

                createExpenseMutation.mutate({
                  amount: parseFloat(expenseForm.amount),
                  currency: expenseForm.currency,
                  description: expenseForm.description || `${booking?.title || "Activity"} booking`,
                  categoryId: activityCategory.id,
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
    </Card>
  );
}
