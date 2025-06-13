import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/Landing";
import Home from "@/pages/Home";
import Profile from "@/pages/Profile";
import TravelPlanner from "@/pages/TravelPlanner";
import Destinations from "@/pages/Destinations";
import NotFound from "@/pages/NotFound";
import AIAgent from "@/pages/AIAgent";
import Navigation from "@/components/Navigation";
import LoadingSpinner from "@/components/LoadingSpinner";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {isAuthenticated && <Navigation />}
      
      <Switch>
        {!isAuthenticated ? (
          <Route path="/" component={Landing} />
        ) : (
          <>
            <Route path="/" component={Home} />
            <Route path="/profile" component={Profile} />
            <Route path="/planner" component={TravelPlanner} />
            <Route path="/destinations" component={Destinations} />
            <Route path="/ai-agent" component={AIAgent} />
          </>
        )}
        <Route component={NotFound} />
      </Switch>
      
      <Toaster />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}