import { Link, useLocation } from "wouter";
import { Plane } from "lucide-react";

// Mobile navigation fix - v2
export default function AppHeader() {
  const [location] = useLocation();

  const isActive = (path: string) => location === path;

  return (
    <header className="bg-black text-white sticky top-0 z-50 border-b border-gray-800">
      {/* Main Header */}
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-red-600 rounded-lg flex items-center justify-center">
              <Plane className="h-5 w-5 text-white transform rotate-45" />
            </div>
            <span className="text-xl font-bold">Purvice</span>
          </Link>

          {/* Always visible navigation */}
          <nav className="flex space-x-1">
            <Link href="/">
              <div className={`px-2 py-1 rounded text-xs sm:text-sm ${
                isActive("/") 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}>
                Home
              </div>
            </Link>
            <Link href="/explore">
              <div className={`px-2 py-1 rounded text-xs sm:text-sm ${
                isActive("/explore") 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}>
                Explore
              </div>
            </Link>
            <Link href="/ai-travel-agent">
              <div className={`px-2 py-1 rounded text-xs sm:text-sm ${
                isActive("/ai-travel-agent") 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}>
                AI
              </div>
            </Link>
            <Link href="/itinerary">
              <div className={`px-2 py-1 rounded text-xs sm:text-sm ${
                isActive("/itinerary") 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}>
                Trips
              </div>
            </Link>
            <Link href="/monetization">
              <div className={`px-2 py-1 rounded text-xs sm:text-sm ${
                isActive("/monetization") 
                  ? 'bg-red-600 text-white' 
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}>
                Book
              </div>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}