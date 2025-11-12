import { ReactNode } from "react";

interface MobileSafeAreaLayoutProps {
  children: ReactNode;
  className?: string;
  background?: string;
  disableScrollLock?: boolean;
  transparentBackground?: boolean;
}

/**
 * Mobile-optimized layout wrapper that handles iOS safe areas
 * and provides consistent viewport behavior across all pages.
 * 
 * Features:
 * - iOS safe area support (notch, home indicator)
 * - Proper full-height mobile viewport
 * - Customizable background and styling
 * - Optional scroll lock disable for custom scroll behavior
 */
export function MobileSafeAreaLayout({
  children,
  className = "",
  background,
  disableScrollLock = false,
  transparentBackground = false,
}: MobileSafeAreaLayoutProps) {
  const baseClasses = "page-container mobile-full-height";
  
  const backgroundClasses = transparentBackground
    ? ""
    : background || "bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800";
  
  const scrollClasses = disableScrollLock
    ? "overflow-auto"
    : "";
  
  return (
    <div 
      className={`${baseClasses} ${backgroundClasses} ${scrollClasses} ${className}`.trim()}
      data-mobile-safe-area-layout
    >
      {children}
    </div>
  );
}

/**
 * Modal/Overlay wrapper with safe area support
 */
export function SafeAreaSheet({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`fixed inset-0 z-50 bg-background/80 backdrop-blur-sm safe-area-full ${className}`.trim()}
      style={{
        maxHeight: "calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom))",
      }}
    >
      {children}
    </div>
  );
}

/**
 * Bottom drawer with safe area support
 */
export function SafeAreaDrawer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-50 bg-card border-t safe-bottom ${className}`.trim()}
    >
      {children}
    </div>
  );
}
