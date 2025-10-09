import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { 
  MapPin, 
  Globe, 
  Plane, 
  Hotel, 
  Calendar,
  Activity,
  UtensilsCrossed,
  TrendingUp
} from "lucide-react";

interface TravelStats {
  totalTrips: number;
  countriesVisited: number;
  citiesVisited: number;
  flights: number;
  hotels: number;
  activities: number;
  restaurants: number;
  totalBookings: number;
}

interface TravelStatsDashboardProps {
  onStatClick?: (view: string) => void;
}

export default function TravelStatsDashboard({ onStatClick }: TravelStatsDashboardProps) {
  const { data: stats, isLoading } = useQuery<TravelStats>({
    queryKey: ["/api/stats/travel"],
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <Card key={i} className="p-6 animate-pulse">
            <div className="h-12 w-12 bg-gray-200 dark:bg-gray-700 rounded-full mb-3" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16 mb-2" />
            <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-20" />
          </Card>
        ))}
      </div>
    );
  }

  const statCards = [
    {
      icon: Calendar,
      value: stats?.totalTrips || 0,
      label: "Total Trips",
      color: "text-sky-600 dark:text-sky-400",
      bgColor: "bg-sky-50 dark:bg-sky-900/20",
      testId: "stat-total-trips",
      view: "trips"
    },
    {
      icon: Globe,
      value: stats?.countriesVisited || 0,
      label: "Countries",
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
      testId: "stat-countries",
      view: "trips"
    },
    {
      icon: MapPin,
      value: stats?.citiesVisited || 0,
      label: "Cities",
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      testId: "stat-cities",
      view: "trips"
    },
    {
      icon: Plane,
      value: stats?.flights || 0,
      label: "Flights",
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-900/20",
      testId: "stat-flights",
      view: "timeline"
    },
    {
      icon: Hotel,
      value: stats?.hotels || 0,
      label: "Hotels",
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-50 dark:bg-orange-900/20",
      testId: "stat-hotels",
      view: "timeline"
    },
    {
      icon: Activity,
      value: stats?.activities || 0,
      label: "Activities",
      color: "text-pink-600 dark:text-pink-400",
      bgColor: "bg-pink-50 dark:bg-pink-900/20",
      testId: "stat-activities",
      view: "timeline"
    },
    {
      icon: UtensilsCrossed,
      value: stats?.restaurants || 0,
      label: "Restaurants",
      color: "text-red-600 dark:text-red-400",
      bgColor: "bg-red-50 dark:bg-red-900/20",
      testId: "stat-restaurants",
      view: "timeline"
    },
    {
      icon: TrendingUp,
      value: stats?.totalBookings || 0,
      label: "Bookings",
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-50 dark:bg-indigo-900/20",
      testId: "stat-bookings",
      view: "timeline"
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {statCards.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card
            key={index}
            data-testid={stat.testId}
            className="p-6 hover:shadow-lg hover:scale-105 transition-all cursor-pointer"
            onClick={() => onStatClick?.(stat.view)}
          >
            <div className={`h-12 w-12 rounded-full ${stat.bgColor} flex items-center justify-center mb-3`}>
              <Icon className={`h-6 w-6 ${stat.color}`} />
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
              {stat.value}
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              {stat.label}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
