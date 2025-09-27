import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MessageCircle } from "lucide-react";
import type { City } from "@shared/schema";
import UnifiedAIInterface from "./unified-ai-interface";

export default function FloatingAILauncher() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  
  // Get cities for context
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });
  
  // Use first city as default selected city for unified interface
  const selectedCity = cities[0];

  // Don't show on certain pages - completely disable on AI-related pages
  const hideOnPages = ['/ai-travel-agent', '/book'];
  const shouldHide = hideOnPages.some(page => location.includes(page));
  if (shouldHide) {
    return null;
  }

  // Mobile breakpoint check
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 shadow-2xl border-0 p-0"
          data-testid="button-open-ai-launcher"
        >
          <div className="relative">
            <Avatar className="w-10 h-10">
              <AvatarFallback className="bg-transparent text-white text-lg">
                🧭
              </AvatarFallback>
            </Avatar>
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
          </div>
        </Button>
      )}

      {/* Unified AI Interface */}
      {isOpen && (
        <div className={isMobile ? "fixed inset-0 z-50 p-4" : "fixed bottom-24 right-6 z-50"}>
          <UnifiedAIInterface
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            onToggle={() => setIsOpen(!isOpen)}
            selectedCity={selectedCity}
          />
        </div>
      )}
    </>
  );
}