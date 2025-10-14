import { useState } from "react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { ComprehensiveBookingPlatform } from "@/components/comprehensive-booking-platform";
import { TripziLogo } from "@/components/tripzi-logo";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { MessageSquare, Menu } from "lucide-react";

export default function Book() {
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const { user } = useAuth();
  
  return (
    <div className="min-h-screen bg-white">
      {/* AI Support Assistant */}
      <SupportAIAgent 
        isOpen={showAIAssistant}
        onClose={() => setShowAIAssistant(false)}
      />

      {/* Simplified Header - Just logo and user info */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <TripziLogo size="md" />
            
            {/* Right side - User and AI Assistant */}
            <div className="flex items-center gap-3">
              {user && (
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white font-semibold">
                    {user.displayName?.charAt(0) || 'N'}
                  </div>
                  <span className="hidden md:block text-sm font-medium text-gray-700">
                    {user.displayName?.split(' ')[0] || 'Noor'} {user.displayName?.split(' ')[1] || 'Patel'}
                  </span>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAIAssistant(true)}
                className="text-gray-700"
                data-testid="button-ai-assistant"
              >
                <MessageSquare className="w-5 h-5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-gray-700"
                data-testid="button-menu"
              >
                <Menu className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Banner with integrated search */}
      <section className="relative bg-gradient-to-br from-gray-700 via-gray-600 to-gray-700 text-white">
        {/* Background image overlay */}
        <div 
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: 'url(https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1600&q=80)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        
        {/* Content */}
        <div className="relative z-10 container mx-auto px-4 py-12">
          <div className="text-center mb-8">
            <h1 className="text-4xl md:text-5xl font-bold mb-3">Made to Travel</h1>
            <p className="text-lg md:text-xl opacity-90">
              Search hundreds of sites to find the best deals
            </p>
          </div>

          {/* Search Platform */}
          <div className="max-w-4xl mx-auto">
            <ComprehensiveBookingPlatform />
          </div>
        </div>
      </section>
    </div>
  );
}
