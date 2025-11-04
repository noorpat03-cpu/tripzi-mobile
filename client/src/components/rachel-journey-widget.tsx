import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, MapPin, Calendar, Plane, Clock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface JourneyState {
  phase: 'no_trips' | 'pre_departure' | 'departure_soon' | 'in_transit' | 'at_destination' | 'returning_home' | 'post_trip';
  currentCity?: string;
  currentDestination?: string;
  daysUntilDeparture?: number;
  daysUntilReturn?: number;
  activeFlightCount: number;
  todaysBookingCount: number;
  upcomingBookingCount: number;
}

const phaseInfo: Record<string, { emoji: string; label: string; description: string }> = {
  no_trips: {
    emoji: "🏠",
    label: "Planning Mode",
    description: "Ready to start planning your next adventure?"
  },
  pre_departure: {
    emoji: "📅",
    label: "Pre-Departure",
    description: "Getting ready for your journey"
  },
  departure_soon: {
    emoji: "✈️",
    label: "Departure Soon",
    description: "Your trip is just around the corner!"
  },
  in_transit: {
    emoji: "🛫",
    label: "In Transit",
    description: "Currently traveling"
  },
  at_destination: {
    emoji: "🌍",
    label: "At Destination",
    description: "Enjoying your adventure"
  },
  returning_home: {
    emoji: "🏡",
    label: "Returning Home",
    description: "Journey coming to an end"
  },
  post_trip: {
    emoji: "✅",
    label: "Trip Complete",
    description: "Welcome back! How was your journey?"
  }
};

export function RachelJourneyWidget() {
  const { isAuthenticated } = useAuth();

  const { data: journeyState, isLoading } = useQuery<JourneyState>({
    queryKey: ['/api/user/journey-state'],
    enabled: isAuthenticated,
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  if (!isAuthenticated || !journeyState || isLoading) {
    return null;
  }

  const info = phaseInfo[journeyState.phase] || phaseInfo.no_trips;

  return (
    <Card className="border-purple-200 bg-gradient-to-br from-purple-50/50 to-blue-50/50" data-testid="card-rachel-journey-widget">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bot className="w-5 h-5 text-purple-600" />
          Rachel's Journey Tracker
        </CardTitle>
        <CardDescription>
          Your current travel status
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200">
          <div className="text-3xl">{info.emoji}</div>
          <div>
            <div className="font-semibold text-gray-900" data-testid="text-journey-phase">{info.label}</div>
            <div className="text-sm text-gray-600">{info.description}</div>
          </div>
        </div>

        {journeyState.phase !== 'no_trips' && (
          <div className="space-y-2">
            {journeyState.currentDestination && (
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-gray-500" />
                <span className="text-gray-700" data-testid="text-current-destination">
                  <span className="font-medium">Destination:</span> {journeyState.currentDestination}
                </span>
              </div>
            )}

            {journeyState.daysUntilDeparture !== undefined && journeyState.daysUntilDeparture > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-gray-700" data-testid="text-days-until-departure">
                  <span className="font-medium">Departure in:</span> {journeyState.daysUntilDeparture} {journeyState.daysUntilDeparture === 1 ? 'day' : 'days'}
                </span>
              </div>
            )}

            {journeyState.daysUntilReturn !== undefined && journeyState.daysUntilReturn > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-gray-500" />
                <span className="text-gray-700" data-testid="text-days-until-return">
                  <span className="font-medium">Return in:</span> {journeyState.daysUntilReturn} {journeyState.daysUntilReturn === 1 ? 'day' : 'days'}
                </span>
              </div>
            )}

            {journeyState.activeFlightCount > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <Plane className="w-4 h-4 text-gray-500" />
                <span className="text-gray-700" data-testid="text-active-flights">
                  <span className="font-medium">Active flights:</span> {journeyState.activeFlightCount}
                </span>
              </div>
            )}

            {journeyState.todaysBookingCount > 0 && (
              <div className="flex items-center gap-2 text-sm bg-blue-50 p-2 rounded">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span className="text-blue-900 font-medium" data-testid="text-todays-bookings">
                  {journeyState.todaysBookingCount} {journeyState.todaysBookingCount === 1 ? 'booking' : 'bookings'} today
                </span>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-gray-200">
          <p className="text-xs text-gray-500 italic">
            Rachel monitors your journey and can provide helpful assistance when needed
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
