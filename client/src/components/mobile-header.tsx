import { Link, useLocation } from "wouter";
import { Plane, Menu, X } from "lucide-react";
import { useState } from "react";
import LanguageSelector from "./language-selector";

export default function MobileHeader() {
  const [location] = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isActive = (path: string) => location === path;

  const navigationItems = [
    { href: "/", label: "Home" },
    { href: "/explore", label: "Explore" },
    { href: "/ai-travel-agent", label: "AI Agent" },
    { href: "/monetization", label: "Book Travel" }
  ];

  const toggleMenu = () => {
    console.log('Menu toggle clicked, current state:', isMenuOpen);
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <header className="bg-black text-white sticky top-0 z-50">
      <div className="flex items-center justify-between p-4">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-red-600 rounded-lg flex items-center justify-center">
            <Plane className="h-5 w-5 text-white transform rotate-45" />
          </div>
          <span className="text-xl font-bold">Purvice</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex space-x-4">
          {navigationItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <div className={`px-3 py-2 rounded ${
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
            onClick={toggleMenu}
            className="md:hidden p-2 hover:bg-gray-700 rounded"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <div className="md:hidden bg-gray-900 border-t border-gray-700">
          <nav className="p-4">
            {navigationItems.map((item) => (
              <Link 
                key={item.href} 
                href={item.href} 
                onClick={() => setIsMenuOpen(false)}
              >
                <div className={`block px-4 py-3 rounded mb-2 ${
                  isActive(item.href)
                    ? 'bg-red-600 text-white'
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}>
                  {item.label}
                </div>
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}