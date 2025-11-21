import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  ChevronDown,
  ChevronUp,
  MapPin,
  Calendar,
  Plane,
  Hotel,
  Trash2,
  TrainFront,
  Car,
  Camera,
  Share2,
  Receipt,
  DollarSign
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
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { EnhancedFlightCard } from "./enhanced-flight-card";
import { EnhancedHotelCard } from "./enhanced-hotel-card";
import { EnhancedTrainCard } from "./enhanced-train-card";
import { EnhancedCarCard } from "./enhanced-car-card";
import { EnhancedActivityCard } from "./enhanced-activity-card";
import CityEnvironmentalBar from "./city-environmental-bar";
import { JourneyShareDialog } from "./journey-share-dialog";
import { JourneyGuests } from "./journey-guests";
import type { Expense, ExpenseCategory } from "@shared/schema";

// Extended Expense type with populated relations
interface ExpenseWithRelations extends Expense {
  category?: ExpenseCategory;
  trip?: { id: number; name: string };
  journey?: { id: number; name: string };
}

// Utility function to parse time strings (handles both 12hr "1:25 PM" and 24hr "13:25" formats)
const parseTimeString = (timeStr: string | null | undefined, bookingType?: string, isEndTime: boolean = false): { hours: number; minutes: number } => {
  // Smart defaults based on booking type
  if (!timeStr) {
    if (bookingType === 'hotel') {
      // Hotels: check-in defaults to 3 PM (15:00), check-out to 11 AM (11:00)
      return isEndTime ? { hours: 11, minutes: 0 } : { hours: 15, minutes: 0 };
    }
    // Other types default to midnight
    return { hours: 0, minutes: 0 };
  }

  const trimmed = timeStr.trim();
  
  // Check if it's 12-hour format (contains AM/PM)
  const isPM = /PM/i.test(trimmed);
  const isAM = /AM/i.test(trimmed);
  
  // Extract time parts (remove AM/PM)
  const cleanTime = trimmed.replace(/\s*(AM|PM)/gi, '').trim();
  const [hourStr, minuteStr] = cleanTime.split(':');
  
  let hours = parseInt(hourStr, 10) || 0;
  const minutes = parseInt(minuteStr, 10) || 0;
  
  // Convert 12-hour to 24-hour format
  if (isAM || isPM) {
    if (isPM && hours !== 12) {
      hours += 12; // 1 PM = 13, 2 PM = 14, etc.
    } else if (isAM && hours === 12) {
      hours = 0; // 12 AM = 0 (midnight)
    }
  }
  
  return { hours, minutes };
};

interface Journey {
  id: number;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  heroImageUrl: string | null;
  heroImageAuthor: string | null;
}

interface TripSegment {
  id: number;
  name: string;
  cityName: string | null;
  startDate: string;
  endDate: string;
  imageUrl: string | null;
  bookings: any[];
}

interface JourneyData {
  journey: Journey;
  segments: TripSegment[];
}

interface JourneyParentCardProps {
  journeyData: JourneyData;
  autoExpand?: boolean;
}

