import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Plane, Hotel, Car, CreditCard, Shield, Wifi } from 'lucide-react';

interface AffiliateProgram {
  id: string;
  name: string;
  description: string;
  category: 'booking' | 'insurance' | 'banking' | 'transportation' | 'utilities';
  commissionRate: string;
  cookieDuration: string;
  minPayout: string;
  features: string[];
  icon: React.ReactNode;
  color: string;
  userBenefit: string;
  integrationComplexity: 'Low' | 'Medium' | 'High';
}

const affiliatePrograms: AffiliateProgram[] = [
  {
    id: 'booking-com',
    name: 'Booking.com',
    description: 'World\'s largest accommodation booking platform with 28+ million listings',
    category: 'booking',
    commissionRate: '25-40%',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Hotels', 'Apartments', 'Vacation Rentals', 'Flight + Hotel packages'],
    icon: <Hotel className="h-6 w-6" />,
    color: 'bg-blue-500',
    userBenefit: 'Best price guarantee and free cancellation options',
    integrationComplexity: 'Low'
  },
  {
    id: 'expedia',
    name: 'Expedia Partner Solutions',
    description: 'Complete travel booking platform with flights, hotels, and packages',
    category: 'booking',
    commissionRate: '2-7%',
    cookieDuration: '45 days',
    minPayout: '$50',
    features: ['Flights', 'Hotels', 'Car Rentals', 'Vacation Packages', 'Activities'],
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-yellow-500',
    userBenefit: 'Bundle discounts and loyalty points',
    integrationComplexity: 'Medium'
  },
  {
    id: 'skyscanner',
    name: 'Skyscanner',
    description: 'Flight comparison and booking platform with price alerts',
    category: 'booking',
    commissionRate: '$0.50-2.00 per click',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Flight Search', 'Price Alerts', 'Multi-city Planning', 'Flexible Dates'],
    icon: <Plane className="h-6 w-6" />,
    color: 'bg-green-500',
    userBenefit: 'Price comparison and flexible date options',
    integrationComplexity: 'Low'
  },
  {
    id: 'rental-cars',
    name: 'RentalCars.com',
    description: 'Car rental comparison across 900+ companies worldwide',
    category: 'transportation',
    commissionRate: '6-12%',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Car Rentals', 'Free Cancellation', 'No Hidden Fees', 'Instant Confirmation'],
    icon: <Car className="h-6 w-6" />,
    color: 'bg-orange-500',
    userBenefit: 'Lowest price guarantee and easy cancellation',
    integrationComplexity: 'Low'
  },
  {
    id: 'world-nomads',
    name: 'World Nomads',
    description: 'Travel insurance designed for adventurous travelers',
    category: 'insurance',
    commissionRate: '7-10%',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Medical Coverage', 'Trip Cancellation', 'Adventure Sports', '24/7 Support'],
    icon: <Shield className="h-6 w-6" />,
    color: 'bg-red-500',
    userBenefit: 'Comprehensive coverage for active travelers',
    integrationComplexity: 'Medium'
  },
  {
    id: 'wise',
    name: 'Wise (formerly TransferWise)',
    description: 'Multi-currency debit card and international money transfers',
    category: 'banking',
    commissionRate: '$15-50 per signup',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Multi-currency Card', 'Real Exchange Rates', 'Low Fees', 'ATM Withdrawals'],
    icon: <CreditCard className="h-6 w-6" />,
    color: 'bg-purple-500',
    userBenefit: 'Save money on international transactions',
    integrationComplexity: 'Low'
  },
  {
    id: 'saily-esim',
    name: 'Saily eSIM',
    description: 'International data plans for seamless connectivity while traveling',
    category: 'utilities',
    commissionRate: '20-30%',
    cookieDuration: '30 days',
    minPayout: '$50',
    features: ['Global Data Plans', 'Instant Activation', 'No Roaming Fees', '190+ Countries'],
    icon: <Wifi className="h-6 w-6" />,
    color: 'bg-indigo-500',
    userBenefit: 'Stay connected without expensive roaming charges',
    integrationComplexity: 'Low'
  }
];

const categoryColors = {
  booking: 'bg-blue-100 text-blue-800',
  insurance: 'bg-red-100 text-red-800',
  banking: 'bg-purple-100 text-purple-800',
  transportation: 'bg-orange-100 text-orange-800',
  utilities: 'bg-indigo-100 text-indigo-800'
};

const complexityColors = {
  Low: 'bg-green-100 text-green-800',
  Medium: 'bg-yellow-100 text-yellow-800',
  High: 'bg-red-100 text-red-800'
};

