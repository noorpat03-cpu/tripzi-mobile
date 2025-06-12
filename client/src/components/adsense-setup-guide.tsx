import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ExternalLink, 
  CheckCircle, 
  AlertCircle, 
  Copy, 
  Settings,
  DollarSign,
  BarChart3,
  Globe
} from 'lucide-react';

export function AdSenseSetupGuide() {
  const [copiedStep, setCopiedStep] = useState<string | null>(null);

  const copyToClipboard = (text: string, step: string) => {
    navigator.clipboard.writeText(text);
    setCopiedStep(step);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  const steps = [
    {
      id: 'signup',
      title: '1. Create AdSense Account',
      description: 'Sign up for Google AdSense with your website',
      details: [
        'Visit https://www.google.com/adsense/',
        'Sign up with your Google account',
        'Add your website: purvice.com',
        'Wait for approval (1-14 days typically)'
      ],
      status: 'pending'
    },
    {
      id: 'verify',
      title: '2. Verify Website Ownership',
      description: 'Prove you own purvice.com domain',
      details: [
        'AdSense will provide HTML verification code',
        'Add the code to your website header',
        'Submit for verification'
      ],
      status: 'pending'
    },
    {
      id: 'configure',
      title: '3. Configure Environment Variables',
      description: 'Add your AdSense client ID to the application',
      details: [
        'Find your AdSense client ID (format: ca-pub-1234567890123456)',
        'Set VITE_ADSENSE_CLIENT_ID environment variable',
        'Enable auto ads with VITE_ADSENSE_AUTO_ADS=true'
      ],
      status: 'action-required'
    },
    {
      id: 'optimize',
      title: '4. Optimize Ad Placements',
      description: 'Fine-tune ad positions for maximum revenue',
      details: [
        'Monitor performance in AdSense dashboard',
        'Test different ad formats and positions',
        'Use our built-in analytics for optimization'
      ],
      status: 'future'
    }
  ];

  const revenueProjections = [
    { metric: 'Daily Page Views', value: '10,000', potential: '$25-50' },
    { metric: 'Monthly Revenue', value: 'Travel Niche', potential: '$750-1,500' },
    { metric: 'Premium Content RPM', value: 'High-Value', potential: '$3-8' },
    { metric: 'Annual Projection', value: 'Conservative', potential: '$9,000-18,000' }
  ];

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          AdSense Integration Setup
        </h1>
        <p className="text-gray-600 dark:text-gray-300">
          Complete guide to maximize ad revenue for Purvice travel platform
        </p>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Currently showing demo ads. Follow the setup steps below to enable real AdSense revenue.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="setup" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="setup">Setup Steps</TabsTrigger>
          <TabsTrigger value="revenue">Revenue Potential</TabsTrigger>
          <TabsTrigger value="optimization">Optimization</TabsTrigger>
        </TabsList>

        <TabsContent value="setup" className="space-y-4">
          {steps.map((step) => (
            <Card key={step.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-3">
                    {step.status === 'completed' && <CheckCircle className="h-5 w-5 text-green-500" />}
                    {step.status === 'action-required' && <AlertCircle className="h-5 w-5 text-orange-500" />}
                    {step.status === 'pending' && <div className="h-5 w-5 rounded-full border-2 border-gray-300" />}
                    {step.status === 'future' && <div className="h-5 w-5 rounded-full bg-gray-200" />}
                    {step.title}
                  </CardTitle>
                  <Badge variant={step.status === 'action-required' ? 'destructive' : 'secondary'}>
                    {step.status.replace('-', ' ')}
                  </Badge>
                </div>
                <CardDescription>{step.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {step.details.map((detail, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="text-sm text-gray-600 dark:text-gray-400 mt-1">•</span>
                      <span className="text-sm">{detail}</span>
                    </li>
                  ))}
                </ul>
                
                {step.id === 'configure' && (
                  <div className="mt-4 space-y-3">
                    <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                      <p className="text-sm font-medium mb-2">Environment Variables:</p>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between bg-white dark:bg-gray-700 p-2 rounded border">
                          <code className="text-sm">VITE_ADSENSE_CLIENT_ID=ca-pub-your-id-here</code>
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => copyToClipboard('VITE_ADSENSE_CLIENT_ID=ca-pub-your-id-here', 'env1')}
                          >
                            {copiedStep === 'env1' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          </Button>
                        </div>
                        <div className="flex items-center justify-between bg-white dark:bg-gray-700 p-2 rounded border">
                          <code className="text-sm">VITE_ADSENSE_AUTO_ADS=true</code>
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => copyToClipboard('VITE_ADSENSE_AUTO_ADS=true', 'env2')}
                          >
                            {copiedStep === 'env2' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="revenue" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Revenue Projections for Travel Content
              </CardTitle>
              <CardDescription>
                Based on industry benchmarks for premium travel websites
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {revenueProjections.map((proj, index) => (
                  <div key={index} className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 p-4 rounded-lg">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">{proj.metric}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{proj.value}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-green-600">{proj.potential}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="font-semibold mb-2">Why Travel Content Performs Well:</h4>
                <ul className="space-y-1 text-sm">
                  <li>• High commercial intent from travelers</li>
                  <li>• Premium advertisers (hotels, airlines, tours)</li>
                  <li>• International audience with strong purchasing power</li>
                  <li>• Multiple monetization touchpoints per user journey</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="optimization" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Current Ad Placements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    <span className="text-sm">Header Banner</span>
                    <Badge variant="secondary">Leaderboard</Badge>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    <span className="text-sm">Sidebar</span>
                    <Badge variant="secondary">Skyscraper</Badge>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    <span className="text-sm">Content</span>
                    <Badge variant="secondary">Rectangle</Badge>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    <span className="text-sm">Auto Ads</span>
                    <Badge variant="outline">Enabled</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Optimization Tips
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded">
                    <p className="font-medium text-green-700 dark:text-green-300">Best Practices:</p>
                    <ul className="mt-1 space-y-1 text-green-600 dark:text-green-400">
                      <li>• Place ads above the fold</li>
                      <li>• Use responsive ad units</li>
                      <li>• Test different ad sizes</li>
                    </ul>
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded">
                    <p className="font-medium text-blue-700 dark:text-blue-300">Content Strategy:</p>
                    <ul className="mt-1 space-y-1 text-blue-600 dark:text-blue-400">
                      <li>• Focus on high-value keywords</li>
                      <li>• Create booking-intent content</li>
                      <li>• Optimize page load speed</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Next Steps
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button asChild>
              <a href="https://www.google.com/adsense/" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-2" />
                Apply for AdSense
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/adsense-dashboard">
                View Revenue Dashboard
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}