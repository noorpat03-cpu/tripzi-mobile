import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Check, 
  Star, 
  Zap, 
  Crown,
  Bot,
  MapPin,
  Receipt,
  Sparkles,
  Plane,
  X,
  Users,
  Globe,
  Clock,
  Bell,
  Mail
} from "lucide-react";
import { Link } from "wouter";
import { TripziLogo } from "@/components/tripzi-logo";
import { useAuth } from "@/hooks/useAuth";
import { TripziHeader } from "@/components/tripzi-header";
import { SupportAIAgent } from "@/components/support-ai-agent";

interface Feature {
  name: string;
  icon: React.ReactNode;
  premium?: boolean;
}

interface Plan {
  name: string;
  price: string;
  originalPrice?: string;
  period?: string;
  description: string;
  features: Feature[];
  buttonText: string;
  buttonClass: string;
  popular: boolean;
  badge?: string;
}

const plans: Plan[] = [
  {
    name: "Free Forever",
    price: "FREE",
    description: "Essential travel planning features",
    features: [
      { name: "AI Trip Planning", icon: <Sparkles className="h-4 w-4" /> },
      { name: "Email Booking Parser", icon: <Mail className="h-4 w-4" /> },
      { name: "Unlimited Trips", icon: <Globe className="h-4 w-4" /> },
      { name: "Trip Sharing", icon: <Users className="h-4 w-4" /> },
      { name: "Offline Mode", icon: <Clock className="h-4 w-4" /> }
    ],
    buttonText: "Get Started Free",
    buttonClass: "bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700",
    popular: false
  },
  {
    name: "Beta Premium",
    price: "FREE",
    originalPrice: "$14.99",
    period: "/month after launch",
    description: "All premium features, free during beta testing",
    badge: "Free Beta Access",
    features: [
      { name: "Everything in Free Forever", icon: <Check className="h-4 w-4" /> },
      { name: "Rachel AI Companion", icon: <Bot className="h-4 w-4" />, premium: true },
      { name: "Voice Assistance", icon: <Crown className="h-4 w-4" />, premium: true },
      { name: "Real-Time Flight Tracking", icon: <Plane className="h-4 w-4" />, premium: true },
      { name: "Real-Time Location Sharing", icon: <MapPin className="h-4 w-4" />, premium: true },
      { name: "Expense Tracking & Reports", icon: <Receipt className="h-4 w-4" />, premium: true },
      { name: "AI Receipt Parsing", icon: <Sparkles className="h-4 w-4" />, premium: true },
      { name: "Nearby POI Discovery", icon: <Globe className="h-4 w-4" />, premium: true },
      { name: "Priority Support", icon: <Zap className="h-4 w-4" />, premium: true }
    ],
    buttonText: "Start Beta Access",
    buttonClass: "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600",
    popular: true
  }
];

const faqs = [
  {
    question: "Is Tripzi really free?",
    answer: "Yes! During beta testing, all features (including premium ones) are completely free. After our app store launch, some advanced features will require a Premium subscription, but core travel features will always remain free."
  },
  {
    question: "What happens after beta testing ends?",
    answer: "Beta users will get early access to Premium features at a discounted rate. We'll notify you well in advance before any pricing changes take effect."
  },
  {
    question: "How much will Premium cost after launch?",
    answer: "Premium will be $14.99/month or $149/year (save $30 with annual billing). However, beta users will receive exclusive early access pricing when we launch."
  },
  {
    question: "Which features will remain free forever?",
    answer: "AI trip planning, email booking parser, unlimited trips, trip sharing, and offline mode will always be free."
  },
  {
    question: "Which features become premium after launch?",
    answer: "Rachel AI voice companion, real-time flight tracking, real-time location sharing, expense tracking, AI receipt parsing, and nearby POI discovery will be part of our Premium tier."
  },
  {
    question: "Can I cancel my subscription anytime?",
    answer: "Yes! Both monthly and annual subscriptions can be canceled anytime with no penalties. Your premium features will remain active until the end of your billing period."
  }
];

