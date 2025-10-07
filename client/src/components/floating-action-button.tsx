import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp } from "lucide-react";

export default function FloatingActionButton() {
  const [showLabel, setShowLabel] = useState(false);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div 
      className="fixed left-0 top-1/2 -translate-y-1/2 z-40"
      onMouseEnter={() => setShowLabel(true)}
      onMouseLeave={() => setShowLabel(false)}
    >
      {/* Scroll to Top Button - Hidden at edge */}
      <Button
        onClick={scrollToTop}
        className="bg-gray-800/30 hover:bg-gray-700/50 backdrop-blur-sm border border-gray-600/30 w-8 h-16 rounded-r-full shadow-lg transition-all duration-300 hover:w-10 hover:border-blue-500/50"
        size="sm"
        data-testid="button-scroll-to-top"
      >
        <ArrowUp className="h-4 w-4 text-gray-300" />
        <span className="sr-only">Scroll to top</span>
      </Button>

      {/* Tooltip label */}
      {showLabel && (
        <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 bg-gray-900/90 text-white text-xs px-3 py-1.5 rounded-md whitespace-nowrap pointer-events-none">
          Scroll to Top
        </div>
      )}
    </div>
  );
}
