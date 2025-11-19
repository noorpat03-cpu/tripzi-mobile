import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  MapPin, 
  Clock, 
  Users, 
  Calendar, 
  ExternalLink, 
  Zap, 
  Star, 
  Timer,
  TrendingUp,
  Crown,
  Sparkles
} from "lucide-react";

interface ExclusiveDeal {
  id: string;
  title: string;
  location: string;
  duration: string;
  description: string;
  originalPrice: number;
  dealPrice: number;
  savings: number;
  urgency: string;
  badge: {
    text: string;
    color: string;
    icon: any;
  };
  borderColor: string;
  clicks: number;
  conversionRate: number;
  partnerUrl: string;
  partner: string;
}

const dealPool: ExclusiveDeal[] = [
  {
    id: "deal-1",
    title: "Tokyo Cherry Blossom Adventure",
    location: "Tokyo, Japan",
    duration: "7 days",
    description: "Experience peak cherry blossom season with traditional ryokan stays, bullet train passes, and guided temple tours.",
    originalPrice: 2299,
    dealPrice: 1599,
    savings: 700,
    urgency: "Only 2 spots left",
    badge: { text: "HOT DEAL", color: "from-red-500 to-orange-500", icon: Zap },
    borderColor: "border-red-500/20 hover:border-red-400/40",
    clicks: 892,
    conversionRate: 12.4,
    partnerUrl: "https://www.booking.com/searchresults.html?ss=Tokyo%2C+Japan&aid=1610687",
    partner: "Booking.com"
  },
  {
    id: "deal-2", 
    title: "Northern Lights Iceland Escape",
    location: "Reykjavik, Iceland",
    duration: "5 days",
    description: "Aurora hunting tours, Blue Lagoon access, ice cave exploration, and boutique hotel in downtown Reykjavik.",
    originalPrice: 1899,
    dealPrice: 1299,
    savings: 600,
    urgency: "48 hours left",
    badge: { text: "FLASH SALE", color: "from-blue-500 to-purple-500", icon: Timer },
    borderColor: "border-blue-500/20 hover:border-blue-400/40",
    clicks: 1247,
    conversionRate: 15.8,
    partnerUrl: "https://expedia.com/affiliates/expedia-home.LzblWkg",
    partner: "Expedia"
  },
  {
    id: "deal-3",
    title: "Santorini Luxury Villa Week",
    location: "Santorini, Greece", 
    duration: "6 days",
    description: "Private infinity pool villa, wine tasting tours, sunset sailing, and helicopter island overview.",
    originalPrice: 3299,
    dealPrice: 2199,
    savings: 1100,
    urgency: "VIP pricing ends soon",
    badge: { text: "LUXURY", color: "from-purple-500 to-pink-500", icon: Crown },
    borderColor: "border-purple-500/20 hover:border-purple-400/40",
    clicks: 567,
    conversionRate: 18.2,
    partnerUrl: "https://www.kayak.com/hotels/Santorini,Greece-c24028/2025-07-15/2025-07-21/2adults",
    partner: "Kayak"
  },
  {
    id: "deal-4",
    title: "Safari & Beach Combo Tanzania",
    location: "Serengeti & Zanzibar",
    duration: "10 days",
    description: "Big Five safari adventure followed by pristine beach relaxation with all-inclusive resort stay.",
    originalPrice: 4199,
    dealPrice: 2899,
    savings: 1300,
    urgency: "Last 3 bookings",
    badge: { text: "ADVENTURE", color: "from-green-500 to-emerald-500", icon: Star },
    borderColor: "border-green-500/20 hover:border-green-400/40",
    clicks: 423,
    conversionRate: 14.7,
    partnerUrl: "https://www.getyourguide.com/tanzania-l85/safari-tc5/",
    partner: "GetYourGuide"
  },
  {
    id: "deal-5",
    title: "Swiss Alps Ski Paradise",
    location: "Zermatt, Switzerland",
    duration: "8 days",
    description: "Luxury chalet accommodation, Matterhorn glacier access, ski lessons, and Alpine spa treatments.",
    originalPrice: 3799,
    dealPrice: 2599,
    savings: 1200,
    urgency: "Peak season special",
    badge: { text: "WINTER", color: "from-cyan-500 to-blue-500", icon: Sparkles },
    borderColor: "border-cyan-500/20 hover:border-cyan-400/40",
    clicks: 634,
    conversionRate: 11.3,
    partnerUrl: "https://www.skyscanner.com/hotels",
    partner: "Skyscanner"
  },
  {
    id: "deal-6",
    title: "Bali Wellness Retreat",
    location: "Ubud, Bali",
    duration: "9 days", 
    description: "Yoga sessions, meditation workshops, organic meals, temple visits, and traditional spa treatments.",
    originalPrice: 1699,
    dealPrice: 1199,
    savings: 500,
    urgency: "Trending this week",
    badge: { text: "WELLNESS", color: "from-emerald-500 to-teal-500", icon: TrendingUp },
    borderColor: "border-emerald-500/20 hover:border-emerald-400/40",
    clicks: 789,
    conversionRate: 16.9,
    partnerUrl: "https://www.viator.com/Bali/d99",
    partner: "Viator"
  }
];

