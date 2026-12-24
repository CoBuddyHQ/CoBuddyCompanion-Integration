/**
 * CoBuddy Companion App — UI Store (Zustand)
 * Global UI state: loading, toasts, modals, network status,
 * and app-wide display preferences (light/dark/system theme, language, text size, high contrast).
 */

import { Appearance, NativeModules, Platform, type ColorSchemeName } from 'react-native';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18next from 'i18next';

export const UI_PREFS_KEY = '@cobuddy_companion_ui_prefs';

export type ThemePreference = 'light' | 'dark' | 'system';

export function resolveCompanionIsDark(
  preference: ThemePreference,
  systemScheme?: ColorSchemeName | null,
): boolean {
  if (preference === 'light') return false;
  if (preference === 'dark') return true;
  const scheme = systemScheme ?? Appearance.getColorScheme?.();
  return scheme !== 'light';
}

export function syncCompanionAndroidSystemBars(isDark: boolean) {
  if (Platform.OS !== 'android') return;
  const navColor = isDark ? '#07111F' : '#F6F4EE';
  try {
    NativeModules?.CoBuddySystemUi?.setSystemBars?.(isDark, navColor);
  } catch {
    // Graceful no-op on older APKs without native module rebuild
  }
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';
export type AppLanguage = 'en' | 'hi' | 'mr' | 'gu' | 'ta';
export type TextSize = 'Small' | 'Default' | 'Large' | 'Extra Large';

export const TEXT_SCALE_MAP: Record<TextSize, number> = {
  Small: 0.9,
  Default: 1.0,
  Large: 1.15,
  'Extra Large': 1.3,
};

/**
 * Compute a safe maxFontSizeMultiplier so Android system font scaling is
 * respected at Default/Small sizes without double-scaling on top of the
 * in-app Text Size preference (caps combined scale near 1.45×).
 *
 * React Native renders: (base * desired) * min(osScale, maxFontSizeMultiplier).
 * Using targetMax / desired guarantees:
 * - Default (1.0): allows OS scaling up to 1.45× instead of clamping to 1.0×
 * - Large (1.15): caps OS multiplier at 1.26× so combined scale <= 1.45×
 * - Extra Large (1.3): caps OS multiplier at 1.12× so combined scale <= 1.45×
 */
export function getSafeMaxFontSizeMultiplier(textSize: TextSize): number {
  const targetMax = 1.45;
  const desired = Math.max(0.5, TEXT_SCALE_MAP[textSize] ?? 1.0);
  return Math.max(1.0, Number((targetMax / desired).toFixed(2)));
}

export function computeScaledFontSize(baseSize: number, textSize: TextSize): number {
  const scale = TEXT_SCALE_MAP[textSize] ?? 1.0;
  return Math.round(baseSize * scale);
}

function applyI18nLanguage(lang: string) {
  if (!i18next?.isInitialized) return;
  const target = i18next.hasResourceBundle?.(lang, 'translation') ? lang : 'en';
  if (i18next.language !== target) {
    try {
      void i18next.changeLanguage?.(target)?.catch?.(() => {});
    } catch {
      // Safe no-op if i18next is not ready in isolated unit tests
    }
  }
}

let _uiPrefsWriteChain: Promise<void> = Promise.resolve();

function persistUiPrefs(
  patch: Partial<{
    isDarkMode: boolean;
    themePreference: ThemePreference;
    language: AppLanguage;
    textSize: TextSize;
    highContrast: boolean;
  }>,
) {
  _uiPrefsWriteChain = _uiPrefsWriteChain
    .then(async () => {
      const raw = await AsyncStorage?.getItem?.(UI_PREFS_KEY);
      const cur = raw ? JSON.parse(raw) : {};
      await AsyncStorage?.setItem?.(UI_PREFS_KEY, JSON.stringify({ ...cur, ...patch }));
    })
    .catch(() => {});
}

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface UIState {
  isLoading: boolean;
  loadingMessage: string;
  toasts: Toast[];
  networkStatus: 'online' | 'offline';
  activeModal: string | null;

  // ─── Display Preferences ──────────────────────────────────────────────────
  hydrated: boolean;
  themePreference: ThemePreference;
  isDarkMode: boolean;
  language: AppLanguage;
  textSize: TextSize;
  highContrast: boolean;
  hydrate: () => Promise<void>;

  // Actions — system
  setLoading: (val: boolean, message?: string) => void;
  showToast: (type: ToastType, message: string, duration?: number) => void;
  dismissToast: (id: string) => void;
  setNetworkStatus: (status: 'online' | 'offline') => void;
  setActiveModal: (modal: string | null) => void;

  // Actions — display preferences
  setThemePreference: (pref: ThemePreference) => void;
  syncSystemScheme: (scheme: ColorSchemeName | null | undefined) => void;
  setDarkMode: (val: boolean) => void;
  setLanguage: (lang: AppLanguage) => void;
  setTextSize: (size: TextSize) => void;
  setHighContrast: (val: boolean) => void;
}

let toastCounter = 0;
let appearanceSub: { remove?: () => void } | null = null;

function ensureAppearanceListener() {
  if (appearanceSub || typeof Appearance?.addChangeListener !== 'function') {
    return;
  }
  appearanceSub = Appearance.addChangeListener(({ colorScheme }) => {
    useUIStore.getState().syncSystemScheme(colorScheme);
  });
}

export const useUIStore = create<UIState>((set, get) => ({
  isLoading: false,
  loadingMessage: '',
  toasts: [],
  networkStatus: 'online',
  activeModal: null,

  hydrated: false,
  themePreference: 'system',
  isDarkMode: resolveCompanionIsDark('system'),
  language: 'en',
  textSize: 'Default',
  highContrast: false,

  hydrate: async () => {
    ensureAppearanceListener();
    try {
      const raw = await AsyncStorage?.getItem?.(UI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const pref: ThemePreference =
          parsed.themePreference === 'light' ||
          parsed.themePreference === 'dark' ||
          parsed.themePreference === 'system'
            ? parsed.themePreference
            : typeof parsed.isDarkMode === 'boolean'
              ? parsed.isDarkMode
                ? 'dark'
                : 'light'
              : 'system';
        const resolvedDark = resolveCompanionIsDark(pref);
        const nextLang: AppLanguage =
          parsed.language === 'hi' || parsed.language === 'en' ? parsed.language : 'en';
        const validSizes: TextSize[] = ['Small', 'Default', 'Large', 'Extra Large'];
        const nextSize: TextSize = validSizes.includes(parsed.textSize)
          ? parsed.textSize
          : 'Default';
        set({
          hydrated: true,
          themePreference: pref,
          isDarkMode: resolvedDark,
          language: nextLang,
          textSize: nextSize,
          ...(typeof parsed.highContrast === 'boolean' ? { highContrast: parsed.highContrast } : {}),
        });
        applyI18nLanguage(nextLang);
        syncCompanionAndroidSystemBars(resolvedDark);
        return;
      }
    } catch {}
    const resolvedDark = resolveCompanionIsDark('system');
    set({ hydrated: true, themePreference: 'system', isDarkMode: resolvedDark });
    applyI18nLanguage('en');
    syncCompanionAndroidSystemBars(resolvedDark);
  },

  setLoading: (val, message = '') => set({ isLoading: val, loadingMessage: message }),

  showToast: (type, message, duration = 3000) => {
    const id = `toast_${++toastCounter}_${Date.now()}`;
    set((state) => ({ toasts: [...state.toasts, { id, type, message, duration }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, duration);
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  setNetworkStatus: (status) => set({ networkStatus: status }),
  setActiveModal: (modal) => set({ activeModal: modal }),

  setThemePreference: (pref) => {
    const resolvedDark = resolveCompanionIsDark(pref);
    set({ themePreference: pref, isDarkMode: resolvedDark });
    syncCompanionAndroidSystemBars(resolvedDark);
    persistUiPrefs({ themePreference: pref, isDarkMode: resolvedDark });
    ensureAppearanceListener();
  },

  syncSystemScheme: (scheme) => {
    if (get().themePreference !== 'system') return;
    const resolvedDark = resolveCompanionIsDark('system', scheme);
    if (resolvedDark !== get().isDarkMode) {
      set({ isDarkMode: resolvedDark });
      syncCompanionAndroidSystemBars(resolvedDark);
    }
  },

  setDarkMode: (val) => {
    get().setThemePreference(val ? 'dark' : 'light');
  },
  setLanguage: (lang) => {
    set({ language: lang });
    applyI18nLanguage(lang);
    persistUiPrefs({ language: lang });
  },
  setTextSize: (size) => {
    set({ textSize: size });
    persistUiPrefs({ textSize: size });
  },
  setHighContrast: (val) => {
    set({ highContrast: val });
    persistUiPrefs({ highContrast: val });
  },
}));
