import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Menu, Settings, Eye, EyeOff } from "lucide-react";

interface WidgetMenuProps {
  widgets: {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
  }[];
  onToggleWidget: (widgetId: string, enabled: boolean) => void;
}

export function WidgetMenu({ widgets, onToggleWidget }: WidgetMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-red-400 hover:text-red-300 hover:bg-red-900/20 border border-red-500/30"
        >
          <Menu className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 bg-gray-900 border-gray-700"
      >
        <DropdownMenuLabel className="flex items-center gap-2 text-white">
          <Settings className="h-4 w-4" />
          Dashboard Widgets
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-gray-700" />
        
        {widgets.map((widget) => (
          <DropdownMenuCheckboxItem
            key={widget.id}
            checked={widget.enabled}
            onCheckedChange={(checked) => {
              onToggleWidget(widget.id, checked);
              // Force component re-render with small delay for visual feedback
              setTimeout(() => {}, 50);
            }}
            className="text-gray-300 hover:text-white hover:bg-gray-800 focus:bg-gray-800"
          >
            <div className="flex items-center gap-2 w-full">
              {widget.enabled ? (
                <Eye className="h-4 w-4 text-green-400" />
              ) : (
                <EyeOff className="h-4 w-4 text-gray-500" />
              )}
              <div className="flex-1">
                <div className="font-medium">{widget.name}</div>
                <div className="text-xs text-gray-400">{widget.description}</div>
              </div>
            </div>
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}