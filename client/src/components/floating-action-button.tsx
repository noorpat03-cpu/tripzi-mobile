import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Languages, RefreshCw, Wand2, X } from "lucide-react";

export default function FloatingActionButton() {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);

  const quickActions = [
    {
      icon: Languages,
      label: "Quick Translate",
      action: () => {
        document.getElementById("smart-features")?.scrollIntoView({ behavior: "smooth" });
        setIsOpen(false);
      }
    },
    {
      icon: RefreshCw,
      label: "Currency Convert",
      action: () => {
        document.getElementById("smart-features")?.scrollIntoView({ behavior: "smooth" });
        setIsOpen(false);
      }
    },
    {
      icon: Wand2,
      label: "AI Recommendations",
      action: () => {
        document.getElementById("itinerary")?.scrollIntoView({ behavior: "smooth" });
        setIsOpen(false);
      }
    }
  ];

  return (
    <div className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-50">
      {/* Quick Actions Menu */}
      <div className={`absolute bottom-12 sm:bottom-16 right-0 space-y-2 sm:space-y-3 transition-all duration-300 ${
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}>
        {quickActions.map((action, index) => (
          <Button
            key={index}
            onClick={action.action}
            className="bg-yellow-500 hover:bg-yellow-600 text-black w-10 h-10 sm:w-12 sm:h-12 rounded-full shadow-lg transition-all duration-200 hover:scale-110"
            size="sm"
          >
            <action.icon className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="sr-only">{action.label}</span>
          </Button>
        ))}
      </div>

      {/* Main FAB */}
      <Button
        onClick={toggleMenu}
        className="bg-red-600 hover:bg-red-700 w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg transition-all duration-300 hover:scale-110"
      >
        {isOpen ? (
          <X className="h-5 w-5 sm:h-6 sm:w-6" />
        ) : (
          <Plus className="h-5 w-5 sm:h-6 sm:w-6" />
        )}
        <span className="sr-only">Toggle quick actions</span>
      </Button>
    </div>
  );
}