export function AffiliatePrograms() {
  const totalCommissionPotential = "25-40%";
  const estimatedMonthlyRevenue = "$500-2,500";

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">Purvice Monetization Strategy</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          Comprehensive affiliate program integration to generate revenue while providing genuine value to travelers
        </p>
        <div className="flex justify-center space-x-4">
          <Badge variant="secondary" className="px-4 py-2">
            Potential Commission: {totalCommissionPotential}
          </Badge>
          <Badge variant="secondary" className="px-4 py-2">
            Est. Monthly Revenue: {estimatedMonthlyRevenue}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {affiliatePrograms.map((program) => (
          <Card key={program.id} className="relative overflow-hidden hover:shadow-lg transition-shadow">
            <div className={`absolute top-0 left-0 w-1 h-full ${program.color}`} />
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className={`p-2 rounded-lg ${program.color} text-white`}>
                  {program.icon}
                </div>
                <div className="flex space-x-2">
                  <Badge className={categoryColors[program.category]}>
                    {program.category}
                  </Badge>
                  <Badge className={complexityColors[program.integrationComplexity]}>
                    {program.integrationComplexity}
                  </Badge>
                </div>
              </div>
              <div>
                <CardTitle className="text-xl">{program.name}</CardTitle>
                <CardDescription className="mt-2">{program.description}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium text-muted-foreground">Commission:</span>
                  <p className="font-semibold text-green-600">{program.commissionRate}</p>
                </div>
                <div>
                  <span className="font-medium text-muted-foreground">Cookie:</span>
                  <p className="font-semibold">{program.cookieDuration}</p>
                </div>
                <div>
                  <span className="font-medium text-muted-foreground">Min Payout:</span>
                  <p className="font-semibold">{program.minPayout}</p>
                </div>
                <div>
                  <span className="font-medium text-muted-foreground">Integration:</span>
                  <p className="font-semibold">{program.integrationComplexity}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">Key Features:</h4>
                <div className="flex flex-wrap gap-1">
                  {program.features.map((feature, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {feature}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium text-sm text-muted-foreground">User Benefit:</h4>
                <p className="text-sm text-foreground">{program.userBenefit}</p>
              </div>

              <Button className="w-full" size="sm">
                <ExternalLink className="h-4 w-4 mr-2" />
                Integrate Program
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-2xl text-blue-900">Implementation Strategy</CardTitle>
          <CardDescription className="text-blue-700">
            Recommended approach for integrating affiliate programs into Purvice
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <h3 className="font-semibold text-lg text-blue-900">Phase 1: Quick Wins</h3>
              <ul className="space-y-2 text-sm text-blue-800">
                <li>• Booking.com hotel integration</li>
                <li>• Wise multi-currency cards</li>
                <li>• Saily eSIM data plans</li>
                <li>• Skyscanner flight search</li>
              </ul>
              <Badge className="bg-green-100 text-green-800">Low complexity, high value</Badge>
            </div>
            
            <div className="space-y-3">
              <h3 className="font-semibold text-lg text-blue-900">Phase 2: Enhanced Features</h3>
              <ul className="space-y-2 text-sm text-blue-800">
                <li>• Expedia complete packages</li>
                <li>• World Nomads insurance</li>
                <li>• RentalCars.com integration</li>
                <li>• Advanced booking widgets</li>
              </ul>
              <Badge className="bg-yellow-100 text-yellow-800">Medium complexity</Badge>
            </div>
            
            <div className="space-y-3">
              <h3 className="font-semibold text-lg text-blue-900">Revenue Projections</h3>
              <ul className="space-y-2 text-sm text-blue-800">
                <li>• 100 users/month: $500-800</li>
                <li>• 500 users/month: $1,500-3,000</li>
                <li>• 1,000 users/month: $3,000-6,000</li>
                <li>• Commission rates: 2-40%</li>
              </ul>
              <Badge className="bg-purple-100 text-purple-800">Conservative estimates</Badge>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="font-semibold text-lg text-blue-900 mb-3">Integration Approach</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <h4 className="font-medium text-blue-800">Contextual Integration:</h4>
                <ul className="space-y-1 text-blue-700">
                  <li>• Show hotel options when viewing city destinations</li>
                  <li>• Display flight search when planning trips</li>
                  <li>• Suggest travel insurance for international destinations</li>
                  <li>• Recommend currency cards for specific countries</li>
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="font-medium text-blue-800">User Experience Focus:</h4>
                <ul className="space-y-1 text-blue-700">
                  <li>• Non-intrusive placement in travel flow</li>
                  <li>• Genuine recommendations based on destination</li>
                  <li>• Clear value proposition for each service</li>
                  <li>• Transparent affiliate relationship disclosure</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}