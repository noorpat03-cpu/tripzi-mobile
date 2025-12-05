/**
 * Theme hook for accessing X-Ray design tokens
 */

import { useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import designTokens, { 
  colors, 
  gradients, 
  typography, 
  spacing, 
  borderRadius, 
  shadows, 
  motion,
  haptics as hapticPatterns,
  layout,
  bookingColors,
  flightStatus,
} from './design-tokens';

export function useTheme() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const theme = {
    ...designTokens,
    isDark,
    
    // Dynamic colors based on theme
    background: isDark ? colors.background.dark : colors.background.primary,
    surface: isDark ? colors.gray[800] : colors.background.secondary,
    text: isDark ? colors.text.inverse : colors.text.primary,
    textSecondary: isDark ? colors.gray[400] : colors.text.secondary,
    
    // Helper functions
    getColor: (colorName: keyof typeof colors, shade: number = 500) => {
      const colorGroup = colors[colorName] as Record<number, string>;
      return colorGroup?.[shade] || colors.primary[500];
    },
    
    getSpacing: (size: keyof typeof spacing) => spacing[size],
    
    getShadow: (shadowName: keyof typeof shadows) => shadows[shadowName],
    
    getBookingColor: (type: string) => {
      return bookingColors[type as keyof typeof bookingColors] || bookingColors.activity;
    },
    
    getFlightStatus: (status: string) => {
      return flightStatus[status as keyof typeof flightStatus] || flightStatus.scheduled;
    },
  };

  return theme;
}

// Haptic feedback helper
export const triggerHaptic = async (
  type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection'
) => {
  try {
    switch (type) {
      case 'light':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case 'selection':
        await Haptics.selectionAsync();
        break;
    }
  } catch (error) {
    // Haptics not available (e.g., on simulator or web)
    console.log('Haptics not available');
  }
};

export default useTheme;
