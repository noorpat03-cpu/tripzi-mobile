import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  Target, 
  Zap, 
  Brain, 
  Users, 
  MapPin,
  Calendar,
  DollarSign,
  Lightbulb,
  Rocket,
  Trophy,
  Clock
} from 'lucide-react';

interface OptimizationStrategy {
  id: string;
  name: string;
  description: string;
  category: 'conversion' | 'pricing' | 'placement' | 'targeting' | 'retention';
  impact: 'High' | 'Medium' | 'Low';
  effort: 'Low' | 'Medium' | 'High';
  timeframe: string;
  potentialIncrease: string;
  implementationSteps: string[];
  kpis: string[];
  icon: React.ReactNode;
}

const optimizationStrategies: OptimizationStrategy[] = [
  {
    id: 'dynamic-pricing',
    name: 'Dynamic Commission Optimization',
    description: 'AI-powered commission rate adjustment based on user behavior and market conditions',
    category: 'pricing',
    impact: 'High',
    effort: 'Medium',
    timeframe: '2-3 months',
    potentialIncrease: '25-40% revenue increase',
    implementationSteps: [
      'Implement ML model for user behavior analysis',
      'Create dynamic pricing engine',
      'Set up A/B testing framework',
      'Monitor performance and adjust algorithms',
      'Scale successful strategies'
    ],
    kpis: ['Average commission per user', 'Conversion rate', 'Revenue per session'],
    icon: <Brain className="h-5 w-5" />
  },
  {
    id: 'contextual-recommendations',
    name: 'Contextual Service Recommendations',
    description: 'Show relevant travel services based on destination, season, and user preferences',
    category: 'targeting',
    impact: 'High',
    effort: 'Medium',
    timeframe: '6-8 weeks',
    potentialIncrease: '30-50% conversion improvement',
    implementationSteps: [
      'Analyze destination-specific travel patterns',
      'Build recommendation engine',
      'Integrate seasonal travel data',
      'Implement real-time personalization',
      'Optimize based on performance data'
    ],
    kpis: ['Click-through rate', 'Booking conversion', 'Revenue per recommendation'],
    icon: <Target className="h-5 w-5" />
  },
  {
    id: 'gamification-rewards',
    name: 'Gamified Travel Rewards System',
    description: 'Points, badges, and achievements to increase user engagement and loyalty',
    category: 'retention',
    impact: 'Medium',
    effort: 'High',
    timeframe: '3-4 months',
    potentialIncrease: '20-35% user retention',
    implementationSteps: [
      'Design rewards and achievement system',
      'Implement points tracking infrastructure',
      'Create user dashboard for rewards',
      'Partner with airlines/hotels for redemptions',
      'Launch marketing campaign'
    ],
    kpis: ['User retention rate', 'Session frequency', 'Points redemption rate'],
    icon: <Trophy className="h-5 w-5" />
  },
  {
    id: 'urgency-optimization',
    name: 'Smart Urgency Indicators',
    description: 'Real-time availability and pricing alerts to drive immediate bookings',
    category: 'conversion',
    impact: 'Medium',
    effort: 'Low',
    timeframe: '3-4 weeks',
    potentialIncrease: '15-25% conversion boost',
    implementationSteps: [
      'Integrate real-time inventory APIs',
      'Develop urgency indicator algorithms',
      'Design compelling UI components',
      'Implement across booking flows',
      'Monitor impact and optimize'
    ],
    kpis: ['Immediate conversion rate', 'Time to booking', 'Abandoned cart recovery'],
    icon: <Clock className="h-5 w-5" />
  },
  {
    id: 'premium-placement',
    name: 'Premium Partner Placement',
    description: 'Priority placement for partners offering higher commissions or better rates',
    category: 'placement',
    impact: 'High',
    effort: 'Low',
    timeframe: '2-3 weeks',
    potentialIncrease: '40-60% commission increase',
    implementationSteps: [
      'Negotiate premium partnership terms',
      'Implement dynamic placement algorithms',
      'Create partner performance dashboard',
      'Set up automated bidding system',
      'Monitor and optimize placements'
    ],
    kpis: ['Average commission rate', 'Partner satisfaction', 'User conversion'],
    icon: <Rocket className="h-5 w-5" />
  },
  {
    id: 'social-proof',
    name: 'Advanced Social Proof Integration',
    description: 'Real-time booking notifications, reviews, and user activity indicators',
    category: 'conversion',
    impact: 'Medium',
    effort: 'Medium',
    timeframe: '4-6 weeks',
    potentialIncrease: '18-28% trust and conversion',
    implementationSteps: [
      'Implement real-time booking feed',
      'Integrate review systems',
      'Add user activity indicators',
      'Create trust badges and certifications',
      'Optimize placement and timing'
    ],
    kpis: ['User trust metrics', 'Booking confidence', 'Conversion rate'],
    icon: <Users className="h-5 w-5" />
  }
];

