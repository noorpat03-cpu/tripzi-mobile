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
        {/* Background circle */}
        <circle cx="20" cy="20" r="18" fill="url(#gradient)" stroke="#dc2626" strokeWidth="2"/>
        
        {/* Compass needle */}
        <path 
          d="M20 8 L24 18 L20 16 L16 18 Z" 
          fill="white"
        />
        <path 
          d="M20 32 L16 22 L20 24 L24 22 Z" 
          fill="#fbbf24"
        />
        
        {/* Center dot */}
        <circle cx="20" cy="20" r="2" fill="white"/>
        
        {/* Compass ring marks */}
        <circle cx="20" cy="20" r="14" stroke="white" strokeWidth="1" fill="none" opacity="0.3"/>
        
        {/* Gradient definition */}
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#dc2626"/>
            <stop offset="100%" stopColor="#991b1b"/>
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}