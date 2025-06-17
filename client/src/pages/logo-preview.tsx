import PurviceLogo from "@/components/purvice-logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function LogoPreview() {
  const logoVariants = [
    {
      id: 1,
      name: "Classic Compass",
      description: "Traditional compass with cardinal directions (N,S,E,W) and navigation ring"
    },
    {
      id: 2,
      name: "Modern Minimalist",
      description: "Clean 4-direction compass rose with modern center design"
    },
    {
      id: 3,
      name: "Travel Pin",
      description: "Map location pin with compass inside - perfect for travel apps"
    },
    {
      id: 4,
      name: "Geometric Star",
      description: "8-point star compass with geometric design elements"
    },
    {
      id: 5,
      name: "Globe Compass",
      description: "World globe with compass needle - global travel theme"
    }
  ];

  return (
    <div className="min-h-screen bg-netflix-black text-white p-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-4">Purvice Logo Options</h1>
          <p className="text-gray-300">Choose your preferred compass navigation logo design</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {logoVariants.map((variant) => (
            <Card key={variant.id} className="bg-gray-800 border-gray-600">
              <CardHeader className="text-center">
                <div className="flex justify-center mb-4">
                  <div className="bg-gray-700 p-6 rounded-lg">
                    <PurviceLogo variant={variant.id as 1 | 2 | 3 | 4 | 5} size="lg" />
                  </div>
                </div>
                <CardTitle className="text-white">{variant.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-300 text-sm mb-4">{variant.description}</p>
                
                {/* Show different sizes */}
                <div className="flex items-center justify-center space-x-4 mb-4">
                  <div className="text-center">
                    <PurviceLogo variant={variant.id as 1 | 2 | 3 | 4 | 5} size="sm" />
                    <p className="text-xs text-gray-400 mt-1">Small</p>
                  </div>
                  <div className="text-center">
                    <PurviceLogo variant={variant.id as 1 | 2 | 3 | 4 | 5} size="md" />
                    <p className="text-xs text-gray-400 mt-1">Medium</p>
                  </div>
                  <div className="text-center">
                    <PurviceLogo variant={variant.id as 1 | 2 | 3 | 4 | 5} size="lg" />
                    <p className="text-xs text-gray-400 mt-1">Large</p>
                  </div>
                </div>

                <Button 
                  className="w-full bg-red-600 hover:bg-red-700" 
                  onClick={() => {
                    console.log(`Selected variant ${variant.id}: ${variant.name}`);
                    alert(`You selected: ${variant.name}\nVariant ${variant.id}`);
                  }}
                >
                  Choose This Design
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-4">Preview in Navigation</h3>
            <div className="bg-gray-900 p-4 rounded border border-red-500/30 inline-block">
              <div className="flex items-center space-x-3">
                <PurviceLogo variant={1} size="md" />
                <span className="text-red-500 font-bold text-lg">Purvice</span>
                <span className="text-gray-400">|</span>
                <span className="text-gray-300">Travel Companion</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}