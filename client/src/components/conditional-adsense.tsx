import React from "react";
import { useSubscription } from "@/hooks/useSubscription";
import { useAuth } from "@/hooks/useAuth";

declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

interface ConditionalAdSenseProps {
  slot?: string;
  format?: string;
  responsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function ConditionalAdSense({ 
  slot = "6611037549", 
  format = "auto", 
  responsive = true, 
  className = "",
  style = {}
}: ConditionalAdSenseProps) {
  const { isAuthenticated } = useAuth();
  const [isLoaded, setIsLoaded] = React.useState(false);

  // Show ads only to non-authenticated users (simplified logic)
  const shouldShowAds = !isAuthenticated;

  if (!shouldShowAds) {
    return null;
  }

  // Remove fixed heights to avoid reserving space when ads don't load
  const containerStyle = {
    display: 'block',
    ...style
  };

  React.useEffect(() => {
    if (shouldShowAds && !isLoaded) {
      const timer = setTimeout(() => {
        try {
          console.log('Initializing AdSense ad for slot:', slot);
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          setIsLoaded(true);
        } catch (err) {
          console.log('AdSense error:', err);
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [shouldShowAds, isLoaded, slot]);

  return (
    <div className={className} style={containerStyle}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', width: '100%' }}
        data-ad-client="ca-pub-6416425673924210"
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive.toString()}
      />
    </div>
  );
}

// Auto Ad component for general placement
export function AutoAdSense({ className = "", style = {} }: { className?: string; style?: React.CSSProperties }) {
  const { isAuthenticated } = useAuth();
  const [isLoaded, setIsLoaded] = React.useState(false);

  // Show ads to non-authenticated users (simplified logic to avoid subscription API calls)
  const shouldShowAds = !isAuthenticated;

  React.useEffect(() => {
    if (shouldShowAds && !isLoaded) {
      const timer = setTimeout(() => {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          setIsLoaded(true);
        } catch (err) {
          console.log('AdSense error:', err);
        }
      }, 150);

      return () => clearTimeout(timer);
    }
  }, [shouldShowAds, isLoaded]);

  if (!shouldShowAds) {
    return null;
  }

  // Remove fixed heights to avoid reserving space when ads don't load
  const containerStyle = {
    display: 'block',
    ...style
  };

  return (
    <div className={className} style={containerStyle}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', width: '100%' }}
        data-ad-client="ca-pub-6416425673924210"
        data-ad-slot="6611037549"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}