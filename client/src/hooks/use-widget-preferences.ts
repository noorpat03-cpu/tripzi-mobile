import { useState, useEffect } from "react";

export interface Widget {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

const DEFAULT_WIDGETS: Widget[] = [
  {
    id: "weather",
    name: "Weather & Time",
    description: "Current weather and local time display",
    enabled: true,
  },
  {
    id: "currency",
    name: "Currency Converter",
    description: "Real-time currency exchange rates",
    enabled: true,
  },
  {
    id: "destinations",
    name: "Top Destinations",
    description: "Popular attractions and landmarks",
    enabled: true,
  },
  {
    id: "restaurants",
    name: "Restaurant Finder",
    description: "Curated dining recommendations",
    enabled: true,
  },
  {
    id: "itinerary",
    name: "Travel Itinerary",
    description: "Personal trip planning and management",
    enabled: true,
  },
  {
    id: "smart-features",
    name: "Smart Features",
    description: "AI-powered travel insights and tips",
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