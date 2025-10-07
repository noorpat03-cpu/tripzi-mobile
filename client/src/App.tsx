import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast-provider";
import { MobileNavigation } from "@/components/mobile-navigation";
import FloatingAILauncher from "@/components/floating-ai-launcher";
import { MobileDebugConsole } from "@/components/mobile-debug-console";
import { CityProvider } from "@/contexts/city-context";
import { useAuth } from "./hooks/useAuth";
import { useEffect } from "react";
import { handleRedirectResult } from "./lib/firebase";
import { useToast } from "@/hooks/use-toast";
import Home from "./pages/home";
import Explore from "./pages/explore";
import Book from "./pages/book";
import AITravelAgent from "./pages/ai-travel-agent";
import Itinerary from "./pages/itinerary";
import SharedItinerary from "./pages/shared-itinerary";
import Monetization from "./pages/monetization";
import Pricing from "./pages/pricing";
import MarketingDashboard from "./pages/marketing-basic";
import MarketingActivation from "./pages/marketing-activation";
import Profile from "./pages/profile";
import LogoPreview from "./pages/logo-preview";
import AuthPage from "./pages/auth";
import NotFound from "./pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    handleRedirectResult();
  }, []);

  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/destinations" component={Explore} />
      <Route path="/explore" component={Explore} />
      <Route path="/book" component={Book} />
      <Route path="/ai-travel-agent" component={AITravelAgent} />
      <Route path="/ai-travel-guru" component={AITravelAgent} />
      <Route path="/itinerary" component={Itinerary} />
      <Route path="/trips" component={Itinerary} />
      <Route path="/shared-itinerary" component={SharedItinerary} />
      <Route path="/memories" component={Profile} />
      <Route path="/monetization" component={Monetization} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/marketing" component={MarketingDashboard} />
      <Route path="/marketing-activation" component={MarketingActivation} />
      <Route path="/logos" component={LogoPreview} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/profile" component={Profile} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  const [location] = useLocation();
  
  // Remove FloatingAILauncher completely - functionality now integrated into AI Guide page
  const hideFloatingAI = true;
  
  return (
    <QueryClientProvider client={queryClient}>
      <CityProvider>
        <ToastProvider>
          <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
            {/* Test Banner - Should be visible on mobile */}
            <div className="fixed top-0 left-0 right-0 bg-red-500 text-white text-center py-2 z-[10000] font-bold">
              🔴 DEBUG MODE ACTIVE - v{Date.now()} 🔴
            </div>
            <MobileNavigation />
            <Router />
            {!hideFloatingAI && <FloatingAILauncher />}
            <MobileDebugConsole />
          </div>
        </ToastProvider>
      </CityProvider>
    </QueryClientProvider>
  );
}