/**
 * Tripzi X-Ray Design System
 * 
 * A modern, fluid design language emphasizing:
 * - Glass morphism and translucency
 * - Subtle gradients and glows
 * - Fluid motion and haptics
 * - Premium feel with attention to detail
 */

export const colors = {
  // Primary brand colors
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },
  
  // Accent colors (cyan for travel/exploration vibe)
  accent: {
    50: '#ecfeff',
    100: '#cffafe',
    200: '#a5f3fc',
    300: '#67e8f9',
    400: '#22d3ee',
    500: '#06b6d4',
    600: '#0891b2',
    700: '#0e7490',
    800: '#155e75',
    900: '#164e63',
  },
  
  // Success (green - for confirmations, on-time flights)
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  
  // Warning (amber - for delays, attention needed)
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },
  
  // Danger (red - for cancellations, critical alerts)
  danger: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
  
  // Neutral grays
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
  
  // Semantic colors
  background: {
    primary: '#ffffff',
    secondary: '#f8fafc',
    tertiary: '#f1f5f9',
    dark: '#0f172a',
  },
  
  text: {
    primary: '#0f172a',
    secondary: '#475569',
    tertiary: '#94a3b8',
    inverse: '#ffffff',
    accent: '#3b82f6',
  },
  
  // Glass morphism
  glass: {
    light: 'rgba(255, 255, 255, 0.8)',
    medium: 'rgba(255, 255, 255, 0.6)',
    dark: 'rgba(0, 0, 0, 0.4)',
    border: 'rgba(255, 255, 255, 0.2)',
  },
};

export const gradients = {
  // Primary brand gradient
  primary: ['#3b82f6', '#06b6d4'],
  primaryVertical: ['#3b82f6', '#1d4ed8'],
  
  // Accent gradients
  accent: ['#06b6d4', '#22c55e'],
  sunset: ['#f59e0b', '#ef4444'],
  
  // Status gradients
  success: ['#22c55e', '#16a34a'],
  warning: ['#f59e0b', '#d97706'],
  danger: ['#ef4444', '#dc2626'],
  
  // Backgrounds
  sky: ['#e0f2fe', '#f0f9ff'],
  dark: ['#1e293b', '#0f172a'],
  
  // Card overlays
  cardOverlay: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)'],
};

export const typography = {
  // Font families (SF Pro on iOS, system on Android)
  fontFamily: {
    regular: 'System',
    medium: 'System',
    semibold: 'System',
    bold: 'System',
  },
  
  // Font sizes
  fontSize: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    '2xl': 28,
    '3xl': 34,
    '4xl': 40,
    '5xl': 48,
  },
  
  // Line heights
  lineHeight: {
    tight: 1.1,
    snug: 1.25,
    normal: 1.5,
    relaxed: 1.625,
    loose: 2,
  },
  
  // Letter spacing
  letterSpacing: {
    tighter: -0.8,
    tight: -0.4,
    normal: 0,
    wide: 0.4,
    wider: 0.8,
  },
  
  // Pre-defined text styles
  styles: {
    largeTitle: {
      fontSize: 34,
      fontWeight: '700' as const,
      letterSpacing: -0.4,
      lineHeight: 41,
    },
    title1: {
      fontSize: 28,
      fontWeight: '700' as const,
      letterSpacing: -0.4,
      lineHeight: 34,
    },
    title2: {
      fontSize: 22,
      fontWeight: '700' as const,
      letterSpacing: -0.4,
      lineHeight: 28,
    },
    title3: {
      fontSize: 20,
      fontWeight: '600' as const,
      letterSpacing: -0.4,
      lineHeight: 25,
    },
    headline: {
      fontSize: 17,
      fontWeight: '600' as const,
      letterSpacing: -0.4,
      lineHeight: 22,
    },
    body: {
      fontSize: 17,
      fontWeight: '400' as const,
      letterSpacing: -0.4,
      lineHeight: 22,
    },
    callout: {
      fontSize: 16,
      fontWeight: '400' as const,
      letterSpacing: -0.4,
      lineHeight: 21,
    },
    subheadline: {
      fontSize: 15,
      fontWeight: '400' as const,
      letterSpacing: -0.2,
      lineHeight: 20,
    },
    footnote: {
      fontSize: 13,
      fontWeight: '400' as const,
      letterSpacing: -0.1,
      lineHeight: 18,
    },
    caption1: {
      fontSize: 12,
      fontWeight: '400' as const,
      letterSpacing: 0,
      lineHeight: 16,
    },
    caption2: {
      fontSize: 11,
      fontWeight: '400' as const,
      letterSpacing: 0.1,
      lineHeight: 13,
    },
  },
};

