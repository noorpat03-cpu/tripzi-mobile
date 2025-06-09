import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Crown, 
  Zap, 
  Target, 
  TrendingUp, 
  Users, 
  DollarSign, 
  Gift,
  Sparkles,
  MapPin,
  Plane,
  Building,
  CreditCard,
  Globe,
  Shield
} from 'lucide-react';

interface PremiumFeature {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  pricing: {
    monthly: number;
    annually: number;
  };
  features: string[];
  revenueModel: string;
  targetAudience: string;
  implementationEffort: 'Low' | 'Medium' | 'High';
  revenueProjection: string;
}

const premiumFeatures: PremiumFeature[] = [
  {
    id: 'purvice-plus',
    name: 'Purvice Plus',
    description: 'Premium travel planning with AI-powered insights and exclusive deals',
    icon: <Crown className="h-6 w-6" />,
    pricing: { monthly: 9.99, annually: 99.99 },
    features: [
      'Unlimited AI travel agent conversations',
      'Exclusive hotel and flight deals',
      'Priority customer support',
      'Advanced itinerary templates',
      'Offline city guides',
      'Multi-trip planning dashboard'
    ],
    revenueModel: 'Subscription',
    targetAudience: 'Frequent travelers, Business travelers',
    implementationEffort: 'Medium',
    revenueProjection: '$15K-50K monthly at 500 subscribers'
  },
  {
    id: 'business-travel',
    name: 'Purvice Business',
    description: 'Corporate travel management with expense tracking and team features',
    icon: <Building className="h-6 w-6" />,
    pricing: { monthly: 29.99, annually: 299.99 },
    features: [
      'Team travel coordination',
      'Expense tracking and reporting',
      'Corporate rates and discounts',
      'Travel policy compliance',
      'Advanced analytics dashboard',
      'API integration for HR systems'
    ],
    revenueModel: 'B2B Subscription',
    targetAudience: 'Companies, Travel managers',
    implementationEffort: 'High',
    revenueProjection: '$50K-200K monthly at 100 corporate clients'
  },
  {
    id: 'travel-concierge',
    name: 'Travel Concierge',
    description: 'Personal travel assistant for luxury and complex trip planning',
    icon: <Sparkles className="h-6 w-6" />,
    pricing: { monthly: 49.99, annually: 499.99 },
    features: [
      'Dedicated travel consultant',
      '24/7 travel support hotline',
      'Custom itinerary creation',
      'Restaurant reservations',
      'Event and experience booking',
      'Travel insurance included'
    ],
    revenueModel: 'Premium Service',
    targetAudience: 'Luxury travelers, High-net-worth individuals',
    implementationEffort: 'High',
    revenueProjection: '$25K-100K monthly at 200 premium users'
  },
  {
    id: 'local-experiences',
    name: 'Local Experience Marketplace',
    description: 'Commission-based marketplace for local tours and experiences',
    icon: <MapPin className="h-6 w-6" />,
    pricing: { monthly: 0, annually: 0 },
    features: [
      'Local tour bookings',
      'Food and cultural experiences',
      'Private guide services',
      'Photography sessions',
      'Adventure activities',
      'Cultural workshops'
    ],
    revenueModel: '15-25% Commission',
    targetAudience: 'Experience seekers, Adventure travelers',
    implementationEffort: 'Medium',
    revenueProjection: '$10K-40K monthly in commissions'
  },
  {
    id: 'group-travel',
    name: 'Group Travel Organizer',
    description: 'Tools for organizing group trips with revenue sharing',
    icon: <Users className="h-6 w-6" />,
    pricing: { monthly: 19.99, annually: 199.99 },
    features: [
      'Group booking coordination',
      'Payment splitting and collection',
      'Group chat and communication',
      'Voting on activities and destinations',
      'Shared expense tracking',
      'Group discounts negotiation'
    ],
    revenueModel: 'Transaction Fee + Subscription',
    targetAudience: 'Friend groups, Family reunions, Corporate retreats',
    implementationEffort: 'Medium',
    revenueProjection: '$20K-60K monthly in fees'
  },
  {
    id: 'travel-rewards',
    name: 'Purvice Rewards Program',
    description: 'Loyalty program with points, cashback, and exclusive perks',
    icon: <Gift className="h-6 w-6" />,
    pricing: { monthly: 4.99, annually: 49.99 },
    features: [
      'Points for every booking',
      'Cashback on travel purchases',
      'Exclusive member rates',
      'Priority booking access',
      'Birthday and anniversary perks',
      'Referral bonuses'
    ],
    revenueModel: 'Membership Fee + Affiliate Commissions',
    targetAudience: 'Regular travelers, Deal seekers',
    implementationEffort: 'Low',
    revenueProjection: '$8K-25K monthly in memberships'
  }
];

