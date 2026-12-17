/**
 * CoBuddy Companion Firebase & Push Notification helpers.
 * - Sign-in uses AuthService + Companion Backend; phone-auth helpers below are separate.
 * - Push messaging supports foreground dark-gold banner + real Android system-tray
 *   notifications + top-level background/quit handler + tap deep-linking.
 */

import { Platform } from 'react-native';
import { NotificationsService } from '../api/services/index';
import {
  clearSystemTrayNotifications,
  consumeInitialNativeNotification,
  requestOsNotificationPermission,
  showSystemTrayNotification,
  subscribeNativeNotificationTaps,
} from '../notifications/notificationBridge';
import {
  presentIncomingNotification,
  routeNotificationTap,
} from '../notifications/notificationRouter';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FcmNotification {
  title?: string;
  body?: string;
  data?: Record<string, string>;
}

// ─── Firebase Module Loader (lazy — avoids crash if google-services.json missing) ──

let _messaging: any = null;
let _auth: any = null;

async function getMessaging() {
  if (_messaging) return _messaging;
  try {
    const appMod = require('@react-native-firebase/app');
    const apps = appMod.default?.apps ?? appMod?.apps;
    if (!apps || apps.length === 0) {
      return null;
    }
    const mod = require('@react-native-firebase/messaging');
    _messaging = mod.default ?? mod;
    return _messaging;
  } catch {
    return null;
  }
}

async function getAuth() {
  if (_auth) return _auth;
  try {
    const appMod = require('@react-native-firebase/app');
    const apps = appMod.default?.apps ?? appMod?.apps;
    if (!apps || apps.length === 0) {
      return null;
    }
    const mod = require('@react-native-firebase/auth');
    _auth = mod.default ?? mod;
    return _auth;
  } catch {
    return null;
  }
}

/**
 * MUST be called at top-level index.js BEFORE AppRegistry.registerComponent.
 * Safely no-ops if Firebase default app / google-services.json is not configured yet.
 */
export function registerCompanionBackgroundMessageHandler(): void {
  try {
    const appMod = require('@react-native-firebase/app');
    const apps = appMod.default?.apps ?? appMod?.apps;
    if (!apps || apps.length === 0) return;
    const mod = require('@react-native-firebase/messaging');
    const messaging = mod.default ?? mod;
    messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
      // Data-only messages do not auto-display on Android; surface them in the system tray.
      if (!remoteMessage?.notification && (remoteMessage?.data?.title || remoteMessage?.data?.body)) {
        await showSystemTrayNotification({
          id: remoteMessage?.messageId,
          title: String(remoteMessage.data.title || 'CoBuddy'),
          body: String(remoteMessage.data.body || ''),
          category: String(remoteMessage.data.category || remoteMessage.data.type || 'system'),
          data: remoteMessage.data,
        });
      }
    });
  } catch {
    // Firebase native app not configured yet — safe no-op
  }
}

// ─── FCM Service ──────────────────────────────────────────────────────────────

class FirebaseService {
  private fcmToken: string | null = null;
  private isConfigured = false;
  private unsubscribeForeground: (() => void) | null = null;
  private unsubscribeTokenRefresh: (() => void) | null = null;
  private unsubscribeOpenedApp: (() => void) | null = null;
  private unsubscribeNativeTap: (() => void) | null = null;
  private onNotificationCallback: ((notif: FcmNotification) => void) | null = null;

  hasFirebaseApp(): boolean {
    return this.isConfigured;
  }

  /**
   * Initialize push notifications after authentication succeeds.
   */
  async initialize(onNotification?: (notif: FcmNotification) => void): Promise<void> {
    try {
      this.onNotificationCallback = onNotification ?? null;

      // Always wire native Android notification tap listener (works for local + FCM trays)
      this.unsubscribeNativeTap?.();
      this.unsubscribeNativeTap = subscribeNativeNotificationTaps((data) => {
        routeNotificationTap(data);
      });
      const initialNative = await consumeInitialNativeNotification();
      if (initialNative) {
        routeNotificationTap(initialNative);
      }

      const messaging = await getMessaging();
      if (!messaging) {
        this.isConfigured = false;
        return;
      }
      this.isConfigured = true;

      await this.requestPermission();
      await this.registerFcmToken();
      this.setupForegroundHandler();
      this.setupOpenHandlers();
    } catch {
      console.warn('[Firebase] Service initialization skipped.');
    }
  }

