import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast-provider";
import { NavigationBanner } from "@/components/NavigationBanner";
import { useAuth } from "./hooks/useAuth";
import { useEffect } from "react";
import { handleRedirectResult } from "./lib/firebase";
import { useToast } from "@/hooks/use-toast";
import Home from "./pages/home";
import Explore from "./pages/explore";
import AITravelAgent from "./pages/ai-travel-agent";
import Itinerary from "./pages/itinerary";
import Monetization from "./pages/monetization";
import Profile from "./pages/profile";
import LogoPreview from "./pages/logo-preview";
import AuthPage from "./pages/auth";
import NotFound from "./pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    const handleFirebaseRedirect = async () => {
      try {
        const result = await handleRedirectResult();
        if (result?.user) {
          toast({
            title: "Success!",
            description: "Successfully signed in.",
          });
        }
      } catch (error: any) {
        console.error("Redirect authentication error:", error);
        if (error.message) {
          toast({
            title: "Authentication failed",
            description: error.message,
            variant: "destructive",
          });
        }
      }
    };

    handleFirebaseRedirect();
  }, [toast]);

  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/destinations" component={Explore} />
      <Route path="/ai-travel-agent" component={AITravelAgent} />
      <Route path="/ai-travel-guru" component={AITravelAgent} />
      <Route path="/itinerary" component={Itinerary} />
      <Route path="/memories" component={Profile} />
      <Route path="/monetization" component={Monetization} />
      <Route path="/logos" component={LogoPreview} />
      <Route path="/auth" component={AuthPage} />
      {isAuthenticated && <Route path="/profile" component={Profile} />}
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
          <NavigationBanner />
          <Router />
        </div>
      </ToastProvider>
    </QueryClientProvider>
  );
}