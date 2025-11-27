import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { auth } from "@/lib/firebase";
import { insertExpenseSchema } from "@shared/schema";
import { TripziHeader } from "@/components/tripzi-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Plus,
  Filter,
  Download,
  Upload,
  Receipt,
  Trash2,
  Edit,
  MoreHorizontal,
  Calendar as CalendarIcon,
  PieChart as PieChartIcon,
  TrendingUp,
  Wallet,
  FileText,
  X,
  ChevronDown,
  Loader2,
  Plane,
  Hotel,
  Utensils,
  Car,
  Ticket,
  ShoppingBag,
  LucideIcon,
  ArrowLeft,
  Crown,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar } from "recharts";
import type { Expense, ExpenseCategory } from "@shared/schema";

// Extended Expense type with populated relations
interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

// Expense report interface for analytics
interface ExpenseReport {
  totalAmount: number;
  currency: string;
  currencySummary?: { currency: string; total: number }[]; // For mixed-currency reports
  categoryBreakdown: { categoryId: number; categoryLabel: string; total: number; color: string }[];
  timeSeriesData: { date: string; amount: number }[];
  topExpenses: { title: string; amount: number; date: string }[];
}

interface Trip {
  id: number;
  name: string;
  cityName?: string;
}

interface Journey {
  id: number;
  name: string;
}

