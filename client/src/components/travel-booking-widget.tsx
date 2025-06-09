import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExternalLink, Hotel, Plane, Car, Shield, CreditCard, Wifi, Star, MapPin, Calendar, Users } from 'lucide-react';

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
  const [activeTab, setActiveTab] = useState('hotels');

  // Track affiliate clicks and generate tracking URLs
  const trackAffiliateClick = async (program: string, clickType: string) => {
    try {
      const sessionId = localStorage.getItem('sessionId') || Date.now().toString();
      localStorage.setItem('sessionId', sessionId);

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

      if (response.ok) {
        const data = await response.json();
        return data.redirectUrl;
      }
    } catch (error) {
      console.error('Tracking error:', error);
    }

    // Fallback URLs if tracking fails
    const fallbackUrls = {
      booking: `https://www.booking.com/city/${countryCode}/${cityName.toLowerCase().replace(/\s+/g, '-')}.html`,
      expedia: `https://www.expedia.com/Hotels-Search?destination=${cityName}`,
      skyscanner: `https://www.skyscanner.com/flights-to/${cityName}`,
      rentalcars: `https://www.rentalcars.com/SearchResults?destination=${cityName}`,
      worldnomads: 'https://www.worldnomads.com/travel-insurance',
      wise: 'https://wise.com/invite/dic/purvice',
      saily: `https://saily.com/data-plans/${countryCode}`
    };

    return fallbackUrls[program as keyof typeof fallbackUrls];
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
      color: 'bg-red-50 border-red-200'
    },
    {
      id: 'currency-card',
      name: 'Wise Multi-Currency Card',
      description: `Spend ${currency} at real exchange rates`,
      icon: <CreditCard className="h-5 w-5" />,
      price: 'No monthly fees',
      features: ['Real Exchange Rates', 'ATM Withdrawals', 'Mobile App'],
      link: '',
      color: 'bg-purple-50 border-purple-200'
    },
    {
      id: 'data-plan',
      name: 'Saily eSIM Data',
      description: `Stay connected in ${countryName}`,
      icon: <Wifi className="h-5 w-5" />,
      price: 'From $3.99',
      features: ['Instant Activation', 'No Roaming Fees', '5G Coverage'],
      link: '',
      color: 'bg-blue-50 border-blue-200'
    }
  ];

  const BookingCard = ({ option }: { option: BookingOption }) => (
    <Card className="hover:shadow-md transition-shadow">
      <div className="relative">
        <img 
          src={option.image} 
          alt={option.name}
          className="w-full h-32 object-cover rounded-t-lg"
        />
        {option.badge && (
          <Badge className="absolute top-2 left-2 bg-green-500 text-white">
            {option.badge}
          </Badge>
        )}
      </div>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg">{option.name}</CardTitle>
            <CardDescription className="text-sm">{option.description}</CardDescription>
          </div>
          <div className="text-right">
            <p className="font-semibold text-green-600">{option.price}</p>
            <div className="flex items-center text-sm text-muted-foreground">
              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400 mr-1" />
              {option.rating} ({option.reviews.toLocaleString()})
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-wrap gap-1 mb-3">
          {option.features.map((feature, index) => (
            <Badge key={index} variant="outline" className="text-xs">
              {feature}
            </Badge>
          ))}
        </div>
        <Button 
          className="w-full" 
          onClick={async () => {
            const program = option.id.split('-')[0]; // Extract program from id
            const clickType = option.id.includes('hotel') ? 'hotel' : 
                             option.id.includes('flight') ? 'flight' : 'car';
            const url = await trackAffiliateClick(program, clickType);
            if (url) {
              window.open(url, '_blank');
            }
          }}
        >
          <ExternalLink className="h-4 w-4 mr-2" />
          Book Now
        </Button>
      </CardContent>
    </Card>
  );

  const EssentialServiceCard = ({ service }: { service: any }) => (
    <Card className={`${service.color} hover:shadow-md transition-shadow`}>
      <CardContent className="p-4">
        <div className="flex items-start space-x-3">
          <div className="p-2 rounded-lg bg-white">
            {service.icon}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-sm">{service.name}</h3>
            <p className="text-xs text-muted-foreground mb-2">{service.description}</p>
            <p className="text-sm font-medium text-green-600 mb-2">{service.price}</p>
            <div className="flex flex-wrap gap-1 mb-3">
              {service.features.map((feature: string, index: number) => (
                <Badge key={index} variant="outline" className="text-xs">
                  {feature}
                </Badge>
              ))}
            </div>
            <Button 
              size="sm" 
              className="w-full"
              onClick={async () => {
                const program = service.id.includes('insurance') ? 'worldnomads' :
                              service.id.includes('currency') ? 'wise' : 'saily';
                const clickType = service.id.includes('insurance') ? 'insurance' :
                                 service.id.includes('currency') ? 'currency' : 'data';
                const url = await trackAffiliateClick(program, clickType);
                if (url) {
                  window.open(url, '_blank');
                }
              }}
            >
              Learn More
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (compact) {
    return (
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center text-lg">
            <MapPin className="h-5 w-5 mr-2 text-blue-600" />
            Travel Services for {cityName}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {essentialServices.map((service) => (
              <EssentialServiceCard key={service.id} service={service} />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Book Your Trip to {cityName}</h2>
        <p className="text-muted-foreground">
          Find the best deals on flights, hotels, and travel essentials
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="hotels" className="flex items-center">
            <Hotel className="h-4 w-4 mr-2" />
            Hotels
          </TabsTrigger>
          <TabsTrigger value="flights" className="flex items-center">
            <Plane className="h-4 w-4 mr-2" />
            Flights
          </TabsTrigger>
          <TabsTrigger value="cars" className="flex items-center">
            <Car className="h-4 w-4 mr-2" />
            Cars
          </TabsTrigger>
          <TabsTrigger value="essentials" className="flex items-center">
            <Shield className="h-4 w-4 mr-2" />
            Essentials
          </TabsTrigger>
        </TabsList>

        <TabsContent value="hotels" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {hotelOptions.map((option) => (
              <BookingCard key={option.id} option={option} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="flights" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {flightOptions.map((option) => (
              <BookingCard key={option.id} option={option} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="cars" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {carOptions.map((option) => (
              <BookingCard key={option.id} option={option} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="essentials" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {essentialServices.map((service) => (
              <EssentialServiceCard key={service.id} service={service} />
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Card className="bg-muted/50">
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground text-center">
            <strong>Disclosure:</strong> Purvice may receive a commission from bookings made through these links. 
            This helps us keep the app free while providing you with the best travel deals and services.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}