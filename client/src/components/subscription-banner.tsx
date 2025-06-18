import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Crown, 
  Zap, 
  Star,
  ArrowRight,
  MessageSquare,
  X
} from "lucide-react";
import { Link } from "wouter";

export function SubscriptionBanner() {
  const { isAuthenticated } = useAuth();
  const { 
    subscription, 
    isFreePlan, 
    isPremiumPlan, 
    isProPlan,
    getMessagesRemaining,
    hasMessagesRemaining 
  } = useSubscription();
  const [isVisible, setIsVisible] = useState(true);

  if (!isAuthenticated || !isVisible || isProPlan()) {
    return null;
  }

  const messagesRemaining = getMessagesRemaining();
  const totalMessages = isFreePlan() ? 5 : 50;
  const usedMessages = totalMessages - messagesRemaining;
  const usagePercentage = (usedMessages / totalMessages) * 100;

  const getBannerConfig = () => {
    if (isFreePlan()) {
      return {
        title: "Explorer Plan",
        subtitle: "Limited AI conversations",
        icon: <Star className="h-4 w-4" />,
        color: "bg-slate-700",
        textColor: "text-slate-300",
        buttonColor: "bg-blue-600 hover:bg-blue-700",
        upgradeText: "Upgrade to Traveler",
        targetPlan: "traveler"
      };
    } else if (isPremiumPlan()) {
      return {
        title: "Traveler Plan",
        subtitle: "Enhanced features available",
        icon: <Zap className="h-4 w-4" />,
        color: "bg-blue-800",
        textColor: "text-blue-200",
        buttonColor: "bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700",
        upgradeText: "Upgrade to Pro",
        targetPlan: "pro"
      };
    }
  };

  const config = getBannerConfig();
  if (!config) return null;

  const shouldShowUsage = messagesRemaining !== -1; // Don't show for unlimited plans

  return (
    <Card className={`${config.color} border-slate-600 mb-4`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`${config.textColor}`}>
              {config.icon}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className={`font-semibold text-white text-sm`}>
                  {config.title}
                </h3>
                {shouldShowUsage && (
                  <Badge variant="outline" className="text-xs border-slate-500 text-slate-300">
                    <MessageSquare className="h-3 w-3 mr-1" />
                    {messagesRemaining} left today
                  </Badge>
                )}
              </div>
              <p className={`text-xs ${config.textColor}`}>
                {config.subtitle}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {shouldShowUsage && (
              <div className="flex items-center space-x-2">
                <div className="w-16">
                  <Progress 
                    value={usagePercentage} 
                    className="h-2 bg-slate-600"
                  />
                </div>
                <span className="text-xs text-slate-300 whitespace-nowrap">
                  {usedMessages}/{totalMessages}
                </span>
              </div>
            )}
            
            <Link href="/pricing">
              <Button 
                size="sm" 
                className={`${config.buttonColor} text-white text-xs px-3 py-1 h-auto`}
              >
                {config.upgradeText}
                <ArrowRight className="h-3 w-3 ml-1" />
              </Button>
            </Link>
            
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsVisible(false)}
              className="text-slate-400 hover:text-white h-auto p-1"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
        
        {!hasMessagesRemaining() && (
          <div className="mt-3 p-2 bg-red-900/30 border border-red-800/50 rounded">
            <p className="text-red-200 text-xs">
              You've reached your daily AI message limit. Upgrade for more conversations.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}