  /**
   * Request OS notification permission (Android 13+ POST_NOTIFICATIONS + iOS).
   */
  async requestPermission(): Promise<boolean> {
    if (Platform.OS === 'android') {
      const status = await requestOsNotificationPermission();
      if (status !== 'granted' && status !== 'not-required') {
        return false;
      }
    }

    const messaging = await getMessaging();
    if (!messaging) return Platform.OS === 'android';

    try {
      const authStatus = await messaging().requestPermission();
      return (
        authStatus === messaging.AuthorizationStatus?.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus?.PROVISIONAL ||
        authStatus === 1 ||
        authStatus === 2
      );
    } catch {
      return false;
    }
  }

  /**
   * Get FCM device token and register with backend (`push_tokens` table).
   */
  async registerFcmToken(): Promise<string | null> {
    const messaging = await getMessaging();
    if (!messaging) return null;

    try {
      const token = await messaging().getToken();
      if (token && token !== this.fcmToken) {
        this.fcmToken = token;
        const platform = Platform.OS === 'ios' ? 'ios' : 'android';
        await NotificationsService.registerPushToken(token, platform);
      }
      return token;
    } catch {
      return null;
    }
  }

  /**
   * Foreground push handler: updates store + displays CoBuddy heads-up banner.
   */
  setupForegroundHandler(): void {
    getMessaging().then((messaging) => {
      if (!messaging) return;
      this.unsubscribeForeground?.();
      this.unsubscribeTokenRefresh?.();

      this.unsubscribeForeground = messaging().onMessage(async (remoteMessage: any) => {
        const title = remoteMessage?.notification?.title || remoteMessage?.data?.title;
        const body = remoteMessage?.notification?.body || remoteMessage?.data?.body || '';
        const data = (remoteMessage?.data || {}) as Record<string, string>;
        const notif: FcmNotification = { title, body, data };
        this.onNotificationCallback?.(notif);
        if (title) {
          presentIncomingNotification({
            id: remoteMessage?.messageId || data.notificationId || `fcm-${Date.now()}`,
            title: String(title),
            body: String(body),
            category: String(data.category || data.type || 'system'),
            data,
          });
        }
      });

      this.unsubscribeTokenRefresh = messaging().onTokenRefresh(async (newToken: string) => {
        if (!newToken) return;
        this.fcmToken = newToken;
        const platform = Platform.OS === 'ios' ? 'ios' : 'android';
        await NotificationsService.registerPushToken(newToken, platform).catch(() => {});
      });
    });
  }

  /**
   * Handle user tapping a push notification from background or quit state.
   */
  setupOpenHandlers(): void {
    getMessaging().then((messaging) => {
      if (!messaging) return;
      this.unsubscribeOpenedApp?.();

      messaging()
        .getInitialNotification()
        .then((remoteMessage: any) => {
          if (remoteMessage?.data) {
            routeNotificationTap(remoteMessage.data);
          }
        })
        .catch(() => {});

      this.unsubscribeOpenedApp = messaging().onNotificationOpenedApp((remoteMessage: any) => {
        if (remoteMessage?.data) {
          routeNotificationTap(remoteMessage.data);
        }
      });
    });
  }

  async refreshToken(): Promise<string | null> {
    this.fcmToken = null;
    return this.registerFcmToken();
  }

  cleanup(): void {
    this.unsubscribeForeground?.();
    this.unsubscribeForeground = null;
    this.unsubscribeTokenRefresh?.();
    this.unsubscribeTokenRefresh = null;
    this.unsubscribeOpenedApp?.();
    this.unsubscribeOpenedApp = null;
    this.unsubscribeNativeTap?.();
    this.unsubscribeNativeTap = null;
    this.fcmToken = null;
    this.onNotificationCallback = null;
    void clearSystemTrayNotifications();
  }

  // ─── Firebase Phone Auth (unused by current OTP flow) ───────────────────────

  async sendPhoneOtp(phoneNumber: string): Promise<any | null> {
    const auth = await getAuth();
    if (!auth) return null;
    try {
      return await auth().signInWithPhoneNumber(phoneNumber);
    } catch {
      return null;
    }
  }

  async verifyPhoneOtp(confirmation: any, otp: string): Promise<any | null> {
    if (!confirmation) return null;
    try {
      const userCredential = await confirmation.confirm(otp);
      const idToken = await userCredential.user.getIdToken();
      return { idToken, uid: userCredential.user.uid };
    } catch {
      return null;
    }
  }
}

export const firebaseService = new FirebaseService();
