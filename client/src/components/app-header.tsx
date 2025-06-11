import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Plane, Menu, X } from "lucide-react";
import { useState } from "react";
import LanguageSelector from "./language-selector";
import CityManagement from "./city-management";
import { useTranslation } from "@/hooks/use-translation";

export default function AppHeader() {
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { t } = useTranslation();

  const isActive = (path: string) => location === path;

  const PurviceLogo = () => (
    <Link href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
      <div className="relative">
        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-red-600 rounded-lg flex items-center justify-center shadow-lg">
          <Plane className="h-5 w-5 text-white transform rotate-45" />
        </div>
      </div>
      <span className="text-xl font-bold text-white tracking-tight">Purvice</span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-netflix-black">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <PurviceLogo />

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-1">
            <Link href="/">
              <Button 
                variant={isActive("/") ? "default" : "ghost"}
                size="sm"
                className={isActive("/") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}
              >
                {t('home')}
              </Button>
            </Link>
            <Link href="/explore">
              <Button 
                variant={isActive("/explore") ? "default" : "ghost"}
                size="sm"
                className={isActive("/explore") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}
              >
                {t('explore')}
              </Button>
            </Link>
            <Link href="/ai-travel-agent">
              <Button 
                variant={isActive("/ai-travel-agent") ? "default" : "ghost"}
                size="sm"
                className={isActive("/ai-travel-agent") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}
              >
                {t('aiExpert')}
              </Button>
            </Link>
            <Link href="/monetization">
              <Button 
                variant={isActive("/monetization") ? "default" : "ghost"}
                size="sm"
                className={isActive("/monetization") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}
              >
                Book Travel
              </Button>
            </Link>
          </nav>

          {/* Right side controls */}
          <div className="flex items-center space-x-2">
            {/* Language Selector */}
            <LanguageSelector />

            {/* Mobile menu button */}
            <button
              className="md:hidden p-2 text-gray-400 hover:text-white"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-netflix-black border-t border-gray-800">
            <div className="px-4 py-2 space-y-1">
              <Link href="/" className="block" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="px-3 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded">
                  Home
                </div>
              </Link>
              <Link href="/explore" className="block" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="px-3 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded">
                  Explore
                </div>
              </Link>
              <Link href="/ai-travel-agent" className="block" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="px-3 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded">
                  AI Agent
                </div>
              </Link>
              <Link href="/monetization" className="block" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="px-3 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded">
                  Book Travel
                </div>
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}