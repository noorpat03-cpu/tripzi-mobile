import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Hotel, Plane, Car, MapPin, Star, ExternalLink, 
  Percent, Clock, DollarSign, Users, Camera, Utensils, Calendar, Search, TrendingUp
} from "lucide-react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { DynamicExclusiveDeals } from "@/components/dynamic-exclusive-deals";
import { AutoAdSense } from "@/components/conditional-adsense";
import { useAuth } from "@/hooks/useAuth";
import { FlightSearchDialog } from "@/components/flight-search-dialog";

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
    id: 'kiwi-flights',
    name: 'Kiwi.com',
    description: 'Smart flight search with virtual interlining and unique routes',
    category: 'flights',
    commissionRate: '3-6%',
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-emerald-600',
    features: ['Virtual Interlining', 'Kiwi.com Guarantee', 'Nomad Features', 'Unique Routes'],
    userBenefit: 'Discover routes others can\'t find with smart combinations',
    affiliateUrl: '/api/affiliate/click'
  },
  {
    id: 'skyscanner-flights',
    name: 'Skyscanner',
    description: 'Compare millions of flights to find the best deals',
    category: 'flights',
    commissionRate: '$0.50-2.00 per click',
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-blue-600',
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

// Mobile-first booking wizard component
function MobileBookingWizard() {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<'hotels' | 'flights' | 'cars' | 'activities' | null>(null);
  const [selectedOption, setSelectedOption] = useState<BookingOption | null>(null);
  const [searchData, setSearchData] = useState<any>({});
  
  const totalSteps = 3;
  const stepTitles = [
    'What are you booking?',
    'Choose your provider',
    'Complete your booking'
  ];
  
  const progressPercentage = (currentStep / totalSteps) * 100;
  
  const categories = [
    { id: 'flights', name: 'Flights', icon: Plane, color: 'bg-blue-600', desc: 'Find and book flights' },
    { id: 'hotels', name: 'Hotels', icon: Hotel, color: 'bg-green-600', desc: 'Book accommodations' },
    { id: 'cars', name: 'Car Rentals', icon: Car, color: 'bg-purple-600', desc: 'Rent vehicles' },
    { id: 'activities', name: 'Activities', icon: MapPin, color: 'bg-orange-600', desc: 'Tours & experiences' }
  ] as const;
  
  const handleCategorySelect = (categoryId: typeof categories[number]['id']) => {
    setSelectedCategory(categoryId);
    setCurrentStep(2);
  };
  
  const handleProviderSelect = (option: BookingOption) => {
    setSelectedOption(option);
    setCurrentStep(3);
  };
  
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
        'kiwi-flights': 'https://www.kiwi.com',
        'skyscanner-flights': 'https://www.skyscanner.com',
        'expedia-flights': 'https://www.expedia.com/?SEMCID=AFFIL.PURVICE.001',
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
  
  const goBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      if (currentStep === 2) {
        setSelectedCategory(null);
      } else if (currentStep === 3) {
        setSelectedOption(null);
      }
    }
  };
  
  const goToStart = () => {
    setCurrentStep(1);
    setSelectedCategory(null);
    setSelectedOption(null);
    setSearchData({});
  };
  
  return (
    <div className="min-h-screen bg-netflix-black flex flex-col">
      {/* Mobile progress header */}
      <div className="sticky top-0 z-50 bg-netflix-black border-b border-gray-700 px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-3">
            {currentStep > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={goBack}
                className="text-gray-400 hover:text-white p-2"
                data-testid="button-back-step"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
            ) : (
              <div className="w-9" />
            )}
            <div className="flex-1">
              <h1 className="text-fluid-lg font-bold text-white">{stepTitles[currentStep - 1]}</h1>
              <p className="text-fluid-xs text-gray-400">Step {currentStep} of {totalSteps}</p>
            </div>
          </div>
          {currentStep > 1 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={goToStart}
              className="text-gray-400 hover:text-white p-2"
              data-testid="button-restart-wizard"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
        
        {/* Progress bar */}
        <div className="w-full bg-gray-800 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progressPercentage}%` }}
          ></div>
        </div>
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto p-4 pb-safe">
        {currentStep === 1 && (
          <div className="space-y-6">
            {/* Welcome section */}
            <div className="text-center mb-8">
              <h2 className="text-fluid-xl font-bold text-white mb-3">🌍 Plan Your Perfect Trip</h2>
              <p className="text-fluid-base text-gray-400 leading-relaxed max-w-sm mx-auto">
                Choose what you'd like to book and we'll help you find the best options.
              </p>
            </div>
            
            {/* Category selection - Mobile optimized */}
            <div className="grid grid-cols-2 gap-4">
              {categories.map((category) => {
                const IconComponent = category.icon;
                return (
                  <div
                    key={category.id}
                    onClick={() => handleCategorySelect(category.id)}
                    className="mobile-card bg-netflix-gray border border-gray-600 hover:border-blue-500 transition-all duration-200 p-6 text-center cursor-pointer group"
                    data-testid={`button-category-${category.id}`}
                  >
                    <div className={`${category.color} w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center group-hover:scale-110 transition-transform duration-200`}>
                      <IconComponent className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-fluid-base font-bold text-white mb-2">{category.name}</h3>
                    <p className="text-fluid-sm text-gray-400">{category.desc}</p>
                  </div>
                );
              })}
            </div>
            
            {/* AdSense placement */}
            <AutoAdSense className="my-6" />
          </div>
        )}
        
        {currentStep === 2 && selectedCategory && (
          <div className="space-y-6">
            {/* Category header */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
                {categories.find(c => c.id === selectedCategory)?.icon && (
                  <>{React.createElement(categories.find(c => c.id === selectedCategory)!.icon, { className: "w-8 h-8 text-white" })}</>
                )}
              </div>
              <h2 className="text-fluid-lg font-bold text-white mb-2">
                Best {selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)} Options
              </h2>
              <p className="text-fluid-sm text-gray-400">
                Choose from our trusted partners
              </p>
            </div>
            
            {/* Provider options - Mobile optimized */}
            <div className="space-y-4">
              {getTabOptions(selectedCategory).map((option) => (
                <div
                  key={option.id}
                  onClick={() => handleProviderSelect(option)}
                  className="mobile-card bg-netflix-gray border border-gray-600 hover:border-blue-500 transition-all duration-200 p-4 cursor-pointer group"
                  data-testid={`button-provider-${option.id}`}
                >
                  <div className="flex items-start space-x-4">
                    <div className={`${option.color} w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform`}>
                      {option.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-fluid-base font-bold text-white">{option.name}</h3>
                        <Badge className="bg-blue-600 text-white text-fluid-xs">Trusted</Badge>
                      </div>
                      <p className="text-fluid-sm text-gray-400 mb-3 line-clamp-2">{option.description}</p>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {option.features.slice(0, 3).map((feature) => (
                          <Badge key={feature} variant="outline" className="text-fluid-xs text-gray-300 border-gray-600">
                            {feature}
                          </Badge>
                        ))}
                        {option.features.length > 3 && (
                          <Badge variant="outline" className="text-fluid-xs text-gray-300 border-gray-600">
                            +{option.features.length - 3} more
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center text-blue-400">
                        <Star className="w-4 h-4 mr-2" />
                        <span className="text-fluid-sm">{option.userBenefit}</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      <div className="w-6 h-6 border-2 border-gray-600 rounded-full group-hover:border-blue-500 transition-colors" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {currentStep === 3 && selectedOption && (
          <div className="space-y-6">
            {/* Confirmation header */}
            <div className="text-center mb-6">
              <div className={`inline-flex items-center justify-center w-16 h-16 ${selectedOption.color} rounded-2xl mb-4`}>
                {selectedOption.icon}
              </div>
              <h2 className="text-fluid-lg font-bold text-white mb-2">
                Complete Your Booking
              </h2>
              <p className="text-fluid-sm text-gray-400">
                You'll be redirected to {selectedOption.name}
              </p>
            </div>
            
            {/* Booking summary */}
            <div className="mobile-card bg-netflix-gray border border-gray-600 p-6">
              <h3 className="text-fluid-base font-bold text-white mb-4">Booking Summary</h3>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Category:</span>
                  <span className="text-white capitalize">{selectedCategory}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Provider:</span>
                  <span className="text-white">{selectedOption.name}</span>
                </div>
                <div className="border-t border-gray-600 pt-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-6 h-6 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <Star className="w-3 h-3 text-white" />
                    </div>
                    <div>
                      <h4 className="text-fluid-sm font-medium text-white mb-1">Why This Option?</h4>
                      <p className="text-fluid-sm text-gray-400">{selectedOption.userBenefit}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
                  <h4 className="text-fluid-sm font-medium text-blue-300 mb-2">Features Included:</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedOption.features.map((feature) => (
                      <div key={feature} className="flex items-center text-fluid-xs text-blue-200">
                        <div className="w-1 h-1 bg-blue-400 rounded-full mr-2" />
                        {feature}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Mobile floating bottom sheet - Always show button on step 3 */}
      <div className="sticky bottom-0 bg-netflix-black border-t border-gray-700 p-4 pb-safe z-40 mb-11">
        {currentStep === 3 ? (
          <div className="space-y-3">
            <Button
              onClick={() => selectedOption && handleBookingClick(selectedOption)}
              disabled={!selectedOption}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white h-12 text-fluid-base font-medium transition-all duration-200"
              data-testid="button-complete-booking"
            >
              {selectedOption ? (
                <>
                  Continue to {selectedOption.name}
                  <ExternalLink className="w-4 h-4 ml-2" />
                </>
              ) : (
                'Select a provider first'
              )}
            </Button>
            <p className="text-fluid-xs text-gray-400 text-center">
              {selectedOption ? 
                "You'll be redirected to complete your booking securely" :
                "Choose a provider above to continue"
              }
            </p>
          </div>
        ) : currentStep === 2 && selectedCategory ? (
          <div className="text-center">
            <p className="text-fluid-sm text-gray-400 mb-2">
              Select a provider to continue
            </p>
            <div className="flex justify-center">
              <div className="flex space-x-2">
                {getTabOptions(selectedCategory).map((_, index) => (
                  <div key={index} className="w-2 h-2 bg-gray-600 rounded-full" />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-fluid-sm text-gray-400 mb-2">
              Choose a category to get started
            </p>
            <div className="flex justify-center">
              <div className="flex space-x-2">
                {categories.map((_, index) => (
                  <div key={index} className="w-2 h-2 bg-gray-600 rounded-full" />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Add missing imports
import { ArrowLeft, X } from "lucide-react";
import React from "react";

export default function Book() {
  const { isAuthenticated, user } = useAuth();
  const [showFlightSearch, setShowFlightSearch] = useState(false);
  
  return (
    <div className="min-h-screen bg-netflix-black">
      {/* Featured White-Labeled Flight Search */}
      <div className="bg-gradient-to-br from-sky-600 via-blue-600 to-cyan-600 p-6 pb-8">
        <div className="container-mobile max-w-2xl mx-auto">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl mb-4">
              <Plane className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-fluid-2xl font-bold text-white mb-2">
              ✈️ Book Your Flight
            </h1>
            <p className="text-fluid-base text-white/90 max-w-md mx-auto">
              Search and compare flights instantly. We'll help you find the best deals.
            </p>
          </div>

          {!showFlightSearch ? (
            <Button
              onClick={() => setShowFlightSearch(true)}
              className="w-full bg-white text-blue-600 hover:bg-white/90 h-14 text-fluid-lg font-semibold shadow-xl"
              data-testid="button-start-flight-search"
            >
              <Search className="w-5 h-5 mr-2" />
              Search Flights Now
            </Button>
          ) : (
            <div className="bg-white rounded-2xl shadow-2xl p-6">
              <FlightSearchDialog 
                onFlightSelect={(flight) => {
                  console.log('Flight selected:', flight);
                  setShowFlightSearch(false);
                }}
              />
            </div>
          )}

          {/* White-label partnership badges */}
          <div className="mt-6 flex items-center justify-center gap-4 text-white/80 text-fluid-xs">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              <span>Powered by Kiwi.com & Expedia</span>
            </div>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="bg-gray-800 py-4 px-6">
        <div className="container-mobile max-w-2xl mx-auto">
          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-gray-600"></div>
            <span className="text-gray-400 text-fluid-sm">Or explore more options</span>
            <div className="flex-1 h-px bg-gray-600"></div>
          </div>
        </div>
      </div>

      {/* Existing Mobile Booking Wizard for Hotels, Cars, Activities */}
      <MobileBookingWizard />
    </div>
  );
}