export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  14: 56,
  16: 64,
  20: 80,
  24: 96,
  28: 112,
  32: 128,
};

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
};

export const shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },
  '2xl': {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 18,
  },
  // Colored shadows for cards
  primary: {
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  accent: {
    shadowColor: '#06b6d4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  success: {
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  warning: {
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  danger: {
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
};

// Animation timing and easing
export const motion = {
  // Durations (in ms)
  duration: {
    instant: 100,
    fast: 200,
    normal: 300,
    slow: 500,
    slower: 700,
  },
  
  // Spring configurations for react-native-reanimated
  spring: {
    // Snappy - for quick interactions
    snappy: {
      damping: 15,
      stiffness: 400,
      mass: 1,
    },
    // Bouncy - for playful animations
    bouncy: {
      damping: 10,
      stiffness: 300,
      mass: 1,
    },
    // Smooth - for subtle transitions
    smooth: {
      damping: 20,
      stiffness: 200,
      mass: 1,
    },
    // Gentle - for larger movements
    gentle: {
      damping: 25,
      stiffness: 150,
      mass: 1,
    },
  },
  
  // Easing curves
  easing: {
    linear: [0, 0, 1, 1],
    easeIn: [0.42, 0, 1, 1],
    easeOut: [0, 0, 0.58, 1],
    easeInOut: [0.42, 0, 0.58, 1],
    // iOS-like curves
    iosDefault: [0.25, 0.1, 0.25, 1],
    iosSpring: [0.5, 1.8, 0.5, 0.8],
  },
};

// Haptic feedback patterns
export const haptics = {
  // Impact styles
  light: 'impactLight',
  medium: 'impactMedium',
  heavy: 'impactHeavy',
  
  // Notification types
  success: 'notificationSuccess',
  warning: 'notificationWarning',
  error: 'notificationError',
  
  // Selection
  selection: 'selectionChanged',
};

// Z-index layers
export const zIndex = {
  base: 0,
  card: 10,
  dropdown: 50,
  sticky: 100,
  overlay: 200,
  modal: 300,
  popover: 400,
  toast: 500,
  tooltip: 600,
};

// Common layout values
export const layout = {
  screenPadding: 20,
  cardPadding: 16,
  contentMaxWidth: 600,
  tabBarHeight: 80,
  headerHeight: 56,
  bottomSafeArea: 34,
  topSafeArea: 44,
};

// Booking type colors
export const bookingColors = {
  flight: {
    primary: colors.primary[600],
    background: colors.primary[50],
    icon: '✈️',
  },
  hotel: {
    primary: colors.accent[600],
    background: colors.accent[50],
    icon: '🏨',
  },
  train: {
    primary: '#8b5cf6', // violet
    background: '#f5f3ff',
    icon: '🚄',
  },
  car: {
    primary: '#ec4899', // pink
    background: '#fdf2f8',
    icon: '🚗',
  },
  activity: {
    primary: colors.success[600],
    background: colors.success[50],
    icon: '🎯',
  },
};

// Flight status colors
export const flightStatus = {
  scheduled: {
    color: colors.gray[500],
    background: colors.gray[100],
    label: 'Scheduled',
  },
  onTime: {
    color: colors.success[600],
    background: colors.success[50],
    label: 'On Time',
  },
  delayed: {
    color: colors.warning[600],
    background: colors.warning[50],
    label: 'Delayed',
  },
  cancelled: {
    color: colors.danger[600],
    background: colors.danger[50],
    label: 'Cancelled',
  },
  inFlight: {
    color: colors.primary[600],
    background: colors.primary[50],
    label: 'In Flight',
  },
  landed: {
    color: colors.success[700],
    background: colors.success[100],
    label: 'Landed',
  },
};

export default {
  colors,
  gradients,
  typography,
  spacing,
  borderRadius,
  shadows,
  motion,
  haptics,
  zIndex,
  layout,
  bookingColors,
  flightStatus,
};
