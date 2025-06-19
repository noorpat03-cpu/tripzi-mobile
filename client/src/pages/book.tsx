import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Hotel, Plane, Car, MapPin, Star, ExternalLink, 
  Percent, Clock, DollarSign, Users, Camera, Utensils, Calendar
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
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 relative overflow-hidden">
      {/* Travel-themed background elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 w-32 h-32 bg-yellow-400 rounded-full blur-3xl"></div>
        <div className="absolute top-40 right-20 w-24 h-24 bg-blue-400 rounded-full blur-2xl"></div>
        <div className="absolute bottom-20 left-1/4 w-40 h-40 bg-green-400 rounded-full blur-3xl"></div>
        <div className="absolute bottom-40 right-1/3 w-28 h-28 bg-orange-400 rounded-full blur-2xl"></div>
      </div>
      
      {/* Floating travel icons */}
      <div className="absolute inset-0 pointer-events-none opacity-5">
        <div className="absolute top-20 left-20 text-6xl">✈️</div>
        <div className="absolute top-32 right-32 text-4xl">🗺️</div>
        <div className="absolute bottom-32 left-32 text-5xl">🏖️</div>
        <div className="absolute bottom-20 right-20 text-4xl">🎒</div>
        <div className="absolute top-1/2 left-1/4 text-3xl">🏔️</div>
        <div className="absolute top-1/3 right-1/4 text-4xl">🏛️</div>
      </div>
      
      <NavigationBanner />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="relative text-center mb-12">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-purple-600/5 backdrop-blur-sm"></div>
            <div className="relative">
              <h1 className="text-6xl font-bold text-white mb-6 bg-gradient-to-r from-white via-blue-100 to-purple-100 bg-clip-text text-transparent">
                🌍 Discover Your Next Adventure
              </h1>
              <p className="text-xl text-gray-200 max-w-4xl mx-auto leading-relaxed">
                Explore the world's most incredible destinations with our curated travel experiences. 
                From luxury escapes to cultural adventures, find your perfect journey.
              </p>
              <div className="mt-6 flex justify-center space-x-6 text-sm text-purple-200">
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                  Verified Partners
                </span>
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-blue-400 rounded-full mr-2"></div>
                  Best Prices
                </span>
                <span className="flex items-center">
                  <div className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></div>
                  Instant Booking
                </span>
              </div>
            </div>
          </div>

          {/* Intelligent AdSense Placement */}
          <div className="mb-8">
            <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 backdrop-blur-sm border border-white/20 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-500/20 rounded-lg">
                    <MapPin className="h-5 w-5 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Personalized Travel Recommendations</h3>
                    <p className="text-sm text-gray-300">Based on your preferences and trending destinations</p>
                  </div>
                </div>
                <Badge className="bg-green-500/20 text-green-300 border-green-500/30">
                  Smart Ads
                </Badge>
              </div>
              
              {/* Contextual Ad Space */}
              <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                <div className="flex items-center justify-center h-24 text-gray-400">
                  <div className="text-center">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Intelligent ads loading based on your travel interests...</p>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-between mt-4 text-xs text-gray-400">
                <span>Powered by Smart AdSense</span>
                <span>Relevant • Personalized • Non-intrusive</span>
              </div>
            </div>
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
                <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {getTabOptions(category).map((option) => (
                    <Card key={option.id} className="group bg-gradient-to-br from-white/5 to-white/10 backdrop-blur-md border border-white/20 hover:border-white/40 transition-all duration-300 hover:scale-105 hover:shadow-2xl">
                      <CardHeader className="relative">
                        <div className="flex items-center justify-between mb-4">
                          <div className={`p-4 rounded-2xl ${option.color} text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                            {option.icon}
                          </div>
                          <Badge className="bg-gradient-to-r from-blue-400 to-purple-500 text-white font-semibold px-3 py-1">
                            Trusted Partner
                          </Badge>
                        </div>
                        <CardTitle className="text-xl font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">
                          {option.name}
                        </CardTitle>
                        <p className="text-gray-300 leading-relaxed">{option.description}</p>
                      </CardHeader>
                      
                      <CardContent className="space-y-6">
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-2">
                            {option.features.map((feature) => (
                              <Badge key={feature} variant="outline" className="text-gray-200 border-gray-400/50 bg-white/5 hover:bg-white/10 transition-colors">
                                {feature}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        
                        <div className="p-4 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-xl border border-blue-400/20">
                          <div className="flex items-center gap-2 text-blue-300 mb-2">
                            <Star className="h-4 w-4" />
                            <span className="font-semibold">Why Choose This?</span>
                          </div>
                          <p className="text-gray-200 text-sm leading-relaxed">{option.userBenefit}</p>
                        </div>

                        <Button 
                          onClick={() => handleBookingClick(option)}
                          className={`w-full ${option.color} hover:opacity-90 text-white font-bold py-3 text-lg shadow-lg hover:shadow-xl transition-all duration-300 group-hover:scale-105`}
                        >
                          Start Booking <ExternalLink className="h-5 w-5 ml-2" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>

          {/* Exclusive Travel Deals Section */}
          <div className="mt-12">
            <div className="relative bg-gradient-to-br from-slate-900/90 via-purple-900/20 to-indigo-900/40 border border-purple-500/30 rounded-2xl overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-purple-600/5"></div>
              
              <div className="relative p-8">
                <div className="text-center mb-8">
                  <h3 className="text-3xl font-bold bg-gradient-to-r from-white via-blue-100 to-purple-100 bg-clip-text text-transparent mb-2">
                    🎯 Exclusive Travel Deals
                  </h3>
                  <p className="text-lg text-gray-300">Limited-time offers curated by our travel experts</p>
                </div>

                {/* Deal Cards */}
                <div className="grid md:grid-cols-3 gap-6 mb-8">
                  {/* Premium Tokyo Package */}
                  <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-purple-500/20 p-6 hover:border-purple-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <Star className="h-5 w-5 text-yellow-400" />
                        <span className="text-xs bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-2 py-1 rounded-full font-semibold">
                          PREMIUM
                        </span>
                      </div>
                      <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
                    </div>
                    
                    <h4 className="text-xl font-bold text-white mb-2">Tokyo Cultural Experience</h4>
                    <div className="flex items-center text-sm text-gray-400 mb-3">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>Tokyo, Japan</span>
                      <Clock className="h-4 w-4 ml-3 mr-1" />
                      <span>7 days</span>
                    </div>
                    
                    <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                      Authentic cultural immersion with private guides, traditional ryokan stays, and exclusive temple access.
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-2xl font-bold text-white">$2,899</span>
                        <span className="text-sm text-gray-400 line-through ml-2">$3,499</span>
                      </div>
                      <div className="text-right">
                        <div className="text-green-400 font-semibold text-sm">Save $600</div>
                        <div className="text-xs text-gray-400">Limited: 3 spots left</div>
                      </div>
                    </div>
                  </div>

                  {/* European Adventure */}
                  <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-blue-500/20 p-6 hover:border-blue-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <Users className="h-5 w-5 text-blue-400" />
                        <span className="text-xs bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-2 py-1 rounded-full font-semibold">
                          GROUP
                        </span>
                      </div>
                      <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
                    </div>
                    
                    <h4 className="text-xl font-bold text-white mb-2">European Grand Tour</h4>
                    <div className="flex items-center text-sm text-gray-400 mb-3">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>Paris, Rome, Barcelona</span>
                      <Clock className="h-4 w-4 ml-3 mr-1" />
                      <span>12 days</span>
                    </div>
                    
                    <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                      Multi-city European adventure with high-speed rail passes, boutique hotels, and guided city tours.
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-2xl font-bold text-white">$1,799</span>
                        <span className="text-sm text-gray-400 line-through ml-2">$2,299</span>
                      </div>
                      <div className="text-right">
                        <div className="text-green-400 font-semibold text-sm">Save $500</div>
                        <div className="text-xs text-gray-400">Group of 8-12</div>
                      </div>
                    </div>
                  </div>

                  {/* Tropical Escape */}
                  <div className="group bg-gradient-to-br from-slate-800/80 to-slate-900/60 backdrop-blur-md rounded-xl border border-emerald-500/20 p-6 hover:border-emerald-400/40 transition-all duration-300 hover:transform hover:scale-105 cursor-pointer">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-emerald-400" />
                        <span className="text-xs bg-gradient-to-r from-emerald-500 to-green-500 text-white px-2 py-1 rounded-full font-semibold">
                          FLASH SALE
                        </span>
                      </div>
                      <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
                    </div>
                    
                    <h4 className="text-xl font-bold text-white mb-2">Maldives Paradise</h4>
                    <div className="flex items-center text-sm text-gray-400 mb-3">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>Maldives</span>
                      <Clock className="h-4 w-4 ml-3 mr-1" />
                      <span>5 days</span>
                    </div>
                    
                    <p className="text-gray-300 text-sm mb-4 line-clamp-2">
                      Overwater villa resort with all-inclusive dining, spa treatments, and private beach access.
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-2xl font-bold text-white">$1,299</span>
                        <span className="text-sm text-gray-400 line-through ml-2">$1,899</span>
                      </div>
                      <div className="text-right">
                        <div className="text-green-400 font-semibold text-sm">Save $600</div>
                        <div className="text-xs text-red-400">Ends in 2 days</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CTA */}
                <div className="text-center">
                  <p className="text-sm text-gray-400 mb-4">
                    Deals curated by travel experts • Updated daily • Best prices guaranteed
                  </p>
                  <Button className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-3 rounded-lg font-semibold shadow-lg transform transition-all duration-300 hover:scale-105">
                    View All Exclusive Deals
                    <ExternalLink className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Support AI Agent */}
      <SupportAIAgent />
    </div>
  );
}