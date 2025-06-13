import { useState, useEffect } from 'react';
import { TravelContentAds } from './adsense-manager';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Clock, Star, DollarSign, Target, TrendingUp } from 'lucide-react';

interface ContentSection {
  id: string;
  type: 'article' | 'guide' | 'tips' | 'review';
  title: string;
  content: string;
  keywords: string[];
  adPlacement: 'top' | 'middle' | 'bottom' | 'sidebar';
}

interface MonetizedContentProps {
  cityName: string;
  contentType: 'destination' | 'restaurant' | 'itinerary' | 'home';
  primaryContent: React.ReactNode;
}

export function MonetizedContent({ cityName, contentType, primaryContent }: MonetizedContentProps) {
  const [contentSections, setContentSections] = useState<ContentSection[]>([]);
  const [adPerformance, setAdPerformance] = useState({
    impressions: 0,
    clicks: 0,
    revenue: 0
  });

  // Generate high-value travel content for ad optimization
  const generateTravelContent = (city: string, type: string) => {
    const travelGuides = {
      destination: [
        {
          id: 'best-time-visit',
          type: 'guide' as const,
          title: `Best Time to Visit ${city}`,
          content: `Discover the perfect season to explore ${city}. Weather patterns, crowd levels, and seasonal highlights that maximize your travel experience.`,
          keywords: ['best time visit', 'weather', 'seasons', 'travel planning', city],
          adPlacement: 'top' as const
        },
        {
          id: 'budget-travel-tips',
          type: 'tips' as const,
          title: `Budget Travel Tips for ${city}`,
          content: `Money-saving strategies, free attractions, and local insider tips to experience ${city} without breaking the bank.`,
          keywords: ['budget travel', 'cheap', 'money saving', 'free attractions', city],
          adPlacement: 'middle' as const
        },
        {
          id: 'local-culture-guide',
          type: 'article' as const,
          title: `Local Culture & Customs in ${city}`,
          content: `Navigate like a local with essential cultural insights, etiquette tips, and authentic experiences in ${city}.`,
          keywords: ['culture', 'customs', 'local tips', 'etiquette', city],
          adPlacement: 'bottom' as const
        }
      ],
      restaurant: [
        {
          id: 'food-scene-overview',
          type: 'guide' as const,
          title: `${city} Food Scene: What to Expect`,
          content: `From street food to fine dining, explore the diverse culinary landscape that makes ${city} a food lover's paradise.`,
          keywords: ['food scene', 'restaurants', 'cuisine', 'dining', city],
          adPlacement: 'top' as const
        },
        {
          id: 'hidden-gems',
          type: 'tips' as const,
          title: `Hidden Restaurant Gems in ${city}`,
          content: `Local favorites and off-the-beaten-path eateries where authentic flavors and memorable experiences await.`,
          keywords: ['hidden gems', 'local restaurants', 'authentic food', city],
          adPlacement: 'sidebar' as const
        }
      ],
      itinerary: [
        {
          id: 'perfect-itinerary',
          type: 'guide' as const,
          title: `Perfect ${city} Itinerary: Day by Day`,
          content: `Maximize your time with this expertly crafted itinerary covering must-see attractions, dining, and local experiences.`,
          keywords: ['itinerary', 'travel plan', 'attractions', 'schedule', city],
          adPlacement: 'top' as const
        }
      ]
    };

    return travelGuides[type as keyof typeof travelGuides] || [];
  };

  useEffect(() => {
    const sections = generateTravelContent(cityName, contentType);
    setContentSections(sections);
  }, [cityName, contentType]);

  return (
    <div className="monetized-content-wrapper">
      {/* Strategic ad placement at top for maximum visibility */}
      <TravelContentAds cityName={cityName} contentType={contentType} />
      
      {/* Primary content with contextual ads */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          {primaryContent}
          
          {/* Content-driven ad revenue sections */}
          <div className="space-y-6 mt-8">
            {contentSections.map((section) => (
              <ContentAdSection 
                key={section.id} 
                section={section} 
                cityName={cityName}
              />
            ))}
          </div>
        </div>
        
        {/* Revenue-optimized sidebar */}
        <div className="lg:col-span-1 space-y-4">
          <RevenueOptimizedSidebar cityName={cityName} />
        </div>
      </div>
      
      {/* Performance tracking */}
      <AdPerformanceTracker 
        adPerformance={adPerformance}
        setAdPerformance={setAdPerformance}
      />
    </div>
  );
}

function ContentAdSection({ section, cityName }: { section: ContentSection; cityName: string }) {
  return (
    <Card className="content-ad-section">
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-3">
          <Target className="h-4 w-4 text-blue-600" />
          <Badge variant="secondary">{section.type}</Badge>
        </div>
        
        <h3 className="text-xl font-semibold mb-3">{section.title}</h3>
        <p className="text-gray-600 dark:text-gray-300 mb-4">{section.content}</p>
        
        {/* Keywords for SEO and ad targeting */}
        <div className="flex flex-wrap gap-2 mb-4">
          {section.keywords.map((keyword) => (
            <Badge key={keyword} variant="outline" className="text-xs">
              {keyword}
            </Badge>
          ))}
        </div>
        
        {/* Contextual ad placement */}
        {section.adPlacement === 'middle' && (
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 my-4">
            <div className="text-center text-sm text-gray-500 mb-2">Advertisement</div>
            <div style={{ minHeight: '200px' }} className="bg-white dark:bg-gray-700 rounded border-2 border-dashed border-gray-300 flex items-center justify-center">
              <span className="text-gray-400">AdSense Content Ad</span>
            </div>
          </div>
        )}
        
        <Button variant="outline" className="w-full">
          Read Complete {section.type === 'guide' ? 'Guide' : 'Article'}
        </Button>
      </CardContent>
    </Card>
  );
}

function RevenueOptimizedSidebar({ cityName }: { cityName: string }) {
  const sidebarContent = [
    {
      title: 'Travel Deals',
      icon: DollarSign,
      content: 'Latest offers and discounts for your trip'
    },
    {
      title: 'Popular Attractions',
      icon: Star,
      content: 'Most visited places by travelers'
    },
    {
      title: 'Local Weather',
      icon: Clock,
      content: 'Current conditions and forecast'
    },
    {
      title: 'Trending Now',
      icon: TrendingUp,
      content: 'What other travelers are booking'
    }
  ];

  return (
    <div className="space-y-4">
      {/* High-value sidebar ad */}
      <Card>
        <CardContent className="p-4">
          <div className="text-center text-sm text-gray-500 mb-2">Sponsored</div>
          <div style={{ minHeight: '300px' }} className="bg-gray-50 dark:bg-gray-800 rounded border-2 border-dashed border-gray-300 flex items-center justify-center">
            <span className="text-gray-400">AdSense Sidebar Ad</span>
          </div>
        </CardContent>
      </Card>
      
      {sidebarContent.map((item, index) => (
        <Card key={index}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <item.icon className="h-4 w-4" />
              <h4 className="font-medium">{item.title}</h4>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300">{item.content}</p>
            
            {/* Inline ad after every other sidebar item */}
            {index % 2 === 1 && (
              <div className="mt-3 bg-gray-50 dark:bg-gray-800 rounded p-3">
                <div className="text-xs text-gray-500 mb-1">Ad</div>
                <div style={{ minHeight: '80px' }} className="bg-white dark:bg-gray-700 rounded border border-gray-200 flex items-center justify-center">
                  <span className="text-xs text-gray-400">Small Ad Unit</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function AdPerformanceTracker({ 
  adPerformance, 
  setAdPerformance 
}: { 
  adPerformance: any; 
  setAdPerformance: any; 
}) {
  useEffect(() => {
    // Simulate ad performance tracking
    const interval = setInterval(() => {
      setAdPerformance((prev: any) => ({
        impressions: prev.impressions + Math.floor(Math.random() * 10),
        clicks: prev.clicks + Math.floor(Math.random() * 2),
        revenue: prev.revenue + (Math.random() * 0.5)
      }));
    }, 30000);

    return () => clearInterval(interval);
  }, [setAdPerformance]);

  return null; // Hidden tracking component
}