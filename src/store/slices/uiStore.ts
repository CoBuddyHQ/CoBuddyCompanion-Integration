/**
 * CoBuddy Companion App — UI Store (Zustand)
 * Global UI state: loading, toasts, modals, network status,
 * and app-wide display preferences (dark mode, language, text size).
 */

import {create} from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UI_PREFS_KEY = '@cobuddy_companion_ui_prefs';

function persistUiPrefs(patch: Partial<{isDarkMode: boolean; language: AppLanguage; textSize: TextSize; highContrast: boolean}>) {
  try {
    AsyncStorage?.getItem?.(UI_PREFS_KEY)
      ?.then((raw) => {
        const cur = raw ? JSON.parse(raw) : {};
        return AsyncStorage?.setItem?.(UI_PREFS_KEY, JSON.stringify({ ...cur, ...patch }));
      })
      ?.catch?.(() => {});
  } catch {}
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';
export type AppLanguage = 'en' | 'hi' | 'mr' | 'gu' | 'ta';
export type TextSize = 'Small' | 'Default' | 'Large';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface UIState {
  isLoading:     boolean;
  loadingMessage: string;
  toasts:        Toast[];
  networkStatus: 'online' | 'offline';
  activeModal:   string | null;

  // ─── Display Preferences ──────────────────────────────────────────────────
  hydrated:      boolean;
  isDarkMode:    boolean;
  language:      AppLanguage;
  textSize:      TextSize;
  highContrast:  boolean;
  hydrate:       () => Promise<void>;

  // Actions — system
  setLoading:       (val: boolean, message?: string) => void;
  showToast:        (type: ToastType, message: string, duration?: number) => void;
  dismissToast:     (id: string) => void;
  setNetworkStatus: (status: 'online' | 'offline') => void;
  setActiveModal:   (modal: string | null) => void;

  // Actions — display preferences
  setDarkMode:    (val: boolean)       => void;
  setLanguage:    (lang: AppLanguage)  => void;
  setTextSize:    (size: TextSize)     => void;
  setHighContrast:(val: boolean)       => void;
}

let toastCounter = 0;

export const useUIStore = create<UIState>(set => ({
  isLoading:      false,
  loadingMessage: '',
  toasts:         [],
  networkStatus:  'online',
  activeModal:    null,

  // Display preferences — defaults
  hydrated:     false,
  isDarkMode:   true,      // App is dark-first
  language:     'en',
  textSize:     'Default',
  highContrast: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage?.getItem?.(UI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        set({
          hydrated: true,
          ...(typeof parsed.isDarkMode === 'boolean' ? {isDarkMode: parsed.isDarkMode} : {}),
          ...(parsed.language ? {language: parsed.language} : {}),
          ...(parsed.textSize ? {textSize: parsed.textSize} : {}),
          ...(typeof parsed.highContrast === 'boolean' ? {highContrast: parsed.highContrast} : {}),
        });
        return;
      }
    } catch {}
    set({hydrated: true});
  },

  setLoading: (val, message = '') => set({isLoading: val, loadingMessage: message}),

  showToast: (type, message, duration = 3000) => {
    const id = `toast_${++toastCounter}_${Date.now()}`;
    set(state => ({toasts: [...state.toasts, {id, type, message, duration}]}));
    // Auto-dismiss
    setTimeout(() => {
      set(state => ({toasts: state.toasts.filter(t => t.id !== id)}));
    }, duration);
  },

  dismissToast: id =>
    set(state => ({toasts: state.toasts.filter(t => t.id !== id)})),

  setNetworkStatus: status => set({networkStatus: status}),
  setActiveModal:   modal  => set({activeModal: modal}),

  // Display preference setters
  setDarkMode: val => {
    set({isDarkMode: val});
    persistUiPrefs({isDarkMode: val});
  },
  setLanguage: lang => {
    set({language: lang});
    persistUiPrefs({language: lang});
  },
  setTextSize: size => {
    set({textSize: size});
    persistUiPrefs({textSize: size});
  },
  setHighContrast: val => {
    set({highContrast: val});
    persistUiPrefs({highContrast: val});
  },
}));

try {
  AsyncStorage?.getItem?.(UI_PREFS_KEY)
    ?.then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      useUIStore.setState({
        ...(typeof parsed.isDarkMode === 'boolean' ? {isDarkMode: parsed.isDarkMode} : {}),
        ...(parsed.language ? {language: parsed.language} : {}),
        ...(parsed.textSize ? {textSize: parsed.textSize} : {}),
        ...(typeof parsed.highContrast === 'boolean' ? {highContrast: parsed.highContrast} : {}),
      });
    })
    ?.catch?.(() => {});
} catch {}
