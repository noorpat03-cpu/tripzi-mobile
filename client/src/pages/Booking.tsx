import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";

export default function Booking() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Link href="/">
            <Button variant="outline" className="mb-8 border-white/20 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              <span className="bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text text-transparent">
                Smart Travel Booking
              </span>
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Find the best deals on flights and accommodations with our affiliate partners
            </p>
          </div>
          
          <Card className="bg-white/10 border-white/20 backdrop-blur-lg max-w-3xl mx-auto">
            <CardContent className="p-12">
              <h2 className="text-2xl font-bold text-emerald-400 mb-8 text-center">
                Flight Search Partners
              </h2>
              <p className="text-gray-300 mb-8 text-center text-lg">
                Compare prices and find the best deals with our trusted partners:
              </p>
              
              <div className="grid gap-6 mb-8">
                <a 
                  href="https://www.skyscanner.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Button 
                    size="lg" 
                    className="w-full h-16 text-lg bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white"
                  >
                    🔍 Search on Skyscanner
                  </Button>
                </a>
                
                <a 
                  href="https://www.kiwi.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Button 
                    size="lg" 
                    className="w-full h-16 text-lg bg-gradient-to-r from-green-600 to-green-500 hover:from-green-700 hover:to-green-600 text-white"
                  >
                    ✈️ Search on Kiwi.com
                  </Button>
                </a>
              </div>
              
              <div className="text-center pt-8 border-t border-white/20">
                <p className="text-sm text-gray-400">
                  Affiliate partnerships help support Purvice development
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}