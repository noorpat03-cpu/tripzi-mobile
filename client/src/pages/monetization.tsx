import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { TravelBookingWidget } from '@/components/travel-booking-widget';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft, MapPin, User } from 'lucide-react';
import { Link } from 'wouter';
import PurviceLogo from '@/components/purvice-logo';
import type { City } from '@shared/schema';

export default function MonetizationPage() {
  const [selectedCityId, setSelectedCityId] = useState<number>(1);
  const { user, isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const selectedCity = cities.find((c: City) => c.id === selectedCityId);

  const userInitials = user?.firstName && user?.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}`
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Navigation Header */}
      <nav className="bg-black/40 backdrop-blur-sm border-b border-gray-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <PurviceLogo size="sm" />
              <span className="text-xl font-bold text-red-600">Purvice</span>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
                Home
              </Link>
              <Link href="/explore" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
                Explore
              </Link>
              <Link href="/ai-travel-agent" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
                AI
              </Link>
              <Link href="/itinerary" className="text-xs sm:text-sm px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-gray-700 transition-colors">
                Trips
              </Link>
              <Link href="/monetization" className="text-xs sm:text-sm px-2 py-1 rounded text-green-400 hover:text-green-300 hover:bg-gray-700 transition-colors font-medium">
                Book
              </Link>
              {isAuthenticated && user ? (
                <div className="flex items-center space-x-2 ml-4">
                  <Link href="/profile" className="flex items-center space-x-2 text-gray-300 hover:text-white transition-colors">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={user.profileImageUrl || ''} />
                      <AvatarFallback className="bg-blue-600 text-white text-xs">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline text-xs">{user.firstName || 'Profile'}</span>
                  </Link>
                </div>
              ) : (
                <Button 
                  size="sm"
                  onClick={() => window.location.href = '/api/login'}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-white">Book Your Perfect Trip</h1>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto">
            Find the best deals on flights, hotels, and travel essentials for your next adventure
          </p>
          
          {/* City Selection */}
          <div className="flex justify-center">
            <div className="w-80">
              <Select value={selectedCityId.toString()} onValueChange={(value) => setSelectedCityId(parseInt(value))}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue placeholder="Select destination" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-600">
                  {cities.map((city) => (
                    <SelectItem key={city.id} value={city.id.toString()} className="text-white hover:bg-gray-700">
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4" />
                        <span>{city.name}, {city.country}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Travel Booking Widget */}
        {selectedCity && (
          <TravelBookingWidget 
            cityName={selectedCity.name}
            countryName={selectedCity.country}
            countryCode={selectedCity.countryCode}
            currency={selectedCity.currency}
            compact={false}
          />
        )}

        {/* Popular Destinations */}
        <Card className="bg-gray-800/50 border-gray-700">
          <CardHeader>
            <CardTitle className="text-white flex items-center">
              <MapPin className="h-5 w-5 mr-2" />
              Popular Destinations
            </CardTitle>
            <CardDescription className="text-gray-300">
              Explore top travel destinations with integrated booking
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {cities.slice(0, 8).map((city) => (
                <Card 
                  key={city.id} 
                  className={`cursor-pointer transition-all hover:scale-105 ${
                    selectedCityId === city.id ? 'ring-2 ring-green-400' : ''
                  }`}
                  onClick={() => setSelectedCityId(city.id)}
                >
                  <div className="relative">
                    <img 
                      src={city.imageUrl} 
                      alt={city.name}
                      className="w-full h-32 object-cover rounded-t-lg"
                    />
                    <Badge className="absolute top-2 left-2 bg-black/60 text-white">
                      {city.currency}
                    </Badge>
                  </div>
                  <CardContent className="p-3">
                    <h3 className="font-semibold text-sm">{city.name}</h3>
                    <p className="text-xs text-gray-600">{city.country}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Revenue Disclosure */}
        <Card className="bg-blue-900/20 border-blue-700">
          <CardContent className="p-4">
            <p className="text-sm text-blue-200 text-center">
              <strong>Transparency:</strong> Purvice earns commission from bookings made through these partners. 
              This helps us maintain a free service while connecting you with trusted travel providers 
              offering competitive rates and reliable service.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}