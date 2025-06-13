import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";

export default function Destinations() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <Link href="/">
            <Button variant="outline" className="mb-8 border-white/20 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              <span className="bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
                Explore Destinations
              </span>
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Discover amazing places around the world with AI-powered recommendations
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            <Card className="bg-white/10 border-white/20 backdrop-blur-lg hover:bg-white/20 transition-all duration-300">
              <CardContent className="p-8">
                <h3 className="text-2xl font-bold text-blue-400 mb-4">🗼 Paris, France</h3>
                <p className="text-gray-300 mb-6">
                  The City of Light awaits with its iconic landmarks, world-class museums, and romantic atmosphere. Perfect for art lovers and culture enthusiasts.
                </p>
                <Link href="/booking">
                  <Button className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white">
                    Book Travel
                  </Button>
                </Link>
              </CardContent>
            </Card>
            
            <Card className="bg-white/10 border-white/20 backdrop-blur-lg hover:bg-white/20 transition-all duration-300">
              <CardContent className="p-8">
                <h3 className="text-2xl font-bold text-blue-400 mb-4">🏔️ Tokyo, Japan</h3>
                <p className="text-gray-300 mb-6">
                  Experience the perfect blend of traditional culture and cutting-edge technology in Japan's vibrant capital city.
                </p>
                <Link href="/booking">
                  <Button className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white">
                    Book Travel
                  </Button>
                </Link>
              </CardContent>
            </Card>
            
            <Card className="bg-white/10 border-white/20 backdrop-blur-lg hover:bg-white/20 transition-all duration-300">
              <CardContent className="p-8">
                <h3 className="text-2xl font-bold text-blue-400 mb-4">🏖️ Bali, Indonesia</h3>
                <p className="text-gray-300 mb-6">
                  Tropical paradise with stunning beaches, ancient temples, and rich cultural heritage. Ideal for relaxation and adventure.
                </p>
                <Link href="/booking">
                  <Button className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white">
                    Book Travel
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
          
          <div className="text-center">
            <Link href="/ai-agent">
              <Button size="lg" className="bg-gradient-to-r from-yellow-600 to-orange-500 hover:from-yellow-700 hover:to-orange-600 text-white px-8 py-4 text-lg">
                Get AI Recommendations
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}