import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import Navigation from "@/components/Navigation";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Navigation />
      
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">
              AI Travel Companion
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto">
              Discover amazing destinations with personalized AI recommendations and smart booking integration
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/destinations">
                <Button size="lg" className="bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-700 hover:to-emerald-700 text-white px-8 py-4 text-lg">
                  Start Exploring
                </Button>
              </Link>
              <Button variant="outline" size="lg" className="border-blue-400 text-blue-400 hover:bg-blue-400 hover:text-white px-8 py-4 text-lg">
                Learn More
              </Button>
            </div>
          </div>

          {/* Feature Cards */}
          <div className="grid md:grid-cols-3 gap-8 mb-16">
            <Link href="/destinations">
              <Card className="bg-white/10 border-white/20 hover:bg-white/20 transition-all duration-300 cursor-pointer group backdrop-blur-lg">
                <CardContent className="p-8 text-center">
                  <div className="text-6xl mb-4">🌍</div>
                  <h3 className="font-bold text-xl mb-3 text-blue-300">Explore Destinations</h3>
                  <p className="text-gray-300">Discover amazing places around the world with AI-powered recommendations tailored to your preferences and travel style.</p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/ai-agent">
              <Card className="bg-white/10 border-white/20 hover:bg-white/20 transition-all duration-300 cursor-pointer group backdrop-blur-lg">
                <CardContent className="p-8 text-center">
                  <div className="text-6xl mb-4">🤖</div>
                  <h3 className="font-bold text-xl mb-3 text-yellow-400">AI Travel Agent</h3>
                  <p className="text-gray-300">Chat with our intelligent travel assistant to plan your perfect trip with personalized suggestions and real-time recommendations.</p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/booking">
              <Card className="bg-white/10 border-white/20 hover:bg-white/20 transition-all duration-300 cursor-pointer group backdrop-blur-lg">
                <CardContent className="p-8 text-center">
                  <div className="text-6xl mb-4">✈️</div>
                  <h3 className="font-bold text-xl mb-3 text-emerald-400">Smart Booking</h3>
                  <p className="text-gray-300">Find the best deals on flights and accommodations through our integrated booking platform with affiliate partnerships.</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}