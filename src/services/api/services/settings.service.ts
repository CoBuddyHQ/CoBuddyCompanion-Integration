/**
 * CoBuddy Companion — Settings API Service
 * Wraps all /companion/settings/* endpoints.
 */

import { apiGet, apiPut, apiPost } from '../client';
import { Endpoints } from '../endpoints';
import type { NotificationPrefs, PrivacySettings } from '../../../store/slices/settingsStore';

export const SettingsService = {
  getSettings: () =>
    apiGet<any>(Endpoints.ACCOUNT.SETTINGS),

  updateNotificationPrefs: (dto: Partial<NotificationPrefs>) =>
    apiPut(Endpoints.ACCOUNT.NOTIFICATION_PREFS, dto),

  updatePrivacySettings: (dto: Partial<PrivacySettings>) =>
    apiPut(Endpoints.ACCOUNT.PRIVACY_CONTROLS, dto),

  changePin: (currentPin: string, newPin: string) =>
    apiPost<{ success: boolean; message: string }>(Endpoints.SETTINGS.CHANGE_PIN, { currentPin, newPin }),

  deleteAccount: () =>
    apiPost<{ success: boolean; message: string }>(Endpoints.SETTINGS.ACCOUNT_DELETE, {}),
};

