import { useEffect, useRef, useState } from 'react';

interface AdSenseAdProps {
  adSlot: string;
  adFormat?: 'auto' | 'rectangle' | 'vertical' | 'horizontal' | 'leaderboard' | 'skyscraper';
  fullWidthResponsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

export function AdSenseAd({ 
  adSlot, 
  adFormat = 'auto', 
  fullWidthResponsive = true,
  className,
  style 
}: AdSenseAdProps) {
  const isAdLoaded = useRef(false);
  const [isDemo, setIsDemo] = useState(!import.meta.env.VITE_ADSENSE_CLIENT_ID);

  useEffect(() => {
    if (!isAdLoaded.current && import.meta.env.VITE_ADSENSE_CLIENT_ID) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        isAdLoaded.current = true;
        setIsDemo(false);
      } catch (error) {
        console.error('AdSense error:', error);
        setIsDemo(true);
      }
    }
  }, []);

  // Demo mode - shows realistic ad placeholders
  if (isDemo) {
    const getAdContent = () => {
      const adTypes = {
        'destination-header': {
          title: 'Book Your Tokyo Hotel',
          description: 'Save up to 40% on luxury hotels in Tokyo',
          cta: 'Book Now',
          advertiser: 'Booking.com'
        },
        'restaurant-sidebar': {
          title: 'Tokyo Food Tours',
          description: 'Authentic local cuisine experiences',
          cta: 'Explore Tours',
          advertiser: 'Viator'
        },
        'itinerary-content': {
          title: 'Travel Insurance',
          description: 'Protect your trip with comprehensive coverage',
          cta: 'Get Quote',
          advertiser: 'World Nomads'
        }
      };
      
      return adTypes[adSlot as keyof typeof adTypes] || {
        title: 'Travel Deals',
        description: 'Exclusive offers for your next adventure',
        cta: 'Learn More',
        advertiser: 'TravelAd'
      };
    };

    const adContent = getAdContent();
    const adHeight = adFormat === 'leaderboard' ? '90px' : adFormat === 'skyscraper' ? '600px' : '250px';

    return (
      <div className={`adsense-demo-container ${className || ''}`} style={{ ...style, minHeight: adHeight }}>
        <div className="bg-gradient-to-r from-blue-50 to-green-50 dark:from-blue-900/20 dark:to-green-900/20 border border-gray-200 dark:border-gray-700 rounded-lg p-4 flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-2 py-1 rounded">
                Ad
              </span>
              <span className="text-xs text-gray-500">{adContent.advertiser}</span>
            </div>
            <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
              {adContent.title}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
              {adContent.description}
            </p>
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm font-medium transition-colors">
              {adContent.cta}
            </button>
          </div>
          {adFormat !== 'leaderboard' && (
            <div className="ml-4 w-20 h-20 bg-gray-200 dark:bg-gray-700 rounded flex items-center justify-center">
              <span className="text-xs text-gray-500">Logo</span>
            </div>
          )}
        </div>
        
        <div className="text-center mt-2">
          <span className="text-xs text-gray-400">
            Demo AdSense Placement - Slot: {adSlot}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`adsense-container ${className || ''}`} style={style}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
        data-ad-client={import.meta.env.VITE_ADSENSE_CLIENT_ID}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive.toString()}
      />
    </div>
  );
}

// Content-specific ad placements for travel content
export function TravelContentAds({ cityName, contentType }: { cityName?: string; contentType: 'destination' | 'restaurant' | 'itinerary' | 'home' }) {
  // Strategic ad placement based on content type and user engagement patterns
  const getAdConfig = () => {
    switch (contentType) {
      case 'destination':
        return {
          headerAd: { slot: '1234567890', format: 'horizontal' as const },
          sidebarAd: { slot: '2345678901', format: 'vertical' as const },
          contentAd: { slot: '3456789012', format: 'rectangle' as const }
        };
      case 'restaurant':
        return {
          listAd: { slot: '4567890123', format: 'auto' as const },
          detailAd: { slot: '5678901234', format: 'rectangle' as const }
        };
      case 'itinerary':
        return {
          planningAd: { slot: '6789012345', format: 'horizontal' as const },
          recommendationAd: { slot: '7890123456', format: 'auto' as const }
        };
      default:
        return {
          homeAd: { slot: '8901234567', format: 'auto' as const }
        };
    }
  };

  const adConfig = getAdConfig();

  return (
    <div className="travel-ads-container">
      {contentType === 'destination' && (
        <>
          <AdSenseAd 
            adSlot={adConfig.headerAd!.slot}
            adFormat={adConfig.headerAd!.format}
            className="mb-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '90px' }}
          />
          <div className="flex gap-4">
            <div className="flex-1">
              {/* Main content area */}
            </div>
            <div className="w-80 hidden lg:block">
              <AdSenseAd 
                adSlot={adConfig.sidebarAd!.slot}
                adFormat={adConfig.sidebarAd!.format}
                className="sticky top-4 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
                style={{ minHeight: '600px' }}
              />
            </div>
          </div>
          <AdSenseAd 
            adSlot={adConfig.contentAd!.slot}
            adFormat={adConfig.contentAd!.format}
            className="my-8 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '250px' }}
          />
        </>
      )}
      
      {contentType === 'restaurant' && (
        <>
          <AdSenseAd 
            adSlot={adConfig.listAd!.slot}
            adFormat={adConfig.listAd!.format}
            className="mb-4 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '120px' }}
          />
          <AdSenseAd 
            adSlot={adConfig.detailAd!.slot}
            adFormat={adConfig.detailAd!.format}
            className="mt-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '250px' }}
          />
        </>
      )}
      
      {contentType === 'itinerary' && (
        <>
          <AdSenseAd 
            adSlot={adConfig.planningAd!.slot}
            adFormat={adConfig.planningAd!.format}
            className="mb-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '90px' }}
          />
          <AdSenseAd 
            adSlot={adConfig.recommendationAd!.slot}
            adFormat={adConfig.recommendationAd!.format}
            className="mt-8 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
            style={{ minHeight: '280px' }}
          />
        </>
      )}
      
      {contentType === 'home' && (
        <AdSenseAd 
          adSlot={adConfig.homeAd!.slot}
          adFormat={adConfig.homeAd!.format}
          className="my-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-4"
          style={{ minHeight: '200px' }}
        />
      )}
    </div>
  );
}

// Analytics and optimization component
export function AdSenseAnalytics() {
  useEffect(() => {
    // Track ad performance and user engagement
    const trackAdClicks = () => {
      // Implementation for tracking ad interactions
      console.log('AdSense analytics initialized');
    };

    trackAdClicks();
  }, []);

  return null;
}

// Auto-ads configuration for maximum coverage
export function AdSenseAutoAds() {
  useEffect(() => {
    if (typeof window !== 'undefined' && import.meta.env.VITE_ADSENSE_CLIENT_ID) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${import.meta.env.VITE_ADSENSE_CLIENT_ID}`;
      
      script.onload = () => {
        // Enable auto ads for maximum ad placement
        (window.adsbygoogle = window.adsbygoogle || []).push({
          google_ad_client: import.meta.env.VITE_ADSENSE_CLIENT_ID,
          enable_page_level_ads: true,
          overlays: { bottom: true },
          vignette: { ready: true }
        });
      };

      document.head.appendChild(script);
    }
  }, []);

  return null;
}