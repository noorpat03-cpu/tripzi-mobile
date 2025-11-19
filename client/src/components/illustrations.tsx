import { FC } from "react";

interface IllustrationProps {
  className?: string;
}

export const RachelAIIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="gradientBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
      <linearGradient id="gradientAmber" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#f97316" />
      </linearGradient>
    </defs>
    
    {/* Background elements */}
    <circle cx="350" cy="50" r="30" fill="url(#gradientBlue)" opacity="0.1" />
    <circle cx="50" cy="250" r="40" fill="url(#gradientAmber)" opacity="0.1" />
    
    {/* Phone mockup */}
    <rect x="120" y="30" width="160" height="240" rx="20" fill="#1e293b" />
    <rect x="130" y="40" width="140" height="220" rx="10" fill="#0f172a" />
    
    {/* User message bubble */}
    <rect x="150" y="70" width="100" height="35" rx="15" fill="#334155" />
    <text x="170" y="92" fill="#e2e8f0" fontSize="12" fontFamily="system-ui">Where should</text>
    <text x="170" y="105" fill="#e2e8f0" fontSize="12" fontFamily="system-ui">I go next?</text>
    
    {/* Rachel AI response bubble */}
    <rect x="145" y="120" width="110" height="55" rx="15" fill="url(#gradientBlue)" />
    <text x="155" y="138" fill="white" fontSize="11" fontFamily="system-ui">I suggest Paris!</text>
    <text x="155" y="152" fill="white" fontSize="10" fontFamily="system-ui" opacity="0.9">✈️ Direct flights</text>
    <text x="155" y="165" fill="white" fontSize="10" fontFamily="system-ui" opacity="0.9">🌟 Great weather</text>
    
    {/* AI indicator */}
    <circle cx="160" cy="185" r="3" fill="url(#gradientAmber)">
      <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" repeatCount="indefinite" />
    </circle>
    <circle cx="170" cy="185" r="3" fill="url(#gradientAmber)">
      <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" begin="0.2s" repeatCount="indefinite" />
    </circle>
    <circle cx="180" cy="185" r="3" fill="url(#gradientAmber)">
      <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" begin="0.4s" repeatCount="indefinite" />
    </circle>
    
    {/* Crown icon for premium */}
    <path d="M195 215 L200 205 L205 215 L210 207 L215 215 L210 225 L200 225 Z" fill="url(#gradientAmber)" />
  </svg>
);

export const LocationSharingIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="mapGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
      <linearGradient id="markerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#f97316" />
      </linearGradient>
    </defs>
    
    {/* Map background */}
    <rect x="50" y="50" width="300" height="200" rx="15" fill="#e0f2fe" />
    
    {/* Streets */}
    <path d="M 50 100 L 350 100" stroke="#bae6fd" strokeWidth="3" />
    <path d="M 50 150 L 350 150" stroke="#bae6fd" strokeWidth="3" />
    <path d="M 50 200 L 350 200" stroke="#bae6fd" strokeWidth="3" />
    <path d="M 150 50 L 150 250" stroke="#bae6fd" strokeWidth="3" />
    <path d="M 250 50 L 250 250" stroke="#bae6fd" strokeWidth="3" />
    
    {/* Route path */}
    <path 
      d="M 100 100 Q 150 120 200 150 Q 250 180 280 200" 
      stroke="url(#mapGradient)" 
      strokeWidth="4" 
      strokeDasharray="8 4"
      fill="none"
      opacity="0.6"
    />
    
    {/* Location markers */}
    <g>
      <circle cx="100" cy="100" r="12" fill="url(#markerGradient)" />
      <circle cx="100" cy="100" r="8" fill="white" />
      <text x="100" y="104" fontSize="10" fontWeight="bold" fill="url(#markerGradient)" textAnchor="middle">A</text>
    </g>
    
    <g>
      <circle cx="200" cy="150" r="12" fill="url(#mapGradient)" />
      <circle cx="200" cy="150" r="8" fill="white" />
      <text x="200" y="154" fontSize="10" fontWeight="bold" fill="url(#mapGradient)" textAnchor="middle">B</text>
      {/* Pulse animation */}
      <circle cx="200" cy="150" r="12" fill="url(#mapGradient)" opacity="0.3">
        <animate attributeName="r" values="12;20;12" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.3;0;0.3" dur="2s" repeatCount="indefinite" />
      </circle>
    </g>
    
    <g>
      <circle cx="280" cy="200" r="12" fill="#22c55e" />
      <circle cx="280" cy="200" r="8" fill="white" />
      <text x="280" y="204" fontSize="10" fontWeight="bold" fill="#22c55e" textAnchor="middle">C</text>
    </g>
    
    {/* POI markers */}
    <circle cx="170" cy="120" r="6" fill="#ec4899" opacity="0.8" />
    <circle cx="230" cy="180" r="6" fill="#8b5cf6" opacity="0.8" />
  </svg>
);

