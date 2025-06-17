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
    id: "destinations",
    name: "Top Destinations",
    description: "Discover attractions and places to visit",
    enabled: true,
  },
  {
    id: "restaurants",
    name: "Restaurant Recommendations",
    description: "Find great places to eat and dine",
    enabled: true,
  },
  {
    id: "booking",
    name: "Travel Booking",
    description: "Search and book flights, hotels, cars",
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