import { useEffect, useRef } from 'react';

interface AdSenseAdProps {
  adSlot: string;
  adFormat?: 'auto' | 'rectangle' | 'vertical' | 'horizontal';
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

  useEffect(() => {
    if (!isAdLoaded.current) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        isAdLoaded.current = true;
      } catch (error) {
        console.error('AdSense error:', error);
      }
    }
  }, []);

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