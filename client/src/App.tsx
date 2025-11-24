import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast-provider";
import { MobileNavigation } from "@/components/mobile-navigation";
import { MobileSafeAreaLayout } from "@/components/layout/mobile-safe-area-layout";
import FloatingAILauncher from "@/components/floating-ai-launcher";
import { CityProvider } from "@/contexts/city-context";
import { LocationSharingProvider } from "@/contexts/LocationSharingContext";
import { useAuth } from "./hooks/useAuth";
import { useEffect } from "react";
import { handleRedirectResult } from "./lib/firebase";
import { useToast } from "@/hooks/use-toast";
import TripziHome from "./pages/tripzi-home";
import Home from "./pages/home";
import AddTrip from "./pages/add-trip";
import Book from "./pages/book";
import AITravelAgent from "./pages/ai-travel-agent";
import Itinerary from "./pages/itinerary";
import TripDetail from "./pages/trip-detail";
import SharedItinerary from "./pages/shared-itinerary";
import SharedTrip from "./pages/shared-trip";
import SharedJourney from "./pages/shared-journey";
import Monetization from "./pages/monetization";
import Pricing from "./pages/pricing";
import MarketingDashboard from "./pages/marketing-basic";
import MarketingActivation from "./pages/marketing-activation";
import Profile from "./pages/profile";
import LocationPermissionsPage from "./pages/location-permissions";
import LocationMapPage from "./pages/location-map";
import LocationSharingPage from "./pages/location-sharing";
import LogoPreview from "./pages/logo-preview";
import AuthPage from "./pages/auth";
import Onboarding from "./pages/onboarding";
import TestEmail from "./pages/test-email";
import TestEmailReceive from "./pages/test-email-receive";
import TripItImport from "./pages/tripit-import";
import SystemStatus from "./pages/system-status";
import Expenses from "./pages/expenses";
import Privacy from "./pages/privacy";
import Terms from "./pages/terms";
import NotFound from "./pages/not-found";

function Router() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    handleRedirectResult();
  }, []);

  // Migrate anonymous data when user logs in
  useEffect(() => {
    const migrateData = async () => {
      if (isAuthenticated && user) {
        try {
          const idToken = await user.getIdToken();
          const response = await fetch('/api/user/migrate-anonymous', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${idToken}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (response.ok) {
            const data = await response.json();
            if (data.bookingsMigrated > 0 || data.tripsMigrated > 0 || data.journeysMigrated > 0) {
              console.log(`✅ Migrated ${data.bookingsMigrated} bookings, ${data.tripsMigrated} trips, and ${data.journeysMigrated} journeys`);
              // Refresh the page to show migrated data
              queryClient.invalidateQueries();
            }
          }
        } catch (error) {
          console.error('Migration error:', error);
        }
      }
    };
    
    migrateData();
  }, [isAuthenticated, user]);

  return (
    <Switch>
      <Route path="/" component={TripziHome} />
      <Route path="/purvice" component={Home} />
      <Route path="/destinations" component={AddTrip} />
      <Route path="/explore" component={AddTrip} />
      <Route path="/add-trip" component={AddTrip} />
      <Route path="/book" component={Book} />
      <Route path="/ai-travel-agent" component={AITravelAgent} />
      <Route path="/ai-travel-guru" component={AITravelAgent} />
      <Route path="/itinerary" component={Itinerary} />
      <Route path="/trips/:id" component={TripDetail} />
      <Route path="/trips" component={Itinerary} />
      <Route path="/share/journey/:shareCode" component={SharedJourney} />
      <Route path="/share/:id" component={SharedTrip} />
      <Route path="/shared-itinerary" component={SharedItinerary} />
      <Route path="/memories" component={Profile} />
      <Route path="/monetization" component={Monetization} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/marketing" component={MarketingDashboard} />
      <Route path="/marketing-activation" component={MarketingActivation} />
      <Route path="/logos" component={LogoPreview} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/profile" component={Profile} />
      <Route path="/location/permissions" component={LocationPermissionsPage} />
      <Route path="/location/map/:journeyId" component={LocationMapPage} />
      <Route path="/location/map/trip/:tripId" component={LocationMapPage} />
      <Route path="/location/map/session/:sessionId" component={LocationMapPage} />
      <Route path="/location-sharing" component={LocationSharingPage} />
      <Route path="/import" component={TripItImport} />
      <Route path="/expenses" component={Expenses} />
      <Route path="/status" component={SystemStatus} />
      <Route path="/system-status" component={SystemStatus} />
      <Route path="/test-email" component={TestEmail} />
      <Route path="/test-email-receive" component={TestEmailReceive} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  const [location] = useLocation();
  
  // Remove FloatingAILauncher completely - functionality now integrated into AI Guide page
  const hideFloatingAI = true;
  
  // Hide old mobile navigation on pages with new TripziHeader or trip detail pages
  const tripziHeaderPages = ["/", "/ai-travel-agent", "/ai-travel-guru", "/add-trip", "/explore", "/book", "/pricing", "/auth", "/itinerary", "/trips", "/profile", "/onboarding", "/location/permissions", "/location-sharing", "/expenses"];
  const noNavigationPages = ["/privacy", "/terms"]; // Standalone pages with no navigation
  const showMobileNav = !tripziHeaderPages.includes(location) && !noNavigationPages.includes(location) && !location.startsWith("/trips/") && !location.startsWith("/location/map/");
  
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <CityProvider>
          <LocationSharingProvider>
            <MobileSafeAreaLayout>
              {showMobileNav && <MobileNavigation />}
              <Router />
              {!hideFloatingAI && <FloatingAILauncher />}
            </MobileSafeAreaLayout>
          </LocationSharingProvider>
        </CityProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}