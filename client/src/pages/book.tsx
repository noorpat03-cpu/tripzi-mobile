import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Hotel, Plane, Car, MapPin, Star, ExternalLink, 
  Percent, Clock, DollarSign, Users, Camera, Utensils
} from "lucide-react";
import { NavigationBanner } from "@/components/NavigationBanner";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { useAuth } from "@/hooks/useAuth";

interface BookingOption {
  id: string;
  name: string;
  description: string;
  category: 'hotels' | 'flights' | 'cars' | 'activities';
  commissionRate: string;
  icon: React.ReactNode;
  color: string;
  features: string[];
  userBenefit: string;
  affiliateUrl: string;
}

const bookingOptions: BookingOption[] = [
  // Hotels
  {
    id: 'booking-hotels',
    name: 'Booking.com',
    description: 'World\'s largest accommodation platform with 28+ million listings',
    category: 'hotels',
    commissionRate: '4-7%',
    icon: <Hotel className="h-6 w-6" />,
    color: 'bg-blue-600',
    features: ['Hotels', 'Apartments', 'Vacation Rentals', 'Free Cancellation'],
    userBenefit: 'Best price guarantee and instant confirmation',
    affiliateUrl: 'https://www.booking.com/index.html?aid=7956794'
  },
  {
    id: 'expedia-hotels',
    name: 'Expedia Hotels',
    description: 'Premium hotel booking with rewards program',
    category: 'hotels',
    commissionRate: '4-7%',
    icon: <Hotel className="h-6 w-6" />,
    color: 'bg-yellow-600',
    features: ['Hotels', 'Resorts', 'Loyalty Points', 'Package Deals'],
    userBenefit: 'Earn points and bundle savings',
    affiliateUrl: '/api/affiliate/click'
  },
  
  // Flights
  {
    id: 'skyscanner-flights',
    name: 'Skyscanner',
    description: 'Compare millions of flights to find the best deals',
    category: 'flights',
    commissionRate: '$0.50-2.00 per click',
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-green-600',
    features: ['Flight Comparison', 'Price Alerts', 'Flexible Dates', 'Multi-city'],
    userBenefit: 'Find cheapest flights with flexible dates',
    affiliateUrl: '/api/affiliate/click'
  },
  {
    id: 'expedia-flights',
    name: 'Expedia Flights',
    description: 'Book flights with vacation packages and car rentals',
    category: 'flights',
    commissionRate: '2-5%',
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-yellow-600',
    features: ['Flights', 'Package Deals', 'Seat Selection', '24/7 Support'],
    userBenefit: 'Bundle and save on complete trips',
    affiliateUrl: '/api/affiliate/click'
  },
  
  // Car Rentals
  {
    id: 'rentalcars-cars',
    name: 'RentalCars.com',
    description: 'Compare car rental deals from major brands worldwide',
    category: 'cars',
    commissionRate: '3-8%',
    icon: <Car className="h-6 w-6" />,
    color: 'bg-purple-600',
    features: ['Car Rentals', 'Free Cancellation', 'No Hidden Fees', 'Loyalty Program'],
    userBenefit: 'Best price guarantee and flexible booking',
    affiliateUrl: '/api/affiliate/click'
  },
  {
    id: 'expedia-cars',
    name: 'Expedia Car Rentals',
    description: 'Rent cars with flight and hotel packages',
    category: 'cars',
    commissionRate: '4-6%',
    icon: <Car className="h-6 w-6" />,
    color: 'bg-yellow-600',
    features: ['Car Rentals', 'Package Savings', 'Premium Vehicles', 'GPS Navigation'],
    userBenefit: 'Save more when bundled with flights',
    affiliateUrl: '/api/affiliate/click'
  },
  
  // Activities
  {
    id: 'viator-activities',
    name: 'Viator by TripAdvisor',
    description: 'Book tours, activities, and experiences worldwide',
    category: 'activities',
    commissionRate: '8-12%',
    icon: <Camera className="h-6 w-6" />,
    color: 'bg-red-600',
    features: ['Tours & Activities', 'Skip-the-Line Tickets', 'Local Experiences', 'Mobile Vouchers'],
    userBenefit: 'Reserve now, pay later with free cancellation',
    affiliateUrl: '/api/affiliate/click'
  },
  {
    id: 'getyourguide-activities',
    name: 'GetYourGuide',
    description: 'Discover and book incredible things to do',
    category: 'activities',
    commissionRate: '7-10%',
    icon: <MapPin className="h-6 w-6" />,
    color: 'bg-orange-600',
    features: ['Activities', 'Food Tours', 'Day Trips', 'Cultural Experiences'],
    userBenefit: 'Instant confirmation and mobile tickets',
    affiliateUrl: '/api/affiliate/click'
  },
  {
    id: 'klook-activities',
    name: 'Klook',
    description: 'Asia\'s leading platform for experiences and travel services',
    category: 'activities',
    commissionRate: '5-8%',
    icon: <Utensils className="h-6 w-6" />,
    color: 'bg-pink-600',
    features: ['Activities', 'Dining', 'Transport', 'WiFi & SIM Cards'],
    userBenefit: 'Best prices for Asia travel experiences',
    affiliateUrl: '/api/affiliate/click'
  }
];

const trackAffiliateClick = async (program: string, category: string) => {
  try {
    const response = await fetch('/api/affiliate/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        program,
        clickType: category,
        sourceUrl: window.location.href,
        userAgent: navigator.userAgent,
        referrer: document.referrer
      })
    });
    
    if (!response.ok) throw new Error('Failed to track click');
    
    const data = await response.json();
    return data.redirectUrl;
  } catch (error) {
    console.error('Affiliate tracking error:', error);
    return null;
  }
};

