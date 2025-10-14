import { useState } from "react";
import { SupportAIAgent } from "@/components/support-ai-agent";
import { ComprehensiveBookingPlatform } from "@/components/comprehensive-booking-platform";
import { TripziHeader } from "@/components/tripzi-header";

export default function Book() {
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  
  return (
    <div className="min-h-screen bg-white">
      {/* AI Support Assistant */}
      <SupportAIAgent 
        isOpen={showAIAssistant}
        onClose={() => setShowAIAssistant(false)}
      />

      {/* Standard Tripzi Header */}
      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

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