const revenueOptimizationTactics = [
  {
    name: 'Cross-sell Optimization',
    description: 'Increase average order value by suggesting complementary services',
    currentRate: '12%',
    targetRate: '25%',
    potentialRevenue: '$8,400/month',
    tactics: [
      'Show travel insurance after flight booking',
      'Suggest car rentals for city destinations',
      'Offer currency cards for international trips',
      'Bundle accommodation with activities'
    ]
  },
  {
    name: 'Seasonal Strategy Optimization',
    description: 'Adjust recommendations based on travel seasons and holidays',
    currentRate: '8%',
    targetRate: '18%',
    potentialRevenue: '$12,600/month',
    tactics: [
      'Promote winter sports insurance for ski destinations',
      'Highlight summer travel gear during peak season',
      'Feature holiday-specific packages',
      'Adjust commission rates for seasonal demand'
    ]
  },
  {
    name: 'Geographic Targeting',
    description: 'Customize offerings based on user location and destination preferences',
    currentRate: '15%',
    targetRate: '28%',
    potentialRevenue: '$9,800/month',
    tactics: [
      'Show region-specific travel cards',
      'Highlight visa services for certain destinations',
      'Promote local SIM cards for international travel',
      'Feature destination-specific insurance coverage'
    ]
  },
  {
    name: 'User Behavior Segmentation',
    description: 'Personalize offers based on travel frequency and spending patterns',
    currentRate: '10%',
    targetRate: '22%',
    potentialRevenue: '$15,200/month',
    tactics: [
      'Identify frequent travelers for premium services',
      'Target budget travelers with deals and discounts',
      'Offer business travel solutions to corporate users',
      'Create luxury packages for high-spenders'
    ]
  }
];

const implementationTimeline = [
  { phase: 'Week 1-2', focus: 'Quick Wins', strategies: ['Premium Placement', 'Urgency Indicators'], effort: 'Low' },
  { phase: 'Week 3-6', focus: 'Core Optimizations', strategies: ['Contextual Recommendations', 'Social Proof'], effort: 'Medium' },
  { phase: 'Week 7-12', focus: 'Advanced Features', strategies: ['Dynamic Pricing', 'Gamification'], effort: 'High' },
  { phase: 'Week 13-16', focus: 'Scale & Refine', strategies: ['AI Optimization', 'Global Expansion'], effort: 'Medium' }
];

