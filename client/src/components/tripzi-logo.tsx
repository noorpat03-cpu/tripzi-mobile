import { Plane } from "lucide-react";

interface TripziLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

export function TripziLogo({ size = "md", className = "", showText = true }: TripziLogoProps) {
  const sizes = {
    sm: { icon: "w-6 h-6", text: "text-xl" },
    md: { icon: "w-8 h-8", text: "text-2xl" },
    lg: { icon: "w-12 h-12", text: "text-4xl" },
  };

  const sizeClasses = sizes[size];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-sky-500 to-blue-600 rounded-full blur-lg opacity-50"></div>
        <div className="relative bg-gradient-to-r from-sky-500 to-blue-600 rounded-full p-2">
          <Plane className={`${sizeClasses.icon} text-white`} />
        </div>
      </div>
      {showText && (
        <span className={`${sizeClasses.text} font-bold bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent`}>
          Tripzi
        </span>
      )}
    </div>
  );
}
