import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { NavigationBanner } from "@/components/NavigationBanner";
import { useAuth } from "./hooks/useAuth";
import Home from "./pages/home";
import Explore from "./pages/explore";
import AITravelAgent from "./pages/ai-travel-agent";
import Itinerary from "./pages/itinerary";
import Monetization from "./pages/monetization";
import Profile from "./pages/profile";
import NotFound from "./pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <>
      <NavigationBanner />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/destinations" component={Explore} />
        <Route path="/ai-travel-agent" component={AITravelAgent} />
        <Route path="/ai-travel-guru" component={AITravelAgent} />
        <Route path="/itinerary" component={Itinerary} />
        <Route path="/memories" component={Profile} />
        <Route path="/monetization" component={Monetization} />
        {isAuthenticated && <Route path="/profile" component={Profile} />}
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
        <Router />
        <Toaster />
      </div>
    </QueryClientProvider>
  );
}