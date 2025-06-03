import { 
  Building2, 
  Crown, 
  Landmark, 
  Mountain, 
  Palmtree,
  Wheat
} from "lucide-react";

// City icon components representing authentic landmarks
export const CityIcons = {
  // Tokyo - Traditional Japanese Torii Gate representation
  1: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M3 8h18v1H3V8zm2-2h14v1H5V6zm1 4h12v8H6v-8zm2 2v4h8v-4H8z"/>
      </svg>
    </div>
  ),
  
  // Paris - Eiffel Tower
  2: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l-1 4h2l-1-4zm0 6l-2 8h4l-2-8zm-3 10h6v2H9v-2zm1-12h4l1-2H9l1 2z"/>
      </svg>
    </div>
  ),
  
  // New York - Skyscraper/Empire State Building
  3: () => <Building2 className="w-5 h-5" />,
  
  // London - Crown (representing monarchy/Big Ben)
  4: () => <Crown className="w-5 h-5" />,
  
  // Rome - Classical Column (Colosseum/Roman architecture)
  5: () => <Landmark className="w-5 h-5" />,
  
  // Dubai - Modern skyscraper/Burj Khalifa
  6: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M11 2h2v20h-2V2zm-2 4h6v16H9V6zm-2 2h10v14H7V8z"/>
      </svg>
    </div>
  ),
};

// Get city icon component by city ID
export function getCityIcon(cityId: number) {
  const IconComponent = CityIcons[cityId as keyof typeof CityIcons];
  return IconComponent ? <IconComponent /> : <Building2 className="w-5 h-5" />;
}

// City landmark names for display
export const CityLandmarks = {
  1: "Tokyo Tower",
  2: "Eiffel Tower", 
  3: "Empire State Building",
  4: "Big Ben",
  5: "Colosseum",
  6: "Burj Khalifa"
};