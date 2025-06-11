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
    <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-netflix-black/95 backdrop-blur supports-[backdrop-filter]:bg-netflix-black/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative">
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
            {/* City Management */}
            <div className="hidden lg:block">
              <CityManagement />
            </div>

            {/* Language Selector */}
            <LanguageSelector />

            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden text-gray-400 hover:text-white z-50"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-800 bg-netflix-black absolute top-full left-0 right-0 z-50 shadow-lg">
            <nav className="flex flex-col space-y-2 px-4 py-4">
              <Link href="/" onClick={() => setIsMobileMenuOpen(false)}>
                <Button 
                  variant={isActive("/") ? "default" : "ghost"}
                  className={`w-full justify-start ${isActive("/") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}`}
                >
                  {t('home')}
                </Button>
              </Link>
              <Link href="/explore" onClick={() => setIsMobileMenuOpen(false)}>
                <Button 
                  variant={isActive("/explore") ? "default" : "ghost"}
                  className={`w-full justify-start ${isActive("/explore") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}`}
                >
                  {t('explore')}
                </Button>
              </Link>
              <Link href="/ai-travel-agent" onClick={() => setIsMobileMenuOpen(false)}>
                <Button 
                  variant={isActive("/ai-travel-agent") ? "default" : "ghost"}
                  className={`w-full justify-start ${isActive("/ai-travel-agent") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}`}
                >
                  {t('aiExpert')}
                </Button>
              </Link>
              <Link href="/monetization" onClick={() => setIsMobileMenuOpen(false)}>
                <Button 
                  variant={isActive("/monetization") ? "default" : "ghost"}
                  className={`w-full justify-start ${isActive("/monetization") ? "bg-red-600 hover:bg-red-700" : "text-gray-300 hover:text-white"}`}
                >
                  Book Travel
                </Button>
              </Link>
              
              {/* Mobile City Management */}
              <div className="pt-2 border-t border-gray-700">
                <CityManagement />
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}