export const ExpenseTrackingIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
      <linearGradient id="receiptGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#f97316" />
      </linearGradient>
    </defs>
    
    {/* Receipt document */}
    <rect x="50" y="40" width="140" height="200" rx="8" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    <path d="M 50 60 L 190 60" stroke="#e2e8f0" strokeWidth="1" />
    
    {/* Receipt lines */}
    <rect x="70" y="80" width="100" height="8" rx="4" fill="#e2e8f0" />
    <rect x="70" y="100" width="80" height="8" rx="4" fill="#e2e8f0" />
    <rect x="70" y="120" width="90" height="8" rx="4" fill="#e2e8f0" />
    <rect x="70" y="150" width="100" height="12" rx="6" fill="url(#receiptGradient)" />
    
    {/* AI sparkles */}
    <circle cx="180" cy="50" r="3" fill="url(#receiptGradient)" />
    <circle cx="190" cy="45" r="2" fill="url(#receiptGradient)" />
    <circle cx="185" cy="40" r="2.5" fill="url(#receiptGradient)" />
    
    {/* Chart */}
    <rect x="220" y="80" width="140" height="160" rx="12" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    
    {/* Bar chart */}
    <rect x="240" y="180" width="25" height="40" rx="4" fill="url(#chartGradient)" />
    <rect x="275" y="150" width="25" height="70" rx="4" fill="url(#chartGradient)" />
    <rect x="310" y="170" width="25" height="50" rx="4" fill="url(#chartGradient)" />
    
    {/* Chart labels */}
    <text x="250" y="235" fontSize="10" fill="#64748b" textAnchor="middle">Jan</text>
    <text x="285" y="235" fontSize="10" fill="#64748b" textAnchor="middle">Feb</text>
    <text x="320" y="235" fontSize="10" fill="#64748b" textAnchor="middle">Mar</text>
    
    {/* Total badge */}
    <rect x="230" y="95" width="120" height="30" rx="15" fill="url(#chartGradient)" />
    <text x="290" y="113" fontSize="14" fontWeight="bold" fill="white" textAnchor="middle">$1,247</text>
  </svg>
);

export const ItineraryTimelineIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="timelineGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
    </defs>
    
    {/* Timeline line */}
    <line x1="100" y1="60" x2="100" y2="240" stroke="url(#timelineGradient)" strokeWidth="3" strokeLinecap="round" />
    
    {/* Flight */}
    <circle cx="100" cy="80" r="20" fill="url(#timelineGradient)" />
    <path d="M 95 75 L 110 80 L 95 85 M 110 80 L 105 70 M 110 80 L 105 90" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
    <rect x="130" y="65" width="200" height="30" rx="8" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    <text x="145" y="82" fontSize="12" fontWeight="bold" fill="#1e293b">SFO → CDG</text>
    <text x="145" y="92" fontSize="10" fill="#64748b">9:00 AM - 6h 30m</text>
    
    {/* Hotel */}
    <circle cx="100" cy="150" r="20" fill="#22c55e" />
    <rect x="93" y="145" width="14" height="12" fill="white" />
    <rect x="95" y="148" width="3" height="3" fill="#22c55e" />
    <rect x="100" y="148" width="3" height="3" fill="#22c55e" />
    <rect x="95" y="152" width="3" height="3" fill="#22c55e" />
    <rect x="100" y="152" width="3" height="3" fill="#22c55e" />
    <rect x="130" y="135" width="200" height="30" rx="8" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    <text x="145" y="152" fontSize="12" fontWeight="bold" fill="#1e293b">Hotel Eiffel</text>
    <text x="145" y="162" fontSize="10" fill="#64748b">Check-in 3:00 PM</text>
    
    {/* Activity */}
    <circle cx="100" cy="220" r="20" fill="#f59e0b" />
    <path d="M 95 215 L 100 210 L 105 215 M 100 210 L 100 225 M 95 220 L 105 220" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
    <rect x="130" y="205" width="200" height="30" rx="8" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    <text x="145" y="222" fontSize="12" fontWeight="bold" fill="#1e293b">Eiffel Tower Tour</text>
    <text x="145" y="232" fontSize="10" fill="#64748b">5:00 PM - 2h</text>
  </svg>
);

