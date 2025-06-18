import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Check, 
  X, 
  Star, 
  Zap, 
  Crown,
  Bot,
  MapPin,
  Calendar,
  Share2,
  Download,
  Mail,
  Globe,
  Mic,
  Plane
} from "lucide-react";
import { Link } from "wouter";
import PurviceLogo from "@/components/purvice-logo";
import { useToast } from "@/hooks/use-toast";
import { StripeCheckout } from "@/components/stripe-checkout";

const plans = [
  {
    name: "Explorer",
    price: "Free",
    priceId: null,
    description: "Perfect for casual travelers",
    features: [
      { name: "Browse 80+ destinations", included: true, icon: <MapPin className="h-4 w-4" /> },
      { name: "Basic city information", included: true, icon: <Globe className="h-4 w-4" /> },
      { name: "5 AI chat messages/day", included: true, icon: <Bot className="h-4 w-4" /> },
      { name: "View restaurant recommendations", included: true, icon: <Star className="h-4 w-4" /> },
      { name: "Basic trip planning", included: true, icon: <Calendar className="h-4 w-4" /> },
      { name: "Voice AI assistance", included: false, icon: <Mic className="h-4 w-4" /> },
      { name: "PDF export", included: false, icon: <Download className="h-4 w-4" /> },
      { name: "Email itineraries", included: false, icon: <Mail className="h-4 w-4" /> },
      { name: "Advanced AI planning", included: false, icon: <Zap className="h-4 w-4" /> },
      { name: "Import bookings", included: false, icon: <Plane className="h-4 w-4" /> },
      { name: "Share itineraries", included: false, icon: <Share2 className="h-4 w-4" /> }
    ],
    buttonText: "Get Started",
    buttonClass: "bg-gray-600 hover:bg-gray-700",
    popular: false
  },
  {
    name: "Traveler",
    price: "$9.99",
    period: "/month",
    priceId: "price_1QUxrI3gFmC7vFx7Y7F8nQhE", // Monthly Traveler plan
    description: "For frequent travelers who need more",
    features: [
      { name: "Everything in Explorer", included: true, icon: <Check className="h-4 w-4" /> },
      { name: "50 AI chat messages/day", included: true, icon: <Bot className="h-4 w-4" /> },
      { name: "Voice AI assistance", included: true, icon: <Mic className="h-4 w-4" /> },
      { name: "PDF export", included: true, icon: <Download className="h-4 w-4" /> },
      { name: "Email itineraries", included: true, icon: <Mail className="h-4 w-4" /> },
      { name: "Share itineraries", included: true, icon: <Share2 className="h-4 w-4" /> },
      { name: "Import up to 10 bookings", included: true, icon: <Plane className="h-4 w-4" /> },
      { name: "Advanced AI planning", included: false, icon: <Zap className="h-4 w-4" /> },
      { name: "Unlimited bookings", included: false, icon: <Calendar className="h-4 w-4" /> },
      { name: "Custom trip templates", included: false, icon: <Crown className="h-4 w-4" /> }
    ],
    buttonText: "Upgrade to Traveler",
    buttonClass: "bg-blue-600 hover:bg-blue-700",
    popular: true
  },
  {
    name: "Explorer Pro",
    price: "$19.99",
    period: "/month",
    priceId: "price_1QUxrM3gFmC7vFx7KJH4jQ8N", // Monthly Pro plan
    description: "Ultimate travel planning experience",
    features: [
      { name: "Everything in Traveler", included: true, icon: <Check className="h-4 w-4" /> },
      { name: "Unlimited AI conversations", included: true, icon: <Bot className="h-4 w-4" /> },
      { name: "Advanced AI planning", included: true, icon: <Zap className="h-4 w-4" /> },
      { name: "Unlimited booking imports", included: true, icon: <Plane className="h-4 w-4" /> },
      { name: "Custom trip templates", included: true, icon: <Crown className="h-4 w-4" /> },
      { name: "Priority customer support", included: true, icon: <Star className="h-4 w-4" /> },
      { name: "Early access to features", included: true, icon: <Zap className="h-4 w-4" /> },
      { name: "Advanced analytics", included: true, icon: <Globe className="h-4 w-4" /> }
    ],
    buttonText: "Go Pro",
    buttonClass: "bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700",
    popular: false
  }
];

const faqs = [
  {
    question: "Can I change plans anytime?",
    answer: "Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately, and billing is prorated."
  },
  {
    question: "Is there a free trial for paid plans?",
    answer: "Yes! All paid plans come with a 7-day free trial. Cancel anytime during the trial with no charges."
  },
  {
    question: "What payment methods do you accept?",
    answer: "We accept all major credit cards, PayPal, and Apple Pay. All transactions are secured with 256-bit SSL encryption."
  },
  {
    question: "How does the AI message limit work?",
    answer: "The limit resets daily at midnight UTC. Unused messages don't roll over. Pro users get unlimited messages."
  },
  {
    question: "Can I use Purvice offline?",
    answer: "The app works as a PWA with limited offline functionality. Real-time features require internet connection."
  }
];

