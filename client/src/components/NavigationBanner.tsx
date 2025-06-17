import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import PurviceLogo from "@/components/purvice-logo";

export function NavigationBanner() {
  const [location] = useLocation();

  const navItems = [
    { path: "/", label: "Home" },
    { path: "/destinations", label: "Destinations" },
    { path: "/ai-travel-agent", label: "AI Assistant" },
    { path: "/itinerary", label: "Trips" },
  ];

  return (
    <div className="bg-slate-800 text-white sticky top-0 z-50 border-b border-slate-700">
      <div className="container mx-auto px-2 sm:px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo/Brand */}
          <Link href="/" className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
            <PurviceLogo variant={5} size="sm" />
            <span className="font-semibold text-base sm:text-lg text-white">Purvice</span>
          </Link>

          {/* Navigation Links - Responsive */}
          <nav className="flex items-center space-x-1 sm:space-x-3 md:space-x-6 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = location === item.path;
              
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`text-xs sm:text-sm font-medium transition-colors hover:text-white whitespace-nowrap px-1 sm:px-2 ${
                    isActive ? "text-white" : "text-slate-300"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            
            {/* Sign In Button */}
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent border-slate-600 text-white hover:bg-slate-700 hover:text-white text-xs sm:text-sm px-2 sm:px-3 flex-shrink-0 ml-2"
              onClick={() => window.location.href = '/auth'}
            >
              Sign In
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}