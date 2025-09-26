import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExternalLink, Hotel, Plane, Car, Shield, CreditCard, Wifi, Star, MapPin, Calendar, Users, ChevronRight } from 'lucide-react';

interface TravelBookingWidgetProps {
  cityName: string;
  countryName: string;
  countryCode: string;
  currency: string;
  compact?: boolean;
}

interface BookingOption {
  id: string;
  name: string;
  description: string;
  price: string;
  rating: number;
  reviews: number;
  features: string[];
  link: string;
  image: string;
  badge?: string;
}

export function TravelBookingWidget({ 
  cityName, 
  countryName, 
  countryCode, 
  currency, 
  compact = false 
}: TravelBookingWidgetProps) {
  const [activeTab, setActiveTab] = useState('flights');



  // Track affiliate clicks and generate tracking URLs
  const trackAffiliateClick = async (program: string, clickType: string) => {
    const sessionId = localStorage.getItem('sessionId') || Date.now().toString();
    localStorage.setItem('sessionId', sessionId);

    console.log('Making affiliate tracking request:', {
      program,
      cityName,
      countryCode,
      sessionId,
      clickType
    });

    const response = await fetch('/api/affiliate/track-click', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        program,
        cityName,
        countryCode,
        sessionId,
        clickType,
        clickedAt: new Date().toISOString()
      })
    });

    console.log('Affiliate tracking response status:', response.status);

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Affiliate tracking error:', errorData);
      throw new Error(errorData.error || 'Booking service temporarily unavailable');
    }

    const data = await response.json();
    console.log('Affiliate tracking response data:', data);
    return data.redirectUrl;
  };

  const hotelOptions: BookingOption[] = [
    {
      id: 'booking-hotels',
      name: 'Booking.com Hotels',
      description: `Top-rated accommodations in ${cityName}`,
      price: 'From $89/night',
      rating: 4.5,
      reviews: 125000,
      features: ['Free Cancellation', 'Best Price Guarantee', 'No Booking Fees'],
      link: '',
      image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=200&fit=crop',
      badge: 'Most Popular'
    },
    {
      id: 'expedia-hotels',
      name: 'Expedia Packages',
      description: `Hotel + Flight deals to ${cityName}`,
      price: 'Save up to 30%',
      rating: 4.3,
      reviews: 89000,
      features: ['Bundle Discounts', 'Rewards Points', 'Flexible Booking'],
      link: '',
      image: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=400&h=200&fit=crop',
      badge: 'Best Value'
    }
  ];

  const flightOptions: BookingOption[] = [
    {
      id: 'kiwi-flights',
      name: 'Kiwi.com',
      description: `Smart flight search to ${cityName}`,
      price: 'Virtual Interlining',
      rating: 4.4,
      reviews: 280000,
      features: ['Unique Routes', 'Kiwi.com Guarantee', 'Nomad'],
      link: '',
      image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=200&fit=crop',
      badge: 'Smart Travel'
    },
    {
      id: 'skyscanner-flights',
      name: 'Skyscanner Flights',
      description: `Compare flights to ${cityName}`,
      price: 'From $299',
      rating: 4.6,
      reviews: 45000,
      features: ['Price Alerts', 'Flexible Dates', 'Compare Airlines'],
      link: '',
      image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400&h=200&fit=crop',
      badge: 'Price Comparison'
    },
    {
      id: 'expedia-flights',
      name: 'Expedia Flights',
      description: `Flight deals to ${cityName}`,
      price: 'Bundle & Save',
      rating: 4.3,
      reviews: 89000,
      features: ['Bundle Discounts', 'Rewards Points', 'Flexible Booking'],
      link: '',
      image: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=400&h=200&fit=crop',
      badge: 'Best Value'
    }
  ];



  const carOptions: BookingOption[] = [
    {
      id: 'rentalcars',
      name: 'RentalCars.com',
      description: `Car rentals in ${cityName}`,
      price: 'From $25/day',
      rating: 4.4,
      reviews: 67000,
      features: ['Free Cancellation', 'No Hidden Fees', 'Instant Confirmation'],
      link: '',
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=400&h=200&fit=crop',
      badge: 'Best Rates'
    }
  ];

  const essentialServices = [
    {
      id: 'travel-insurance',
      name: 'World Nomads Insurance',
      description: `Travel protection for ${countryName}`,
      icon: <Shield className="h-5 w-5" />,
      price: 'From $4/day',
      features: ['Medical Coverage', 'Trip Cancellation', 'Adventure Activities'],
      link: '',
      color: 'bg-red-600 border-red-700 text-white'
    },
    {
      id: 'currency-card',
      name: 'Wise Multi-Currency Card',
      description: `Spend ${currency} at real exchange rates`,
      icon: <CreditCard className="h-5 w-5" />,
      price: 'No monthly fees',
      features: ['Real Exchange Rates', 'ATM Withdrawals', 'Mobile App'],
      link: '',
      color: 'bg-purple-600 border-purple-700 text-white'
    },
    {
      id: 'data-plan',
      name: 'Saily eSIM Data',
      description: `Stay connected in ${countryName}`,
      icon: <Wifi className="h-5 w-5" />,
      price: 'From $3.99',
      features: ['Instant Activation', 'No Roaming Fees', '5G Coverage'],
      link: '',
      color: 'bg-blue-600 border-blue-700 text-white'
    }
  ];

  // Mobile-optimized booking card component
  const MobileBookingCard = ({ option, isCompact = false }: { option: BookingOption; isCompact?: boolean }) => {
    if (isCompact) {
      // Compact horizontal card for carousels
      return (
        <Card className="flex-shrink-0 w-72 mobile-card cursor-pointer hover:border-netflix-red/50 transition-all duration-200">
          <div className="flex h-24">
            <div className="relative w-24 flex-shrink-0">
              <img 
                src={option.image} 
                alt={option.name}
                className="w-full h-full object-cover rounded-l-lg"
              />
              {option.badge && (
                <Badge className="absolute top-1 left-1 bg-netflix-red text-white text-fluid-xs px-1 py-0">
                  {option.badge}
                </Badge>
              )}
            </div>
            <div className="flex-1 p-3 flex flex-col justify-between">
              <div>
                <h4 className="text-fluid-sm font-bold text-white mb-1 line-clamp-1">{option.name}</h4>
                <p className="text-fluid-xs text-gray-400 line-clamp-1 mb-1">{option.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-fluid-xs font-semibold text-netflix-red">{option.price}</span>
                  <div className="flex items-center text-fluid-xs text-gray-400">
                    <Star className="h-2 w-2 fill-yellow-400 text-yellow-400 mr-1" />
                    {option.rating}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      );
    }

    // Full vertical card for main display
    return (
      <Card className="mobile-card hover:border-netflix-red/50 transition-all duration-200">
        <div className="relative">
          <img 
            src={option.image} 
            alt={option.name}
            className="w-full h-32 object-cover rounded-t-lg"
          />
          {option.badge && (
            <Badge className="absolute top-2 left-2 bg-netflix-red text-white text-fluid-xs">
              {option.badge}
            </Badge>
          )}
        </div>
        <CardContent className="p-space-4">
          <div className="flex items-start justify-between mb-space-3">
            <div className="flex-1 min-w-0">
              <h4 className="text-fluid-base font-bold text-white mb-1 line-clamp-1">{option.name}</h4>
              <p className="text-fluid-sm text-gray-400 line-clamp-2 mb-2">{option.description}</p>
            </div>
            <div className="text-right ml-3">
              <p className="text-fluid-sm font-semibold text-netflix-red">{option.price}</p>
              <div className="flex items-center text-fluid-xs text-gray-400">
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400 mr-1" />
                {option.rating} ({(option.reviews / 1000).toFixed(0)}k)
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-1 mb-space-4">
            {option.features.slice(0, 3).map((feature, index) => (
              <Badge key={index} variant="outline" className="text-fluid-xs border-gray-600 text-gray-300">
                {feature}
              </Badge>
            ))}
          </div>
          
          <Button 
            className="w-full h-12 bg-netflix-red hover:bg-netflix-red/90 text-white" 
            onClick={async () => {
              // Map booking option IDs to correct affiliate program names
              const programMap: Record<string, string> = {
                'booking-hotels': 'booking',
                'expedia-hotels': 'expedia',
                'skyscanner-flights': 'skyscanner',
                'kiwi-flights': 'kiwi',
                'expedia-flights': 'expedia',
                'rentalcars-cars': 'rentalcars',
                'expedia-cars': 'expedia'
              };
              
              const program = programMap[option.id] || option.id.split('-')[0];
              const clickType = option.id.includes('hotel') ? 'hotel' : 
                               option.id.includes('flight') ? 'flight' : 'car';
              
              console.log('Booking button clicked:', { program, clickType, optionId: option.id, originalId: option.id });
              
              // For mobile compatibility, open window immediately and then redirect
              const newWindow = window.open('about:blank', '_blank');
              
              try {
                const url = await trackAffiliateClick(program, clickType);
                console.log('Received redirect URL:', url);
                
                if (url && newWindow) {
                  newWindow.location.href = url;
                } else if (url) {
                  // Fallback to direct navigation if popup was blocked
                  window.location.href = url;
                } else {
                  if (newWindow) newWindow.close();
                  console.error('No URL returned from affiliate tracking');
                  alert('Unable to generate booking link. Please try again.');
                }
              } catch (error: any) {
                if (newWindow) newWindow.close();
                console.error('Booking error details:', error);
                // Show user-friendly error for missing affiliate setup
                if (error.message?.includes('requires setup')) {
                  alert(`${option.name} booking is temporarily unavailable. We're working to activate this partner. Please try other booking options.`);
                } else {
                  alert('Unable to open booking page. Please try again later.');
                }
              }
            }}
            data-testid={`button-book-${option.id}`}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Book Now
          </Button>
        </CardContent>
      </Card>
    );
  };

  // Mobile-optimized essential service card
  const MobileEssentialServiceCard = ({ service, isCompact = false }: { service: any; isCompact?: boolean }) => {
    if (isCompact) {
      // Compact horizontal card for carousels
      return (
        <Card className={`flex-shrink-0 w-64 ${service.color} mobile-card transition-all duration-200 hover:scale-102`}>
          <CardContent className="p-3">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-lg bg-white/20">
                {React.cloneElement(service.icon, { className: "h-4 w-4 text-white" })}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-fluid-sm font-bold text-white mb-1 line-clamp-1">{service.name}</h4>
                <p className="text-fluid-xs text-gray-200 line-clamp-1 mb-1">{service.description}</p>
                <p className="text-fluid-xs font-medium text-yellow-300">{service.price}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-white/70" />
            </div>
          </CardContent>
        </Card>
      );
    }

    // Full vertical card for main display
    return (
      <Card className={`${service.color} mobile-card transition-all duration-200 hover:scale-102`}>
        <CardContent className="p-space-4">
          <div className="flex items-start space-x-3 mb-space-3">
            <div className="p-2 rounded-lg bg-white/20">
              {React.cloneElement(service.icon, { className: "h-5 w-5 text-white" })}
            </div>
            <div className="flex-1">
              <h3 className="text-fluid-base font-bold text-white mb-2">{service.name}</h3>
              <p className="text-fluid-sm text-gray-200 mb-2">{service.description}</p>
              <p className="text-fluid-sm font-medium text-yellow-300 mb-space-3">{service.price}</p>
              
              <div className="flex flex-wrap gap-1 mb-space-4">
                {service.features.slice(0, 3).map((feature: string, index: number) => (
                  <Badge key={index} variant="outline" className="text-fluid-xs border-white/30 text-white bg-white/10">
                    {feature}
                  </Badge>
                ))}
              </div>
              
              <Button 
                size="sm" 
                className="w-full h-10 bg-white/20 hover:bg-white/30 text-white border-white/30"
                onClick={async () => {
                  const program = service.id.includes('insurance') ? 'worldnomads' :
                                service.id.includes('currency') ? 'wise' : 'saily';
                  const clickType = service.id.includes('insurance') ? 'insurance' :
                                   service.id.includes('currency') ? 'currency' : 'data';
                  
                  const newWindow = window.open('about:blank', '_blank');
                  try {
                    const url = await trackAffiliateClick(program, clickType);
                    if (url && newWindow) {
                      newWindow.location.href = url;
                    } else if (url) {
                      window.location.href = url;
                    } else {
                      if (newWindow) newWindow.close();
                    }
                  } catch (error: any) {
                    if (newWindow) newWindow.close();
                    console.error('Essential service error:', error);
                  }
                }}
                data-testid={`button-service-${service.id}`}
              >
                Learn More
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (compact) {
    return (
      <Card className="mobile-card bg-netflix-gray/20 border-gray-600">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center text-fluid-base text-white">
            <MapPin className="h-5 w-5 mr-2 text-netflix-red" />
            Travel Services for {cityName}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile horizontal scrolling carousel */}
          <div className="overflow-x-auto scrollbar-hide">
            <div className="flex gap-3" style={{ width: 'max-content' }}>
              {essentialServices.map((service) => (
                <MobileEssentialServiceCard key={service.id} service={service} isCompact={true} />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-space-6">
      {/* Mobile-optimized header */}
      <div className="text-center space-y-space-2 container-mobile">
        <h2 className="text-fluid-lg font-bold text-white">Book Your Trip to {cityName}</h2>
        <p className="text-fluid-base text-gray-400">
          Find the best deals on flights, hotels, and travel essentials
        </p>
      </div>

      {/* Mobile-first tabbed interface */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {/* Mobile-optimized tab list with larger touch targets */}
        <div className="sticky top-0 z-10 bg-netflix-black/95 backdrop-blur-sm border-b border-gray-700/50 -mx-4 px-4 py-2">
          <TabsList className="grid w-full grid-cols-4 h-12 bg-netflix-gray/30 border border-gray-600">
            <TabsTrigger 
              value="hotels" 
              className="flex flex-col items-center justify-center h-full text-fluid-xs data-[state=active]:bg-netflix-red data-[state=active]:text-white"
              data-testid="tab-hotels"
            >
              <Hotel className="h-4 w-4 mb-1" />
              <span>Hotels</span>
            </TabsTrigger>
            <TabsTrigger 
              value="flights" 
              className="flex flex-col items-center justify-center h-full text-fluid-xs data-[state=active]:bg-netflix-red data-[state=active]:text-white"
              data-testid="tab-flights"
            >
              <Plane className="h-4 w-4 mb-1" />
              <span>Flights</span>
            </TabsTrigger>
            <TabsTrigger 
              value="cars" 
              className="flex flex-col items-center justify-center h-full text-fluid-xs data-[state=active]:bg-netflix-red data-[state=active]:text-white"
              data-testid="tab-cars"
            >
              <Car className="h-4 w-4 mb-1" />
              <span>Cars</span>
            </TabsTrigger>
            <TabsTrigger 
              value="essentials" 
              className="flex flex-col items-center justify-center h-full text-fluid-xs data-[state=active]:bg-netflix-red data-[state=active]:text-white"
              data-testid="tab-essentials"
            >
              <Shield className="h-4 w-4 mb-1" />
              <span>Essentials</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="hotels" className="space-y-space-4 container-mobile">
          {/* Popular Hotels Carousel */}
          <div>
            <h3 className="text-fluid-base font-bold text-white mb-space-3 flex items-center">
              <Star className="h-4 w-4 text-yellow-500 mr-2" />
              Popular Hotels
            </h3>
            <div className="overflow-x-auto scrollbar-hide mb-space-6">
              <div className="flex gap-3" style={{ width: 'max-content' }}>
                {hotelOptions.map((option) => (
                  <div key={`compact-${option.id}`} className="cursor-pointer" onClick={async () => {
                    const programMap: Record<string, string> = {
                      'booking-hotels': 'booking',
                      'expedia-hotels': 'expedia'
                    };
                    const program = programMap[option.id] || option.id.split('-')[0];
                    const newWindow = window.open('about:blank', '_blank');
                    try {
                      const url = await trackAffiliateClick(program, 'hotel');
                      if (url && newWindow) {
                        newWindow.location.href = url;
                      } else if (url) {
                        window.location.href = url;
                      } else {
                        if (newWindow) newWindow.close();
                      }
                    } catch (error: any) {
                      if (newWindow) newWindow.close();
                      console.error('Hotel booking error:', error);
                    }
                  }}>
                    <MobileBookingCard option={option} isCompact={true} />
                  </div>
                ))}
              </div>
            </div>
            
            {/* All Hotels */}
            <div className="space-y-space-3">
              <h4 className="text-fluid-sm font-semibold text-gray-300">All Hotel Options</h4>
              {hotelOptions.map((option) => (
                <MobileBookingCard key={option.id} option={option} />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="flights" className="space-y-space-4 container-mobile">
          {/* Flight Search Carousel */}
          <div>
            <h3 className="text-fluid-base font-bold text-white mb-space-3 flex items-center">
              <Plane className="h-4 w-4 text-blue-400 mr-2" />
              Flight Search
            </h3>
            <div className="overflow-x-auto scrollbar-hide mb-space-6">
              <div className="flex gap-3" style={{ width: 'max-content' }}>
                {flightOptions.map((option) => (
                  <div key={`compact-${option.id}`} className="cursor-pointer" onClick={async () => {
                    const programMap: Record<string, string> = {
                      'skyscanner-flights': 'skyscanner',
                      'kiwi-flights': 'kiwi',
                      'expedia-flights': 'expedia'
                    };
                    const program = programMap[option.id] || option.id.split('-')[0];
                    const newWindow = window.open('about:blank', '_blank');
                    try {
                      const url = await trackAffiliateClick(program, 'flight');
                      if (url && newWindow) {
                        newWindow.location.href = url;
                      } else if (url) {
                        window.location.href = url;
                      } else {
                        if (newWindow) newWindow.close();
                      }
                    } catch (error: any) {
                      if (newWindow) newWindow.close();
                      console.error('Flight booking error:', error);
                    }
                  }}>
                    <MobileBookingCard option={option} isCompact={true} />
                  </div>
                ))}
              </div>
            </div>
            
            {/* All Flight Options */}
            <div className="space-y-space-3">
              <h4 className="text-fluid-sm font-semibold text-gray-300">All Flight Options</h4>
              {flightOptions.map((option) => (
                <MobileBookingCard key={option.id} option={option} />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="cars" className="space-y-space-4 container-mobile">
          <div>
            <h3 className="text-fluid-base font-bold text-white mb-space-3 flex items-center">
              <Car className="h-4 w-4 text-green-400 mr-2" />
              Car Rentals
            </h3>
            <div className="space-y-space-3">
              {carOptions.map((option) => (
                <MobileBookingCard key={option.id} option={option} />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="essentials" className="space-y-space-4 container-mobile">
          {/* Essential Services Carousel */}
          <div>
            <h3 className="text-fluid-base font-bold text-white mb-space-3 flex items-center">
              <Shield className="h-4 w-4 text-purple-400 mr-2" />
              Travel Essentials
            </h3>
            <div className="overflow-x-auto scrollbar-hide mb-space-6">
              <div className="flex gap-3" style={{ width: 'max-content' }}>
                {essentialServices.map((service) => (
                  <div key={`compact-${service.id}`} className="cursor-pointer">
                    <MobileEssentialServiceCard service={service} isCompact={true} />
                  </div>
                ))}
              </div>
            </div>
            
            {/* All Essential Services */}
            <div className="space-y-space-3">
              <h4 className="text-fluid-sm font-semibold text-gray-300">All Essential Services</h4>
              {essentialServices.map((service) => (
                <MobileEssentialServiceCard key={service.id} service={service} />
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Mobile-optimized disclosure */}
      <Card className="mobile-card bg-netflix-gray/10 border-gray-700/50 container-mobile">
        <CardContent className="p-space-4">
          <p className="text-fluid-xs text-gray-400 text-center">
            <strong className="text-white">Disclosure:</strong> Purvice may receive a commission from bookings made through these links. 
            This helps us keep the app free while providing you with the best travel deals and services.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}