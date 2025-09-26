import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

type AdSize = 'banner' | 'card' | 'native' | 'leaderboard' | 'skyscraper';
type AdPosition = 'content' | 'sidebar' | 'footer' | 'inline' | 'hero';

interface AdPlacementProps {
  /** Ad slot ID from Google AdSense */
  slot?: string;
  /** Responsive ad size optimized for mobile */
  size?: AdSize;
  /** Position context for styling */
  position?: AdPosition;
  /** Custom CSS classes */
  className?: string;
  /** Override styles */
  style?: React.CSSProperties;
  /** Show skeleton while loading */
  showSkeleton?: boolean;
  /** Delay before showing ad (ms) */
  loadDelay?: number;
}

// Responsive size configurations optimized for mobile-first
const adSizeConfigs = {
  banner: {
    mobile: { width: '100%', height: '90px', format: 'horizontal' },
    tablet: { width: '100%', height: '90px', format: 'horizontal' },
    desktop: { width: '728px', height: '90px', format: 'horizontal' }
  },
  card: {
    mobile: { width: '100%', height: '280px', format: 'rectangle' },
    tablet: { width: '336px', height: '280px', format: 'rectangle' },
    desktop: { width: '336px', height: '280px', format: 'rectangle' }
  },
  native: {
    mobile: { width: '100%', height: '320px', format: 'fluid' },
    tablet: { width: '100%', height: '320px', format: 'fluid' },
    desktop: { width: '100%', height: '320px', format: 'fluid' }
  },
  leaderboard: {
    mobile: { width: '100%', height: '60px', format: 'horizontal' },
    tablet: { width: '728px', height: '90px', format: 'horizontal' },
    desktop: { width: '728px', height: '90px', format: 'horizontal' }
  },
  skyscraper: {
    mobile: { width: '100%', height: '250px', format: 'rectangle' },
    tablet: { width: '160px', height: '600px', format: 'vertical' },
    desktop: { width: '160px', height: '600px', format: 'vertical' }
  }
};

// Native card styling for seamless integration
const positionStyles = {
  content: "bg-gradient-to-br from-slate-50 to-slate-100 dark:from-netflix-gray/30 dark:to-netflix-black/50 border border-slate-200 dark:border-gray-700/50 rounded-xl shadow-sm hover:shadow-md transition-shadow duration-300",
  sidebar: "bg-gradient-to-b from-white to-slate-50 dark:from-netflix-gray/20 dark:to-netflix-black/30 border border-slate-200 dark:border-gray-700/50 rounded-lg shadow-sm",
  footer: "bg-gradient-to-r from-slate-100 to-slate-50 dark:from-netflix-black/40 dark:to-netflix-gray/40 border border-slate-200 dark:border-gray-700/30 rounded-lg",
  inline: "bg-white/60 dark:bg-netflix-black/20 border border-slate-200/60 dark:border-gray-700/30 rounded-lg backdrop-blur-sm",
  hero: "bg-gradient-to-br from-white/10 to-slate-100/10 dark:from-netflix-gray/10 dark:to-netflix-black/20 border border-white/20 dark:border-gray-700/20 rounded-xl backdrop-blur-md"
};

