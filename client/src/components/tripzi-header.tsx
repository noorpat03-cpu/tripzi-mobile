import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TripziLogo } from "@/components/tripzi-logo";
import { Link } from "wouter";
import { MessageSquare, Menu, X, User, Crown } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLocationSharing } from "@/contexts/LocationSharingContext";

interface TripziHeaderProps {
  onAIAssistantClick?: () => void;
}

export const navLinks = [
  { href: "/", label: "Home", icon: "🏠", premium: false },
  { href: "/ai-travel-agent", label: "AI Planner", icon: "✨", premium: true },
  { href: "/book", label: "Book my Trip", icon: "🎫", premium: false },
  { href: "/add-trip", label: "Add Trip", icon: "➕", premium: false },
  { href: "/itinerary", label: "My Trips", icon: "✈️", premium: false },
  { href: "/expenses", label: "Expenses", icon: "💰", premium: true },
  { href: "/location-sharing", label: "Location Sharing", icon: "📍", premium: true },
  { href: "/pricing", label: "Pricing", icon: "💎", premium: false },
];

export function TripziHeader({ onAIAssistantClick }: TripziHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, isAuthenticated, signOut } = useAuth();
  const { isSharing } = useLocationSharing();

  const getUserInitials = (name: string | null) => {
    if (!name) return "U";
    const names = name.split(" ");
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name[0].toUpperCase();
  };

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100 ios-safe-header">
      <div className="container mx-auto px-6 py-5">
        <div className="flex items-center justify-between">
          <Link href="/" data-testid="link-home-logo">
            <TripziLogo size="lg" />
          </Link>
          
          <div className="flex items-center gap-2">
            {/* User Avatar & Name - Shows when logged in */}
            {isAuthenticated && user && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-50 to-cyan-50" data-testid="user-info">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={user.photoURL || undefined} alt={user.displayName || "User"} />
                  <AvatarFallback className="bg-gradient-to-br from-sky-400 to-blue-600 text-white text-xs">
                    {getUserInitials(user.displayName)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs font-medium text-gray-700 max-w-[80px] truncate" data-testid="user-name">
                  {user.displayName || user.email?.split('@')[0] || "User"}
                </span>
              </div>
            )}

            {/* Login/Signup Button - Shows when logged out */}
            {!isAuthenticated && (
              <Link href="/auth">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 text-xs font-medium px-3"
                  data-testid="button-login-signup"
                >
                  <User className="w-4 h-4 mr-1.5" />
                  Log in or sign up
                </Button>
              </Link>
            )}

            {/* AI Assistant Button - Icon only on mobile */}
            {onAIAssistantClick && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onAIAssistantClick}
                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-2"
                data-testid="button-ai-assistant"
              >
                <MessageSquare className="w-5 h-5 text-blue-600" />
              </Button>
            )}
            
            {/* Menu Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-gray-700 hover:text-blue-600 hover:bg-blue-50 px-2"
              data-testid="button-menu"
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Dropdown Menu */}
        {isMenuOpen && (
          <nav className="mt-4 pb-4 border-t border-blue-100 pt-4 animate-in slide-in-from-top-2">
            <div className="space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMenuOpen(false)}
                >
                  <div className="px-4 py-3 rounded-xl text-gray-800 hover:bg-gradient-to-r hover:from-blue-50 hover:to-cyan-50 hover:text-blue-600 transition-all cursor-pointer flex items-center gap-3 group">
                    <span className="text-xl group-hover:scale-110 transition-transform">{link.icon}</span>
                    <span className="font-medium">{link.label}</span>
                    {link.premium && (
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-[10px] px-1.5 py-0.5" title="Free during beta testing. Premium features unlock at app store launch.">
                        <Crown className="w-2.5 h-2.5 mr-0.5" /> Premium
                      </Badge>
                    )}
                    {link.href === "/location-sharing" && isSharing && (
                      <span className="relative flex h-2.5 w-2.5 ml-auto">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                      </span>
                    )}
                  </div>
                </Link>
              ))}
              
              {/* Auth Options */}
              {isAuthenticated ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <div className="px-4 py-3 rounded-xl text-gray-800 hover:bg-gradient-to-r hover:from-blue-50 hover:to-cyan-50 hover:text-blue-600 transition-all cursor-pointer flex items-center gap-3 group" data-testid="link-profile">
                      <span className="text-xl group-hover:scale-110 transition-transform">👤</span>
                      <span className="font-medium">My Profile</span>
                    </div>
                  </Link>
                  <div
                    onClick={() => {
                      setIsMenuOpen(false);
                      signOut();
                    }}
                    className="px-4 py-3 rounded-xl text-gray-800 hover:bg-gradient-to-r hover:from-red-50 hover:to-orange-50 hover:text-red-600 transition-all cursor-pointer flex items-center gap-3 group"
                    data-testid="button-sign-out"
                  >
                    <span className="text-xl group-hover:scale-110 transition-transform">🚪</span>
                    <span className="font-medium">Sign Out</span>
                  </div>
                </>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <div className="px-4 py-3 rounded-xl text-gray-800 hover:bg-gradient-to-r hover:from-blue-50 hover:to-cyan-50 hover:text-blue-600 transition-all cursor-pointer flex items-center gap-3 group">
                    <span className="text-xl group-hover:scale-110 transition-transform">🔐</span>
                    <span className="font-medium">Sign In</span>
                  </div>
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
