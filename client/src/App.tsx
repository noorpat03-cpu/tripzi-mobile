import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import AppHeader from "@/components/app-header";
import Home from "@/pages/home";
import Explore from "@/pages/explore";
import AITravelAgentPage from "@/pages/ai-travel-agent";
import MonetizationPage from "@/pages/monetization";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/explore" component={Explore} />
      <Route path="/ai-travel-agent" component={AITravelAgentPage} />
      <Route path="/monetization" component={MonetizationPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-netflix-black text-text-primary">
        <AppHeader />
        <Router />
      </div>
    </QueryClientProvider>
  );
}

export default App;