export default function PricingPage() {
  const { isAuthenticated } = useAuth();
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  // Calculate pricing based on billing cycle
  const monthlyPrice = "14.99";
  const annualPrice = "149";
  const annualSavings = "30";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
      {/* AI Support Assistant */}
      <SupportAIAgent 
        isOpen={showAIAssistant}
        onClose={() => setShowAIAssistant(false)}
      />

      {/* Standard Tripzi Header */}
      <TripziHeader onAIAssistantClick={() => setShowAIAssistant(true)} />

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-cyan-500 border-b border-blue-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <Badge className="bg-white/20 backdrop-blur-sm text-white border-white/30 px-4 py-2 mb-6">
              <Sparkles className="w-4 h-4 mr-2 inline" />
              Free Beta Access - Limited Time
            </Badge>
            <h1 className="text-4xl lg:text-6xl font-bold text-white mb-6">
              Simple, Transparent Pricing
            </h1>
            <p className="text-xl text-white/95 max-w-3xl mx-auto mb-4">
              All features free during beta testing. Join now and lock in early access benefits when we launch our mobile apps.
            </p>
            <p className="text-lg text-white/80 max-w-2xl mx-auto mb-8">
              No credit card required • Cancel anytime • Premium features included
            </p>

            {/* Billing Cycle Toggle */}
            <div className="flex items-center justify-center gap-4 bg-white/10 backdrop-blur-md rounded-full px-6 py-3 inline-flex">
              <span 
                className={`text-sm font-semibold transition-colors ${billingCycle === 'monthly' ? 'text-white' : 'text-white/60'}`}
                id="billing-monthly-label"
              >
                Monthly
              </span>
              <button
                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'annual' : 'monthly')}
                role="switch"
                aria-checked={billingCycle === 'annual'}
                aria-labelledby="billing-monthly-label billing-annual-label"
                className="relative inline-flex h-7 w-14 items-center rounded-full bg-white/20 transition-colors hover:bg-white/30 focus:outline-none focus:ring-2 focus:ring-white/50"
              >
                <span className="sr-only">
                  Switch between monthly and annual billing
                </span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform ${
                    billingCycle === 'annual' ? 'translate-x-8' : 'translate-x-1'
                  }`}
                />
              </button>
              <span 
                className={`text-sm font-semibold transition-colors ${billingCycle === 'annual' ? 'text-white' : 'text-white/60'}`}
                id="billing-annual-label"
              >
                Annual
              </span>
              {billingCycle === 'annual' && (
                <Badge 
                  className="bg-green-500 text-white border-0 text-xs px-2 py-1 animate-in fade-in slide-in-from-left-2"
                  aria-live="polite"
                >
                  Save ${annualSavings}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <Card 
              key={plan.name} 
              className={`relative bg-white border-2 hover:shadow-2xl transition-all duration-300 ${
                plan.popular 
                  ? 'border-amber-400 ring-4 ring-amber-100 scale-105' 
                  : 'border-blue-100 hover:border-blue-300'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-6 py-2 text-sm font-bold shadow-lg">
                    <Crown className="h-4 w-4 mr-2" />
                    Most Popular - Free Beta Access
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center pb-6 pt-8">
                <CardTitle className="text-3xl font-bold text-gray-900 mb-3">
                  {plan.name}
                </CardTitle>
                <div className="mb-4">
                  <div className="flex items-center justify-center gap-3 mb-2">
                    <span className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                      {plan.price}
                    </span>
                    {plan.originalPrice && (
                      <div className="text-left">
                        <div className="text-sm text-gray-500 line-through">
                          ${billingCycle === 'monthly' ? monthlyPrice : annualPrice}
                        </div>
                        <div className="text-xs text-green-600 font-semibold">100% OFF</div>
                      </div>
                    )}
                  </div>
                  {plan.period && (
                    <p className="text-sm text-gray-600">
                      {billingCycle === 'monthly' 
                        ? '/month after launch' 
                        : `/year after launch (save $${annualSavings})`
                      }
                    </p>
                  )}
                </div>
                <p className="text-gray-600 text-lg">{plan.description}</p>
              </CardHeader>
              
              <CardContent className="space-y-6">
                <ul className="space-y-3">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start">
                      <div className="mr-3 mt-0.5">
                        <div className={`rounded-full p-1 ${
                          feature.premium 
                            ? 'bg-gradient-to-r from-amber-100 to-orange-100 text-amber-600' 
                            : 'bg-blue-100 text-blue-600'
                        }`}>
                          <Check className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-1">
                        <span className={feature.premium ? 'text-amber-600' : 'text-blue-600'}>
                          {feature.icon}
                        </span>
                        <span className="text-gray-900 font-medium">
                          {feature.name}
                        </span>
                        {feature.premium && (
                          <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-[10px] px-1.5 py-0">
                            <Crown className="w-2.5 h-2.5 mr-0.5" /> Premium
                          </Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                
                <div className="pt-4">
                  <Link href={isAuthenticated ? "/trips" : "/auth"}>
                    <Button 
                      className={`w-full ${plan.buttonClass} text-white text-lg py-6 font-semibold shadow-lg hover:shadow-xl transition-all`}
                      data-testid={`button-${plan.name.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {plan.buttonText}
                      <Sparkles className="ml-2 h-5 w-5" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Why Choose Tripzi */}
        <div className="mt-24">
          <div className="text-center mb-12">
            <Badge className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white border-0 px-4 py-2 mb-4">
              <Zap className="w-4 h-4 mr-2 inline" />
              Why Choose Tripzi
            </Badge>
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Your Complete Travel Companion
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Before, during, and after every journey—Tripzi has you covered
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="bg-white border-2 border-blue-100 hover:border-blue-300 hover:shadow-xl transition-all p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Bot className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">AI-Powered Intelligence</h3>
              <p className="text-gray-600">
                Rachel AI learns your preferences and provides personalized recommendations with voice assistance.
              </p>
            </Card>
            
            <Card className="bg-white border-2 border-blue-100 hover:border-blue-300 hover:shadow-xl transition-all p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <MapPin className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Real-Time Location Sharing</h3>
              <p className="text-gray-600">
                Share your live location with travel companions, discover nearby places, and coordinate meetups effortlessly.
              </p>
            </Card>
            
            <Card className="bg-white border-2 border-blue-100 hover:border-blue-300 hover:shadow-xl transition-all p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-purple-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Receipt className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Smart Expense Tracking</h3>
              <p className="text-gray-600">
                AI-powered receipt parsing automatically extracts expenses from bookings and uploaded receipts.
              </p>
            </Card>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-24">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-xl text-gray-600">
              Everything you need to know about Tripzi pricing
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {faqs.map((faq, index) => (
              <Card key={index} className="bg-white border-2 border-blue-100 hover:border-blue-300 hover:shadow-lg transition-all p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-start">
                  <span className="text-blue-600 mr-2">Q:</span>
                  {faq.question}
                </h3>
                <p className="text-gray-600 pl-6">
                  {faq.answer}
                </p>
              </Card>
            ))}
          </div>
        </div>

        {/* CTA Section */}
        <div className="mt-24 text-center">
          <Card className="bg-gradient-to-r from-blue-600 to-cyan-500 border-0 p-12 shadow-2xl">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-4xl font-bold text-white mb-4">
                Ready to Transform Your Travel Experience?
              </h2>
              <p className="text-xl text-white/95 mb-8">
                Join thousands of beta testers enjoying all premium features completely free. Lock in early access benefits before we launch our mobile apps!
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href={isAuthenticated ? "/trips" : "/auth"}>
                  <Button className="bg-white hover:bg-gray-100 text-blue-600 text-lg px-10 py-7 rounded-full shadow-xl hover:shadow-2xl transition-all transform hover:scale-105 font-bold">
                    <Sparkles className="w-6 h-6 mr-2" />
                    Start Free Beta Access
                  </Button>
                </Link>
                <Link href="/ai-travel-agent">
                  <Button variant="outline" className="bg-white/10 hover:bg-white/20 text-white border-2 border-white text-lg px-10 py-7 rounded-full backdrop-blur-sm font-bold">
                    <Bot className="w-6 h-6 mr-2" />
                    Try Rachel AI
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
