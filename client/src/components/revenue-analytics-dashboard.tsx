import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  TrendingUp, 
  DollarSign, 
  BarChart3, 
  Users, 
  Eye,
  MousePointer,
  Percent,
  Target,
  Zap,
  Globe,
  Activity,
  Award
} from "lucide-react";

interface AdSenseMetrics {
  impressions: number;
  clicks: number;
  ctr: number;
  rpm: number;
  revenue: number;
  viewability: number;
}

interface AffiliateMetrics {
  program: string;
  clicks: number;
  conversions: number;
  conversionRate: number;
  revenue: number;
  commissionRate: number;
  performanceScore: number;
}

interface ABTestResult {
  testName: string;
  variant: string;
  impressions: number;
  clicks: number;
  ctr: number;
  confidence: number;
  status: 'running' | 'completed' | 'winner';
}

export function RevenueAnalyticsDashboard() {
  const [timeRange, setTimeRange] = useState('7d');
  const [adSenseData, setAdSenseData] = useState<AdSenseMetrics>({
    impressions: 125847,
    clicks: 2841,
    ctr: 2.26,
    rpm: 4.85,
    revenue: 610.35,
    viewability: 89.2
  });

  const [affiliateData, setAffiliateData] = useState<AffiliateMetrics[]>([
    {
      program: 'Booking.com',
      clicks: 1247,
      conversions: 89,
      conversionRate: 7.14,
      revenue: 2847.50,
      commissionRate: 5.2,
      performanceScore: 94
    },
    {
      program: 'Viator',
      clicks: 892,
      conversions: 127,
      conversionRate: 14.24,
      revenue: 1932.80,
      commissionRate: 9.8,
      performanceScore: 88
    },
    {
      program: 'GetYourGuide',
      clicks: 634,
      conversions: 71,
      conversionRate: 11.20,
      revenue: 1456.20,
      commissionRate: 7.5,
      performanceScore: 82
    },
    {
      program: 'Expedia',
      clicks: 523,
      conversions: 34,
      conversionRate: 6.50,
      revenue: 1124.90,
      commissionRate: 4.8,
      performanceScore: 76
    }
  ]);

  const [abTestResults, setAbTestResults] = useState<ABTestResult[]>([
    {
      testName: 'AdSense Placement - Above Fold',
      variant: 'Top Banner',
      impressions: 45230,
      clicks: 1256,
      ctr: 2.78,
      confidence: 95.2,
      status: 'winner'
    },
    {
      testName: 'AdSense Placement - Below Fold',
      variant: 'Bottom Banner',
      impressions: 44890,
      clicks: 987,
      ctr: 2.20,
      confidence: 94.8,
      status: 'completed'
    },
    {
      testName: 'Affiliate CTA - Hotels',
      variant: 'Book Now vs Start Booking',
      impressions: 12450,
      clicks: 892,
      ctr: 7.17,
      confidence: 97.4,
      status: 'running'
    }
  ]);

  const totalRevenue = adSenseData.revenue + affiliateData.reduce((sum, item) => sum + item.revenue, 0);
  const totalClicks = adSenseData.clicks + affiliateData.reduce((sum, item) => sum + item.clicks, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Revenue Analytics</h2>
          <p className="text-gray-300">Track AdSense performance and affiliate program optimization</p>
        </div>
        <div className="flex space-x-2">
          {['24h', '7d', '30d', '90d'].map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? "default" : "outline"}
              size="sm"
              onClick={() => setTimeRange(range)}
              className={timeRange === range ? "bg-blue-600" : ""}
            >
              {range}
            </Button>
          ))}
        </div>
      </div>

      {/* Revenue Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">Total Revenue</p>
                <p className="text-2xl font-bold text-white">${totalRevenue.toLocaleString()}</p>
                <p className="text-xs text-green-400 flex items-center mt-1">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  +24.5% vs last period
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-green-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border-blue-500/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">AdSense Revenue</p>
                <p className="text-2xl font-bold text-white">${adSenseData.revenue}</p>
                <p className="text-xs text-blue-400 flex items-center mt-1">
                  <Eye className="h-3 w-3 mr-1" />
                  {adSenseData.viewability}% viewability
                </p>
              </div>
              <BarChart3 className="h-8 w-8 text-blue-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-purple-500/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">Affiliate Revenue</p>
                <p className="text-2xl font-bold text-white">
                  ${affiliateData.reduce((sum, item) => sum + item.revenue, 0).toLocaleString()}
                </p>
                <p className="text-xs text-purple-400 flex items-center mt-1">
                  <MousePointer className="h-3 w-3 mr-1" />
                  {totalClicks.toLocaleString()} total clicks
                </p>
              </div>
              <Target className="h-8 w-8 text-purple-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-orange-500/10 to-red-500/10 border-orange-500/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">Conversion Rate</p>
                <p className="text-2xl font-bold text-white">
                  {(affiliateData.reduce((sum, item) => sum + item.conversionRate, 0) / affiliateData.length).toFixed(1)}%
                </p>
                <p className="text-xs text-orange-400 flex items-center mt-1">
                  <Zap className="h-3 w-3 mr-1" />
                  Avg across partners
                </p>
              </div>
              <Percent className="h-8 w-8 text-orange-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="adsense" className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-white/10">
          <TabsTrigger value="adsense">AdSense Analytics</TabsTrigger>
          <TabsTrigger value="affiliate">Affiliate Performance</TabsTrigger>
          <TabsTrigger value="optimization">A/B Testing</TabsTrigger>
        </TabsList>

        <TabsContent value="adsense" className="space-y-4">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Globe className="h-5 w-5 mr-2" />
                AdSense Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">{(adSenseData.impressions || 0).toLocaleString()}</p>
                  <p className="text-sm text-gray-300">Impressions</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">{(adSenseData.clicks || 0).toLocaleString()}</p>
                  <p className="text-sm text-gray-300">Clicks</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">{adSenseData.ctr}%</p>
                  <p className="text-sm text-gray-300">CTR</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">${adSenseData.rpm}</p>
                  <p className="text-sm text-gray-300">RPM</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">{adSenseData.viewability}%</p>
                  <p className="text-sm text-gray-300">Viewability</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-lg">
                  <p className="text-2xl font-bold text-white">${adSenseData.revenue}</p>
                  <p className="text-sm text-gray-300">Revenue</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="affiliate" className="space-y-4">
          <div className="grid gap-4">
            {affiliateData.map((program) => (
              <Card key={program.program} className="bg-white/5 border-white/10">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white">{program.program}</h3>
                    <div className="flex items-center space-x-2">
                      <Badge className={`${program.performanceScore >= 90 ? 'bg-green-500' : program.performanceScore >= 80 ? 'bg-yellow-500' : 'bg-red-500'} text-white`}>
                        {program.performanceScore}/100
                      </Badge>
                      <Badge variant="outline" className="text-gray-300">
                        {program.commissionRate}% commission
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div>
                      <p className="text-sm text-gray-300">Clicks</p>
                      <p className="text-xl font-bold text-white">{(program.clicks || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-300">Conversions</p>
                      <p className="text-xl font-bold text-white">{program.conversions || 0}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-300">Conversion Rate</p>
                      <p className="text-xl font-bold text-white">{program.conversionRate || 0}%</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-300">Revenue</p>
                      <p className="text-xl font-bold text-white">${(program.revenue || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-300">EPC</p>
                      <p className="text-xl font-bold text-white">${(program.revenue / program.clicks).toFixed(2)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="optimization" className="space-y-4">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                A/B Testing Results
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {abTestResults.map((test, index) => (
                  <div key={index} className="p-4 bg-white/5 rounded-lg border border-white/10">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-white">{test.testName}</h4>
                      <div className="flex items-center space-x-2">
                        <Badge className={`${test.status === 'winner' ? 'bg-green-500' : test.status === 'running' ? 'bg-blue-500' : 'bg-gray-500'} text-white`}>
                          {test.status === 'winner' ? <Award className="h-3 w-3 mr-1" /> : null}
                          {test.status}
                        </Badge>
                        <Badge variant="outline" className="text-gray-300">
                          {test.confidence}% confidence
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-300">Variant</p>
                        <p className="text-white font-medium">{test.variant}</p>
                      </div>
                      <div>
                        <p className="text-gray-300">Impressions</p>
                        <p className="text-white font-medium">{(test.impressions || 0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-gray-300">Clicks</p>
                        <p className="text-white font-medium">{(test.clicks || 0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-gray-300">CTR</p>
                        <p className="text-white font-medium">{test.ctr}%</p>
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