const additionalRevenueStreams = [
  {
    name: 'Travel Insurance Partnerships',
    description: 'White-label travel insurance with 40-60% commission',
    revenue: '$5K-20K monthly',
    effort: 'Low'
  },
  {
    name: 'Airport Lounge Access',
    description: 'Priority Pass and lounge access partnerships',
    revenue: '$2K-8K monthly',
    effort: 'Low'
  },
  {
    name: 'Travel Credit Cards',
    description: 'Credit card affiliate program with $50-150 per signup',
    revenue: '$10K-30K monthly',
    effort: 'Medium'
  },
  {
    name: 'Luggage and Travel Gear',
    description: 'E-commerce store for travel accessories',
    revenue: '$5K-15K monthly',
    effort: 'Medium'
  },
  {
    name: 'Travel Photography Services',
    description: 'Professional photography booking in destinations',
    revenue: '$3K-12K monthly',
    effort: 'High'
  },
  {
    name: 'Language Learning Partnerships',
    description: 'Integration with language apps (Duolingo, Babbel)',
    revenue: '$2K-7K monthly',
    effort: 'Low'
  }
];

export function PremiumMonetization() {
  const [selectedFeature, setSelectedFeature] = useState<string>('purvice-plus');
  const [priceCalculator, setPriceCalculator] = useState({
    subscribers: 100,
    averageSpend: 50,
    conversionRate: 2.5
  });

  const calculateRevenue = () => {
    const monthly = (priceCalculator.subscribers * priceCalculator.averageSpend);
    const annually = monthly * 12;
    const affiliateRevenue = (priceCalculator.subscribers * 10 * priceCalculator.conversionRate / 100);
    
    return {
      subscription: monthly,
      affiliate: affiliateRevenue,
      total: monthly + affiliateRevenue,
      annual: annually + (affiliateRevenue * 12)
    };
  };

  const revenue = calculateRevenue();

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">Advanced Revenue Opportunities</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          Comprehensive premium features and revenue streams to scale Purvice beyond affiliate commissions
        </p>
        <div className="flex justify-center space-x-4">
          <Badge variant="secondary" className="px-4 py-2">
            <DollarSign className="h-4 w-4 mr-2" />
            Total Potential: $150K-500K/month
          </Badge>
          <Badge variant="secondary" className="px-4 py-2">
            <TrendingUp className="h-4 w-4 mr-2" />
            Multiple Revenue Streams
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="premium-features" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="premium-features">Premium Features</TabsTrigger>
          <TabsTrigger value="revenue-calculator">Revenue Calculator</TabsTrigger>
          <TabsTrigger value="additional-streams">Additional Streams</TabsTrigger>
          <TabsTrigger value="implementation">Implementation</TabsTrigger>
        </TabsList>

        <TabsContent value="premium-features" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {premiumFeatures.map((feature) => (
              <Card 
                key={feature.id} 
                className={`cursor-pointer transition-all hover:shadow-lg ${
                  selectedFeature === feature.id ? 'ring-2 ring-blue-500' : ''
                }`}
                onClick={() => setSelectedFeature(feature.id)}
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
                        {feature.icon}
                      </div>
                      <div>
                        <CardTitle className="text-xl">{feature.name}</CardTitle>
                        <CardDescription>{feature.description}</CardDescription>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-green-600">
                        ${feature.pricing.monthly}/mo
                      </p>
                      <p className="text-sm text-muted-foreground">
                        ${feature.pricing.annually}/yr
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-muted-foreground">Revenue Model:</span>
                      <p className="font-semibold">{feature.revenueModel}</p>
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">Implementation:</span>
                      <Badge className={
                        feature.implementationEffort === 'Low' ? 'bg-green-100 text-green-800' :
                        feature.implementationEffort === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {feature.implementationEffort}
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm text-muted-foreground">Key Features:</h4>
                    <div className="grid grid-cols-1 gap-1">
                      {feature.features.slice(0, 4).map((feat, index) => (
                        <div key={index} className="text-sm flex items-center">
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2" />
                          {feat}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t">
                    <p className="text-sm font-semibold text-blue-600">{feature.revenueProjection}</p>
                    <p className="text-xs text-muted-foreground">Target: {feature.targetAudience}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="revenue-calculator" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Target className="h-5 w-5 mr-2" />
                Revenue Projection Calculator
              </CardTitle>
              <CardDescription>
                Calculate potential revenue based on subscriber count and engagement
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="subscribers">Monthly Subscribers</Label>
                  <Input
                    id="subscribers"
                    type="number"
                    value={priceCalculator.subscribers}
                    onChange={(e) => setPriceCalculator(prev => ({
                      ...prev,
                      subscribers: parseInt(e.target.value) || 0
                    }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="averageSpend">Average Subscription ($)</Label>
                  <Input
                    id="averageSpend"
                    type="number"
                    value={priceCalculator.averageSpend}
                    onChange={(e) => setPriceCalculator(prev => ({
                      ...prev,
                      averageSpend: parseFloat(e.target.value) || 0
                    }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="conversionRate">Affiliate Conversion Rate (%)</Label>
                  <Input
                    id="conversionRate"
                    type="number"
                    step="0.1"
                    value={priceCalculator.conversionRate}
                    onChange={(e) => setPriceCalculator(prev => ({
                      ...prev,
                      conversionRate: parseFloat(e.target.value) || 0
                    }))}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <Card className="bg-green-50 border-green-200">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-green-600">
                      ${revenue.subscription.toLocaleString()}
                    </div>
                    <div className="text-sm text-green-700">Monthly Subscriptions</div>
                  </CardContent>
                </Card>
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      ${revenue.affiliate.toLocaleString()}
                    </div>
                    <div className="text-sm text-blue-700">Monthly Affiliate</div>
                  </CardContent>
                </Card>
                <Card className="bg-purple-50 border-purple-200">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      ${revenue.total.toLocaleString()}
                    </div>
                    <div className="text-sm text-purple-700">Total Monthly</div>
                  </CardContent>
                </Card>
                <Card className="bg-orange-50 border-orange-200">
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl font-bold text-orange-600">
                      ${revenue.annual.toLocaleString()}
                    </div>
                    <div className="text-sm text-orange-700">Annual Revenue</div>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold">Growth Scenarios</h3>
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    { name: 'Conservative', multiplier: 1, growth: '10%/month' },
                    { name: 'Moderate', multiplier: 2.5, growth: '25%/month' },
                    { name: 'Aggressive', multiplier: 5, growth: '50%/month' }
                  ].map((scenario) => (
                    <Card key={scenario.name} className="bg-gray-50">
                      <CardContent className="p-4">
                        <h4 className="font-semibold">{scenario.name}</h4>
                        <p className="text-sm text-muted-foreground mb-2">{scenario.growth}</p>
                        <div className="space-y-1">
                          <div className="flex justify-between">
                            <span className="text-sm">6 months:</span>
                            <span className="font-semibold">
                              ${Math.round(revenue.total * scenario.multiplier).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm">12 months:</span>
                            <span className="font-semibold">
                              ${Math.round(revenue.total * scenario.multiplier * 2).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="additional-streams" className="space-y-6">
          <div className="grid gap-4">
            {additionalRevenueStreams.map((stream, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg">{stream.name}</h3>
                      <p className="text-muted-foreground">{stream.description}</p>
                    </div>
                    <div className="text-right space-y-2">
                      <div className="text-xl font-bold text-green-600">{stream.revenue}</div>
                      <Badge className={
                        stream.effort === 'Low' ? 'bg-green-100 text-green-800' :
                        stream.effort === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {stream.effort} Effort
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200">
            <CardHeader>
              <CardTitle className="text-indigo-900">Total Revenue Potential</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="font-semibold mb-2">Conservative Estimates:</h4>
                  <ul className="space-y-1 text-sm">
                    <li>• Premium subscriptions: $50K-150K/month</li>
                    <li>• Affiliate commissions: $15K-40K/month</li>
                    <li>• Additional streams: $25K-70K/month</li>
                    <li>• <strong>Total: $90K-260K/month</strong></li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Aggressive Growth:</h4>
                  <ul className="space-y-1 text-sm">
                    <li>• Premium subscriptions: $200K-500K/month</li>
                    <li>• Affiliate commissions: $50K-150K/month</li>
                    <li>• Additional streams: $75K-200K/month</li>
                    <li>• <strong>Total: $325K-850K/month</strong></li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="implementation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>12-Month Implementation Roadmap</CardTitle>
              <CardDescription>
                Phased approach to rolling out premium features and revenue streams
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {[
                  {
                    quarter: 'Q1 2025',
                    focus: 'Foundation & Basic Premium',
                    features: ['Purvice Plus launch', 'Enhanced affiliate tracking', 'Travel rewards program'],
                    revenue: '$5K-15K/month',
                    effort: 'Medium'
                  },
                  {
                    quarter: 'Q2 2025',
                    focus: 'B2B & Marketplace',
                    features: ['Business travel tools', 'Local experience marketplace', 'Group travel features'],
                    revenue: '$20K-50K/month',
                    effort: 'High'
                  },
                  {
                    quarter: 'Q3 2025',
                    focus: 'Premium Services',
                    features: ['Travel concierge service', 'Advanced analytics', 'API partnerships'],
                    revenue: '$40K-100K/month',
                    effort: 'High'
                  },
                  {
                    quarter: 'Q4 2025',
                    focus: 'Scale & Optimize',
                    features: ['International expansion', 'AI optimization', 'Enterprise solutions'],
                    revenue: '$75K-200K/month',
                    effort: 'Medium'
                  }
                ].map((phase, index) => (
                  <div key={index} className="flex items-start space-x-4 p-4 border rounded-lg">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold">
                        Q{index + 1}
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{phase.quarter}</h3>
                      <h4 className="font-medium text-blue-600 mb-2">{phase.focus}</h4>
                      <p className="text-sm text-muted-foreground mb-3">
                        {phase.features.join(' • ')}
                      </p>
                      <div className="flex items-center space-x-4">
                        <Badge className="bg-green-100 text-green-800">
                          Revenue: {phase.revenue}
                        </Badge>
                        <Badge className={
                          phase.effort === 'Low' ? 'bg-green-100 text-green-800' :
                          phase.effort === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }>
                          {phase.effort} Effort
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}