export const EmailForwardingIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="emailGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
      <linearGradient id="arrowGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#f97316" />
      </linearGradient>
    </defs>
    
    {/* Left envelope */}
    <rect x="30" y="60" width="120" height="80" rx="8" fill="white" stroke="#e2e8f0" strokeWidth="2" />
    <path d="M 30 60 L 90 100 L 150 60" fill="url(#emailGradient)" stroke="url(#emailGradient)" strokeWidth="2" strokeLinejoin="round" />
    <text x="90" y="115" fontSize="10" fill="#64748b" textAnchor="middle">booking@</text>
    <text x="90" y="128" fontSize="10" fill="#64748b" textAnchor="middle">airline.com</text>
    
    {/* Arrow with animation */}
    <g>
      <path d="M 170 100 L 220 100" stroke="url(#arrowGradient)" strokeWidth="3" strokeLinecap="round" />
      <path d="M 210 90 L 220 100 L 210 110" stroke="url(#arrowGradient)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <animateTransform
        attributeName="transform"
        type="translate"
        values="0,0; 10,0; 0,0"
        dur="1.5s"
        repeatCount="indefinite"
      />
    </g>
    
    {/* Right Tripzi logo/envelope */}
    <rect x="250" y="60" width="120" height="80" rx="8" fill="url(#emailGradient)" />
    <text x="310" y="95" fontSize="16" fontWeight="bold" fill="white" textAnchor="middle">Tripzi</text>
    <text x="310" y="113" fontSize="10" fill="white" opacity="0.9" textAnchor="middle">trips@tripzi.app</text>
    <path d="M 280 120 L 290 115 L 300 120" stroke="white" strokeWidth="1.5" fill="none" />
    <path d="M 310 120 L 320 115 L 330 120" stroke="white" strokeWidth="1.5" fill="none" />
  </svg>
);

export const TravelStatsIllustration: FC<IllustrationProps> = ({ className = "w-full h-auto" }) => (
  <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <defs>
      <linearGradient id="statsGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
    </defs>
    
    {/* Globe */}
    <circle cx="200" cy="150" r="80" fill="none" stroke="#e2e8f0" strokeWidth="2" />
    <ellipse cx="200" cy="150" rx="80" ry="30" fill="none" stroke="#e2e8f0" strokeWidth="2" />
    <line x1="200" y1="70" x2="200" y2="230" stroke="#e2e8f0" strokeWidth="2" />
    
    {/* Stat cards */}
    <g>
      <rect x="50" y="50" width="100" height="60" rx="12" fill="white" stroke="url(#statsGradient)" strokeWidth="2" />
      <text x="100" y="75" fontSize="24" fontWeight="bold" fill="url(#statsGradient)" textAnchor="middle">12</text>
      <text x="100" y="95" fontSize="12" fill="#64748b" textAnchor="middle">Countries</text>
    </g>
    
    <g>
      <rect x="250" y="50" width="100" height="60" rx="12" fill="white" stroke="url(#statsGradient)" strokeWidth="2" />
      <text x="300" y="75" fontSize="24" fontWeight="bold" fill="url(#statsGradient)" textAnchor="middle">48</text>
      <text x="300" y="95" fontSize="12" fill="#64748b" textAnchor="middle">Trips</text>
    </g>
    
    <g>
      <rect x="50" y="190" width="100" height="60" rx="12" fill="white" stroke="url(#statsGradient)" strokeWidth="2" />
      <text x="100" y="215" fontSize="20" fontWeight="bold" fill="url(#statsGradient)" textAnchor="middle">89K</text>
      <text x="100" y="235" fontSize="12" fill="#64748b" textAnchor="middle">Miles</text>
    </g>
    
    <g>
      <rect x="250" y="190" width="100" height="60" rx="12" fill="white" stroke="url(#statsGradient)" strokeWidth="2" />
      <text x="300" y="215" fontSize="24" fontWeight="bold" fill="url(#statsGradient)" textAnchor="middle">156</text>
      <text x="300" y="235" fontSize="12" fill="#64748b" textAnchor="middle">Days</text>
    </g>
  </svg>
);
