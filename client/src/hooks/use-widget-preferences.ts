import { useState, useEffect } from "react";

export interface Widget {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

const DEFAULT_WIDGETS: Widget[] = [
  {
    id: "currency",
    name: "Currency Converter",
    description: "Real-time exchange rates and conversion",
    enabled: true,
  },
  {
    id: "translation",
    name: "Live Translation",
    description: "Instant language translation tool",
    enabled: true,
  },
  {
    id: "smart-features",
    name: "Smart Features",
    description: "AI-powered travel insights and tips",
    enabled: true,
  },
  {
    id: "destinations",
    name: "Learn about the city",
    description: "Top destinations and attractions",
    enabled: true,
  },
  {
    id: "restaurants",
    name: "Where to eat",
    description: "Restaurant recommendations and dining",
    enabled: true,
  },
  {
    id: "itinerary",
    name: "Plan your trip",
    description: "Itinerary planning and management",
    enabled: true,
  },
];

export function useWidgetPreferences() {
  const [widgets, setWidgets] = useState<Widget[]>(DEFAULT_WIDGETS);

  // Load preferences from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("widget-preferences");
    if (saved) {
      try {
        const savedWidgets = JSON.parse(saved);
        setWidgets(savedWidgets);
      } catch (error) {
        console.error("Failed to load widget preferences:", error);
      }
    }
  }, []);

  // Save preferences to localStorage when widgets change
  useEffect(() => {
    localStorage.setItem("widget-preferences", JSON.stringify(widgets));
  }, [widgets]);

  const toggleWidget = (widgetId: string, enabled: boolean) => {
    setWidgets(prev => {
      const updated = prev.map(widget =>
        widget.id === widgetId ? { ...widget, enabled } : widget
      );
      // Force immediate localStorage update
      localStorage.setItem("widget-preferences", JSON.stringify(updated));
      return updated;
    });
  };

  const isWidgetEnabled = (widgetId: string) => {
    const widget = widgets.find(w => w.id === widgetId);
    return widget?.enabled ?? true;
  };

  return {
    widgets,
    toggleWidget,
    isWidgetEnabled,
  };
}