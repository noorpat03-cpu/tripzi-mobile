import React from 'react';
import { AffiliatePrograms } from '@/components/affiliate-programs';
import { TravelBookingWidget } from '@/components/travel-booking-widget';
import { PremiumMonetization } from '@/components/premium-monetization';
import { RevenueAnalyticsDashboard } from '@/components/revenue-analytics-dashboard';
import { RevenueOptimizationStrategies } from '@/components/revenue-optimization-strategies';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DollarSign, TrendingUp, Users, Globe, Target, BarChart3 } from 'lucide-react';

export default function MonetizationPage() {
  const revenueProjections = [
    { users: 100, monthly: '$500-800', annual: '$6,000-9,600', conversion: '2-3%' },
    { users: 500, monthly: '$1,500-3,000', annual: '$18,000-36,000', conversion: '3-4%' },
    { users: 1000, monthly: '$3,000-6,000', annual: '$36,000-72,000', conversion: '4-5%' },
    { users: 5000, monthly: '$12,000-25,000', annual: '$144,000-300,000', conversion: '5-6%' }
  ];

  const integrationTimeline = [
    { phase: 'Phase 1 (Week 1-2)', tasks: ['Booking.com hotel search', 'Wise currency cards', 'Skyscanner flights'], complexity: 'Low', revenue: '$200-500' },
    { phase: 'Phase 2 (Week 3-4)', tasks: ['Expedia packages', 'RentalCars integration', 'Saily eSIM'], complexity: 'Medium', revenue: '$400-800' },
    { phase: 'Phase 3 (Week 5-6)', tasks: ['World Nomads insurance', 'Advanced widgets', 'Analytics tracking'], complexity: 'Medium', revenue: '$600-1,200' },
    { phase: 'Phase 4 (Week 7-8)', tasks: ['Performance optimization', 'A/B testing', 'Revenue optimization'], complexity: 'High', revenue: '$1,000-2,000' }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-4">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-gray-900">Purvice Monetization Strategy</h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Transform travel planning into sustainable revenue through strategic affiliate partnerships
          </p>
          <div className="flex justify-center space-x-4">
            <Badge className="bg-green-100 text-green-800 px-4 py-2 text-lg">
              <DollarSign className="h-4 w-4 mr-2" />
              Revenue Potential: $36K-300K/year
            </Badge>
            <Badge className="bg-blue-100 text-blue-800 px-4 py-2 text-lg">
              <TrendingUp className="h-4 w-4 mr-2" />
              Implementation: 8 weeks
            </Badge>
          </div>
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-8">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="programs">Programs</TabsTrigger>
            <TabsTrigger value="premium">Premium</TabsTrigger>
            <TabsTrigger value="optimization">Optimization</TabsTrigger>
            <TabsTrigger value="integration">Integration</TabsTrigger>
            <TabsTrigger value="projections">Projections</TabsTrigger>
            <TabsTrigger value="demo">Live Demo</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
                <CardHeader>
                  <CardTitle className="flex items-center text-green-800">
                    <Target className="h-5 w-5 mr-2" />
                    Revenue Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-green-700">
                    <li>• Contextual affiliate placement</li>
                    <li>• High-converting travel services</li>
                    <li>• Commission rates: 2-40%</li>
                    <li>• Multiple revenue streams</li>
                    <li>• Transparent user disclosure</li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200">
                <CardHeader>
                  <CardTitle className="flex items-center text-blue-800">
                    <Users className="h-5 w-5 mr-2" />
                    User Value Focus
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-blue-700">
                    <li>• Genuine travel service recommendations</li>
                    <li>• Best price guarantees</li>
                    <li>• Seamless booking experience</li>
                    <li>• Travel insurance & safety</li>
                    <li>• Multi-currency support</li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-200">
                <CardHeader>
                  <CardTitle className="flex items-center text-purple-800">
                    <Globe className="h-5 w-5 mr-2" />
                    Global Reach
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-purple-700">
                    <li>• 190+ countries coverage</li>
                    <li>• Multi-language support</li>
                    <li>• Local currency handling</li>
                    <li>• Regional travel preferences</li>
                    <li>• International partnerships</li>
                  </ul>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-2xl">Implementation Timeline</CardTitle>
                <CardDescription>
                  8-week rollout plan with incremental revenue generation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {integrationTimeline.map((phase, index) => (
                    <div key={index} className="flex items-center space-x-4 p-4 border rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                          {index + 1}
                        </div>
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">{phase.phase}</h3>
                        <p className="text-sm text-gray-600">{phase.tasks.join(', ')}</p>
                      </div>
                      <div className="text-right">
                        <Badge className={
                          phase.complexity === 'Low' ? 'bg-green-100 text-green-800' :
                          phase.complexity === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }>
                          {phase.complexity}
                        </Badge>
                        <p className="text-sm font-semibold text-green-600 mt-1">{phase.revenue}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <RevenueAnalyticsDashboard />
          </TabsContent>

          <TabsContent value="programs">
            <AffiliatePrograms />
          </TabsContent>

          <TabsContent value="premium">
            <PremiumMonetization />
          </TabsContent>

          <TabsContent value="optimization">
            <RevenueOptimizationStrategies />
          </TabsContent>

          <TabsContent value="integration" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Integration Architecture</CardTitle>
                <CardDescription>
                  Technical implementation approach for affiliate program integration
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="font-semibold text-lg">Frontend Integration</h3>
                    <ul className="space-y-2 text-sm">
                      <li>• React components for each affiliate service</li>
                      <li>• Contextual placement based on city/country</li>
                      <li>• Responsive design for mobile users</li>
                      <li>• Analytics tracking for conversion optimization</li>
                      <li>• A/B testing framework for widget placement</li>
                    </ul>
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-semibold text-lg">Backend Infrastructure</h3>
                    <ul className="space-y-2 text-sm">
                      <li>• Affiliate link generation with tracking</li>
                      <li>• Commission tracking and reporting</li>
                      <li>• API integrations for real-time pricing</li>
                      <li>• Revenue analytics dashboard</li>
                      <li>• Performance monitoring and optimization</li>
                    </ul>
                  </div>
                </div>

                <div className="border-t pt-6">
                  <h3 className="font-semibold text-lg mb-4">Implementation Priority</h3>
                  <div className="grid gap-4 md:grid-cols-3">
                    <Card className="bg-green-50 border-green-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-green-800">High Priority</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="text-xs space-y-1 text-green-700">
                          <li>• Booking.com hotels</li>
                          <li>• Skyscanner flights</li>
                          <li>• Wise currency cards</li>
                          <li>• Basic tracking</li>
                        </ul>
                      </CardContent>
                    </Card>
                    <Card className="bg-yellow-50 border-yellow-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-yellow-800">Medium Priority</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="text-xs space-y-1 text-yellow-700">
                          <li>• RentalCars integration</li>
                          <li>• Travel insurance</li>
                          <li>• eSIM data plans</li>
                          <li>• Advanced widgets</li>
                        </ul>
                      </CardContent>
                    </Card>
                    <Card className="bg-blue-50 border-blue-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-blue-800">Future Features</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="text-xs space-y-1 text-blue-700">
                          <li>• Package deals</li>
                          <li>• Local experiences</li>
                          <li>• Travel gear</li>
                          <li>• Premium partnerships</li>
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="projections" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BarChart3 className="h-5 w-5 mr-2" />
                  Revenue Projections
                </CardTitle>
                <CardDescription>
                  Conservative estimates based on industry benchmarks and user engagement
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-3">Monthly Active Users</th>
                        <th className="text-left p-3">Monthly Revenue</th>
                        <th className="text-left p-3">Annual Revenue</th>
                        <th className="text-left p-3">Conversion Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revenueProjections.map((projection, index) => (
                        <tr key={index} className="border-b hover:bg-gray-50">
                          <td className="p-3 font-semibold">{projection.users.toLocaleString()}</td>
                          <td className="p-3 text-green-600 font-semibold">{projection.monthly}</td>
                          <td className="p-3 text-blue-600 font-semibold">{projection.annual}</td>
                          <td className="p-3">{projection.conversion}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  <div className="text-center p-4 bg-green-50 rounded-lg border-green-200 border">
                    <div className="text-2xl font-bold text-green-600">25-40%</div>
                    <div className="text-sm text-green-700">Hotel Booking Commission</div>
                  </div>
                  <div className="text-center p-4 bg-blue-50 rounded-lg border-blue-200 border">
                    <div className="text-2xl font-bold text-blue-600">$15-50</div>
                    <div className="text-sm text-blue-700">Per Financial Service Signup</div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg border-purple-200 border">
                    <div className="text-2xl font-bold text-purple-600">2-7%</div>
                    <div className="text-sm text-purple-700">Flight Booking Commission</div>
                  </div>
                </div>

                <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <h4 className="font-semibold text-yellow-800 mb-2">Key Assumptions:</h4>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    <li>• Average booking value: $500-1,500 per trip</li>
                    <li>• User engagement: 15-25% click-through rate on relevant offers</li>
                    <li>• Conversion rate: 2-6% of clicks result in bookings</li>
                    <li>• Seasonal variations: 20-40% higher during peak travel months</li>
                    <li>• User retention: 60% return users within 6 months</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="demo">
            <Card>
              <CardHeader>
                <CardTitle>Live Integration Demo</CardTitle>
                <CardDescription>
                  See how affiliate programs integrate seamlessly into the Purvice travel planning experience
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TravelBookingWidget 
                  cityName="Paris"
                  countryName="France"
                  countryCode="FR"
                  currency="EUR"
                  compact={false}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Call to Action */}
        <Card className="bg-gradient-to-r from-blue-600 to-purple-600 text-white">
          <CardContent className="p-8 text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Generate Revenue?</h2>
            <p className="text-xl mb-6 opacity-90">
              Start with high-converting affiliate programs and scale your travel platform monetization
            </p>
            <div className="flex justify-center space-x-4">
              <Badge className="bg-white text-blue-600 px-6 py-3 text-lg">
                Phase 1: $500-800/month
              </Badge>
              <Badge className="bg-white text-purple-600 px-6 py-3 text-lg">
                Full Scale: $12K-25K/month
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}