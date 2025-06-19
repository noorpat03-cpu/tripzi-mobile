import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { User, LogOut, Bot, Share2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { signOutUser } from "@/lib/firebase";
import PurviceLogo from "@/components/purvice-logo";

export function NavigationBanner() {
  const [location] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();

  // Check if current user is admin
  const adminEmails = [
    'purvicetravel@gmail.com',
    'noorpat01@gmail.com',
    'demo@purvice.travel',
    'admin@purvice.com'
  ];
  const isAdmin = user?.email && adminEmails.includes(user.email);

  const navItems = [
    { path: "/", label: "Home" },
    { path: "/destinations", label: "Destinations" },
    { path: "/book", label: "Book" },
    { path: "/ai-travel-agent", label: "AI Assistant" },
    { path: "/itinerary", label: "Trips" },
    { path: "/pricing", label: "Pricing" },
    ...(isAdmin ? [{ path: "/marketing", label: "Marketing" }] : []),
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

  // Extract first name from displayName or email
  const getFirstName = () => {
    if (user?.displayName) {
      return user.displayName.split(' ')[0];
    }
    if (user?.email) {
      return user.email.split('@')[0];
    }
    return 'Traveler';
  };

  const userInitials = user?.displayName 
    ? user.displayName.split(' ').map(n => n[0]).join('').toUpperCase()
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

  return (
    <div className="bg-slate-800 text-white sticky top-0 z-50 border-b border-slate-700">
      <div className="container mx-auto px-2 sm:px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo/Brand - Enhanced mobile spacing */}
          <Link href="/" className="flex items-center space-x-2 flex-shrink-0 mr-4">
            <PurviceLogo variant={5} size="sm" />
            <span className="font-semibold text-base sm:text-lg text-white">Purvice</span>
          </Link>

          {/* Navigation Links - Optimized mobile layout */}
          <nav className="flex items-center space-x-2 sm:space-x-4 md:space-x-6 overflow-x-auto scrollbar-hide">
            {navItems.map((item) => {
              const isActive = location === item.path;
              
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`text-xs sm:text-sm font-medium transition-colors hover:text-white whitespace-nowrap px-2 py-1 rounded-md ${
                    isActive ? "text-white bg-slate-700/50" : "text-slate-300 hover:bg-slate-700/30"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            
            {/* User Menu or Sign In */}
            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 rounded-full p-0">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.photoURL || undefined} alt={user.displayName || 'User'} />
                      <AvatarFallback className="bg-blue-600 text-white text-xs">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5 text-sm font-medium">
                    {user.displayName || user.email}
                  </div>
                  <DropdownMenuItem asChild>
                    <Link href="/profile" className="flex items-center">
                      <User className="mr-2 h-4 w-4" />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleShare}>
                    <Share2 className="mr-2 h-4 w-4" />
                    Share Page
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent border-slate-600 text-white hover:bg-slate-700 hover:text-white text-xs sm:text-sm px-2 sm:px-3 flex-shrink-0 ml-2"
                onClick={() => window.location.href = '/auth'}
              >
                Sign In
              </Button>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}