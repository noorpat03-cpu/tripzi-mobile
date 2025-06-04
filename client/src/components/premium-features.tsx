import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Crown, Star, Zap, MapPin, Check, X, Calendar, Users, DollarSign } from "lucide-react";

interface PremiumFeaturesProps {
  isVisible: boolean;
  onClose: () => void;
}

export default function PremiumFeatures({ isVisible, onClose }: PremiumFeaturesProps) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const plans = [
    {
      id: "free",
      name: "Free Explorer",
      price: "$0",
      period: "forever",
      description: "Perfect for casual travelers",
      features: [
        "Basic destination discovery",
        "Simple currency conversion",
        "Essential phrase translation",
        "Limited restaurant recommendations",
        "Basic itinerary planning"
      ],
      limitations: [
        "5 destinations per city",
        "3 restaurant recommendations",
        "Basic translation only",
        "No offline access",
        "Standard support"
      ]
    },
    {
      id: "premium",
      name: "Premium Traveler",
      price: "$9.99",
      period: "per month",
      description: "For serious travel enthusiasts",
      popular: true,
      features: [
        "Unlimited authentic destinations",
        "Advanced AI trip planning",
        "Real-time voice translation",
        "Premium restaurant recommendations",
        "Detailed Google Maps integration",
        "Offline content access",
        "Priority customer support",
        "Custom itinerary sharing",
        "Weather integration",
        "Local event recommendations"
      ]
    },
    {
      id: "ultimate",
      name: "Ultimate Explorer",
      price: "$19.99",
      period: "per month",
      description: "Complete travel companion experience",
      features: [
        "Everything in Premium",
        "Personalized AI concierge",
        "Live local guide connections",
        "Exclusive hidden gem recommendations",
        "Advanced budget tracking",
        "Multi-city trip planning",
        "Group travel coordination",
        "VIP restaurant reservations",
        "Cultural experience bookings",
        "24/7 travel assistance"
      ]
    }
  ];

  const freePremiumComparison = [
    {
      feature: "Destination Discovery",
      free: "5 per city",
      premium: "Unlimited authentic spots"
    },
    {
      feature: "Restaurant Recommendations",
      free: "3 basic suggestions",
      premium: "Curated local favorites"
    },
    {
      feature: "Translation Features",
      free: "Text only",
      premium: "Voice + cultural context"
    },
    {
      feature: "Trip Planning",
      free: "Basic itinerary",
      premium: "AI-powered optimization"
    },
    {
      feature: "Offline Access",
      free: "Not available",
      premium: "Full offline maps & guides"
    }
  ];

  return (
    <Dialog open={isVisible} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto bg-netflix-black border-gray-600">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-3xl font-bold text-white flex items-center">
              <Crown className="mr-3 h-8 w-8 text-yellow-500" />
              Unlock Premium Travel Experiences
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-gray-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-8">
          {/* Value Proposition */}
          <div className="text-center">
            <h3 className="text-xl text-gray-300 mb-4">
              Transform your travel experience with authentic local insights and AI-powered recommendations
            </h3>
            <div className="flex justify-center space-x-8 text-sm text-gray-400">
              <div className="flex items-center">
                <MapPin className="h-4 w-4 mr-2 text-yellow-500" />
                <span>50+ Global Cities</span>
              </div>
              <div className="flex items-center">
                <Star className="h-4 w-4 mr-2 text-yellow-500" />
                <span>Google Places Data</span>
              </div>
              <div className="flex items-center">
                <Zap className="h-4 w-4 mr-2 text-yellow-500" />
                <span>AI-Powered Planning</span>
              </div>
            </div>
          </div>

          {/* Pricing Plans */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <Card 
                key={plan.id} 
                className={`relative netflix-card border-gray-600 ${
                  plan.popular ? 'border-yellow-500 border-2' : ''
                } ${selectedPlan === plan.id ? 'ring-2 ring-red-600' : ''}`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <Badge className="bg-yellow-500 text-black px-4 py-1">
                      Most Popular
                    </Badge>
                  </div>
                )}
                
                <CardHeader className="text-center pb-4">
                  <CardTitle className="text-xl font-bold text-white">
                    {plan.name}
                  </CardTitle>
                  <div className="py-4">
                    <span className="text-4xl font-bold text-yellow-500">{plan.price}</span>
                    <span className="text-gray-400 ml-2">/{plan.period}</span>
                  </div>
                  <p className="text-gray-300 text-sm">{plan.description}</p>
                </CardHeader>
                
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {plan.features.map((feature, index) => (
                      <div key={index} className="flex items-center text-sm">
                        <Check className="h-4 w-4 text-green-500 mr-3 flex-shrink-0" />
                        <span className="text-gray-300">{feature}</span>
                      </div>
                    ))}
                    
                    {plan.limitations && plan.limitations.map((limitation, index) => (
                      <div key={index} className="flex items-center text-sm">
                        <X className="h-4 w-4 text-red-500 mr-3 flex-shrink-0" />
                        <span className="text-gray-400">{limitation}</span>
                      </div>
                    ))}
                  </div>
                  
                  <Button 
                    className={`w-full ${
                      plan.id === 'free' 
                        ? 'bg-gray-600 hover:bg-gray-700' 
                        : plan.popular 
                          ? 'bg-yellow-500 hover:bg-yellow-600 text-black font-semibold'
                          : 'bg-red-600 hover:bg-red-700'
                    }`}
                    onClick={() => setSelectedPlan(plan.id)}
                  >
                    {plan.id === 'free' ? 'Current Plan' : 'Upgrade Now'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Feature Comparison */}
          <div className="bg-card p-6 rounded-lg border border-gray-600">
            <h3 className="text-xl font-semibold text-white mb-4 text-center">
              Free vs Premium Features
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-600">
                    <th className="text-left py-3 text-gray-300">Feature</th>
                    <th className="text-center py-3 text-gray-300">Free</th>
                    <th className="text-center py-3 text-yellow-500">Premium</th>
                  </tr>
                </thead>
                <tbody>
                  {freePremiumComparison.map((item, index) => (
                    <tr key={index} className="border-b border-gray-700">
                      <td className="py-3 text-white font-medium">{item.feature}</td>
                      <td className="py-3 text-center text-gray-400">{item.free}</td>
                      <td className="py-3 text-center text-yellow-500">{item.premium}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Premium Benefits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-card p-4 rounded-lg border border-gray-600 text-center">
              <MapPin className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
              <h4 className="font-semibold text-white mb-1">Authentic Experiences</h4>
              <p className="text-xs text-gray-400">Real Google Places data with local insights</p>
            </div>
            <div className="bg-card p-4 rounded-lg border border-gray-600 text-center">
              <Zap className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
              <h4 className="font-semibold text-white mb-1">AI Trip Planning</h4>
              <p className="text-xs text-gray-400">Personalized itineraries based on preferences</p>
            </div>
            <div className="bg-card p-4 rounded-lg border border-gray-600 text-center">
              <Star className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
              <h4 className="font-semibold text-white mb-1">Premium Support</h4>
              <p className="text-xs text-gray-400">Priority assistance and travel guidance</p>
            </div>
          </div>

          {/* App Store Notice */}
          <div className="bg-netflix-gray p-4 rounded-lg border border-gray-600 text-center">
            <h4 className="text-yellow-500 font-semibold mb-2">Ready for App Store Deployment</h4>
            <p className="text-gray-300 text-sm">
              Purvice is optimized for iOS and Android with integrated payment processing, 
              authentic travel data, and premium features designed for mobile app monetization.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}