export default function PricingPage() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const handlePlanSelection = (planName: string) => {
    if (!isAuthenticated) {
      toast({
        title: "Sign In Required",
        description: "Please sign in to select a plan.",
        variant: "destructive"
      });
      return;
    }

    if (planName === "Explorer") {
      toast({
        title: "You're All Set!",
        description: "You're already on the free Explorer plan. Start exploring destinations!"
      });
      return;
    }

    // In a real implementation, this would integrate with Stripe or similar
    toast({
      title: "Coming Soon",
      description: `${planName} plan integration is being finalized. You'll be notified when it's ready!`
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-red-900/30 to-orange-900/30 border-b border-red-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <div className="flex items-center justify-center mb-6">
              <PurviceLogo className="h-12 w-12 mr-4" />
              <h1 className="text-4xl lg:text-6xl font-bold text-white">
                Choose Your Journey
              </h1>
            </div>
            <p className="text-xl text-slate-300 max-w-3xl mx-auto mb-8">
              From casual exploration to professional travel planning, we have a plan that fits your adventure style.
            </p>
            
            {/* Billing Toggle */}
            <div className="flex items-center justify-center space-x-4 mb-8">
              <span className={`text-sm ${billingCycle === 'monthly' ? 'text-white font-semibold' : 'text-slate-400'}`}>
                Monthly
              </span>
              <button
                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
                className="relative inline-flex h-6 w-11 items-center rounded-full bg-slate-700 transition-colors hover:bg-slate-600"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    billingCycle === 'yearly' ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className={`text-sm ${billingCycle === 'yearly' ? 'text-white font-semibold' : 'text-slate-400'}`}>
                Yearly
              </span>
              {billingCycle === 'yearly' && (
                <Badge className="bg-green-600 text-white">Save 20%</Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid lg:grid-cols-3 gap-8">
          {plans.map((plan, index) => (
            <Card 
              key={plan.name} 
              className={`relative bg-slate-900/50 border-slate-700 hover:border-slate-600 transition-all duration-300 ${
                plan.popular ? 'ring-2 ring-blue-500 scale-105' : ''
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-blue-600 text-white px-4 py-1">
                    <Star className="h-3 w-3 mr-1" />
                    Most Popular
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl font-bold text-white mb-2">
                  {plan.name}
                </CardTitle>
                <div className="mb-4">
                  <span className="text-4xl font-bold text-white">{plan.price}</span>
                  {plan.period && (
                    <>
                      <span className="text-slate-400">{plan.period}</span>
                      {billingCycle === 'yearly' && plan.period === '/month' && (
                        <div className="text-sm text-green-400 mt-1">
                          ${(parseFloat(plan.price.replace('$', '')) * 12 * 0.8).toFixed(2)}/year
                        </div>
                      )}
                    </>
                  )}
                </div>
                <p className="text-slate-400">{plan.description}</p>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-center">
                      <div className={`mr-3 ${feature.included ? 'text-green-400' : 'text-slate-500'}`}>
                        {feature.included ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                      </div>
                      <div className="flex items-center">
                        <span className="mr-2 text-slate-400">{feature.icon}</span>
                        <span className={feature.included ? 'text-white' : 'text-slate-500'}>
                          {feature.name}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                
                <div className="pt-6">
                  {plan.priceId ? (
                    <StripeCheckout
                      planName={plan.name}
                      priceId={plan.priceId}
                      billingCycle={billingCycle}
                      className={`w-full ${plan.buttonClass} text-white`}
                    >
                      {plan.buttonText}
                    </StripeCheckout>
                  ) : (
                    <Button 
                      onClick={() => handlePlanSelection(plan.name)}
                      className={`w-full ${plan.buttonClass} text-white`}
                    >
                      {plan.buttonText}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Feature Comparison */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-white text-center mb-12">
            Why Choose Purvice?
          </h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="bg-slate-900/50 border-slate-700 text-center p-6">
              <Bot className="h-12 w-12 text-blue-400 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">AI-Powered Intelligence</h3>
              <p className="text-slate-400">
                Advanced AI that learns your preferences and provides personalized recommendations.
              </p>
            </Card>
            
            <Card className="bg-slate-900/50 border-slate-700 text-center p-6">
              <Globe className="h-12 w-12 text-green-400 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Global Coverage</h3>
              <p className="text-slate-400">
                80+ destinations with real-time data, local insights, and authentic recommendations.
              </p>
            </Card>
            
            <Card className="bg-slate-900/50 border-slate-700 text-center p-6">
              <Zap className="h-12 w-12 text-yellow-400 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Seamless Integration</h3>
              <p className="text-slate-400">
                Import bookings, sync calendars, and export plans with one-click simplicity.
              </p>
            </Card>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-white text-center mb-12">
            Frequently Asked Questions
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {faqs.map((faq, index) => (
              <Card key={index} className="bg-slate-900/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-lg text-white">{faq.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-400">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* CTA Section */}
        <div className="mt-20 text-center">
          <Card className="bg-gradient-to-r from-red-900/50 to-orange-900/50 border-red-800/50 p-8">
            <CardContent>
              <h2 className="text-3xl font-bold text-white mb-4">
                Ready to Transform Your Travel Planning?
              </h2>
              <p className="text-xl text-slate-300 mb-8">
                Join thousands of travelers who've discovered smarter, more personalized trip planning.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/auth">
                  <Button className="bg-red-600 hover:bg-red-700 text-white px-8 py-3">
                    Start Free Trial
                  </Button>
                </Link>
                <Link href="/ai-travel-agent">
                  <Button variant="outline" className="border-slate-600 text-white hover:bg-slate-800 px-8 py-3">
                    Try AI Demo
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}