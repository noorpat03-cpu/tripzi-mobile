import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Home, MapPin, Calendar, Sparkles, MessageCircle, User } from "lucide-react";

export function NavigationBanner() {
  const [location] = useLocation();

  const navItems = [
    { path: "/", label: "Home", icon: Home },
    { path: "/destinations", label: "Destinations", icon: MapPin },
    { path: "/itinerary", label: "Trips", icon: Calendar },
    { path: "/ai-travel-agent", label: "AI Expert", icon: Sparkles },
    { path: "/ai-travel-guru", label: "AI Guru", icon: MessageCircle },
    { path: "/memories", label: "Memories", icon: User },
  ];

  return (
    <div className="bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo/Brand */}
          <Link href="/" className="flex items-center space-x-2">
            <MapPin className="h-6 w-6 text-primary" />
            <span className="font-bold text-lg">Purvice</span>
          </Link>

          {/* Navigation Links - Desktop */}
          <nav className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path;
              
              return (
                <Button
                  key={item.path}
                  variant={isActive ? "default" : "ghost"}
                  size="sm"
                  asChild
                  className="flex items-center space-x-2"
                >
                  <Link href={item.path}>
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                </Button>
              );
            })}
          </nav>

          {/* Mobile Navigation - Horizontal Scroll */}
          <nav className="md:hidden flex items-center space-x-1 overflow-x-auto scrollbar-hide">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path;
              
              return (
                <Button
                  key={item.path}
                  variant={isActive ? "default" : "ghost"}
                  size="sm"
                  asChild
                  className="flex items-center space-x-1 whitespace-nowrap"
                >
                  <Link href={item.path}>
                    <Icon className="h-4 w-4" />
                    <span className="text-xs">{item.label}</span>
                  </Link>
                </Button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}