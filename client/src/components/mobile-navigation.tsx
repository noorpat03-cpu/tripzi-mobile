import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Home, Map, Calendar, Bot, User, LogOut, Share2, DollarSign, BarChart3, Menu, MapPin } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { signOutUser } from "@/lib/firebase";
import { useLocationSharing } from "@/contexts/LocationSharingContext";
import { useState } from "react";

export function MobileNavigation() {
  const [location] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [isTopNavExpanded, setIsTopNavExpanded] = useState(false);
  const { isSharing, sharingContext } = useLocationSharing();

  // Check if current user is admin
  const adminEmails = [
    'purvicetravel@gmail.com',
    'noorpat01@gmail.com',
    'demo@purvice.travel',
    'admin@purvice.com',
    'admin@tripzi.app'
  ];
  const isAdmin = user?.email && adminEmails.includes(user.email);

  // Build location sharing path dynamically from context
  const locationSharingPath = isSharing && sharingContext.contextType
    ? sharingContext.contextType === 'trip'
      ? `/location/map/trip/${sharingContext.tripId}`
      : `/location/map/${sharingContext.journeyId}` // Journey route is /:journeyId, not /journey/:journeyId
    : null;

  // Main bottom navigation items (with permanent location sharing item)
  const bottomNavItems = [
    { path: "/", label: "Home", icon: Home },
    { path: "/add-trip", label: "Add Trip", icon: Map },
    { path: "/book", label: "Book", icon: Calendar },
    { path: "/itinerary", label: "Trips", icon: User },
    { path: "/location-sharing", label: "Location", icon: MapPin, showBadge: isSharing },
    { path: "/ai-travel-agent", label: "AI Guide", icon: Bot },
  ];

  // Secondary items for top nav or menu
  const secondaryNavItems = [
    { path: "/pricing", label: "Pricing", icon: DollarSign },
    ...(isAdmin ? [{ path: "/marketing", label: "Marketing", icon: BarChart3 }] : []),
  ];

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied!",
        description: "Page link copied to clipboard",
      });
    } catch (err) {
      toast({
        title: "Share failed",
        description: "Could not copy link to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      toast({
        title: "Signed out successfully",
        description: "You have been logged out",
      });
      window.location.href = '/';
    } catch (error) {
      toast({
        title: "Sign out failed",
        description: "Could not sign out. Please try again.",
        variant: "destructive",
      });
    }
  };

  const userInitials = user?.displayName 
    ? user.displayName.split(' ').map(n => n[0]).join('').toUpperCase()
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  return (
    <>
      {/* Top App Bar - Collapsible on mobile */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white sticky top-0 z-50 border-b border-slate-700/50 backdrop-blur-sm">
        <div className="container-mobile">
          <div className="flex items-center justify-between h-14">
            {/* Logo - Tripzi Rounded Square */}
            <Link href="/" className="flex items-center space-x-2 flex-shrink-0" data-testid="tripzi-nav-logo">
              <div className="w-8 h-8 bg-gradient-to-br from-sky-500 to-cyan-400 flex items-center justify-center" style={{ borderRadius: '0.5rem' }}>
                <span className="text-white text-lg font-bold">T</span>
              </div>
              <span className="font-bold text-fluid-lg text-white hidden sm:block">Tripzi</span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-6">
              {bottomNavItems.map((item) => {
                const isActive = location === item.path;
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-300 ${
                      isActive 
                        ? "text-white bg-sky-500/20 border border-sky-500/30" 
                        : "text-gray-300 hover:text-white hover:bg-slate-700/50"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-fluid-sm font-medium">{item.label}</span>
                  </Link>
                );
              })}
              
              {secondaryNavItems.map((item) => {
                const isActive = location === item.path;
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-300 ${
                      isActive 
                        ? "text-white bg-sky-500/20 border border-sky-500/30" 
                        : "text-gray-300 hover:text-white hover:bg-slate-700/50"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-fluid-sm font-medium">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Mobile Menu Button & User Actions */}
            <div className="flex items-center gap-2">
              {/* Mobile Menu Toggle - Only visible on tablet/mobile */}
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden text-white hover:bg-slate-700/50"
                onClick={() => setIsTopNavExpanded(!isTopNavExpanded)}
                data-testid="mobile-menu-toggle"
              >
                <Menu className="h-5 w-5" />
              </Button>

              {/* User Menu or Sign In */}
              {isAuthenticated && user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 rounded-full p-0">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user.photoURL || undefined} alt={user.displayName || 'User'} />
                        <AvatarFallback className="bg-sky-500 text-white text-xs">
                          {userInitials}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-slate-800 border-slate-600">
                    <div className="px-2 py-1.5 text-fluid-sm font-medium text-white">
                      {user.displayName || user.email}
                    </div>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="flex items-center text-white hover:bg-sky-500/20">
                        <User className="mr-2 h-4 w-4" />
                        Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleShare} className="text-white hover:bg-sky-500/20">
                      <Share2 className="mr-2 h-4 w-4" />
                      Share Page
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleSignOut} className="text-white hover:bg-sky-500/20">
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-transparent border-sky-500 text-sky-500 hover:bg-sky-500 hover:text-white btn-mobile"
                  onClick={() => window.location.href = '/auth'}
                  data-testid="sign-in-button"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>

          {/* Mobile Expanded Menu */}
          {isTopNavExpanded && (
            <div className="lg:hidden border-t border-slate-700/50 py-4 space-y-2">
              {secondaryNavItems.map((item) => {
                const isActive = location === item.path;
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 ${
                      isActive 
                        ? "text-white bg-sky-500/20 border border-sky-500/30" 
                        : "text-gray-300 hover:text-white hover:bg-slate-700/50"
                    }`}
                    onClick={() => setIsTopNavExpanded(false)}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-fluid-base font-medium">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Tab Bar - Mobile Only */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-slate-900 to-slate-800 border-t border-slate-700/50 backdrop-blur-sm safe-bottom">
        <div className="container-mobile py-2">
          <nav className="flex items-center justify-around">
            {bottomNavItems.map((item) => {
              const isActive = location === item.path;
              const Icon = item.icon;
              const showBadge = 'showBadge' in item && item.showBadge;
              
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex flex-col items-center gap-1 py-2 px-3 rounded-xl transition-all duration-300 min-w-[60px] relative ${
                    isActive 
                      ? "text-sky-500 bg-sky-500/10" 
                      : "text-gray-400 hover:text-white"
                  }`}
                  data-testid={item.path === '/location-sharing' ? 'menu-location-sharing' : `bottom-nav-${item.path.slice(1) || 'home'}`}
                >
                  {showBadge && (
                    <div className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" data-testid="badge-sharing-active" />
                  )}
                  <Icon className={`h-5 w-5 ${isActive ? 'scale-110' : ''} transition-transform duration-300`} />
                  <span className="text-[11px] font-medium text-center leading-tight">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom spacing for mobile to prevent content overlap */}
      <div className="lg:hidden h-20"></div>
    </>
  );
}