interface PurviceLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export default function PurviceLogo({ className = "", size = "md" }: PurviceLogoProps) {
  const sizeClasses = {
    sm: "w-6 h-6",
    md: "w-8 h-8", 
    lg: "w-12 h-12"
  };

  return (
    <div className={`${sizeClasses[size]} ${className}`}>
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Background circle - clean red without shadow */}
        <circle cx="20" cy="20" r="18" fill="#dc2626"/>
        
        {/* Compass needle - simplified */}
        <path 
          d="M20 8 L24 18 L20 16 L16 18 Z" 
          fill="white"
        />
        <path 
          d="M20 32 L16 22 L20 24 L24 22 Z" 
          fill="white"
          opacity="0.8"
        />
        
        {/* Center dot */}
        <circle cx="20" cy="20" r="2" fill="white"/>
      </svg>
    </div>
  );
}