export function RevenueOptimizationStrategies() {
  const [selectedStrategy, setSelectedStrategy] = useState(optimizationStrategies[0]);

  const getCategoryColor = (category: string) => {
    const colors = {
      conversion: 'bg-green-100 text-green-800',
      pricing: 'bg-blue-100 text-blue-800',
      placement: 'bg-purple-100 text-purple-800',
      targeting: 'bg-orange-100 text-orange-800',
      retention: 'bg-pink-100 text-pink-800'
    };
    return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getImpactColor = (impact: string) => {
    const colors = {
      High: 'bg-red-100 text-red-800',
      Medium: 'bg-yellow-100 text-yellow-800',
      Low: 'bg-green-100 text-green-800'
    };
    return colors[impact as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">Revenue Optimization Strategies</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          Advanced strategies to maximize revenue through conversion optimization, pricing intelligence, and user experience enhancement
        </p>
        <div className="flex justify-center space-x-4">
          <Badge variant="secondary" className="px-4 py-2">
            <TrendingUp className="h-4 w-4 mr-2" />
            40-60% Revenue Increase Potential
          </Badge>
          <Badge variant="secondary" className="px-4 py-2">
            <Lightbulb className="h-4 w-4 mr-2" />
            6 Core Optimization Areas
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="strategies" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="strategies">Optimization Strategies</TabsTrigger>
          <TabsTrigger value="tactics">Revenue Tactics</TabsTrigger>
          <TabsTrigger value="implementation">Implementation</TabsTrigger>
          <TabsTrigger value="roi-calculator">ROI Calculator</TabsTrigger>
        </TabsList>

        <TabsContent value="strategies" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              {optimizationStrategies.map((strategy) => (
                <Card 
                  key={strategy.id}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    selectedStrategy.id === strategy.id ? 'ring-2 ring-blue-500' : ''
                  }`}
                  onClick={() => setSelectedStrategy(strategy)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
                          {strategy.icon}
                        </div>
                        <div>
                          <CardTitle className="text-lg">{strategy.name}</CardTitle>
                          <CardDescription className="text-sm">{strategy.description}</CardDescription>
                        </div>
                      </div>
                    </div>
                    <div className="flex space-x-2 mt-3">
                      <Badge className={getCategoryColor(strategy.category)}>
                        {strategy.category}
                      </Badge>
                      <Badge className={getImpactColor(strategy.impact)}>
                        {strategy.impact} Impact
                      </Badge>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>

            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  {selectedStrategy.icon}
                  <span>{selectedStrategy.name}</span>
                </CardTitle>
                <CardDescription>{selectedStrategy.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Implementation Effort</span>
                    <p className="text-lg font-semibold">{selectedStrategy.effort}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Timeframe</span>
                    <p className="text-lg font-semibold">{selectedStrategy.timeframe}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-sm font-medium text-muted-foreground">Potential Impact</span>
                  <p className="text-xl font-bold text-green-600">{selectedStrategy.potentialIncrease}</p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-medium">Implementation Steps:</h4>
                  <div className="space-y-2">
                    {selectedStrategy.implementationSteps.map((step, index) => (
                      <div key={index} className="flex items-start space-x-2">
                        <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-semibold mt-0.5">
                          {index + 1}
                        </div>
                        <p className="text-sm">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">Key Performance Indicators:</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedStrategy.kpis.map((kpi, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {kpi}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tactics" className="space-y-6">
          <div className="grid gap-6">
            {revenueOptimizationTactics.map((tactic, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl">{tactic.name}</CardTitle>
                      <CardDescription>{tactic.description}</CardDescription>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-green-600">{tactic.potentialRevenue}</div>
                      <div className="text-sm text-muted-foreground">Monthly potential</div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Conversion Rate Progress</span>
                    <span className="text-sm text-muted-foreground">
                      {tactic.currentRate} → {tactic.targetRate}
                    </span>
                  </div>
                  <Progress 
                    value={(parseFloat(tactic.currentRate) / parseFloat(tactic.targetRate)) * 100} 
                    className="h-2"
                  />
                  
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">Optimization Tactics:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {tactic.tactics.map((tacticItem, tacticIndex) => (
                        <div key={tacticIndex} className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                          <span className="text-sm">{tacticItem}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="implementation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>16-Week Implementation Roadmap</CardTitle>
              <CardDescription>
                Phased approach to implementing revenue optimization strategies
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {implementationTimeline.map((phase, index) => (
                  <div key={index} className="flex items-start space-x-4 p-4 border rounded-lg">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold">
                        {index + 1}
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{phase.phase}</h3>
                      <h4 className="font-medium text-blue-600 mb-2">{phase.focus}</h4>
                      <p className="text-sm text-muted-foreground mb-3">
                        Strategies: {phase.strategies.join(' • ')}
                      </p>
                      <Badge className={
                        phase.effort === 'Low' ? 'bg-green-100 text-green-800' :
                        phase.effort === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {phase.effort} Effort Required
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <CardHeader>
              <CardTitle className="text-blue-900">Success Metrics & Monitoring</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="font-semibold mb-3">Weekly KPIs to Track:</h4>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full" />
                      <span>Overall conversion rate improvement</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full" />
                      <span>Revenue per user increase</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full" />
                      <span>Average order value growth</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-orange-500 rounded-full" />
                      <span>User engagement metrics</span>
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-3">Success Milestones:</h4>
                  <ul className="space-y-2 text-sm">
                    <li>• Month 1: 15% conversion rate improvement</li>
                    <li>• Month 2: 25% revenue per user increase</li>
                    <li>• Month 3: 30% overall revenue growth</li>
                    <li>• Month 4: 40% optimization target achieved</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roi-calculator" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <DollarSign className="h-5 w-5 mr-2" />
                Revenue Optimization ROI Calculator
              </CardTitle>
              <CardDescription>
                Calculate return on investment for optimization strategies
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <h3 className="font-semibold">Investment Breakdown</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Development Costs:</span>
                      <span className="font-semibold">$25,000 - $40,000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Implementation Time:</span>
                      <span className="font-semibold">3-4 months</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Monthly Maintenance:</span>
                      <span className="font-semibold">$2,000 - $3,000</span>
                    </div>
                    <div className="flex justify-between border-t pt-2">
                      <span className="font-semibold">Total Year 1:</span>
                      <span className="font-bold text-red-600">$49,000 - $76,000</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold">Projected Returns</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Monthly Revenue Increase:</span>
                      <span className="font-semibold text-green-600">$35,000 - $60,000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Annual Revenue Increase:</span>
                      <span className="font-semibold text-green-600">$420,000 - $720,000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payback Period:</span>
                      <span className="font-semibold">1.2 - 2.1 months</span>
                    </div>
                    <div className="flex justify-between border-t pt-2">
                      <span className="font-semibold">ROI Year 1:</span>
                      <span className="font-bold text-green-600">550% - 900%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-semibold text-green-800 mb-2">Conservative Projections:</h4>
                <p className="text-sm text-green-700">
                  Even with conservative estimates, implementing these optimization strategies would generate 
                  $371,000 - $644,000 in net profit during the first year, representing a 5.5x - 8.5x return on investment.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}