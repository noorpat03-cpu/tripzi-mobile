import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { useAuth } from "./hooks/useAuth";
import Home from "./pages/home";
import Landing from "./pages/landing";
import Explore from "./pages/explore";
import AITravelAgent from "./pages/ai-travel-agent";
import Monetization from "./pages/monetization";
import Profile from "./pages/profile";
import NotFound from "./pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Home} />
          <Route path="/profile" component={Profile} />
        </>
      )}
      <Route path="/explore" component={Explore} />
      <Route path="/ai-travel-agent" component={AITravelAgent} />
      <Route path="/monetization" component={Monetization} />
      <Route component={NotFound} />
    </Switch>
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