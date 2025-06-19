import { useSubscription } from "@/hooks/useSubscription";
import { useAuth } from "@/hooks/useAuth";

interface ConditionalAdSenseProps {
  slot?: string;
  format?: string;
  responsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function ConditionalAdSense({ 
  slot, 
  format = "auto", 
  responsive = true, 
  className = "",
  style = {}
}: ConditionalAdSenseProps) {
  const { isAuthenticated } = useAuth();
  const { isFreePlan } = useSubscription();

  // Show ads only to non-authenticated users or users on free plan
  const shouldShowAds = !isAuthenticated || isFreePlan();

  if (!shouldShowAds) {
    return null;
  }

  return (
    <div className={className} style={style}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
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
  const { isFreePlan } = useSubscription();

  // Show ads only to non-authenticated users or users on free plan
  const shouldShowAds = !isAuthenticated || isFreePlan();

  if (!shouldShowAds) {
    return null;
  }

  // Auto ads are handled by the script in HTML head, but we can add placeholder divs
  return (
    <div className={`adsense-placeholder ${className}`} style={style}>
      {/* Auto ads will be inserted here by Google */}
    </div>
  );
}