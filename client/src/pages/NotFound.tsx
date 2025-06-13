import { MapPin, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center text-white px-6">
      <div className="text-center max-w-md">
        <div className="mb-8">
          <MapPin className="w-24 h-24 text-blue-400 mx-auto mb-6 opacity-50" />
          <h1 className="text-6xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-4">
            404
          </h1>
          <h2 className="text-2xl font-semibold mb-4">Page Not Found</h2>
          <p className="text-gray-400 mb-8">
            Looks like you've wandered off the beaten path. This destination doesn't exist in our travel guide.
          </p>
        </div>
        
        <div className="space-y-4">
          <Link href="/">
            <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
              <Home className="w-4 h-4 mr-2" />
              Return Home
            </Button>
          </Link>
          
          <Button 
            onClick={() => window.history.back()}
            variant="outline" 
            className="w-full border-white/20 text-gray-300 hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}