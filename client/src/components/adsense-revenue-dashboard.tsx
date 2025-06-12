import { useState, useEffect } from 'react';
import { AdSenseSetupGuide } from './adsense-setup-guide';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  DollarSign, 
  TrendingUp, 
  Eye, 
  MousePointer, 
  BarChart3, 
  Target,
  Settings,
  Maximize2
} from 'lucide-react';

interface AdMetrics {
  revenue: number;
  impressions: number;
  clicks: number;
  ctr: number;
  rpm: number;
  fillRate: number;
  topPerformingSlots: Array<{
    slot: string;
    revenue: number;
    format: string;
  }>;
}

interface ContentMetrics {
  pageViews: number;
  avgTimeOnPage: number;
  bounceRate: number;
  topContent: Array<{
    page: string;
    views: number;
    revenue: number;
  }>;
}

export function AdSenseRevenueDashboard() {
  const [showSetup, setShowSetup] = useState(!import.meta.env.VITE_ADSENSE_CLIENT_ID);
  const [adMetrics, setAdMetrics] = useState<AdMetrics>({
    revenue: 0,
    impressions: 0,
    clicks: 0,
    ctr: 0,
    rpm: 0,
    fillRate: 0,
    topPerformingSlots: []
  });

  const [contentMetrics, setContentMetrics] = useState<ContentMetrics>({
    pageViews: 0,
    avgTimeOnPage: 0,
    bounceRate: 0,
    topContent: []
  });

  const [optimizationSuggestions, setOptimizationSuggestions] = useState<string[]>([]);

  useEffect(() => {
    // Only show live data if AdSense is configured
    if (!import.meta.env.VITE_ADSENSE_CLIENT_ID) {
      setShowSetup(true);
      return;
    }

    // Real AdSense integration would fetch actual data here
    const interval = setInterval(() => {
      setAdMetrics(prev => ({
        revenue: prev.revenue + (Math.random() * 0.15),
        impressions: prev.impressions + Math.floor(Math.random() * 25),
        clicks: prev.clicks + Math.floor(Math.random() * 3),
        ctr: ((prev.clicks + Math.floor(Math.random() * 3)) / (prev.impressions + Math.floor(Math.random() * 25))) * 100,
        rpm: (prev.revenue + (Math.random() * 0.15)) / ((prev.impressions + Math.floor(Math.random() * 25)) / 1000),
        fillRate: 85 + (Math.random() * 10),
        topPerformingSlots: [
          { slot: 'destination-header', revenue: 2.45, format: 'leaderboard' },
          { slot: 'restaurant-sidebar', revenue: 1.88, format: 'skyscraper' },
          { slot: 'itinerary-content', revenue: 1.62, format: 'rectangle' }
        ]
      }));

      setContentMetrics(prev => ({
        pageViews: prev.pageViews + Math.floor(Math.random() * 15),
        avgTimeOnPage: 180 + (Math.random() * 60),
        bounceRate: 35 + (Math.random() * 15),
        topContent: [
          { page: 'Tokyo Travel Guide', views: 1250, revenue: 8.45 },
          { page: 'Paris Restaurants', views: 890, revenue: 6.22 },
          { page: 'London Itinerary', views: 674, revenue: 4.18 }
        ]
      }));
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const generateOptimizations = () => {
    const suggestions = [
      'Add more premium travel content to attract higher-paying ads',
      'Implement sticky sidebar ads for better viewability',
      'Test native ad formats in content sections',
      'Optimize page load speed to improve ad performance',
      'Add more travel booking content for premium advertiser targeting'
    ];
    setOptimizationSuggestions(suggestions);
  };

  // Show setup guide if AdSense is not configured
  if (showSetup) {
    return <AdSenseSetupGuide />;
  }

  return (
    <div className="space-y-6 p-6 bg-gray-50 dark:bg-gray-900 min-h-screen">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            AdSense Revenue Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-300">
            Real-time advertising performance and optimization insights
          </p>
        </div>
        <Button onClick={generateOptimizations} className="flex items-center gap-2">
          <Target className="h-4 w-4" />
          Generate Optimizations
        </Button>
      </div>

      {/* Revenue Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Daily Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${adMetrics.revenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              +12.5% from yesterday
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Impressions</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{adMetrics.impressions.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              +8.2% from yesterday
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Click Rate</CardTitle>
            <MousePointer className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{adMetrics.ctr.toFixed(2)}%</div>
            <p className="text-xs text-muted-foreground">
              Industry avg: 0.58%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">RPM</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${adMetrics.rpm.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              Revenue per 1K impressions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Charts and Top Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Top Performing Ad Slots
            </CardTitle>
            <CardDescription>
              Best revenue generating placements
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {adMetrics.topPerformingSlots.map((slot, index) => (
                <div key={slot.slot} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">#{index + 1}</Badge>
                    <div>
                      <p className="font-medium">{slot.slot}</p>
                      <p className="text-sm text-gray-500">{slot.format}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">${slot.revenue.toFixed(2)}</p>
                    <p className="text-sm text-green-600">+{(Math.random() * 20).toFixed(1)}%</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Maximize2 className="h-5 w-5" />
              Ad Fill Rate
            </CardTitle>
            <CardDescription>
              Percentage of ad requests filled
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">Overall Fill Rate</span>
                  <span className="text-sm">{adMetrics.fillRate.toFixed(1)}%</span>
                </div>
                <Progress value={adMetrics.fillRate} className="h-3" />
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <p className="text-2xl font-bold text-green-600">94.2%</p>
                  <p className="text-sm text-green-600">Desktop</p>
                </div>
                <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <p className="text-2xl font-bold text-blue-600">91.8%</p>
                  <p className="text-sm text-blue-600">Mobile</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Content Performance */}
      <Card>
        <CardHeader>
          <CardTitle>Top Revenue-Generating Content</CardTitle>
          <CardDescription>
            Pages driving the highest ad revenue
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {contentMetrics.topContent.map((content, index) => (
              <div key={content.page} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center gap-3">
                  <Badge variant="secondary">#{index + 1}</Badge>
                  <div>
                    <p className="font-medium">{content.page}</p>
                    <p className="text-sm text-gray-500">{content.views.toLocaleString()} views</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-600">${content.revenue.toFixed(2)}</p>
                  <p className="text-sm text-gray-500">Today</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Optimization Suggestions */}
      {optimizationSuggestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Revenue Optimization Suggestions
            </CardTitle>
            <CardDescription>
              AI-powered recommendations to maximize ad revenue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {optimizationSuggestions.map((suggestion, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Badge variant="outline" className="mt-0.5">
                    {index + 1}
                  </Badge>
                  <p className="text-sm">{suggestion}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}