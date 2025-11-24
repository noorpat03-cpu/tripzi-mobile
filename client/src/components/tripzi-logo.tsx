import logoImage from "@assets/generated_images/tripzi_app_logo_square.png";

interface TripziLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

export function TripziLogo({ size = "md", className = "", showText = true }: TripziLogoProps) {
  const sizes = {
    sm: { icon: "w-8 h-8", text: "text-xl" },
    md: { icon: "w-10 h-10", text: "text-2xl" },
    lg: { icon: "w-12 h-12", text: "text-4xl" },
  };

  const sizeClasses = sizes[size];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* New professional logo image */}
      <img 
        src={logoImage} 
        alt="Tripzi Logo" 
        className={`${sizeClasses.icon} object-contain`}
      />
      {showText && (
        <span className={`${sizeClasses.text} font-bold bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent`}>
          Tripzi
        </span>
      )}
    </div>
  );
}
