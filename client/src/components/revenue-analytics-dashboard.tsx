import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// Temporarily disable recharts to fix runtime error
// import { 
//   BarChart, 
//   Bar, 
//   XAxis, 
//   YAxis, 
//   CartesianGrid, 
//   Tooltip, 
//   ResponsiveContainer,
//   LineChart,
//   Line,
//   PieChart,
//   Pie,
//   Cell,
//   Area,
//   AreaChart
// } from 'recharts';
import { 
  DollarSign, 
  TrendingUp, 
  Users, 
  MousePointer, 
  Calendar,
  Target,
  Award,
  Zap,
  Globe,
  Activity
} from 'lucide-react';

interface RevenueData {
  date: string;
  affiliate: number;
  subscriptions: number;
  commissions: number;
  total: number;
}

interface PerformanceMetrics {
  totalRevenue: number;
  monthlyGrowth: number;
  activeSubscribers: number;
  conversionRate: number;
  averageOrderValue: number;
  topPerformingProgram: string;
}

export function RevenueAnalyticsDashboard() {
  const [selectedPeriod, setSelectedPeriod] = useState('30d');
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Mock data for demonstration - in production, this would come from the API
  const revenueData: RevenueData[] = [
    { date: '2024-11-01', affiliate: 1200, subscriptions: 2500, commissions: 800, total: 4500 },
    { date: '2024-11-02', affiliate: 1350, subscriptions: 2600, commissions: 950, total: 4900 },
    { date: '2024-11-03', affiliate: 1100, subscriptions: 2400, commissions: 700, total: 4200 },
    { date: '2024-11-04', affiliate: 1450, subscriptions: 2800, commissions: 1100, total: 5350 },
    { date: '2024-11-05', affiliate: 1600, subscriptions: 3000, commissions: 1200, total: 5800 },
    { date: '2024-11-06', affiliate: 1750, subscriptions: 3200, commissions: 1400, total: 6350 },
    { date: '2024-11-07', affiliate: 1900, subscriptions: 3400, commissions: 1500, total: 6800 },
  ];

  const performanceMetrics: PerformanceMetrics = {
    totalRevenue: 156750,
    monthlyGrowth: 24.5,
    activeSubscribers: 1847,
    conversionRate: 4.2,
    averageOrderValue: 127.50,
    topPerformingProgram: 'Booking.com'
  };

  const programPerformance = [
    { name: 'Booking.com', revenue: 45600, clicks: 12400, conversion: 3.7, color: '#3B82F6' },
    { name: 'Expedia', revenue: 32800, clicks: 8900, conversion: 3.1, color: '#EF4444' },
    { name: 'Skyscanner', revenue: 28500, clicks: 15200, conversion: 1.9, color: '#10B981' },
    { name: 'RentalCars', revenue: 18900, clicks: 5600, conversion: 4.8, color: '#F59E0B' },
    { name: 'World Nomads', revenue: 15200, clicks: 3800, conversion: 5.2, color: '#8B5CF6' },
    { name: 'Wise', revenue: 12400, clicks: 2900, conversion: 6.1, color: '#EC4899' },
    { name: 'Saily', revenue: 8900, clicks: 2200, conversion: 5.8, color: '#06B6D4' }
  ];

  const destinationRevenue = [
    { destination: 'Paris, FR', revenue: 18500, bookings: 145 },
    { destination: 'London, GB', revenue: 16200, bookings: 127 },
    { destination: 'Tokyo, JP', revenue: 14800, bookings: 118 },
    { destination: 'New York, US', revenue: 13600, bookings: 109 },
    { destination: 'Barcelona, ES', revenue: 12400, bookings: 98 },
    { destination: 'Rome, IT', revenue: 11200, bookings: 87 },
    { destination: 'Amsterdam, NL', revenue: 10800, bookings: 84 },
    { destination: 'Dubai, AE', revenue: 9600, bookings: 76 }
  ];

  const subscriptionTiers = [
    { name: 'Purvice Plus', subscribers: 1247, revenue: 12470, color: '#3B82F6' },
    { name: 'Business', subscribers: 89, revenue: 2670, color: '#10B981' },
    { name: 'Concierge', subscribers: 34, revenue: 1700, color: '#8B5CF6' },
    { name: 'Group Travel', subscribers: 156, revenue: 3120, color: '#F59E0B' },
    { name: 'Rewards', subscribers: 321, revenue: 1605, color: '#EC4899' }
  ];

  useEffect(() => {
    // Fetch analytics data
    const fetchAnalytics = async () => {
      try {
        const response = await fetch('/api/affiliate/analytics');
        if (response.ok) {
          const data = await response.json();
          setAnalytics(data);
        }
      } catch (error) {
        console.error('Analytics fetch error:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [selectedPeriod]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Revenue Analytics Dashboard</h1>
          <p className="text-muted-foreground">
            Real-time tracking and optimization of all revenue streams
          </p>
        </div>
        <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="1y">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <DollarSign className="h-4 w-4 text-green-600" />
              <div className="text-sm font-medium text-muted-foreground">Total Revenue</div>
            </div>
            <div className="text-2xl font-bold">{formatCurrency(performanceMetrics.totalRevenue)}</div>
            <div className="text-xs text-green-600">+{formatPercentage(performanceMetrics.monthlyGrowth)} from last month</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-blue-600" />
              <div className="text-sm font-medium text-muted-foreground">Subscribers</div>
            </div>
            <div className="text-2xl font-bold">{performanceMetrics.activeSubscribers.toLocaleString()}</div>
            <div className="text-xs text-blue-600">+12.3% growth</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Target className="h-4 w-4 text-purple-600" />
              <div className="text-sm font-medium text-muted-foreground">Conversion</div>
            </div>
            <div className="text-2xl font-bold">{formatPercentage(performanceMetrics.conversionRate)}</div>
            <div className="text-xs text-purple-600">+0.8% improvement</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Award className="h-4 w-4 text-orange-600" />
              <div className="text-sm font-medium text-muted-foreground">Avg Order</div>
            </div>
            <div className="text-2xl font-bold">{formatCurrency(performanceMetrics.averageOrderValue)}</div>
            <div className="text-xs text-orange-600">+5.2% increase</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Zap className="h-4 w-4 text-yellow-600" />
              <div className="text-sm font-medium text-muted-foreground">Top Program</div>
            </div>
            <div className="text-lg font-bold">{performanceMetrics.topPerformingProgram}</div>
            <div className="text-xs text-yellow-600">37% of revenue</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-red-600" />
              <div className="text-sm font-medium text-muted-foreground">Daily Active</div>
            </div>
            <div className="text-2xl font-bold">2.4K</div>
            <div className="text-xs text-red-600">+18% today</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Revenue Overview</TabsTrigger>
          <TabsTrigger value="programs">Program Performance</TabsTrigger>
          <TabsTrigger value="destinations">Top Destinations</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="optimization">Optimization</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Trends</CardTitle>
              <CardDescription>Daily revenue breakdown by source</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-96 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                <div className="text-center space-y-4">
                  <div className="text-lg font-semibold text-gray-600">Revenue Trends Chart</div>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div className="space-y-2">
                      <div className="w-4 h-4 bg-blue-500 mx-auto rounded"></div>
                      <div>Affiliate: $45.6K</div>
                    </div>
                    <div className="space-y-2">
                      <div className="w-4 h-4 bg-green-500 mx-auto rounded"></div>
                      <div>Subscriptions: $32.8K</div>
                    </div>
                    <div className="space-y-2">
                      <div className="w-4 h-4 bg-yellow-500 mx-auto rounded"></div>
                      <div>Commissions: $28.5K</div>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-green-600">Total: $106.9K</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue Sources</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-72 flex items-center justify-center">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-blue-500 rounded"></div>
                      <span>Affiliate: 36%</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-green-500 rounded"></div>
                      <span>Subscriptions: 26%</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                      <span>Services: 23%</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-purple-500 rounded"></div>
                      <span>Premium: 15%</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Growth Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Monthly Recurring Revenue</span>
                  <span className="text-lg font-bold text-green-600">$47,200</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Customer Lifetime Value</span>
                  <span className="text-lg font-bold">$342</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Churn Rate</span>
                  <span className="text-lg font-bold text-red-600">2.1%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Customer Acquisition Cost</span>
                  <span className="text-lg font-bold">$28</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Revenue per User</span>
                  <span className="text-lg font-bold text-blue-600">$84.90</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="programs" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Affiliate Program Performance</CardTitle>
              <CardDescription>Revenue and conversion metrics by program</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-6">
                <div className="text-center text-lg font-semibold text-gray-600 mb-4">Program Performance Chart</div>
                <div className="space-y-4">
                  {programPerformance.map((program, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-white rounded border">
                      <div className="flex items-center space-x-3">
                        <div className="w-3 h-3 rounded" style={{ backgroundColor: program.color }}></div>
                        <span className="font-medium">{program.name}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-green-600">{formatCurrency(program.revenue)}</div>
                        <div className="text-sm text-gray-500">{formatPercentage(program.conversion)} conversion</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            {programPerformance.map((program, index) => (
              <Card key={index}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-4 h-4 rounded" style={{ backgroundColor: program.color }} />
                      <div>
                        <h3 className="font-semibold">{program.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {program.clicks.toLocaleString()} clicks • {formatPercentage(program.conversion)} conversion
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold text-green-600">{formatCurrency(program.revenue)}</div>
                      <div className="text-sm text-muted-foreground">Monthly revenue</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="destinations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Revenue Destinations</CardTitle>
              <CardDescription>Cities generating the highest booking revenue</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-6">
                <div className="text-center text-lg font-semibold text-gray-600 mb-4">Top Destinations Revenue</div>
                <div className="space-y-3">
                  {destinationRevenue.map((destination, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-white rounded border">
                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 bg-blue-500 text-white rounded text-xs flex items-center justify-center font-bold">
                          {index + 1}
                        </div>
                        <span className="font-medium">{destination.destination}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-green-600">{formatCurrency(destination.revenue)}</div>
                        <div className="text-sm text-gray-500">{destination.bookings} bookings</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Performance</CardTitle>
              <CardDescription>Revenue breakdown by subscription tier</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {subscriptionTiers.map((tier, index) => (
                  <Card key={index}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-4 h-4 rounded" style={{ backgroundColor: tier.color }} />
                          <div>
                            <h3 className="font-semibold">{tier.name}</h3>
                            <p className="text-sm text-muted-foreground">
                              {tier.subscribers.toLocaleString()} active subscribers
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-green-600">{formatCurrency(tier.revenue)}</div>
                          <div className="text-sm text-muted-foreground">Monthly recurring</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="optimization" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue Optimization Opportunities</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 border border-green-200 bg-green-50 rounded-lg">
                  <h4 className="font-semibold text-green-800">High Impact</h4>
                  <p className="text-sm text-green-700 mb-2">Increase Booking.com placement</p>
                  <Badge className="bg-green-100 text-green-800">+$12K potential monthly</Badge>
                </div>
                <div className="p-4 border border-blue-200 bg-blue-50 rounded-lg">
                  <h4 className="font-semibold text-blue-800">Medium Impact</h4>
                  <p className="text-sm text-blue-700 mb-2">Optimize Skyscanner conversion</p>
                  <Badge className="bg-blue-100 text-blue-800">+$6K potential monthly</Badge>
                </div>
                <div className="p-4 border border-yellow-200 bg-yellow-50 rounded-lg">
                  <h4 className="font-semibold text-yellow-800">Quick Win</h4>
                  <p className="text-sm text-yellow-700 mb-2">Promote World Nomads in high-risk destinations</p>
                  <Badge className="bg-yellow-100 text-yellow-800">+$3K potential monthly</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>A/B Testing Results</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-semibold">Hotel Widget Placement</h4>
                    <Badge className="bg-green-100 text-green-800">+24% conversion</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Top placement vs. bottom placement in city details
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-semibold">Call-to-Action Text</h4>
                    <Badge className="bg-blue-100 text-blue-800">+18% clicks</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    "Book Now" vs. "Check Availability"
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-semibold">Insurance Timing</h4>
                    <Badge className="bg-purple-100 text-purple-800">+31% conversion</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Show after destination selection vs. during planning
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}