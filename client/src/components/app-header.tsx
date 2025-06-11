import { Link, useLocation } from "wouter";
import { Plane, Menu, X } from "lucide-react";
import { useState } from "react";
import LanguageSelector from "./language-selector";

export default function AppHeader() {
  const [location] = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isActive = (path: string) => location === path;

  const navigationItems = [
    { href: "/", label: "Home" },
    { href: "/explore", label: "Explore" },
    { href: "/ai-travel-agent", label: "AI Agent" },
    { href: "/monetization", label: "Book Travel" }
  ];

  return (
    <header className="bg-black text-white sticky top-0 z-50 border-b border-gray-800">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-red-600 rounded-lg flex items-center justify-center">
              <Plane className="h-5 w-5 text-white transform rotate-45" />
            </div>
            <span className="text-xl font-bold">Purvice</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-1">
            {navigationItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <div className={`px-3 py-2 rounded text-sm ${
                  isActive(item.href) 
                    ? 'bg-red-600 text-white' 
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}>
                  {item.label}
                </div>
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center space-x-2">
            <LanguageSelector />
            
            {/* Mobile menu button */}
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 text-gray-400 hover:text-white rounded focus:outline-none"
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden bg-black border-t border-gray-700 pb-4">
            <div className="pt-4 space-y-2">
              {navigationItems.map((item) => (
                <Link 
                  key={item.href} 
                  href={item.href} 
                  onClick={() => setIsMenuOpen(false)}
                >
                  <div className={`block px-4 py-3 mx-4 rounded ${
                    isActive(item.href)
                      ? 'bg-red-600 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-gray-700'
                  }`}>
                    {item.label}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}