// Icon mapping helper
const getIconComponent = (iconName: string): LucideIcon => {
  const iconMap: Record<string, LucideIcon> = {
    Plane,
    Hotel,
    Utensils,
    Car,
    Ticket,
    ShoppingBag,
    MoreHorizontal,
    Wallet,
  };
  return iconMap[iconName] || Wallet;
};

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const expenseFormSchema = insertExpenseSchema.omit({ userId: true }).extend({
  categoryId: z.coerce.number().positive("Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  expenseDate: z.string().min(1, "Date is required"),
  tripId: z.coerce.number().nullable().optional(),
  journeyId: z.coerce.number().nullable().optional(),
});

type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

export default function ExpensesPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  
  // Dialog states
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseWithRelations | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<ExpenseWithRelations | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  
  // Filter states
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [selectedTripId, setSelectedTripId] = useState<string>("all");
  const [selectedJourneyId, setSelectedJourneyId] = useState<string>("all");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  
  // Receipt upload state
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [hasNewReceiptFile, setHasNewReceiptFile] = useState(false);
  const [shouldDeleteExistingReceipt, setShouldDeleteExistingReceipt] = useState(false);
  
  // Receipt viewer state (mobile-friendly modal)
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Read URL parameters on mount to pre-fill filters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tripId = params.get('tripId');
    const journeyId = params.get('journeyId');
    const categoryId = params.get('categoryId');
    
    if (tripId) {
      setSelectedTripId(tripId);
      setShowFilters(true); // Auto-open filters when arriving with params
    }
    if (journeyId) {
      setSelectedJourneyId(journeyId);
      setShowFilters(true);
    }
    if (categoryId) {
      setSelectedCategoryId(categoryId);
      setShowFilters(true);
    }
  }, []); // Only run once on mount

  // Fetch expense categories
  const { data: categories = [], isLoading: categoriesLoading } = useQuery<ExpenseCategory[]>({
    queryKey: ['/api/expense-categories'],
    enabled: isAuthenticated,
  });

  // Fetch trips for filter
  const { data: trips = [] } = useQuery<Trip[]>({
    queryKey: ['/api/trips'],
    enabled: isAuthenticated,
  });

  // Fetch journeys for filter
  const { data: journeys = [] } = useQuery<Journey[]>({
    queryKey: ['/api/journeys'],
    enabled: isAuthenticated,
  });

  // Build filter params object for query keys
  const filterParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = format(startDate, 'yyyy-MM-dd');
    if (endDate) params.endDate = format(endDate, 'yyyy-MM-dd');
    if (selectedTripId && selectedTripId !== 'all') params.tripId = selectedTripId;
    if (selectedJourneyId && selectedJourneyId !== 'all') params.journeyId = selectedJourneyId;
    if (selectedCategoryId && selectedCategoryId !== 'all') params.categoryId = selectedCategoryId;
    return params;
  }, [startDate, endDate, selectedTripId, selectedJourneyId, selectedCategoryId]);

  // Build full URL with query params for expenses
  const expensesUrl = useMemo(() => {
    const params = new URLSearchParams(filterParams);
    const queryString = params.toString();
    return queryString ? `/api/expenses?${queryString}` : '/api/expenses';
  }, [filterParams]);

  // Build full URL with query params for report
  const reportUrl = useMemo(() => {
    const params = new URLSearchParams(filterParams);
    const queryString = params.toString();
    return queryString ? `/api/expenses/report?${queryString}` : '/api/expenses/report';
  }, [filterParams]);

  // Fetch expenses with filters - uses default queryFn with auth headers
  const { data: expenses = [], isLoading: expensesLoading } = useQuery<ExpenseWithRelations[]>({
    queryKey: [expensesUrl],
    enabled: isAuthenticated,
  });

  // Fetch expense report - uses default queryFn with auth headers
  const { data: report, isLoading: reportLoading } = useQuery<ExpenseReport>({
    queryKey: [reportUrl],
    enabled: isAuthenticated,
  });

  // Form setup
  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    mode: 'onChange',
    defaultValues: {
      title: "",
      description: "",
      categoryId: undefined as any,
      amount: "" as any,
      currency: "USD",
      paymentMethod: "",
      expenseDate: format(new Date(), 'yyyy-MM-dd'),
      source: "manual",
      tripId: null,
      journeyId: null,
    },
  });

  // Create expense mutation
  const createExpenseMutation = useMutation({
    mutationFn: async (data: ExpenseFormValues) => {
      const formattedData = {
        ...data,
        amount: parseFloat(data.amount.toString()),
        expenseDate: data.expenseDate,
      };
      return await apiRequest("POST", "/api/expenses", formattedData);
    },
    onSuccess: async (createdExpense) => {
      // Invalidate all expense queries (base and filtered) - hardened predicate
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          return query.queryKey.some(key => typeof key === 'string' && key.startsWith('/api/expenses'));
        }
      });
      
      // Defensive unwrapping - backend may return { expense } wrapper or direct expense
      const expenseId = createdExpense.expense?.id ?? createdExpense.id;
      
      // Upload receipt if user selected a new file
      if (hasNewReceiptFile && receiptFile && expenseId) {
        await uploadReceipt(expenseId, receiptFile);
      }
      
      toast({
        title: "Expense Created",
        description: hasNewReceiptFile && receiptFile 
          ? "Your expense has been added with receipt."
          : "Your expense has been added successfully.",
      });
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create expense",
        variant: "destructive",
      });
    },
  });

  // Update expense mutation
  const updateExpenseMutation = useMutation({
    mutationFn: async ({ id, data, file, hasNewFile, shouldDeleteReceipt }: { id: number; data: ExpenseFormValues; file?: File | null; hasNewFile: boolean; shouldDeleteReceipt: boolean }) => {
      const formattedData = {
        ...data,
        amount: parseFloat(data.amount.toString()),
        expenseDate: data.expenseDate,
        shouldDeleteReceipt,
      };
      const result = await apiRequest("PATCH", `/api/expenses/${id}`, formattedData);
      
      // Upload receipt ONLY if user selected a new file
      if (hasNewFile && file) {
        await uploadReceipt(id, file);
      }
      
      return result;
    },
    onSuccess: async (_, variables) => {
      // Invalidate all expense queries (base and filtered) - hardened predicate
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          return query.queryKey.some(key => typeof key === 'string' && key.startsWith('/api/expenses'));
        }
      });
      toast({
        title: "Expense Updated",
        description: variables.hasNewFile && variables.file
          ? "Your expense has been updated with new receipt."
          : "Your expense has been updated successfully.",
      });
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update expense",
        variant: "destructive",
      });
    },
  });

  // Delete expense mutation
  const deleteExpenseMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/expenses/${id}`, undefined);
    },
    onSuccess: async () => {
      // Invalidate all expense queries (base and filtered) - hardened predicate
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          return query.queryKey.some(key => typeof key === 'string' && key.startsWith('/api/expenses'));
        }
      });
      toast({
        title: "Expense Deleted",
        description: "Your expense has been deleted successfully.",
      });
      setShowDeleteDialog(false);
      setDeletingExpense(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete expense",
        variant: "destructive",
      });
    },
  });

  // Import expenses from bookings mutation
  const importExpensesMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/expenses/import-from-bookings", undefined);
    },
    onSuccess: async (response: any) => {
      // Invalidate all expense queries to refresh the list
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          return query.queryKey.some(key => typeof key === 'string' && key.startsWith('/api/expenses'));
        }
      });
      
      const count = response.imported || 0;
      toast({
        title: "Import successful",
        description: `Imported ${count} expense${count !== 1 ? 's' : ''} from bookings`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Import failed",
        description: error.message || "Failed to import expenses from bookings",
        variant: "destructive",
      });
    },
  });

  // Parse receipt PDF to extract trip/booking details
  const parseReceiptMutation = useMutation({
    mutationFn: async (expenseId: number) => {
      return await apiRequest("POST", `/api/expenses/${expenseId}/parse-receipt`, undefined);
    },
    onSuccess: async (response: any) => {
      // Invalidate expense, trips, journeys, and bookings queries to refresh data
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey;
          return key.some(k => typeof k === 'string' && (
            k.startsWith('/api/expenses') || 
            k.startsWith('/api/trips') || 
            k.startsWith('/api/journeys') ||
            k.startsWith('/api/travel-bookings')
          ));
        }
      });
      
      if (response.success) {
        const count = response.bookings?.length || 0;
        toast({
          title: "Receipt parsed successfully",
          description: `Created ${count} booking${count !== 1 ? 's' : ''} from receipt`,
        });
      } else {
        toast({
          title: "No booking data found",
          description: response.message || "This appears to be a regular expense receipt",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Parse failed",
        description: error.message || "Failed to parse receipt",
        variant: "destructive",
      });
    },
  });

  // Upload receipt with auth headers
  const uploadReceipt = async (expenseId: number, file: File) => {
    const formData = new FormData();
    formData.append('receipt', file);
    
    try {
      const user = auth.currentUser;
      const headers: Record<string, string> = {};
      if (user) {
        const token = await user.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch(`/api/expenses/${expenseId}/receipt`, {
        method: 'POST',
        headers,
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) throw new Error('Failed to upload receipt');
      
      // Invalidate all expense queries after receipt upload - hardened predicate
      await queryClient.invalidateQueries({ 
        predicate: (query) => {
          return query.queryKey.some(key => typeof key === 'string' && key.startsWith('/api/expenses'));
        }
      });
      
      // Toast is now shown in mutation onSuccess handlers only
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: "Could not upload receipt. Please try again.",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Handlers
  const handleCreateExpense = () => {
    setEditingExpense(null);
    form.reset({
      title: "",
      description: "",
      categoryId: undefined as any,
      amount: "" as any,
      currency: "USD",
      paymentMethod: "",
      expenseDate: format(new Date(), 'yyyy-MM-dd'),
      source: "manual",
      tripId: null,
      journeyId: null,
    });
    setReceiptFile(null);
    setReceiptPreview(null);
    setHasNewReceiptFile(false);
    setShouldDeleteExistingReceipt(false);
    setShowExpenseDialog(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    form.reset({
      title: expense.title,
      description: expense.description || "",
      categoryId: expense.categoryId,
      amount: expense.amount,
      currency: expense.currency,
      paymentMethod: expense.paymentMethod || "",
      expenseDate: expense.expenseDate,
      source: expense.source,
      tripId: expense.tripId,
      journeyId: expense.journeyId,
    });
    // Preserve prior receipt URL - don't clear it
    setReceiptPreview(expense.receiptUrl || null);
    setReceiptFile(null);
    setHasNewReceiptFile(false);
    setShouldDeleteExistingReceipt(false);
    setShowExpenseDialog(true);
  };

  const handleCloseDialog = () => {
    setShowExpenseDialog(false);
    setEditingExpense(null);
    setReceiptFile(null);
    setReceiptPreview(null);
    setHasNewReceiptFile(false);
    setShouldDeleteExistingReceipt(false);
    form.reset();
  };

  const handleDeleteExpense = (expense: Expense) => {
    setDeletingExpense(expense);
    setShowDeleteDialog(true);
  };

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setHasNewReceiptFile(true);
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (values: ExpenseFormValues) => {
    // Prevent submit if categories are still loading
    if (categoriesLoading) {
      toast({
        title: "Please Wait",
        description: "Categories are still loading. Please try again in a moment.",
        variant: "destructive",
      });
      return;
    }
    
    if (editingExpense) {
      updateExpenseMutation.mutate({ 
        id: editingExpense.id, 
        data: values, 
        file: receiptFile, 
        hasNewFile: hasNewReceiptFile,
        shouldDeleteReceipt: shouldDeleteExistingReceipt
      });
    } else {
      createExpenseMutation.mutate(values);
    }
  };

  const handleDeleteReceipt = () => {
    if (receiptFile) {
      // Deleting a newly uploaded file - revert to existing receipt if any
      setReceiptFile(null);
      setHasNewReceiptFile(false);
      const fileInput = document.getElementById('receipt-upload') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }
      // If editing and there's an existing receipt, restore it
      if (editingExpense?.receiptUrl) {
        setReceiptPreview(editingExpense.receiptUrl);
        setShouldDeleteExistingReceipt(false); // Keep existing receipt
      } else {
        setReceiptPreview(null);
      }
    } else if (editingExpense?.receiptUrl) {
      // Deleting the existing receipt
      setShouldDeleteExistingReceipt(true);
      setReceiptPreview(null);
    }
  };

  const clearFilters = () => {
    setStartDate(undefined);
    setEndDate(undefined);
    setSelectedTripId("");
    setSelectedJourneyId("");
    setSelectedCategoryId("");
  };

  const getCategoryById = (id: number) => categories.find(c => c.id === id);
  const formatCurrency = (amount: string | number | null | undefined, currency: string) => {
    if (amount == null) return `${currency || 'USD'} 0.00`;
    const num = typeof amount === 'string' ? Number(amount) : amount;
    if (isNaN(num)) return `${currency || 'USD'} 0.00`;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(num);
  };

  const totalExpenses = expenses.reduce((sum, exp) => {
    const amount = exp.amount ? Number(exp.amount) : 0;
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);
  const activeFiltersCount = [startDate, endDate, selectedTripId, selectedJourneyId, selectedCategoryId].filter(Boolean).length;

  // Journey-specific computed values
  const selectedJourney = useMemo(() => {
    if (selectedJourneyId && selectedJourneyId !== 'all') {
      return journeys.find(j => j.id === parseInt(selectedJourneyId));
    }
    return null;
  }, [selectedJourneyId, journeys]);

  const tripsInJourney = useMemo(() => {
    if (selectedJourney) {
      return trips.filter(t => (t as any).journeyId === selectedJourney.id);
    }
    return [];
  }, [selectedJourney, trips]);

  // Group expenses by trip when journey filter is active
  const expensesByTrip = useMemo(() => {
    if (!selectedJourney) return {};
    
    const grouped: Record<string, ExpenseWithRelations[]> = {};
    
    expenses.forEach(expense => {
      const tripKey = expense.tripId ? `trip-${expense.tripId}` : 'no-trip';
      if (!grouped[tripKey]) {
        grouped[tripKey] = [];
      }
      grouped[tripKey].push(expense);
    });
    
    return grouped;
  }, [selectedJourney, expenses]);

  // Calculate per-currency totals (NEVER mix currencies!)
  const currencySummary = useMemo(() => {
    const currencyMap = new Map<string, number>();
    expenses.forEach(expense => {
      const curr = expense.currency;
      const amount = parseFloat(expense.amount.toString());
      currencyMap.set(curr, (currencyMap.get(curr) || 0) + amount);
    });
    
    return Array.from(currencyMap.entries())
      .map(([currency, total]) => ({ currency, total }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  // Calculate trip breakdown for journey view
  const tripBreakdown = useMemo(() => {
    if (!selectedJourney) return [];
    
    const breakdown: { tripName: string; tripId: number | null; total: number; count: number }[] = [];
    
    Object.entries(expensesByTrip).forEach(([key, tripExpenses]) => {
      const tripId = key.startsWith('trip-') ? parseInt(key.replace('trip-', '')) : null;
      const trip = tripId ? trips.find(t => t.id === tripId) : null;
      const total = tripExpenses.reduce((sum, exp) => {
        const amount = parseFloat(exp.amount.toString());
        return sum + amount;
      }, 0);
      
      breakdown.push({
        tripName: trip?.name || 'Direct Journey Expenses',
        tripId,
        total,
        count: tripExpenses.length,
      });
    });
    
    return breakdown.sort((a, b) => b.total - a.total);
  }, [selectedJourney, expensesByTrip, trips]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
        <TripziHeader />
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl font-bold mb-4">Please Log In</h1>
          <p className="text-gray-600 dark:text-gray-400">You need to be logged in to track expenses.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <TripziHeader />
      
      <div className="container mx-auto px-4 py-8 max-w-7xl container-safe">
        {/* Back to Trip Button */}
        {selectedTripId && selectedTripId !== 'all' && (
          <Button
            variant="ghost"
            onClick={() => navigate(`/trips/${selectedTripId}`)}
            className="mb-4 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            data-testid="button-back-to-trip"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Trip
          </Button>
        )}
        
        {/* Back to Journey Button */}
        {selectedJourneyId && selectedJourneyId !== 'all' && (
          <Button
            variant="ghost"
            onClick={() => navigate(`/trips?journeyId=${selectedJourneyId}`)}
            className="mb-4 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            data-testid="button-back-to-journey"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Journey
          </Button>
        )}
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white" data-testid="text-expenses-title">
                Expense Tracker
              </h1>
              <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-xs" title="Free during beta testing. Premium features unlock at app store launch.">
                <Crown className="w-3 h-3 mr-1" /> Premium
              </Badge>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              Track and manage your travel expenses
            </p>
          </div>
          
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="relative"
              data-testid="button-toggle-filters"
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
              {activeFiltersCount > 0 && (
                <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => importExpensesMutation.mutate()}
              disabled={importExpensesMutation.isPending}
              data-testid="button-import-from-bookings"
            >
              {importExpensesMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 mr-2" />
              )}
              Import from Bookings
            </Button>
            <Button
              onClick={handleCreateExpense}
              className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700"
              data-testid="button-add-expense"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Expense
            </Button>
          </div>
        </div>

        {/* Filters */}
        {showFilters && (
          <Card className="mb-6" data-testid="card-filters">
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    data-testid="button-clear-filters"
                  >
                    Clear All
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Date Range */}
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        data-testid="button-start-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {startDate ? format(startDate, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={startDate}
                        onSelect={setStartDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        data-testid="button-end-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {endDate ? format(endDate, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={endDate}
                        onSelect={setEndDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Category Filter */}
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
                    <SelectTrigger data-testid="select-category-filter">
                      <SelectValue placeholder="All categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      {categories.map((cat) => {
                        const IconComponent = getIconComponent(cat.icon);
                        return (
                          <SelectItem key={cat.id} value={cat.id.toString()}>
                            <div className="flex items-center gap-2">
                              <IconComponent className="w-4 h-4" style={{ color: cat.color }} />
                              <span>{cat.label}</span>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                {/* Trip Filter */}
                <div className="space-y-2">
                  <Label>Trip</Label>
                  <Select value={selectedTripId} onValueChange={setSelectedTripId}>
                    <SelectTrigger data-testid="select-trip-filter">
                      <SelectValue placeholder="All trips" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All trips</SelectItem>
                      {trips.map((trip) => (
                        <SelectItem key={trip.id} value={trip.id.toString()}>
                          {trip.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Journey Filter */}
                <div className="space-y-2">
                  <Label>Journey</Label>
                  <Select value={selectedJourneyId} onValueChange={setSelectedJourneyId}>
                    <SelectTrigger data-testid="select-journey-filter">
                      <SelectValue placeholder="All journeys" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All journeys</SelectItem>
                      {journeys.map((journey) => (
                        <SelectItem key={journey.id} value={journey.id.toString()}>
                          {journey.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="list" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="list" data-testid="tab-expense-list">
              <FileText className="w-4 h-4 mr-2" />
              Expenses
            </TabsTrigger>
            <TabsTrigger value="reports" data-testid="tab-reports">
              <PieChartIcon className="w-4 h-4 mr-2" />
              Reports
            </TabsTrigger>
          </TabsList>

          {/* Expense List Tab */}
          <TabsContent value="list" className="space-y-4">
            {/* Journey Filter Banner */}
            {selectedJourney && (
              <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950 border-blue-200 dark:border-blue-800" data-testid="journey-filter-banner">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-600 rounded-lg">
                        <Plane className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          Viewing Journey: {selectedJourney.name}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {tripsInJourney.length > 0 
                            ? `${tripsInJourney.length} trip${tripsInJourney.length !== 1 ? 's' : ''} • ${expenses.length} expense${expenses.length !== 1 ? 's' : ''}`
                            : `${expenses.length} expense${expenses.length !== 1 ? 's' : ''}`
                          }
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedJourneyId('all')}
                      data-testid="button-clear-journey-filter"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Clear Filter
                    </Button>
                  </div>

                  {/* Journey-specific Summary */}
                  {expenses.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {/* Currency Breakdown */}
                      {currencySummary.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Total by Currency</h4>
                          <div className="flex flex-wrap gap-2">
                            {currencySummary.map(({ currency, total }) => (
                              <Badge key={currency} variant="secondary" className="text-sm bg-white dark:bg-gray-800" data-testid={`currency-total-${currency}`}>
                                {formatCurrency(total, currency)}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Trip Breakdown */}
                      {tripBreakdown.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Breakdown by Trip</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                            {tripBreakdown.map((trip, idx) => (
                              <div
                                key={trip.tripId || 'no-trip'}
                                className="bg-white dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700"
                                data-testid={`trip-breakdown-${trip.tripId || 'no-trip'}`}
                              >
                                <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                                  {trip.tripName}
                                </div>
                                <div className="font-semibold text-gray-900 dark:text-white">
                                  {formatCurrency(trip.total, expenses[0]?.currency || 'USD')}
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                  {trip.count} {trip.count === 1 ? 'expense' : 'expenses'}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Total Expenses
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="text-total-expenses">
                    {formatCurrency(totalExpenses, expenses[0]?.currency || 'USD')}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    This Month
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="text-month-expenses">
                    {formatCurrency(
                      expenses
                        .filter(e => {
                          const expDate = new Date(e.expenseDate);
                          const now = new Date();
                          return expDate.getMonth() === now.getMonth() && 
                                 expDate.getFullYear() === now.getFullYear();
                        })
                        .reduce((sum, e) => {
                          const amt = e.amount ? Number(e.amount) : 0;
                          return sum + (isNaN(amt) ? 0 : amt);
                        }, 0),
                      expenses[0]?.currency || 'USD'
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Average Expense
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="text-avg-expense">
                    {expenses.length > 0 
                      ? formatCurrency(totalExpenses / expenses.length, expenses[0]?.currency || 'USD')
                      : formatCurrency(0, 'USD')}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Expense List */}
            {expensesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              </div>
            ) : expenses.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12" data-testid="empty-expenses">
                  <Wallet className="w-16 h-16 text-gray-400 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No expenses yet</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-center mb-4">
                    Start tracking your expenses by adding your first one
                  </p>
                  <Button onClick={handleCreateExpense} data-testid="button-add-first-expense">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Expense
                  </Button>
                </CardContent>
              </Card>
            ) : selectedJourney ? (
              // Grouped view by trip for journey expenses
              <div className="space-y-6">
                {Object.entries(expensesByTrip).map(([tripKey, tripExpenses]) => {
                  const tripId = tripKey.startsWith('trip-') ? parseInt(tripKey.replace('trip-', '')) : null;
                  const trip = tripId ? trips.find(t => t.id === tripId) : null;
                  const tripName = trip?.name || 'Direct Journey Expenses';
                  const tripTotal = tripExpenses.reduce((sum, exp) => {
                    const amount = parseFloat(exp.amount.toString());
                    return sum + amount;
                  }, 0);
                  
                  return (
                    <div key={tripKey} className="space-y-2">
                      {/* Trip Section Header */}
                      <div className="flex items-center justify-between px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg" data-testid={`trip-section-${tripKey}`}>
                        <div className="flex items-center gap-2">
                          <Plane className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          <h3 className="font-semibold text-gray-900 dark:text-white">{tripName}</h3>
                          <Badge variant="secondary" className="ml-2">
                            {tripExpenses.length} {tripExpenses.length === 1 ? 'expense' : 'expenses'}
                          </Badge>
                        </div>
                        <div className="font-bold text-gray-900 dark:text-white">
                          {formatCurrency(tripTotal, tripExpenses[0]?.currency || 'USD')}
                        </div>
                      </div>
                      
                      {/* Expenses in this trip */}
                      <div className="space-y-2">
                        {tripExpenses.map((expense) => {
                          const category = getCategoryById(expense.categoryId);
                          return (
                            <Card key={expense.id} className="hover:shadow-md transition-shadow ml-4" data-testid={`expense-item-${expense.id}`}>
                              <CardContent className="p-4">
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      {category && (() => {
                                        const CategoryIcon = getIconComponent(category.icon);
                                        return (
                                          <Badge
                                            variant="secondary"
                                            style={{ backgroundColor: category.color || undefined }}
                                            className="text-xs text-white"
                                          >
                                            <CategoryIcon className="w-3 h-3 mr-1" />
                                            {category.label}
                                          </Badge>
                                        );
                                      })()}
                                    </div>
                                    <h3 className="font-semibold text-gray-900 dark:text-white mb-1" data-testid={`expense-title-${expense.id}`}>
                                      {expense.title}
                                    </h3>
                                    {expense.description && (
                                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                                        {expense.description}
                                      </p>
                                    )}
                                    <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                                      <span>{format(new Date(expense.expenseDate), 'MMM dd, yyyy')}</span>
                                      {expense.paymentMethod && <span>{expense.paymentMethod}</span>}
                                      {expense.receiptUrl && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-6 px-2 text-xs"
                                          onClick={() => setViewingReceiptUrl(expense.receiptUrl!)}
                                          data-testid={`button-view-receipt-${expense.id}`}
                                        >
                                          <Receipt className="w-3 h-3 mr-1" />
                                          Receipt
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2">
                                    <div className="text-right">
                                      <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid={`expense-amount-${expense.id}`}>
                                        {formatCurrency(expense.amount, expense.currency)}
                                      </div>
                                    </div>
                                    
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="sm" data-testid={`button-expense-menu-${expense.id}`}>
                                          <MoreHorizontal className="w-4 h-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        {expense.receiptUrl && (
                                          <DropdownMenuItem 
                                            onClick={() => parseReceiptMutation.mutate(expense.id)}
                                            disabled={parseReceiptMutation.isPending}
                                            data-testid={`button-parse-receipt-${expense.id}`}
                                          >
                                            {parseReceiptMutation.isPending ? (
                                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            ) : (
                                              <FileText className="w-4 h-4 mr-2" />
                                            )}
                                            Parse Receipt
                                          </DropdownMenuItem>
                                        )}
                                        <DropdownMenuItem onClick={() => handleEditExpense(expense)} data-testid={`button-edit-expense-${expense.id}`}>
                                          <Edit className="w-4 h-4 mr-2" />
                                          Edit
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => handleDeleteExpense(expense)}
                                          className="text-red-600 dark:text-red-400"
                                          data-testid={`button-delete-expense-${expense.id}`}
                                        >
                                          <Trash2 className="w-4 h-4 mr-2" />
                                          Delete
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              // Flat view for non-journey expenses
              <div className="space-y-2">
                {expenses.map((expense) => {
                  const category = getCategoryById(expense.categoryId);
                  return (
                    <Card key={expense.id} className="hover:shadow-md transition-shadow" data-testid={`expense-item-${expense.id}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {category && (() => {
                                const CategoryIcon = getIconComponent(category.icon);
                                return (
                                  <Badge
                                    variant="secondary"
                                    style={{ backgroundColor: category.color || undefined }}
                                    className="text-xs text-white"
                                  >
                                    <CategoryIcon className="w-3 h-3 mr-1" />
                                    {category.label}
                                  </Badge>
                                );
                              })()}
                              {expense.trip && (
                                <Badge variant="outline" className="text-xs">
                                  {expense.trip.name}
                                </Badge>
                              )}
                            </div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-1" data-testid={`expense-title-${expense.id}`}>
                              {expense.title}
                            </h3>
                            {expense.description && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                                {expense.description}
                              </p>
                            )}
                            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                              <span>{format(new Date(expense.expenseDate), 'MMM dd, yyyy')}</span>
                              {expense.paymentMethod && <span>{expense.paymentMethod}</span>}
                              {expense.receiptUrl && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-6 px-2 text-xs"
                                  onClick={() => setViewingReceiptUrl(expense.receiptUrl!)}
                                  data-testid={`button-view-receipt-${expense.id}`}
                                >
                                  <Receipt className="w-3 h-3 mr-1" />
                                  Receipt
                                </Button>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid={`expense-amount-${expense.id}`}>
                                {formatCurrency(expense.amount, expense.currency)}
                              </div>
                            </div>
                            
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" data-testid={`button-expense-menu-${expense.id}`}>
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {expense.receiptUrl && (
                                  <DropdownMenuItem 
                                    onClick={() => parseReceiptMutation.mutate(expense.id)}
                                    disabled={parseReceiptMutation.isPending}
                                    data-testid={`button-parse-receipt-${expense.id}`}
                                  >
                                    {parseReceiptMutation.isPending ? (
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    ) : (
                                      <FileText className="w-4 h-4 mr-2" />
                                    )}
                                    Parse Receipt
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => handleEditExpense(expense)} data-testid={`button-edit-expense-${expense.id}`}>
                                  <Edit className="w-4 h-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleDeleteExpense(expense)}
                                  className="text-red-600 dark:text-red-400"
                                  data-testid={`button-delete-expense-${expense.id}`}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            {report && (
              <>
                {/* Category Breakdown */}
                <Card>
                  <CardHeader>
                    <CardTitle>Spending by Category</CardTitle>
                    <CardDescription>Breakdown of expenses by category</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={report.categoryBreakdown}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ categoryLabel, total }) => 
                                `${categoryLabel}: ${formatCurrency(total, report.currency)}`
                              }
                              outerRadius={100}
                              fill="#8884d8"
                              dataKey="total"
                            >
                              {report.categoryBreakdown.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value: number) => formatCurrency(value, report.currency)}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      
                      <div className="space-y-4">
                        {report.categoryBreakdown.map((cat, index) => (
                          <div key={cat.categoryId} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-4 h-4 rounded"
                                style={{ backgroundColor: cat.color || COLORS[index % COLORS.length] }}
                              />
                              <span className="font-medium">{cat.categoryLabel}</span>
                            </div>
                            <span className="font-bold">{formatCurrency(cat.total, report.currency)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Time Series */}
                {report.timeSeriesData.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Spending Over Time</CardTitle>
                      <CardDescription>Daily spending trend</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={report.timeSeriesData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="date" 
                              tickFormatter={(value) => format(new Date(value), 'MMM dd')}
                            />
                            <YAxis 
                              tickFormatter={(value) => formatCurrency(value, report.currency)}
                            />
                            <Tooltip
                              labelFormatter={(value) => format(new Date(value), 'PPP')}
                              formatter={(value: number) => [formatCurrency(value, report.currency), 'Amount']}
                            />
                            <Legend />
                            <Line
                              type="monotone"
                              dataKey="amount"
                              stroke="#3b82f6"
                              strokeWidth={2}
                              name="Daily Spending"
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Top Expenses */}
                {report.topExpenses.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Top Expenses</CardTitle>
                      <CardDescription>Your largest expenses</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {report.topExpenses.map((expense, index) => (
                          <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                            <div>
                              <div className="font-medium">{expense.title}</div>
                              <div className="text-sm text-gray-600 dark:text-gray-400">
                                {format(new Date(expense.date), 'MMM dd, yyyy')}
                              </div>
                            </div>
                            <div className="text-lg font-bold">
                              {formatCurrency(expense.amount, report.currency)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Expense Form Dialog */}
      <Dialog open={showExpenseDialog} onOpenChange={setShowExpenseDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-expense-form">
          <DialogHeader>
            <DialogTitle>
              {editingExpense ? 'Edit Expense' : 'Add New Expense'}
            </DialogTitle>
            <DialogDescription>
              {editingExpense ? 'Update expense details' : 'Enter the details of your expense'}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Airport Taxi"
                        {...field}
                        data-testid="input-expense-title"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add notes about this expense"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-expense-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          {...field}
                          data-testid="input-expense-amount"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-expense-currency">
                            <SelectValue placeholder="Select currency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="USD">USD - US Dollar</SelectItem>
                          <SelectItem value="EUR">EUR - Euro</SelectItem>
                          <SelectItem value="GBP">GBP - British Pound</SelectItem>
                          <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                          <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                          <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(parseInt(value))}
                        value={field.value?.toString() || ""}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-expense-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categoriesLoading ? (
                            <div className="p-2 text-center">
                              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                            </div>
                          ) : (
                            categories.map((cat) => {
                              const IconComponent = getIconComponent(cat.icon);
                              return (
                                <SelectItem key={cat.id} value={cat.id.toString()}>
                                  <div className="flex items-center gap-2">
                                    <IconComponent className="w-4 h-4" style={{ color: cat.color }} />
                                    <span>{cat.label}</span>
                                  </div>
                                </SelectItem>
                              );
                            })
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="expenseDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date *</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          data-testid="input-expense-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Method</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Visa •••• 1234, Cash"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-expense-payment-method"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="tripId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link to Trip</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(value === "none" ? null : parseInt(value))}
                        value={field.value?.toString() || "none"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-expense-trip">
                            <SelectValue placeholder="Select trip (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {trips.map((trip) => (
                            <SelectItem key={trip.id} value={trip.id.toString()}>
                              {trip.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="journeyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link to Journey</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(value === "none" ? null : parseInt(value))}
                        value={field.value?.toString() || "none"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-expense-journey">
                            <SelectValue placeholder="Select journey (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {journeys.map((journey) => (
                            <SelectItem key={journey.id} value={journey.id.toString()}>
                              {journey.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Receipt Upload */}
              <div className="space-y-2">
                <Label>Receipt</Label>
                <div className="flex items-center gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('receipt-upload')?.click()}
                    data-testid="button-upload-receipt"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {receiptFile || (editingExpense?.receiptUrl && !hasNewReceiptFile) ? 'Change Receipt' : 'Upload Receipt'}
                  </Button>
                  <input
                    id="receipt-upload"
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleReceiptFileChange}
                    data-testid="input-receipt-file"
                  />
                  {receiptFile && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        {receiptFile.name}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleDeleteReceipt}
                        className="h-6 w-6 p-0 hover:bg-red-100 dark:hover:bg-red-900"
                        data-testid="button-delete-receipt"
                      >
                        <X className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  )}
                  {!receiptFile && editingExpense?.receiptUrl && editingExpense?.receiptFilename && !shouldDeleteExistingReceipt && (
                    <div className="flex items-center gap-2">
                      <a
                        href={editingExpense.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 hover:underline"
                      >
                        {editingExpense.receiptFilename}
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleDeleteReceipt}
                        className="h-6 w-6 p-0 hover:bg-red-100 dark:hover:bg-red-900"
                        data-testid="button-delete-existing-receipt"
                      >
                        <X className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  )}
                </div>
                {receiptPreview && receiptPreview.startsWith('data:image') && (
                  <div className="mt-2">
                    <img
                      src={receiptPreview}
                      alt="Receipt preview"
                      className="max-h-40 rounded border"
                      data-testid="img-receipt-preview"
                    />
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseDialog}
                  data-testid="button-cancel-expense"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={createExpenseMutation.isPending || updateExpenseMutation.isPending}
                  onClick={async () => {
                    const values = form.getValues();
                    const isValid = await form.trigger();
                    
                    if (isValid) {
                      handleSubmit(values);
                    } else {
                      toast({
                        title: "Validation Error",
                        description: "Please check all required fields",
                        variant: "destructive",
                      });
                    }
                  }}
                  data-testid="button-save-expense"
                >
                  {(createExpenseMutation.isPending || updateExpenseMutation.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingExpense ? 'Update' : 'Create'} Expense
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent data-testid="dialog-delete-expense">
          <DialogHeader>
            <DialogTitle>Delete Expense</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingExpense?.title}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteDialog(false);
                setDeletingExpense(null);
              }}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingExpense && deleteExpenseMutation.mutate(deletingExpense.id)}
              disabled={deleteExpenseMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteExpenseMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Viewer Modal - Mobile-friendly full-screen viewer */}
      {viewingReceiptUrl && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex flex-col"
          data-testid="modal-receipt-viewer"
        >
          {/* Header with close button */}
          <div className="flex items-center justify-between p-4 bg-black/50">
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={() => setViewingReceiptUrl(null)}
              data-testid="button-close-receipt"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={() => setViewingReceiptUrl(null)}
              data-testid="button-close-receipt-x"
            >
              <X className="w-6 h-6" />
            </Button>
          </div>
          
          {/* Receipt content */}
          <div className="flex-1 overflow-auto p-4">
            {viewingReceiptUrl.toLowerCase().endsWith('.pdf') ? (
              <iframe
                src={viewingReceiptUrl}
                className="w-full h-full min-h-[80vh] bg-white rounded-lg"
                title="Receipt PDF"
              />
            ) : (
              <img
                src={viewingReceiptUrl}
                alt="Receipt"
                className="max-w-full max-h-full mx-auto object-contain"
              />
            )}
          </div>
          
          {/* Footer with download option */}
          <div className="p-4 bg-black/50 flex justify-center">
            <Button
              variant="outline"
              className="text-white border-white hover:bg-white/20"
              onClick={() => window.open(viewingReceiptUrl, '_blank')}
              data-testid="button-download-receipt"
            >
              <Download className="w-4 h-4 mr-2" />
              Open in New Tab
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
