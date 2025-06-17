import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/image_1750192416781.png";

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
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo/Brand */}
          <Link href="/" className="flex items-center space-x-2">
            <img src={logoImage} alt="Purvice" className="h-8 w-8 rounded-full" />
            <span className="font-semibold text-lg text-white">Purvice</span>
          </Link>

          {/* Navigation Links */}
          <nav className="flex items-center space-x-6">
            {navItems.map((item) => {
              const isActive = location === item.path;
              
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`text-sm font-medium transition-colors hover:text-white ${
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
              className="bg-transparent border-slate-600 text-white hover:bg-slate-700 hover:text-white"
              onClick={() => window.location.href = '/api/login'}
            >
              Sign In
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}