export function JourneyParentCard({ journeyData, autoExpand = false }: JourneyParentCardProps) {
  const [, navigate] = useLocation();
  const [isExpanded, setIsExpanded] = useState(autoExpand);
  const cardRef = useRef<HTMLDivElement>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [expandedSegmentIds, setExpandedSegmentIds] = useState<number[]>([]);
  const [selectedCityNames, setSelectedCityNames] = useState<string[]>([]); // Multi-select support
  const [showFlightsSummary, setShowFlightsSummary] = useState(false);
  const [showHotelsSummary, setShowHotelsSummary] = useState(false);
  const [showTrainsSummary, setShowTrainsSummary] = useState(false);
  const [showCarsSummary, setShowCarsSummary] = useState(false);
  const [showActivitiesSummary, setShowActivitiesSummary] = useState(false);
  const [pendingScrollTarget, setPendingScrollTarget] = useState<{ segmentId: number; cityName: string } | null>(null);
  const segmentRefs = useRef<Record<number, { element: HTMLDivElement | null, expand: () => void }>>({});
  const { journey, segments: unsortedSegments } = journeyData;

  // Sort city segments chronologically by start date
  const segments = [...unsortedSegments].sort((a, b) => {
    const dateA = new Date(a.startDate);
    const dateB = new Date(b.startDate);
    return dateA.getTime() - dateB.getTime();
  });

  // Calculate journey stats
  const allBookings = segments.flatMap(s => s.bookings);
  const totalFlights = allBookings.filter(b => b.type === 'flight').length;
  const totalHotels = allBookings.filter(b => b.type === 'hotel').length;
  const totalTrains = allBookings.filter(b => b.type === 'train').length;
  const totalCars = allBookings.filter(b => b.type === 'car').length;
  const totalActivities = allBookings.filter(b => b.type === 'activity').length;
  const cities = Array.from(new Set(segments.map(s => s.cityName).filter(Boolean)));

  // Query journey-level expenses (aggregated across all child trips)
  const { data: journeyExpenses = [] } = useQuery<ExpenseWithRelations[]>({
    queryKey: ['/api/expenses', { journeyId: journey.id }],
    enabled: !!journey.id,
  });

  // Calculate per-currency totals for journey expenses (NEVER sum different currencies!)
  const currencyTotals = journeyExpenses.reduce((acc, expense) => {
    const currency = expense.currency || 'USD';
    const amount = expense.amount ? Number(expense.amount) : 0;
    acc[currency] = (acc[currency] || 0) + (isNaN(amount) ? 0 : amount);
    return acc;
  }, {} as Record<string, number>);
  const hasJourneyExpenses = journeyExpenses.length > 0;
  const uniqueCurrencies = Object.keys(currencyTotals);
  const hasMixedCurrencies = uniqueCurrencies.length > 1;

  const deleteJourneyMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/journeys/${journey.id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trips'] });
    },
  });

  // Handler to scroll to and expand/collapse a city card (multi-select support)
  const handleCityClick = useCallback((cityName: string) => {
    // Find the FIRST segment with this city name (chronologically)
    const targetSegment = segments.find(s => s.cityName === cityName);
    
    if (!targetSegment) return;
    
    const segmentId = targetSegment.id;
    const isCurrentlySelected = selectedCityNames.includes(cityName);
    
    // Toggle selection (multi-select)
    if (isCurrentlySelected) {
      // Clicking again - deselect and collapse segments with this city name
      setSelectedCityNames(prev => prev.filter(name => name !== cityName));
      const segmentsToCollapse = segments.filter(s => s.cityName === cityName).map(s => s.id);
      setExpandedSegmentIds(prev => prev.filter(id => !segmentsToCollapse.includes(id)));
      
      // Clear pending scroll if it was for this city
      if (pendingScrollTarget?.cityName === cityName) {
        setPendingScrollTarget(null);
      }
    } else {
      // New selection - add to selected cities and expand
      setSelectedCityNames(prev => [...prev, cityName]);
      
      // Hide summary views (will trigger re-render)
      const summaryViewActive = showFlightsSummary || showHotelsSummary || showTrainsSummary || showCarsSummary || showActivitiesSummary;
      setShowFlightsSummary(false);
      setShowHotelsSummary(false);
      setShowTrainsSummary(false);
      setShowCarsSummary(false);
      setShowActivitiesSummary(false);
      
      // Expand all segments with this city name
      const segmentsToExpand = segments.filter(s => s.cityName === cityName).map(s => s.id);
      setExpandedSegmentIds(prev => [...prev, ...segmentsToExpand]);
      
      // Check if refs exist and we can scroll immediately
      const segmentRef = segmentRefs.current[segmentId];
      const canScrollImmediately = isExpanded && !summaryViewActive && segmentRef?.element;
      
      if (!isExpanded || summaryViewActive || !canScrollImmediately) {
        // Need to wait for DOM: either journey is collapsed, summary view is active, or refs don't exist yet
        if (!isExpanded) {
          setIsExpanded(true);
        }
        setPendingScrollTarget({ segmentId, cityName });
      } else {
        // Journey already expanded and refs exist - scroll immediately
        setTimeout(() => {
          segmentRef.element?.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          
          // Add visual highlight
          segmentRef.element?.classList.add('ring-4', 'ring-sky-400', 'ring-offset-2');
          setTimeout(() => {
            segmentRef.element?.classList.remove('ring-4', 'ring-sky-400', 'ring-offset-2');
          }, 2000);
          
          // Trigger expand
          segmentRef.expand?.();
        }, 50);
      }
    }
  }, [segments, isExpanded, selectedCityNames, showFlightsSummary, showHotelsSummary, showTrainsSummary, showCarsSummary, showActivitiesSummary, pendingScrollTarget]);

  // Effect to handle pending scroll after journey expands
  useEffect(() => {
    if (isExpanded && pendingScrollTarget && !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary) {
      const { segmentId } = pendingScrollTarget;
      const segmentRef = segmentRefs.current[segmentId];
      
      if (segmentRef?.element) {
        // Wait for DOM to fully render
        setTimeout(() => {
          segmentRef.element?.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          
          // Add visual highlight
          segmentRef.element?.classList.add('ring-4', 'ring-sky-400', 'ring-offset-2');
          setTimeout(() => {
            segmentRef.element?.classList.remove('ring-4', 'ring-sky-400', 'ring-offset-2');
          }, 2000);
          
          // Trigger expand
          segmentRef.expand?.();
          
          // Clear pending target
          setPendingScrollTarget(null);
        }, 75);
      }
    }
  }, [isExpanded, pendingScrollTarget, showFlightsSummary, showHotelsSummary, showTrainsSummary, showCarsSummary, showActivitiesSummary]);

  // Effect to scroll to journey card when auto-expanded
  useEffect(() => {
    if (autoExpand && isExpanded && cardRef.current) {
      setTimeout(() => {
        cardRef.current?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center' 
        });
      }, 100);
    }
  }, [autoExpand, isExpanded]);

  // Helper function for proper chronological sorting using year-month-date-time
  const getChronologicalTimestamp = (booking: any) => {
    const date = new Date(booking.startDate);
    
    // For flights, use arrival time since they're grouped by destination city
    if (booking.type === 'flight' && booking.details?.arrival?.time) {
      const { hours, minutes } = parseTimeString(booking.details.arrival.time, booking.type, false);
      date.setHours(hours, minutes, 0, 0);
    } else {
      const { hours, minutes } = parseTimeString(booking.startTime, booking.type, false);
      date.setHours(hours, minutes, 0, 0);
    }
    
    return date.getTime();
  };

  // Get all flights chronologically using year-month-date-time logic
  const allFlights = allBookings
    .filter(b => b.type === 'flight')
    .sort((a, b) => getChronologicalTimestamp(a) - getChronologicalTimestamp(b));

  // Get all hotels chronologically using year-month-date-time logic
  const allHotels = allBookings
    .filter(b => b.type === 'hotel')
    .sort((a, b) => getChronologicalTimestamp(a) - getChronologicalTimestamp(b));

  // Get all trains chronologically using year-month-date-time logic
  const allTrains = allBookings
    .filter(b => b.type === 'train')
    .sort((a, b) => getChronologicalTimestamp(a) - getChronologicalTimestamp(b));

  // Get all cars chronologically using year-month-date-time logic
  const allCars = allBookings
    .filter(b => b.type === 'car')
    .sort((a, b) => getChronologicalTimestamp(a) - getChronologicalTimestamp(b));

  // Get all activities chronologically using year-month-date-time logic
  const allActivities = allBookings
    .filter(b => b.type === 'activity')
    .sort((a, b) => getChronologicalTimestamp(a) - getChronologicalTimestamp(b));
  
  // Type priority for combined view sorting
  const getTypePriorityForCombined = (type: string) => {
    const priorities: Record<string, number> = {
      flight: 1,
      hotel: 2,
      car: 3,
      transport: 4,
      activity: 5,
      restaurant: 6
    };
    return priorities[type] || 99;
  };

  // Get combined flights and hotels chronologically (for when both summaries are active)
  const allCombinedBookings = allBookings
    .filter(b => b.type === 'flight' || b.type === 'hotel')
    .sort((a, b) => {
      const timeA = getChronologicalTimestamp(a);
      const timeB = getChronologicalTimestamp(b);
      
      // First compare by timestamp
      if (timeA !== timeB) {
        return timeA - timeB;
      }
      
      // If timestamps are equal, sort by type priority (flights before hotels)
      return getTypePriorityForCombined(a.type) - getTypePriorityForCombined(b.type);
    });

  return (
    <div className="space-y-4 max-w-full" ref={cardRef}>
      {/* Parent Journey Card - Prominent with Hero Image */}
      <Card className="border-2 border-sky-400 dark:border-sky-600 overflow-hidden shadow-lg sm:shadow-2xl max-w-full">
        {/* Hero Image with Overlay */}
        {journey.heroImageUrl ? (
          <div className="relative h-44 sm:h-48 md:h-56 overflow-hidden" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
            <img 
              src={journey.heroImageUrl} 
              alt={journey.name}
              className="w-full h-full object-cover absolute inset-0"
              loading="lazy"
              style={{ top: 'env(safe-area-inset-top, 0px)' }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" style={{ top: 'env(safe-area-inset-top, 0px)' }} />
            
            {/* Journey Title on Image */}
            <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-1 sm:mb-2">
                {journey.name}
              </h2>
              {journey.description && (
                <p className="text-sky-100 text-xs sm:text-sm line-clamp-2">{journey.description}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="h-3 bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-600" />
        )}
        
        <CardHeader className="pb-3 sm:pb-4 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
            <div className="flex-1 min-w-0">
              {!journey.heroImageUrl && (
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-lg bg-sky-100 dark:bg-sky-900">
                    <MapPin className="h-5 w-5 sm:h-6 sm:w-6 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">
                      {journey.name}
                    </h2>
                    {journey.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 line-clamp-2">
                        {journey.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
              
              {/* Journey Dates */}
              <div className="flex items-center gap-2 mb-3 text-sm text-gray-700 dark:text-gray-200">
                <Calendar className="h-4 w-4 flex-shrink-0" />
                <span className="font-medium">
                  {journey.startDate && journey.endDate ? (
                    `${format(parseISO(journey.startDate), 'MMM d')} - ${format(parseISO(journey.endDate), 'MMM d, yyyy')}`
                  ) : (
                    'Dates not set'
                  )}
                </span>
              </div>
              
              {/* Journey Stats - Clickable Buttons */}
              <div className="flex gap-1.5 sm:gap-2 flex-wrap">
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800">
                  <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-sm font-medium">{cities.length} cities</span>
                </div>
                
                {/* Flights */}
                <button
                  onClick={() => {
                    const newShowFlights = !showFlightsSummary;
                    console.log('🔵 FLIGHTS BADGE CLICKED', {
                      before: { flights: showFlightsSummary, hotels: showHotelsSummary, trains: showTrainsSummary, cars: showCarsSummary, activities: showActivitiesSummary, cities: selectedCityNames.length },
                      after: { flights: newShowFlights }
                    });
                    setShowFlightsSummary(newShowFlights);
                    
                    if (!newShowFlights) {
                      // Just turned OFF flights - check if we should collapse
                      // Collapse only if ALL other filters are also off
                      const shouldCollapse = !showHotelsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary && selectedCityNames.length === 0;
                      console.log('🔵 FLIGHTS OFF - Should collapse?', shouldCollapse, { hotels: showHotelsSummary, trains: showTrainsSummary, cars: showCarsSummary, activities: showActivitiesSummary, cities: selectedCityNames.length });
                      if (shouldCollapse) {
                        setIsExpanded(false);
                      }
                    } else {
                      // Just turned ON flights - expand the card
                      console.log('🔵 FLIGHTS ON - Expanding card');
                      setIsExpanded(true);
                    }
                  }}
                  disabled={totalFlights === 0}
                  className={`group flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 transform ${
                    totalFlights === 0 
                      ? 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800 cursor-not-allowed opacity-60'
                      : showFlightsSummary 
                        ? 'bg-indigo-500 text-white border-indigo-600 dark:bg-indigo-600 cursor-pointer scale-105 shadow-lg' 
                        : 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 hover:scale-105 hover:shadow-md cursor-pointer'
                  }`}
                  data-testid="button-show-flights-summary"
                >
                  <Plane className={`h-4 w-4 transition-all duration-300 ${
                    totalFlights === 0 
                      ? 'text-gray-400' 
                      : showFlightsSummary 
                        ? 'text-white animate-pulse' 
                        : 'text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
                  }`} />
                  <span className="text-sm font-medium">{totalFlights}</span>
                </button>

                {/* Trains */}
                <button
                  onClick={() => {
                    const newShowTrains = !showTrainsSummary;
                    setShowTrainsSummary(newShowTrains);
                    
                    if (!newShowTrains) {
                      // Just turned OFF trains - check if we should collapse
                      // Collapse only if ALL other filters are also off
                      const shouldCollapse = !showFlightsSummary && !showHotelsSummary && !showCarsSummary && !showActivitiesSummary && selectedCityNames.length === 0;
                      if (shouldCollapse) {
                        setIsExpanded(false);
                      }
                    } else {
                      // Just turned ON trains - expand the card
                      setIsExpanded(true);
                    }
                  }}
                  disabled={totalTrains === 0}
                  className={`group flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 transform ${
                    totalTrains === 0 
                      ? 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800 cursor-not-allowed opacity-60'
                      : showTrainsSummary 
                        ? 'bg-purple-500 text-white border-purple-600 dark:bg-purple-600 cursor-pointer scale-105 shadow-lg' 
                        : 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/30 hover:scale-105 hover:shadow-md cursor-pointer'
                  }`}
                  data-testid="button-show-trains-summary"
                >
                  <TrainFront className={`h-4 w-4 transition-all duration-300 ${
                    totalTrains === 0 
                      ? 'text-gray-400' 
                      : showTrainsSummary 
                        ? 'text-white animate-pulse' 
                        : 'text-purple-600 dark:text-purple-400 group-hover:translate-x-1'
                  }`} />
                  <span className="text-sm font-medium">{totalTrains}</span>
                </button>

                {/* Hotels */}
                <button
                  onClick={() => {
                    const newShowHotels = !showHotelsSummary;
                    console.log('🟢 HOTELS BADGE CLICKED', {
                      before: { flights: showFlightsSummary, hotels: showHotelsSummary, trains: showTrainsSummary, cars: showCarsSummary, activities: showActivitiesSummary, cities: selectedCityNames.length },
                      after: { hotels: newShowHotels }
                    });
                    setShowHotelsSummary(newShowHotels);
                    
                    if (!newShowHotels) {
                      // Just turned OFF hotels - check if we should collapse
                      // Collapse only if ALL other filters are also off
                      const shouldCollapse = !showFlightsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary && selectedCityNames.length === 0;
                      console.log('🟢 HOTELS OFF - Should collapse?', shouldCollapse, { flights: showFlightsSummary, trains: showTrainsSummary, cars: showCarsSummary, activities: showActivitiesSummary, cities: selectedCityNames.length });
                      if (shouldCollapse) {
                        setIsExpanded(false);
                      }
                    } else {
                      // Just turned ON hotels - expand the card
                      console.log('🟢 HOTELS ON - Expanding card');
                      setIsExpanded(true);
                    }
                  }}
                  disabled={totalHotels === 0}
                  className={`group flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 transform ${
                    totalHotels === 0 
                      ? 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800 cursor-not-allowed opacity-60'
                      : showHotelsSummary 
                        ? 'bg-emerald-500 text-white border-emerald-600 dark:bg-emerald-600 cursor-pointer scale-105 shadow-lg' 
                        : 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 hover:scale-105 hover:shadow-md cursor-pointer'
                  }`}
                  data-testid="button-show-hotels-summary"
                >
                  <Hotel className={`h-4 w-4 transition-all duration-300 ${
                    totalHotels === 0 
                      ? 'text-gray-400' 
                      : showHotelsSummary 
                        ? 'text-white animate-pulse' 
                        : 'text-emerald-600 dark:text-emerald-400 group-hover:scale-110'
                  }`} />
                  <span className="text-sm font-medium">{totalHotels}</span>
                </button>

                {/* Cars */}
                <button
                  onClick={() => {
                    const newShowCars = !showCarsSummary;
                    setShowCarsSummary(newShowCars);
                    
                    if (!newShowCars) {
                      // Just turned OFF cars - check if we should collapse
                      // Collapse only if ALL other filters are also off
                      const shouldCollapse = !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showActivitiesSummary && selectedCityNames.length === 0;
                      if (shouldCollapse) {
                        setIsExpanded(false);
                      }
                    } else {
                      // Just turned ON cars - expand the card
                      setIsExpanded(true);
                    }
                  }}
                  disabled={totalCars === 0}
                  className={`group flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 transform ${
                    totalCars === 0 
                      ? 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800 cursor-not-allowed opacity-60'
                      : showCarsSummary 
                        ? 'bg-purple-500 text-white border-purple-600 dark:bg-purple-600 cursor-pointer scale-105 shadow-lg' 
                        : 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/30 hover:scale-105 hover:shadow-md cursor-pointer'
                  }`}
                  data-testid="button-show-cars-summary"
                >
                  <Car className={`h-4 w-4 transition-all duration-300 ${
                    totalCars === 0 
                      ? 'text-gray-400' 
                      : showCarsSummary 
                        ? 'text-white animate-pulse' 
                        : 'text-purple-600 dark:text-purple-400 group-hover:translate-x-0.5'
                  }`} />
                  <span className="text-sm font-medium">{totalCars}</span>
                </button>

                {/* Activities */}
                <button
                  onClick={() => {
                    const newShowActivities = !showActivitiesSummary;
                    setShowActivitiesSummary(newShowActivities);
                    
                    if (!newShowActivities) {
                      // Just turned OFF activities - check if we should collapse
                      // Collapse only if ALL other filters are also off
                      const shouldCollapse = !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showCarsSummary && selectedCityNames.length === 0;
                      if (shouldCollapse) {
                        setIsExpanded(false);
                      }
                    } else {
                      // Just turned ON activities - expand the card
                      setIsExpanded(true);
                    }
                  }}
                  disabled={totalActivities === 0}
                  className={`group flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 transform ${
                    totalActivities === 0 
                      ? 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800 cursor-not-allowed opacity-60'
                      : showActivitiesSummary 
                        ? 'bg-orange-500 text-white border-orange-600 dark:bg-orange-600 cursor-pointer scale-105 shadow-lg' 
                        : 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/30 hover:scale-105 hover:shadow-md cursor-pointer'
                  }`}
                  data-testid="button-show-activities-summary"
                >
                  <Camera className={`h-4 w-4 transition-all duration-300 ${
                    totalActivities === 0 
                      ? 'text-gray-400' 
                      : showActivitiesSummary 
                        ? 'text-white animate-pulse' 
                        : 'text-orange-600 dark:text-orange-400 group-hover:rotate-12 group-hover:scale-110'
                  }`} />
                  <span className="text-sm font-medium">{totalActivities}</span>
                </button>

                {/* Expenses Button */}
                {hasJourneyExpenses && (
                  <button
                    onClick={() => navigate(`/expenses?journeyId=${journey.id}`)}
                    className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors cursor-pointer"
                    data-testid="button-journey-expenses"
                    title={hasMixedCurrencies ? Object.entries(currencyTotals).map(([curr, amt]) => `${curr} ${amt.toFixed(2)}`).join(', ') : undefined}
                  >
                    <Receipt className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      Expenses
                    </span>
                  </button>
                )}
              </div>
              
              {/* Cities Visited - Clickable Journey Route */}
              <div className="mt-3 sm:mt-4 max-w-full overflow-x-auto">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium uppercase tracking-wide">Journey Route:</p>
                <div className="flex flex-wrap gap-1.5 sm:gap-2 max-w-full">
                  {cities.map((city, idx) => {
                    const isSelected = selectedCityNames.includes(city);
                    return (
                      <div key={idx} className="flex items-center gap-1 flex-shrink-0">
                        <Badge 
                          variant={isSelected ? "default" : "secondary"}
                          className={`text-xs font-medium whitespace-nowrap cursor-pointer transition-colors px-2.5 py-1 sm:px-3 ${
                            isSelected 
                              ? 'bg-sky-500 hover:bg-sky-600 text-white dark:bg-sky-600 dark:hover:bg-sky-700' 
                              : 'hover:bg-sky-100 dark:hover:bg-sky-900/40'
                          }`}
                          onClick={() => handleCityClick(city)}
                          data-testid={`badge-city-${city.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {city}
                        </Badge>
                        {idx < cities.length - 1 && (
                          <span className="text-gray-400 flex-shrink-0 text-sm">→</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            
            {/* Action Buttons - Mobile Optimized */}
            <div className="flex gap-1.5 sm:gap-2 sm:ml-4 w-full sm:w-auto">
              <JourneyShareDialog 
                journeyId={journey.id} 
                journeyName={journey.name}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.location.href = `/location/map/${journey.id}`}
                className="text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-900/20 min-w-[44px] relative"
                data-testid="button-journey-live-location"
                title="Live Location Sharing"
              >
                <img 
                  src="https://cdn-icons-gif.flaticon.com/18999/18999141.gif"
                  alt="Live Location"
                  className="h-6 w-6 sm:h-7 sm:w-7 object-contain"
                />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 min-w-[44px]"
                data-testid="button-delete-journey"
              >
                <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex items-center gap-1.5 sm:gap-2 flex-1 sm:flex-initial min-h-[44px]"
                data-testid="button-toggle-journey"
              >
                <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 font-medium">
                  {isExpanded ? 'Hide' : 'View'}<span className="hidden sm:inline"> Details</span>
                </span>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 sm:h-5 sm:w-5" />
                ) : (
                  <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5" />
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>
      
      {/* Child City Segment Cards */}
      {isExpanded && !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary && (
        <div className="space-y-4 ml-4 sm:ml-6 border-l-4 border-sky-300 dark:border-sky-700 pl-3 sm:pl-6 max-w-full">
          {segments.map((segment) => (
            <CitySegmentCard 
              key={segment.id} 
              segment={segment}
              journeyId={journey.id}
              isExpanded={expandedSegmentIds.includes(segment.id)}
              onExpandChange={(expand) => {
                if (expand) {
                  setExpandedSegmentIds(prev => [...prev, segment.id]);
                } else {
                  setExpandedSegmentIds(prev => prev.filter(id => id !== segment.id));
                }
              }}
              ref={(el) => {
                if (el) {
                  segmentRefs.current[segment.id] = {
                    element: el.element,
                    expand: el.expand
                  };
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Combined Flights + Hotels Summary View (when both are active) */}
      {isExpanded && showFlightsSummary && showHotelsSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-purple-300 dark:border-purple-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-purple-200 dark:border-purple-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <Plane className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  <Hotel className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                All Flights & Hotels ({totalFlights + totalHotels})
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Chronological view of all bookings</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {allCombinedBookings.map((booking) => (
                booking.type === 'flight' ? (
                  <EnhancedFlightCard key={booking.id} bookingId={booking.id} />
                ) : booking.type === 'hotel' ? (
                  <EnhancedHotelCard key={booking.id} bookingId={booking.id} />
                ) : booking.type === 'train' ? (
                  <EnhancedTrainCard key={booking.id} bookingId={booking.id} />
                ) : booking.type === 'car' ? (
                  <EnhancedCarCard key={booking.id} bookingId={booking.id} />
                ) : null
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All Flights Summary View (flights only) */}
      {isExpanded && showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-indigo-300 dark:border-indigo-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-indigo-200 dark:border-indigo-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Plane className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                All Flights ({totalFlights})
              </h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {allFlights.map((booking) => (
                <EnhancedFlightCard key={booking.id} bookingId={booking.id} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All Hotels Summary View (hotels only) */}
      {isExpanded && showHotelsSummary && !showFlightsSummary && !showTrainsSummary && !showCarsSummary && !showActivitiesSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-emerald-300 dark:border-emerald-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-emerald-200 dark:border-emerald-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Hotel className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                All Hotels ({totalHotels})
              </h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {allHotels.map((booking) => (
                <EnhancedHotelCard key={booking.id} bookingId={booking.id} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All Trains Summary View (trains only) */}
      {isExpanded && showTrainsSummary && !showFlightsSummary && !showHotelsSummary && !showCarsSummary && !showActivitiesSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-purple-300 dark:border-purple-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-purple-200 dark:border-purple-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <TrainFront className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                All Trains ({totalTrains})
              </h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {allTrains.map((booking) => (
                <EnhancedTrainCard key={booking.id} bookingId={booking.id} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All Cars Summary View (cars only) */}
      {isExpanded && showCarsSummary && !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showActivitiesSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-purple-300 dark:border-purple-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-purple-200 dark:border-purple-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Car className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                All Rental Cars ({totalCars})
              </h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {allCars.map((booking) => (
                <EnhancedCarCard key={booking.id} bookingId={booking.id} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* All Activities Summary View (activities only) */}
      {isExpanded && showActivitiesSummary && !showFlightsSummary && !showHotelsSummary && !showTrainsSummary && !showCarsSummary && (
        <div className="ml-4 sm:ml-6 border-l-4 border-orange-300 dark:border-orange-700 pl-3 sm:pl-6 max-w-full">
          <Card className="border-orange-200 dark:border-orange-800">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Camera className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                All Activities ({totalActivities})
              </h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {allActivities.map((booking) => (
                <EnhancedActivityCard key={booking.id} bookingId={booking.id} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Journey Guests Section */}
      {isExpanded && (
        <div className="ml-4 sm:ml-6 max-w-full mt-4">
          <JourneyGuests journeyId={journey.id} />
        </div>
      )}

      {/* Delete Journey Dialog with Cascade Warning */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Journey: {journey.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              <div className="space-y-3">
                <p className="font-semibold text-red-600 dark:text-red-400">
                  ⚠️ Warning: This will permanently delete ALL trip data including:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  <li>{segments.length} city segments ({cities.join(', ')})</li>
                  <li>{totalFlights} flight bookings</li>
                  <li>{totalTrains} train bookings</li>
                  <li>{totalHotels} hotel reservations</li>
                  <li>{totalCars} rental cars</li>
                  <li>{totalActivities} activities/tours</li>
                  <li>All notes and attachments</li>
                </ul>
                <p className="text-sm font-medium">This action cannot be undone.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteJourneyMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteJourneyMutation.mutate()}
              disabled={deleteJourneyMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-delete-journey"
            >
              {deleteJourneyMutation.isPending ? "Deleting..." : "Delete Everything"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const CitySegmentCard = React.forwardRef<
  { element: HTMLDivElement | null; expand: () => void },
  { segment: TripSegment; isExpanded: boolean; onExpandChange: (expand: boolean) => void; journeyId: number }
>(({ segment, isExpanded, onExpandChange, journeyId }, ref) => {
  const [imageError, setImageError] = useState(false);
  const divRef = useRef<HTMLDivElement>(null);
  
  // Helper function for proper chronological sorting using year-month-date-time
  const getChronologicalTimestamp = (booking: any) => {
    const date = new Date(booking.startDate);
    
    // For flights, use arrival time since they're grouped by destination city
    if (booking.type === 'flight' && booking.details?.arrival?.time) {
      const { hours, minutes } = parseTimeString(booking.details.arrival.time, booking.type, false);
      date.setHours(hours, minutes, 0, 0);
    } else {
      const { hours, minutes } = parseTimeString(booking.startTime, booking.type, false);
      date.setHours(hours, minutes, 0, 0);
    }
    
    return date.getTime();
  };
  
  // Airport to city mapping
  const airportToCity: { [key: string]: string } = {
    'LXR': 'Luxor', 'CAI': 'Cairo', 'IST': 'Istanbul', 'BOS': 'Boston',
    'ASW': 'Aswan', 'SSH': 'Sharm El Sheikh', 'HRG': 'Hurghada',
    'AUH': 'Abu Dhabi', 'DXB': 'Dubai', 'JFK': 'New York',
    'LAX': 'Los Angeles', 'LHR': 'London', 'CDG': 'Paris',
  };

  // Smart travel flow priority: arrival flights → hotel check-in → activities → hotel check-out → departure flights
  const getTravelFlowPriority = (booking: any) => {
    if (booking.type === 'flight') {
      const arrivalAirport = booking.details?.arrival?.airport;
      const departureAirport = booking.details?.departure?.airport;
      const arrivalCity = arrivalAirport ? airportToCity[arrivalAirport] || arrivalAirport : null;
      const departureCity = departureAirport ? airportToCity[departureAirport] || departureAirport : null;
      
      // Check if this flight arrives to this segment's city (arrival flight)
      if (arrivalCity && segment.cityName?.toLowerCase().includes(arrivalCity.toLowerCase())) {
        return 1; // Arrival flight to this city - FIRST
      }
      // Check if this flight departs from this segment's city (departure flight)
      if (departureCity && segment.cityName?.toLowerCase().includes(departureCity.toLowerCase())) {
        return 5; // Departure flight from this city - LAST
      }
      
      // Default for flights
      return 1;
    }
    
    if (booking.type === 'hotel') {
      return 2; // Hotel check-in - AFTER arrival flight
    }
    
    // Activities, restaurants, etc in the middle
    if (booking.type === 'activity') return 3;
    if (booking.type === 'restaurant') return 3;
    if (booking.type === 'car' || booking.type === 'transport') return 3;
    
    return 4; // Other types
  };
  
  // Sort bookings by travel flow logic
  const sortedBookings = [...segment.bookings].sort((a, b) => {
    // First, apply travel flow priority (arrival → check-in → activities → departure)
    const priorityA = getTravelFlowPriority(a);
    const priorityB = getTravelFlowPriority(b);
    
    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }
    
    // Within same priority, sort by timestamp
    const timeA = getChronologicalTimestamp(a);
    const timeB = getChronologicalTimestamp(b);
    
    return timeA - timeB;
  });
  
  // Expose element and expand function to parent
  React.useImperativeHandle(ref, () => ({
    element: divRef.current,
    expand: () => onExpandChange(true)
  }));
  
  // Reset image error if imageUrl changes
  useEffect(() => {
    setImageError(false);
  }, [segment.imageUrl]);
  
  // Calculate days until this segment starts
  const calculateDaysUntil = () => {
    if (!segment.startDate) return null;
    const segmentStart = new Date(segment.startDate + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntil = Math.ceil((segmentStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntil;
  };
  
  const daysUntil = calculateDaysUntil();
  
  return (
    <div ref={divRef}>
      <Card className="border-sky-200 dark:border-sky-800 shadow-md overflow-hidden max-w-full transition-all duration-300">
      {/* City Segment Header with Image */}
      {segment.imageUrl && !imageError ? (
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-sky-500 to-blue-600">
          <img 
            src={segment.imageUrl} 
            alt={segment.cityName || segment.name}
            className="w-full h-full object-cover"
            loading="eager"
            onLoad={() => {
              console.log(`✅ Image loaded for ${segment.cityName}: ${segment.imageUrl}`);
            }}
            onError={(e) => {
              console.error(`❌ Failed to load image for ${segment.cityName}:`, segment.imageUrl);
              console.error('Error details:', e);
              setImageError(true);
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          
          {/* Countdown Badge - Top Right */}
          {daysUntil !== null && (
            <div className="absolute top-3 right-3">
              <Badge 
                className={`px-3 py-1 font-semibold backdrop-blur-sm ${
                  daysUntil > 0 
                    ? 'bg-white/90 text-sky-700 border border-sky-200' 
                    : daysUntil === 0 
                      ? 'bg-green-500/90 text-white border border-green-400'
                      : 'bg-indigo-500/90 text-white border border-indigo-400'
                }`}
                data-testid={`badge-segment-countdown-${segment.id}`}
              >
                {daysUntil > 0 ? `in ${daysUntil} day${daysUntil === 1 ? '' : 's'}` : daysUntil === 0 ? 'Today!' : 'In progress'}
              </Badge>
            </div>
          )}
          
          {/* City Name on Image */}
          <div className="absolute bottom-0 left-0 right-0 p-4 pb-5">
            <h3 className="text-xl font-bold text-white truncate">
              {segment.cityName || segment.name}
            </h3>
            {segment.cityName && <CityEnvironmentalBar cityName={segment.cityName} variant="dark" />}
          </div>
        </div>
      ) : segment.imageUrl && imageError ? (
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-sky-500 to-blue-600">
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          
          {/* Countdown Badge - Top Right */}
          {daysUntil !== null && (
            <div className="absolute top-3 right-3">
              <Badge 
                className={`px-3 py-1 font-semibold backdrop-blur-sm ${
                  daysUntil > 0 
                    ? 'bg-white/90 text-sky-700 border border-sky-200' 
                    : daysUntil === 0 
                      ? 'bg-green-500/90 text-white border border-green-400'
                      : 'bg-indigo-500/90 text-white border border-indigo-400'
                }`}
                data-testid={`badge-segment-countdown-${segment.id}`}
              >
                {daysUntil > 0 ? `in ${daysUntil} day${daysUntil === 1 ? '' : 's'}` : daysUntil === 0 ? 'Today!' : 'In progress'}
              </Badge>
            </div>
          )}
          
          <div className="absolute bottom-0 left-0 right-0 p-4 pb-5">
            <h3 className="text-xl font-bold text-white truncate">
              {segment.cityName || segment.name}
            </h3>
            {segment.cityName && <CityEnvironmentalBar cityName={segment.cityName} variant="dark" />}
            <p className="text-xs text-white/70 mt-1">Image failed to load</p>
          </div>
        </div>
      ) : null}
      
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          {!segment.imageUrl && (
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-sky-500" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {segment.cityName || segment.name}
                  </h3>
                  {daysUntil !== null && (
                    <Badge 
                      className={`px-2 py-0.5 text-xs font-semibold ${
                        daysUntil > 0 
                          ? 'bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900 dark:text-sky-300' 
                          : daysUntil === 0 
                            ? 'bg-green-100 text-green-700 border border-green-200 dark:bg-green-900 dark:text-green-300'
                            : 'bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900 dark:text-indigo-300'
                      }`}
                      data-testid={`badge-segment-countdown-${segment.id}`}
                    >
                      {daysUntil > 0 ? `in ${daysUntil}d` : daysUntil === 0 ? 'Today' : 'Now'}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {segment.startDate && format(parseISO(segment.startDate), 'MMM d')}
                  {segment.endDate && segment.endDate !== segment.startDate && ` - ${format(parseISO(segment.endDate), 'MMM d')}`}
                </p>
                {segment.cityName && <CityEnvironmentalBar cityName={segment.cityName} variant="light" />}
              </div>
            </div>
          )}
          
          {segment.imageUrl && (
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <span>
                {segment.startDate && format(parseISO(segment.startDate), 'MMM d')}
                {segment.endDate && segment.endDate !== segment.startDate && ` - ${format(parseISO(segment.endDate), 'MMM d')}`}
              </span>
            </div>
          )}
          
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.location.href = `/location/map/${journeyId}`}
              className="text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-900/20 min-h-[44px] min-w-[44px] p-0"
              data-testid={`button-segment-live-location-${segment.id}`}
              title="Live Location Sharing"
            >
              <img 
                src="https://cdn-icons-gif.flaticon.com/18999/18999141.gif"
                alt="Live Location"
                className="h-5 w-5 object-contain"
              />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onExpandChange(!isExpanded)}
              data-testid={`button-toggle-segment-${segment.id}`}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      
      {isExpanded && sortedBookings.length > 0 && (
        <CardContent className="space-y-3">
          {sortedBookings.map((booking) => (
            <div key={booking.id}>
              {booking.type === 'flight' ? (
                <EnhancedFlightCard bookingId={booking.id} />
              ) : booking.type === 'hotel' ? (
                <EnhancedHotelCard bookingId={booking.id} />
              ) : booking.type === 'train' ? (
                <EnhancedTrainCard bookingId={booking.id} />
              ) : booking.type === 'car' ? (
                <EnhancedCarCard bookingId={booking.id} />
              ) : booking.type === 'activity' || booking.type === 'restaurant' ? (
                <EnhancedActivityCard bookingId={booking.id} />
              ) : (
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                  <p className="font-medium">{booking.title}</p>
                  <p className="text-sm text-gray-500">{booking.location}</p>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      )}
        </Card>
      </div>
    );
  }
);

CitySegmentCard.displayName = 'CitySegmentCard';
