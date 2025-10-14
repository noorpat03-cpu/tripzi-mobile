import { useState } from "react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { ComprehensiveBookingPlatform } from "@/components/comprehensive-booking-platform";
import { TripziHeader } from "@/components/tripzi-header";
import { TripziLogo } from "@/components/tripzi-logo";
import { Link } from "wouter";

export default function Book() {
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  
  return (
    <div className="min-h-screen bg-white">
      {/* AI Support Assistant */}
      <SupportAIAgent 
        isOpen={showAIAssistant}
        onClose={() => setShowAIAssistant(false)}
      />

      {/* Header - Same as home page */}
      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

      {/* Hero Banner with integrated search - Matching screenshot design */}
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

      {/* Footer - Same as home page */}
      <footer className="border-t border-gray-100 bg-white">
        <div className="container mx-auto px-6 py-12">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Logo */}
              <div className="flex items-center gap-2">
                <TripziLogo size="sm" />
              </div>

              {/* Navigation Links */}
              <nav className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
                <Link 
                  href="/purvice"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-home"
                >
                  Home
                </Link>
                <Link 
                  href="/ai-travel-agent"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-ai-planner"
                >
                  AI Planner
                </Link>
                <Link 
                  href="/book"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-book"
                >
                  Book my Trip
                </Link>
                <Link 
                  href="/add-trip"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-add-trip"
                >
                  Add Trip
                </Link>
                <Link 
                  href="/itinerary"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-trips"
                >
                  My Trips
                </Link>
                <Link 
                  href="/pricing"
                  className="text-gray-600 hover:text-blue-600 transition-colors text-sm"
                  data-testid="link-footer-pricing"
                >
                  Pricing
                </Link>
              </nav>

              {/* Copyright */}
              <div className="text-gray-500 text-sm">
                © 2025 Tripzi
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
