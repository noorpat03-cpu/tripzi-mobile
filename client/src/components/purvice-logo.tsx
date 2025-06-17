interface PurviceLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: 1 | 2 | 3 | 4 | 5;
}

export default function PurviceLogo({ className = "", size = "md", variant = 1 }: PurviceLogoProps) {
  const sizeClasses = {
    sm: "w-6 h-6",
    md: "w-8 h-8", 
    lg: "w-12 h-12"
  };

  const renderVariant = () => {
    switch(variant) {
      case 1:
        // Classic compass with cardinal directions
        return (
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18" fill="#dc2626"/>
            <circle cx="20" cy="20" r="16" stroke="white" strokeWidth="1" fill="none" opacity="0.3"/>
            
            {/* North arrow */}
            <path d="M20 6 L22 16 L20 14 L18 16 Z" fill="white"/>
            {/* South arrow */}
            <path d="M20 34 L18 24 L20 26 L22 24 Z" fill="#fbbf24"/>
            {/* East arrow */}
            <path d="M34 20 L24 18 L26 20 L24 22 Z" fill="white" opacity="0.7"/>
            {/* West arrow */}
            <path d="M6 20 L16 22 L14 20 L16 18 Z" fill="white" opacity="0.7"/>
            
            <circle cx="20" cy="20" r="2" fill="white"/>
            
            {/* Cardinal direction markers */}
            <text x="20" y="4" textAnchor="middle" fill="white" fontSize="3" fontWeight="bold">N</text>
          </svg>
        );
        
      case 2:
        // Modern minimalist compass
        return (
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18" fill="#dc2626"/>
            
            {/* Compass rose - 4 directions */}
            <path d="M20 8 L23 17 L20 15 L17 17 Z" fill="white"/>
            <path d="M20 32 L17 23 L20 25 L23 23 Z" fill="white" opacity="0.6"/>
            <path d="M32 20 L23 17 L25 20 L23 23 Z" fill="white" opacity="0.4"/>
            <path d="M8 20 L17 23 L15 20 L17 17 Z" fill="white" opacity="0.4"/>
            
            {/* Center circle with ring */}
            <circle cx="20" cy="20" r="3" fill="white"/>
            <circle cx="20" cy="20" r="1.5" fill="#dc2626"/>
          </svg>
        );
        
      case 3:
        // Travel pin with compass
        return (
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18" fill="#dc2626"/>
            
            {/* Map pin outline */}
            <path d="M20 8 C16 8 13 11 13 15 C13 20 20 28 20 28 C20 28 27 20 27 15 C27 11 24 8 20 8 Z" 
                  fill="white" opacity="0.9"/>
            
            {/* Compass inside pin */}
            <circle cx="20" cy="15" r="4" fill="#dc2626"/>
            <path d="M20 12 L21.5 15.5 L20 14.5 L18.5 15.5 Z" fill="white"/>
            <path d="M20 18 L18.5 14.5 L20 15.5 L21.5 14.5 Z" fill="white" opacity="0.7"/>
            <circle cx="20" cy="15" r="1" fill="white"/>
          </svg>
        );
        
      case 4:
        // Geometric compass star
        return (
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18" fill="#dc2626"/>
            
            {/* 8-point star compass */}
            <path d="M20 6 L21 18 L20 17 L19 18 Z" fill="white"/>
            <path d="M20 34 L19 22 L20 23 L21 22 Z" fill="white" opacity="0.6"/>
            <path d="M34 20 L22 19 L23 20 L22 21 Z" fill="white" opacity="0.6"/>
            <path d="M6 20 L18 21 L17 20 L18 19 Z" fill="white" opacity="0.6"/>
            
            {/* Diagonal points */}
            <path d="M29.2 10.8 L18.8 18.8 L19.2 19.2 L18.8 19.6 Z" fill="white" opacity="0.4"/>
            <path d="M10.8 29.2 L19.2 19.2 L19.6 18.8 L21.2 20.4 Z" fill="white" opacity="0.4"/>
            <path d="M29.2 29.2 L19.2 19.2 L18.8 19.6 L19.2 20.8 Z" fill="white" opacity="0.4"/>
            <path d="M10.8 10.8 L18.8 18.8 L19.6 19.2 L20.8 19.2 Z" fill="white" opacity="0.4"/>
            
            <circle cx="20" cy="20" r="2.5" fill="white"/>
            <circle cx="20" cy="20" r="1" fill="#dc2626"/>
          </svg>
        );
        
      case 5:
        // Globe with compass needle
        return (
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="20" cy="20" r="18" fill="#dc2626"/>
            
            {/* Globe grid lines */}
            <circle cx="20" cy="20" r="14" stroke="white" strokeWidth="0.8" fill="none" opacity="0.4"/>
            <ellipse cx="20" cy="20" rx="14" ry="7" stroke="white" strokeWidth="0.6" fill="none" opacity="0.3"/>
            <ellipse cx="20" cy="20" rx="7" ry="14" stroke="white" strokeWidth="0.6" fill="none" opacity="0.3"/>
            <line x1="6" y1="20" x2="34" y2="20" stroke="white" strokeWidth="0.6" opacity="0.3"/>
            
            {/* Compass needle */}
            <path d="M20 10 L22.5 19 L20 17.5 L17.5 19 Z" fill="white"/>
            <path d="M20 30 L17.5 21 L20 22.5 L22.5 21 Z" fill="#fbbf24"/>
            
            <circle cx="20" cy="20" r="1.5" fill="white"/>
          </svg>
        );
        
      default:
        return null;
    }
  };

  return (
    <div className={`${sizeClasses[size]} ${className}`}>
      {renderVariant()}
    </div>
  );
}