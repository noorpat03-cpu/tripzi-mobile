import { 
  Building2, 
  Crown, 
  Landmark, 
  Mountain, 
  Palmtree,
  Castle,
  Waves,
  Sun,
  TreePine,
  Zap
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
  
  // New York - Skyscraper/Empire State Building
  2: () => <Building2 className="w-5 h-5" />,
  
  // Paris - Eiffel Tower
  3: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l-1 4h2l-1-4zm0 6l-2 8h4l-2-8zm-3 10h6v2H9v-2zm1-12h4l1-2H9l1 2z"/>
      </svg>
    </div>
  ),
  
  // London - Crown (representing monarchy/Big Ben)
  4: () => <Crown className="w-5 h-5" />,
  
  // Dubai - Modern skyscraper/Burj Khalifa
  5: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M11 2h2v20h-2V2zm-2 4h6v16H9V6zm-2 2h10v14H7V8z"/>
      </svg>
    </div>
  ),
  
  // Singapore - Merlion/Marina Bay
  6: () => <Waves className="w-5 h-5" />,
  
  // Sydney - Opera House/Harbor Bridge
  7: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M2 20h20v2H2v-2zm3-8l7-8 7 8v8H5v-8z"/>
      </svg>
    </div>
  ),
  
  // Barcelona - Sagrada Familia
  8: () => <Castle className="w-5 h-5" />,
  
  // Rome - Classical Column (Colosseum/Roman architecture)
  9: () => <Landmark className="w-5 h-5" />,
  
  // Bangkok - Temple/Wat
  10: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l4 4v16h-8V6l4-4zm0 2l-2 2v14h4V6l-2-2z"/>
      </svg>
    </div>
  ),
  
  // Mumbai - Gateway of India
  11: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M4 20h16v2H4v-2zm2-4h12v4H6v-4zm2-4h8v4H8v-4zm2-4h4v4h-4V8z"/>
      </svg>
    </div>
  ),
  
  // Istanbul - Hagia Sophia/Blue Mosque
  12: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l8 6v14H4V8l8-6zm0 2L6 8v12h12V8l-6-4z"/>
      </svg>
    </div>
  ),
  
  // Berlin - Brandenburg Gate
  13: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M2 18h20v2H2v-2zm2-4h16v4H4v-4zm0-4h16v4H4v-4zm0-4h16v4H4V6z"/>
      </svg>
    </div>
  ),
  
  // Amsterdam - Canal houses/Windmill
  14: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l2 4-2 4-2-4 2-4zm0 10l4 2-4 2-2-4 2-4zm-6 0l2 4-2 4-2-4 2-4z"/>
      </svg>
    </div>
  ),
  
  // Seoul - Pagoda/N Seoul Tower
  15: () => <Zap className="w-5 h-5" />,
  
  // Rio de Janeiro - Christ the Redeemer/Sugar Loaf
  16: () => <Mountain className="w-5 h-5" />,
  
  // Cairo - Pyramid/Sphinx
  17: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l10 18H2L12 2zm0 4L5 18h14L12 6z"/>
      </svg>
    </div>
  ),
  
  // Mexico City - Aztec pyramid/Cathedral
  18: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l8 18H4l8-18zm0 4l-5 14h10l-5-14z"/>
      </svg>
    </div>
  ),
  
  // Toronto - CN Tower
  19: () => <TreePine className="w-5 h-5" />,
  
  // Hong Kong - Skyline/Peak
  20: () => <Sun className="w-5 h-5" />,
  
  // Karachi - Port/Quaid-e-Azam Mausoleum
  27: () => <Waves className="w-5 h-5" />,
  
  // Lahore - Badshahi Mosque
  28: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l8 6v14H4V8l8-6zm0 2L6 8v12h12V8l-6-4z"/>
      </svg>
    </div>
  ),
  
  // Islamabad - Faisal Mosque
  29: () => (
    <div className="w-6 h-6 flex items-center justify-center">
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path d="M12 2l6 4v16H6V6l6-4zm0 2L8 6v14h8V6l-4-2z"/>
      </svg>
    </div>
  ),
  
  // Gilgit - Mountain peaks
  30: () => <Mountain className="w-5 h-5" />,
  
  // Skardu - Mountain peaks (K2)
  31: () => <Mountain className="w-5 h-5" />,
  
  // Hunza - Mountain valley
  32: () => <Mountain className="w-5 h-5" />,
  
  // Chitral - Mountain peaks
  33: () => <Mountain className="w-5 h-5" />,
  
  // Swat - Pine trees/Valley
  34: () => <TreePine className="w-5 h-5" />,
};

// Get city icon component by city ID
export function getCityIcon(cityId: number) {
  const IconComponent = CityIcons[cityId as keyof typeof CityIcons];
  return IconComponent ? <IconComponent /> : <Building2 className="w-5 h-5" />;
}

// City landmark names for display
export const CityLandmarks = {
  1: "Tokyo Tower",
  2: "Empire State Building", 
  3: "Eiffel Tower",
  4: "Big Ben",
  5: "Burj Khalifa",
  6: "Marina Bay Sands",
  7: "Sydney Opera House",
  8: "Sagrada Familia",
  9: "Colosseum",
  10: "Grand Palace",
  11: "Gateway of India",
  12: "Hagia Sophia",
  13: "Brandenburg Gate",
  14: "Canals",
  15: "N Seoul Tower",
  16: "Christ the Redeemer",
  17: "Pyramids of Giza",
  18: "Zócalo",
  19: "CN Tower",
  20: "Victoria Peak",
  27: "Quaid-e-Azam Mausoleum",
  28: "Badshahi Mosque",
  29: "Faisal Mosque",
  30: "Rakaposhi Peak",
  31: "K2 Base Camp",
  32: "Karimabad Fort",
  33: "Chitral Fort",
  34: "Swat Valley"
};