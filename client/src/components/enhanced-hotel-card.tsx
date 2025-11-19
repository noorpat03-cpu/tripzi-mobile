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
  Clock,
  Trash2,
  Pencil,
  Receipt,
  DollarSign,
  PlusCircle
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

interface EnhancedHotelCardProps {
  bookingId: number;
}

// Helper function to get currency symbol
function getCurrencySymbol(booking: any): string {
  // Check if details has a currency or currencySymbol field
  if (booking?.details?.currencySymbol) {
    return booking.details.currencySymbol;
  }
  if (booking?.details?.currency) {
    // Map common currency codes to symbols (normalize to uppercase)
    const currencyMap: Record<string, string> = {
      'USD': '$',
      'EUR': '€',
      'GBP': '£',
      'JPY': '¥',
      'CNY': '¥',
      'INR': '₹',
      'AUD': 'A$',
      'CAD': 'C$',
      'CHF': 'Fr',
      'MXN': '$',
      'BRL': 'R$',
      'ZAR': 'R',
    };
    const currencyCode = booking.details.currency.toUpperCase();
    return currencyMap[currencyCode] || '$';
  }
  // Default to $
  return '$';
}

export function EnhancedHotelCard({ bookingId }: EnhancedHotelCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedConfirmation, setEditedConfirmation] = useState("");
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDecoupleDialog, setShowDecoupleDialog] = useState(false);
  const [showAddExpenseDialog, setShowAddExpenseDialog] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    location: "",
    startDate: "",
    endDate: "",
    confirmationNumber: "",
    roomType: "",
    guests: "",
    checkInTime: "",
    checkOutTime: "",
    amenities: "",
    notes: "",
    cost: "",
    currency: "USD",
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

  const updateConfirmationMutation = useMutation({
    mutationFn: async (confirmationNumber: string) => {
      return await apiRequest('PUT', `/api/travel-bookings/${bookingId}`, { confirmationNumber });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Confirmation number updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update confirmation number. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const updateBookingMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest('PUT', `/api/travel-bookings/${bookingId}`, data);
    },
    onSuccess: async (updatedBooking, data) => {
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: [`/api/travel-bookings/${bookingId}`] });
      if (booking?.tripId) {
        queryClient.invalidateQueries({ queryKey: [`/api/trips/${booking.tripId}/bookings`] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/travel-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      
      // Auto-create/update expense if cost is provided
      if (data.details?.cost && parseFloat(data.details.cost) > 0) {
        try {
          // Find the hotels category
          const hotelCategory = expenseCategories.find(c => c.code === 'hotels');
          if (!hotelCategory) {
            console.error('Hotels expense category not found');
          } else {
            // Check if a booking_cost expense already exists for this booking
            const existingExpense = bookingExpenses.find(
              e => e.source === 'booking_cost' && e.bookingId === bookingId
            );
            
            const expenseData = {
              title: booking?.title || 'Hotel',
              description: 'Room Charges',
              amount: parseFloat(data.details.cost),
              currency: data.details.currency || 'USD',
              categoryId: hotelCategory.id,
              expenseDate: booking?.startDate || new Date().toISOString().split('T')[0],
              source: 'booking_cost' as const,
              bookingId: bookingId,
              tripId: booking?.tripId || null,
              journeyId: booking?.journeyId || null,
            };
            
            if (existingExpense) {
              // Update existing expense
              await apiRequest('PUT', `/api/expenses/${existingExpense.id}`, expenseData);
            } else {
              // Create new expense
              await apiRequest('POST', '/api/expenses', expenseData);
            }
            
            // Invalidate expense queries
            queryClient.invalidateQueries({ queryKey: ['/api/expenses', { bookingId }] });
            queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
          }
        } catch (error) {
          console.error('Failed to create/update booking cost expense:', error);
        }
      }
      
      setShowEditDialog(false);
      toast({
        title: "Success",
        description: "Hotel booking updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update hotel booking. Please try again.",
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
        description: "Hotel booking deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete hotel booking. Please try again.",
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
        description: "Hotel removed from trip successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Decouple failed",
        description: error.message || "Failed to remove hotel from trip. Please try again.",
        variant: "destructive",
      });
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
    <Card className="border-sky-200 dark:border-sky-800" data-testid={`card-hotel-${bookingId}`}>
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

          {/* Status Badge and Expense Badge */}
          <div className="flex flex-col gap-2 items-end">
            <Badge className={statusColors[booking.status as keyof typeof statusColors] || statusColors.confirmed}>
              {booking.status}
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
        {(booking.location || details.hotelAddress) && (
          <div className="mb-4">
            <a 
              href={`https://www.google.com/maps/search/${encodeURIComponent(booking.location || details.hotelAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 text-sm text-sky-600 dark:text-sky-400 hover:underline"
            >
              <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span className="line-clamp-2">{booking.location || details.hotelAddress}</span>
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

              {/* Phone */}
              {details.phone && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 dark:text-gray-300">
                    Phone: <a href={`tel:${details.phone}`} className="text-sky-600 dark:text-sky-400 hover:underline">{details.phone}</a>
                  </span>
                </div>
              )}

              {/* Website */}
              {details.website && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 dark:text-gray-300">
                    Website: <a href={details.website} target="_blank" rel="noopener noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline">{details.website}</a>
                  </span>
                </div>
              )}

              {/* Email */}
              {details.email && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 dark:text-gray-300">
                    Email: <a href={`mailto:${details.email}`} className="text-sky-600 dark:text-sky-400 hover:underline">{details.email}</a>
                  </span>
                </div>
              )}

              {/* Total Cost */}
              {details.totalCost && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 dark:text-gray-300 font-semibold">
                    Total Cost: {getCurrencySymbol(booking)}{details.totalCost}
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
                location: booking.location || details.hotelAddress || "",
                startDate: booking.startDate || "",
                endDate: booking.endDate || "",
                confirmationNumber: booking.confirmationNumber || "",
                roomType: details.roomType || "",
                guests: details.guests || "",
                checkInTime: details.checkInTime || "",
                checkOutTime: details.checkOutTime || "",
                amenities: details.amenities || "",
                notes: booking.notes || "",
                cost: details.cost || "",
                currency: details.currency || "USD",
              });
              setShowEditDialog(true);
            }}
            className="h-8 w-8 sm:h-9 sm:w-9 p-0 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
            data-testid={`button-edit-hotel-${bookingId}`}
          >
            <Pencil className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          {booking.tripId && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDecoupleDialog(true)}
              className="h-8 w-8 sm:h-9 sm:w-9 p-0 bg-orange-50 dark:bg-orange-950 border border-orange-300 dark:border-orange-700 text-orange-600 hover:text-orange-700 hover:bg-orange-100 dark:hover:bg-orange-900"
              data-testid={`button-decouple-hotel-${bookingId}`}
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
            data-testid={`button-delete-hotel-${bookingId}`}
          >
            <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        </div>
      </CardContent>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Hotel Booking</DialogTitle>
            <DialogDescription>
              Update hotel booking details
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Hotel Name</Label>
              <Input
                id="edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="Hotel name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-location">Location</Label>
              <Input
                id="edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                placeholder="Hotel address"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start-date">Check-in Date</Label>
                <Input
                  id="edit-start-date"
                  type="date"
                  value={editForm.startDate}
                  onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-check-in-time">Check-in Time</Label>
                <Input
                  id="edit-check-in-time"
                  type="time"
                  value={editForm.checkInTime}
                  onChange={(e) => setEditForm({ ...editForm, checkInTime: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-end-date">Check-out Date</Label>
                <Input
                  id="edit-end-date"
                  type="date"
                  value={editForm.endDate}
                  onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-check-out-time">Check-out Time</Label>
                <Input
                  id="edit-check-out-time"
                  type="time"
                  value={editForm.checkOutTime}
                  onChange={(e) => setEditForm({ ...editForm, checkOutTime: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-confirmation">Confirmation Number</Label>
              <Input
                id="edit-confirmation"
                value={editForm.confirmationNumber}
                onChange={(e) => setEditForm({ ...editForm, confirmationNumber: e.target.value.toUpperCase() })}
                placeholder="Confirmation number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-room-type">Room Type</Label>
              <Input
                id="edit-room-type"
                value={editForm.roomType}
                onChange={(e) => setEditForm({ ...editForm, roomType: e.target.value })}
                placeholder="e.g., Deluxe King Room"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-guests">Number of Guests</Label>
              <Input
                id="edit-guests"
                value={editForm.guests}
                onChange={(e) => setEditForm({ ...editForm, guests: e.target.value })}
                placeholder="e.g., 2 adults"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-amenities">Amenities</Label>
              <Input
                id="edit-amenities"
                value={editForm.amenities}
                onChange={(e) => setEditForm({ ...editForm, amenities: e.target.value })}
                placeholder="e.g., Free WiFi, Pool, Breakfast"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-cost">Cost (optional)</Label>
                <Input
                  id="edit-cost"
                  type="number"
                  step="0.01"
                  placeholder="e.g., 200.00"
                  value={editForm.cost}
                  onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-currency">Currency</Label>
                <Input
                  id="edit-currency"
                  placeholder="USD"
                  maxLength={3}
                  value={editForm.currency || "USD"}
                  onChange={(e) => setEditForm({ ...editForm, currency: e.target.value.toUpperCase() })}
                />
              </div>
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
                  endDate: editForm.endDate,
                  confirmationNumber: editForm.confirmationNumber,
                  notes: editForm.notes,
                  details: {
                    ...details,
                    roomType: editForm.roomType,
                    guests: editForm.guests,
                    checkInTime: editForm.checkInTime,
                    checkOutTime: editForm.checkOutTime,
                    amenities: editForm.amenities,
                    cost: editForm.cost,
                    currency: editForm.currency,
                  },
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
            <DialogTitle>Delete Hotel Booking?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this hotel booking? This action cannot be undone.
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
            <DialogTitle>Remove Hotel from Trip?</DialogTitle>
            <DialogDescription>
              This will remove the hotel from your trip but keep it in your bookings for later reassignment.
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
            <DialogTitle>Add Expense to Hotel</DialogTitle>
            <DialogDescription>
              Add cost information for {booking?.title || "this hotel"}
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
                placeholder="Room charges, resort fees, etc."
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
                const hotelCategory = expenseCategories.find(c => c.code === 'hotels');
                if (!hotelCategory) {
                  toast({ 
                    title: "Error", 
                    description: "Hotel expense category not found",
                    variant: "destructive" 
                  });
                  return;
                }

                createExpenseMutation.mutate({
                  amount: parseFloat(expenseForm.amount),
                  currency: expenseForm.currency,
                  description: expenseForm.description || `${booking?.title || "Hotel"} booking`,
                  categoryId: hotelCategory.id,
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