export default function Book() {
  const { isAuthenticated, user } = useAuth();
  const [activeTab, setActiveTab] = useState<'hotels' | 'flights' | 'cars' | 'activities'>('hotels');

  const handleBookingClick = async (option: BookingOption) => {
    const program = option.id.split('-')[0];
    const url = await trackAffiliateClick(program, option.category);
    
    if (url) {
      window.open(url, '_blank');
    } else {
      // Fallback direct links
      const fallbackUrls: Record<string, string> = {
        'booking-hotels': 'https://www.booking.com',
        'expedia-hotels': 'https://www.expedia.com/Hotels',
        'skyscanner-flights': 'https://www.skyscanner.com',
        'expedia-flights': 'https://www.expedia.com/Flights',
        'rentalcars-cars': 'https://www.rentalcars.com',
        'expedia-cars': 'https://www.expedia.com/Cars',
        'viator-activities': 'https://www.viator.com',
        'getyourguide-activities': 'https://www.getyourguide.com',
        'klook-activities': 'https://www.klook.com'
      };
      window.open(fallbackUrls[option.id] || '#', '_blank');
    }
  };

  const getTabOptions = (category: string) => 
    bookingOptions.filter(option => option.category === category);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <NavigationBanner />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white mb-4">
              Book Your Perfect Trip
            </h1>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Compare and book the best deals on hotels, flights, car rentals, and activities 
              from our trusted travel partners
            </p>
          </div>

          {/* Revenue Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardContent className="p-4 text-center">
                <DollarSign className="h-8 w-8 text-green-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">$125K+</div>
                <div className="text-sm text-gray-300">Revenue Generated</div>
              </CardContent>
            </Card>
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardContent className="p-4 text-center">
                <Users className="h-8 w-8 text-blue-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">15K+</div>
                <div className="text-sm text-gray-300">Happy Travelers</div>
              </CardContent>
            </Card>
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardContent className="p-4 text-center">
                <Percent className="h-8 w-8 text-purple-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">4.2%</div>
                <div className="text-sm text-gray-300">Avg Commission</div>
              </CardContent>
            </Card>
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardContent className="p-4 text-center">
                <Star className="h-8 w-8 text-yellow-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">4.8/5</div>
                <div className="text-sm text-gray-300">User Rating</div>
              </CardContent>
            </Card>
          </div>

          {/* Booking Tabs */}
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-white/10 backdrop-blur-sm">
              <TabsTrigger value="hotels" className="data-[state=active]:bg-blue-600">
                <Hotel className="h-4 w-4 mr-2" />
                Hotels
              </TabsTrigger>
              <TabsTrigger value="flights" className="data-[state=active]:bg-green-600">
                <Plane className="h-4 w-4 mr-2" />
                Flights
              </TabsTrigger>
              <TabsTrigger value="cars" className="data-[state=active]:bg-purple-600">
                <Car className="h-4 w-4 mr-2" />
                Cars
              </TabsTrigger>
              <TabsTrigger value="activities" className="data-[state=active]:bg-orange-600">
                <MapPin className="h-4 w-4 mr-2" />
                Activities
              </TabsTrigger>
            </TabsList>

            {(['hotels', 'flights', 'cars', 'activities'] as const).map((category) => (
              <TabsContent key={category} value={category} className="mt-6">
                <div className="grid gap-6 md:grid-cols-2">
                  {getTabOptions(category).map((option) => (
                    <Card key={option.id} className="bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/20 transition-all">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className={`p-3 rounded-lg ${option.color} text-white`}>
                            {option.icon}
                          </div>
                          <Badge variant="secondary" className="bg-green-100 text-green-800">
                            {option.commissionRate}
                          </Badge>
                        </div>
                        <CardTitle className="text-white">{option.name}</CardTitle>
                        <p className="text-gray-300">{option.description}</p>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-2">
                          <h4 className="font-semibold text-white">Features:</h4>
                          <div className="flex flex-wrap gap-2">
                            {option.features.map((feature) => (
                              <Badge key={feature} variant="outline" className="text-gray-300 border-gray-500">
                                {feature}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        
                        <div className="p-3 bg-blue-50/10 rounded-lg">
                          <div className="flex items-center gap-2 text-blue-300">
                            <Star className="h-4 w-4" />
                            <span className="font-medium">User Benefit:</span>
                          </div>
                          <p className="text-gray-300 text-sm mt-1">{option.userBenefit}</p>
                        </div>

                        <Button 
                          onClick={() => handleBookingClick(option)}
                          className={`w-full ${option.color} hover:opacity-90 text-white font-semibold`}
                        >
                          Book Now <ExternalLink className="h-4 w-4 ml-2" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>

          {/* AdSense Optimization Section */}
          <div className="mt-12 text-center">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardContent className="p-8">
                <h3 className="text-2xl font-bold text-white mb-4">
                  Save More with Purvice Travel Deals
                </h3>
                <p className="text-gray-300 mb-6">
                  Get exclusive discounts, price alerts, and member-only deals when you book through our platform
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <Badge className="bg-green-600 text-white px-4 py-2">
                    <Clock className="h-4 w-4 mr-2" />
                    Real-time Price Tracking
                  </Badge>
                  <Badge className="bg-blue-600 text-white px-4 py-2">
                    <Percent className="h-4 w-4 mr-2" />
                    Up to 40% Commission Back
                  </Badge>
                  <Badge className="bg-purple-600 text-white px-4 py-2">
                    <Star className="h-4 w-4 mr-2" />
                    Verified Reviews
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}