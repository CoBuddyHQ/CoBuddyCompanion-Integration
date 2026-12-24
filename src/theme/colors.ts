/**
 * CoBuddy Companion App — Color Tokens
 * Source of truth: Stitch AI DESIGN.md + CoBuddy brand guidelines
 */
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import {
  useUIStore,
  TEXT_SCALE_MAP,
  getSafeMaxFontSizeMultiplier,
  type TextSize,
} from '../store/slices/uiStore';

export const darkColors = {
  // ─── Backgrounds ───────────────────────────────────────────────────────────
  rootBg: '#07111F',
  secondaryBg: '#0B1628',
  cardSurface: '#101B2D',
  elevatedSurface: '#132033',
  inputBg: '#0E192A',
  placeholder: '#7E8896',
  skeletonBase: '#132033',
  skeletonHighlight: '#1E304A',
  glassBg: 'rgba(17, 34, 64, 0.72)',
  glassBorderSubtle: 'rgba(255, 255, 255, 0.08)',
  glassBorderNormal: 'rgba(214, 168, 79, 0.22)',
  glassBorderStrong: 'rgba(214, 168, 79, 0.42)',
  hairline: 'rgba(255, 255, 255, 0.08)',
  subtleTint: 'rgba(255, 255, 255, 0.05)',

  // ─── Accent / Brand ────────────────────────────────────────────────────────
  gold: '#D6A84F',
  onGold: '#07111F',
  goldDim: 'rgba(214, 168, 79, 0.60)',
  goldSubtle: 'rgba(214, 168, 79, 0.12)',
  bronze: '#B87A3D',
  bronzeDim: 'rgba(184, 122, 61, 0.60)',
  switchTrackActive: 'rgba(214, 168, 79, 0.45)',
  switchTrackOff: 'rgba(255, 255, 255, 0.16)',

  // ─── Text ──────────────────────────────────────────────────────────────────
  textPrimary: '#F8F3E8',
  textSecondary: '#B8C0CC',
  textMuted: '#7E8896',

  // ─── Status ────────────────────────────────────────────────────────────────
  safetyGreen: '#6DD6A5',
  safetyGreenSubtle: 'rgba(109, 214, 165, 0.12)',
  softWarning: '#D96C6C',
  softWarningSubtle: 'rgba(217, 108, 108, 0.12)',
  warningAmber: '#E6A817',
  warningAmberSubtle: 'rgba(230, 168, 23, 0.12)',
  errorRed: '#E05252',
  errorRedSubtle: 'rgba(224, 82, 82, 0.12)',
  infoBlue: '#5B9BD5',
  infoBlueSubtle: 'rgba(91, 155, 213, 0.12)',

  // ─── Borders ───────────────────────────────────────────────────────────────
  border: 'rgba(214, 168, 79, 0.22)',
  borderSubtle: 'rgba(214, 168, 79, 0.10)',
  borderSurface: 'rgba(184, 192, 204, 0.12)',

  // ─── Overlays ──────────────────────────────────────────────────────────────
  overlay: 'rgba(7, 17, 31, 0.85)',
  overlayLight: 'rgba(7, 17, 31, 0.60)',
  overlayMedium: 'rgba(7, 17, 31, 0.72)',

  // ─── Absolute ──────────────────────────────────────────────────────────────
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

export const lightColors: typeof darkColors = {
  // ─── Backgrounds ───────────────────────────────────────────────────────────
  rootBg: '#F6F4EE',
  secondaryBg: '#EFECE4',
  cardSurface: '#FFFFFF',
  elevatedSurface: '#FFFFFF',
  inputBg: '#F3F4F6',
  placeholder: '#6B7280',
  skeletonBase: '#E5E7EB',
  skeletonHighlight: '#F3F4F6',
  glassBg: 'rgba(255, 255, 255, 0.90)',
  glassBorderSubtle: 'rgba(17, 24, 39, 0.08)',
  glassBorderNormal: 'rgba(176, 133, 32, 0.30)',
  glassBorderStrong: 'rgba(176, 133, 32, 0.50)',
  hairline: 'rgba(17, 24, 39, 0.08)',
  subtleTint: 'rgba(17, 24, 39, 0.04)',

  // ─── Accent / Brand ────────────────────────────────────────────────────────
  gold: '#B08520',
  onGold: '#07111F',
  goldDim: 'rgba(176, 133, 32, 0.65)',
  goldSubtle: 'rgba(176, 133, 32, 0.12)',
  bronze: '#8F5B24',
  bronzeDim: 'rgba(143, 91, 36, 0.65)',
  switchTrackActive: 'rgba(176, 133, 32, 0.45)',
  switchTrackOff: 'rgba(17, 24, 39, 0.18)',

  // ─── Text ──────────────────────────────────────────────────────────────────
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',

  // ─── Status ────────────────────────────────────────────────────────────────
  safetyGreen: '#059669',
  safetyGreenSubtle: 'rgba(5, 150, 105, 0.12)',
  softWarning: '#DC2626',
  softWarningSubtle: 'rgba(220, 38, 38, 0.10)',
  warningAmber: '#D97706',
  warningAmberSubtle: 'rgba(217, 119, 6, 0.12)',
  errorRed: '#DC2626',
  errorRedSubtle: 'rgba(220, 38, 38, 0.10)',
  infoBlue: '#2563EB',
  infoBlueSubtle: 'rgba(37, 99, 235, 0.10)',

  // ─── Borders ───────────────────────────────────────────────────────────────
  border: 'rgba(176, 133, 32, 0.30)',
  borderSubtle: 'rgba(17, 24, 39, 0.08)',
  borderSurface: 'rgba(17, 24, 39, 0.12)',

  // ─── Overlays ──────────────────────────────────────────────────────────────
  overlay: 'rgba(17, 24, 39, 0.60)',
  overlayLight: 'rgba(17, 24, 39, 0.35)',
  overlayMedium: 'rgba(17, 24, 39, 0.48)',

  // ─── Absolute ──────────────────────────────────────────────────────────────
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

export type ThemeColors = typeof darkColors;

// Backwards-compatible default palette for non-component constants.
export const colors = darkColors;

export type ColorKey = keyof typeof darkColors;

export function getThemeColors(isDark: boolean, highContrast = false): ThemeColors {
  const base = isDark ? darkColors : lightColors;
  if (!highContrast) return base;
  return isDark
    ? {
        ...base,
        rootBg: '#000000',
        cardSurface: '#0A0F1A',
        textPrimary: '#FFFFFF',
        textSecondary: '#E5E7EB',
        textMuted: '#CBD5E1',
        border: 'rgba(214, 168, 79, 0.70)',
        borderSurface: 'rgba(255, 255, 255, 0.35)',
        hairline: 'rgba(255, 255, 255, 0.28)',
      }
    : {
        ...base,
        rootBg: '#FFFFFF',
        cardSurface: '#FFFFFF',
        textPrimary: '#000000',
        textSecondary: '#111827',
        textMuted: '#374151',
        border: 'rgba(138, 100, 12, 0.85)',
        borderSurface: 'rgba(0, 0, 0, 0.45)',
        hairline: 'rgba(0, 0, 0, 0.28)',
      };
}

export function useThemeColors() {
  const isDark = useUIStore((s) => s.isDarkMode);
  const highContrast = useUIStore((s) => s.highContrast);
  const preference = useUIStore((s) => s.themePreference);
  const palette = useMemo(() => getThemeColors(isDark, highContrast), [isDark, highContrast]);
  return {
    preference,
    isDark,
    highContrast,
    colors: palette,
  };
}

export function useTextScale(): {
  textSize: TextSize;
  scale: number;
  fontSize: (base: number) => number;
  maxFontSizeMultiplier: number;
} {
  const rawTextSize = useUIStore((s) => s.textSize);
  const textSize: TextSize =
    rawTextSize && TEXT_SCALE_MAP && rawTextSize in TEXT_SCALE_MAP ? rawTextSize : 'Default';
  const scale = (TEXT_SCALE_MAP && TEXT_SCALE_MAP[textSize]) ?? 1.0;
  const maxFontSizeMultiplier =
    typeof getSafeMaxFontSizeMultiplier === 'function'
      ? getSafeMaxFontSizeMultiplier(textSize)
      : 1.45;
  return useMemo(
    () => ({
      textSize,
      scale,
      fontSize: (base: number) => Math.round(base * scale),
      maxFontSizeMultiplier,
    }),
    [textSize, scale, maxFontSizeMultiplier],
  );
}

export function useThemedStyles<T>(
  factory: (colors: ThemeColors, isDark: boolean) => T,
): T {
  const { colors: palette, isDark } = useThemeColors();
  return useMemo(() => factory(palette, isDark), [factory, palette, isDark]);
}