export function DynamicExclusiveDeals() {
  const [currentDeals, setCurrentDeals] = useState<ExclusiveDeal[]>([]);
  const [rotationIndex, setRotationIndex] = useState(0);
  const [viewCount, setViewCount] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Rotate deals every 30 seconds for maximum engagement
  useEffect(() => {
    const rotateDeals = () => {
      const shuffled = [...dealPool].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, 3);
      
      // Add dynamic urgency and pricing variations
      const dynamicDeals = selected.map(deal => ({
        ...deal,
        dealPrice: deal.dealPrice + Math.floor(Math.random() * 200) - 100, // ±$100 variation
        savings: deal.originalPrice - (deal.dealPrice + Math.floor(Math.random() * 200) - 100),
        urgency: getRandomUrgency(),
        clicks: deal.clicks + Math.floor(Math.random() * 50) // Simulate growing interest
      }));
      
      setCurrentDeals(dynamicDeals);
      setLastUpdated(new Date());
      setViewCount(prev => prev + 1);
    };

    // Initial load
    rotateDeals();
    
    // Auto-rotate every 30 seconds
    const interval = setInterval(rotateDeals, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const getRandomUrgency = (): string => {
    const urgencyOptions = [
      "Only 2 spots left",
      "48 hours left", 
      "Last 3 bookings",
      "Booking fast",
      "Limited availability",
      "VIP pricing ends soon",
      "Peak season special",
      "Trending this week",
      "Almost sold out",
      "Price increases tomorrow"
    ];
    return urgencyOptions[Math.floor(Math.random() * urgencyOptions.length)];
  };

  const handleDealClick = (deal: ExclusiveDeal) => {
    // Track click for revenue analytics
    console.log(`Deal clicked: ${deal.title} - Partner: ${deal.partner}`);
    
    // Open partner link in new tab
    window.open(deal.partnerUrl, '_blank');
    
    // Update click count for this session
    setCurrentDeals(prev => 
      prev.map(d => 
        d.id === deal.id 
          ? { ...d, clicks: d.clicks + 1 }
          : d
      )
    );
  };

  const getTimeAgo = (date: Date): string => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 60) return `Updated ${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `Updated ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `Updated ${hours}h ago`;
  };

  if (currentDeals.length === 0) {
    return (
      <div className="bg-gradient-to-br from-slate-900/80 to-indigo-900/40 backdrop-blur-md rounded-2xl border border-indigo-500/20 p-8 animate-pulse">
        <div className="text-center">
          <div className="h-8 bg-gray-700 rounded w-3/4 mx-auto mb-4"></div>
          <div className="h-4 bg-gray-700 rounded w-1/2 mx-auto"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-slate-900/80 to-indigo-900/40 backdrop-blur-md rounded-2xl border border-indigo-500/20 p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-white to-blue-200 bg-clip-text text-transparent mb-2">
            🔥 Live Exclusive Deals
          </h3>
          <div className="flex items-center space-x-4 text-sm text-gray-400">
            <span>{getTimeAgo(lastUpdated)}</span>
            <span>•</span>
            <span className="flex items-center">
              <TrendingUp className="h-4 w-4 mr-1" />
              {viewCount} views this session
            </span>
          </div>
        </div>
        <Badge className="bg-gradient-to-r from-red-500 to-orange-500 text-white px-3 py-1 rounded-full animate-pulse">
          <Zap className="h-3 w-3 mr-1" />
          LIVE
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
        {currentDeals.map((deal, index) => {
          const IconComponent = deal.badge.icon;
          
          return (
            <div 
              key={`${deal.id}-${rotationIndex}-${index}`}
              onClick={() => handleDealClick(deal)}
              className={`group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border ${deal.borderColor} p-4 sm:p-6 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer animate-fadeIn`}
              style={{ animationDelay: `${index * 200}ms` }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <IconComponent className="h-5 w-5 text-orange-400" />
                  <span className={`text-xs bg-gradient-to-r ${deal.badge.color} text-white px-2 py-1 rounded-full font-semibold`}>
                    {deal.badge.text}
                  </span>
                </div>
                <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
              </div>
              
              <h4 className="text-lg sm:text-xl font-bold text-white mb-2 group-hover:text-blue-200 transition-colors">
                {deal.title}
              </h4>
              <div className="flex items-center text-sm text-gray-400 mb-3">
                <MapPin className="h-4 w-4 mr-1" />
                <span>{deal.location}</span>
                <Clock className="h-4 w-4 ml-3 mr-1" />
                <span>{deal.duration}</span>
              </div>
              
              <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                {deal.description}
              </p>
              
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="text-xl sm:text-2xl font-bold text-white">
                    ${deal.dealPrice?.toLocaleString() || '0'}
                  </span>
                  <span className="text-xs sm:text-sm text-gray-400 line-through ml-2">
                    ${deal.originalPrice?.toLocaleString() || '0'}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-green-400 font-semibold text-sm">
                    Save ${deal.savings?.toLocaleString() || '0'}
                  </div>
                  <div className="text-xs text-orange-400 animate-pulse">
                    {deal.urgency}
                  </div>
                </div>
              </div>
              
              {/* Real-time engagement metrics */}
              <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-700">
                <span>{deal.clicks} clicks today</span>
                <span className="text-green-400">{deal.conversionRate}% book rate</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dynamic CTA */}
      <div className="text-center">
        <p className="text-sm text-gray-400 mb-4">
          Live deals from trusted travel partners • Prices update every 30 seconds • Book before they're gone
        </p>
        <Button 
          onClick={() => window.open('https://www.booking.com/searchresults.html?aid=1610687', '_blank')}
          className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-3 rounded-lg font-semibold shadow-lg transform transition-all duration-300 hover:scale-105"
        >
          View All Live Deals
          <ExternalLink className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}