export function AdPlacement({ 
  slot = "6611037549", 
  size = "card", 
  position = "content",
  className = "",
  style = {},
  showSkeleton = true,
  loadDelay = 200
}: AdPlacementProps) {
  const { isAuthenticated } = useAuth();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const adRef = useRef<HTMLDivElement>(null);

  // Show ads only to non-authenticated users for monetization
  const shouldShowAds = !isAuthenticated;

  // Get responsive configuration
  const getResponsiveConfig = () => {
    if (typeof window === 'undefined') return adSizeConfigs[size].mobile;
    
    const width = window.innerWidth;
    if (width >= 1024) return adSizeConfigs[size].desktop;
    if (width >= 768) return adSizeConfigs[size].tablet;
    return adSizeConfigs[size].mobile;
  };

  const config = getResponsiveConfig();

  useEffect(() => {
    if (!shouldShowAds) {
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      try {
        // Always initialize adsbygoogle array and push to trigger ad loading
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        setIsLoaded(true);
        
        // Hide skeleton after ad loads with small delay for smooth transition
        setTimeout(() => setIsLoading(false), 300);
      } catch (error) {
        console.error('AdSense loading error:', error);
        setHasError(true);
        setIsLoading(false);
      }
    }, loadDelay);

    return () => clearTimeout(timer);
  }, [shouldShowAds, loadDelay]);

  // Don't render anything for authenticated users
  if (!shouldShowAds) {
    return null;
  }

  // Error state - show subtle placeholder
  if (hasError) {
    return (
      <div className={cn(
        "flex items-center justify-center text-gray-400 text-fluid-xs opacity-50",
        positionStyles[position],
        "p-4",
        className
      )} style={{ ...style, height: config.height }}>
        <span>Advertisement</span>
      </div>
    );
  }

  const containerStyle = {
    width: config.width,
    height: config.height,
    ...style
  };

  return (
    <div 
      className={cn(
        "relative overflow-hidden transition-all duration-300",
        positionStyles[position],
        "p-3 sm:p-4", // Mobile-optimized padding
        className
      )} 
      style={containerStyle}
      data-testid={`ad-placement-${size}-${position}`}
    >
      {/* Loading skeleton */}
      {showSkeleton && isLoading && (
        <div className="absolute inset-3 sm:inset-4 space-y-2">
          <div className="flex items-center gap-2 mb-3">
            <Skeleton className="h-3 w-3 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
          
          {size === 'native' ? (
            // Native ad skeleton
            <>
              <Skeleton className="h-32 w-full rounded-lg mb-3" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-4 w-1/2 mb-3" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-20 rounded-md" />
                <Skeleton className="h-8 w-24 rounded-md" />
              </div>
            </>
          ) : size === 'card' ? (
            // Card ad skeleton
            <>
              <Skeleton className="h-40 w-full rounded-lg mb-3" />
              <Skeleton className="h-4 w-2/3 mb-2" />
              <Skeleton className="h-3 w-1/2" />
            </>
          ) : (
            // Banner/leaderboard skeleton
            <>
              <Skeleton className="h-8 w-3/4 mb-2" />
              <Skeleton className="h-6 w-1/2" />
            </>
          )}
          
          {/* Subtle advertisement label */}
          <div className="absolute top-1 right-1">
            <span className="text-xs text-gray-400 bg-white/50 dark:bg-black/20 px-2 py-1 rounded-full">
              Ad
            </span>
          </div>
        </div>
      )}

      {/* Actual AdSense ad */}
      <div 
        ref={adRef}
        className={cn(
          "w-full h-full",
          isLoading && showSkeleton ? "opacity-0" : "opacity-100",
          "transition-opacity duration-300"
        )}
      >
        <ins
          className="adsbygoogle"
          style={{ 
            display: 'block', 
            width: '100%', 
            height: '100%'
          }}
          data-ad-client="ca-pub-6416425673924210"
          data-ad-slot={slot}
          data-ad-format={config.format}
          data-full-width-responsive="true"
        />
      </div>

      {/* Advertisement label for compliance */}
      {!isLoading && (
        <div className="absolute top-1 right-1 z-10">
          <span className="text-xs text-gray-400 bg-white/80 dark:bg-black/60 px-2 py-1 rounded-full backdrop-blur-sm">
            Ad
          </span>
        </div>
      )}
    </div>
  );
}

// Convenience components for common use cases
export function InlineAd({ className, ...props }: Omit<AdPlacementProps, 'position'>) {
  return (
    <AdPlacement 
      {...props} 
      position="inline" 
      size="native"
      className={cn("my-6", className)}
    />
  );
}

export function SidebarAd({ className, ...props }: Omit<AdPlacementProps, 'position'>) {
  return (
    <AdPlacement 
      {...props} 
      position="sidebar" 
      size="card"
      className={cn("sticky top-4", className)}
    />
  );
}

export function BannerAd({ className, ...props }: Omit<AdPlacementProps, 'position' | 'size'>) {
  return (
    <AdPlacement 
      {...props} 
      position="content" 
      size="banner"
      className={cn("w-full", className)}
    />
  );
}

export function NativeContentAd({ className, ...props }: Omit<AdPlacementProps, 'position' | 'size'>) {
  return (
    <AdPlacement 
      {...props} 
      position="content" 
      size="native"
      className={cn("w-full", className)}
    />
  );
}