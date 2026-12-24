/**
 * CoBuddy Companion App — Settings Store (Zustand)
 * Single source of truth for Notification Preferences and Privacy Controls.
 * UI preferences (dark mode, language, text size) live in uiStore to avoid duplication.
 */

import {create} from 'zustand';

// ─── Notification Preferences ─────────────────────────────────────────────────

export interface NotificationPrefs {
  [key: string]:     boolean; // index signature — allows state[item.key] lookups
  // Booking Requests
  new_booking_push:  boolean;
  new_booking_email: boolean;
  cancellations:     boolean;
  // Active Sessions & Safety
  session_reminder:  boolean;
  safety_alerts:     boolean; // always true — cannot be disabled
  // Earnings & Payouts
  payout_confirm:    boolean;
  earnings_summary:  boolean;
  // Marketing & Updates
  news_tips:         boolean;
  promo_email:       boolean;
}

// ─── Privacy Settings ─────────────────────────────────────────────────────────

export interface PrivacySettings {
  showAge:       boolean; // Show companion's exact age on profile
  allowPromo:    boolean; // Allow promotional messages from CoBuddy
  showInSearch:  boolean; // Allow profile to appear in search results
}

// ─── Store Interface ──────────────────────────────────────────────────────────

interface SettingsState {
  notificationPrefs: NotificationPrefs;
  privacySettings:   PrivacySettings;

  updateNotificationPrefs: (updates: Partial<NotificationPrefs>) => Promise<void>;
  updatePrivacySettings:   (updates: Partial<PrivacySettings>)   => Promise<void>;
  fetchSettings:           () => Promise<void>;
  resetSettings:           () => void;
}

// ─── Default state ────────────────────────────────────────────────────────────
// safety_alerts is always ON (locked). showInSearch defaults ON (visible to customers).

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  new_booking_push:  true,
  new_booking_email: true,
  cancellations:     true,
  session_reminder:  true,
  safety_alerts:     true,  // locked — always true
  payout_confirm:    true,
  earnings_summary:  true,
  news_tips:         true,
  promo_email:       false, // off by default
};

const DEFAULT_PRIVACY: PrivacySettings = {
  showAge:      true,
  allowPromo:   false,
  showInSearch: true,
};

// ─── Store ────────────────────────────────────────────────────────────────────

export const useSettingsStore = create<SettingsState>((set, get) => ({
  notificationPrefs: DEFAULT_NOTIF_PREFS,
  privacySettings:   DEFAULT_PRIVACY,

  updateNotificationPrefs: async updates => {
    const previous = get().notificationPrefs;
    set(state => ({
      notificationPrefs: {
        ...state.notificationPrefs,
        ...updates,
        safety_alerts: true,
      },
    }));
    try {
      const { SettingsService } = require('../../services/api/services/settings.service');
      await SettingsService.updateNotificationPrefs({ ...updates, safety_alerts: true });
    } catch (e) {
      set({ notificationPrefs: previous });
      throw e;
    }
  },

  updatePrivacySettings: async updates => {
    const previous = get().privacySettings;
    set(state => ({
      privacySettings: {...state.privacySettings, ...updates},
    }));
    try {
      const { SettingsService } = require('../../services/api/services/settings.service');
      await SettingsService.updatePrivacySettings(updates);
    } catch (e) {
      set({ privacySettings: previous });
      throw e;
    }
  },
  
  fetchSettings: async () => {
    try {
      const { SettingsService } = require('../../services/api/services/settings.service');
      const raw: any = await SettingsService.getSettings();
      const payload = raw?.settings ?? raw ?? {};
      set({
        notificationPrefs: { ...DEFAULT_NOTIF_PREFS, ...(payload.notificationPrefs || {}) },
        privacySettings: { ...DEFAULT_PRIVACY, ...(payload.privacySettings || {}) }
      });
    } catch (e) {
      // Ignore transient fetch error
    }
  },

  resetSettings: () => {
    set({
      notificationPrefs: { ...DEFAULT_NOTIF_PREFS },
      privacySettings: { ...DEFAULT_PRIVACY },
    });
  },
}));
