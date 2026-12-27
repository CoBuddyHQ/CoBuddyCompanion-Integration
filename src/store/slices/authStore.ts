/**
 * CoBuddy Companion App — Auth Store (Zustand)
 * ✅ INTEGRATED: Real API calls via AuthService.
 * Manages authentication state, tokens, PIN, biometric.
 * PRIVACY: No raw credentials stored. Tokens only. All PII masked.
 */

import {
  usesMsg91Widget, sendWidgetOtp, resendWidgetOtp, verifyWidgetOtp,
} from '../../services/api/services/msg91-widget';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureApiClient } from '../../services/api/client';
import { AuthService } from '../../services/api/services/auth.service';
import { KycService, ProfileService } from '../../services/api/services';
import { MasterDataService } from '../../services/api/services/masterData.service';
import { maskPhone } from '../../utils/masking';
import { useApplicationStore } from './applicationStore';
import { useProfileStore } from './profileStore';
import { useSessionStore } from './sessionStore';
import { useRequestStore } from './requestStore';
import { useEarningsStore } from './earningsStore';
import { useNotificationStore } from './notificationStore';
import { useAvailabilityStore } from './availabilityStore';
import { useReviewsStore } from './reviewsStore';
import { useSafetyStore } from './safetyStore';
import { useSupportStore } from './supportStore';
import { useTrainingStore } from './trainingStore';
import { useTrustStore } from './trustStore';
import { useSettingsStore } from './settingsStore';
import { queryClient } from '../../services/serverState';
import { Routes } from '../../navigation/routes';
import { FlowTracker } from '../../services/flowTracker';

function resetCompanionAccountStores(): void {
  useProfileStore.getState().clearProfile();
  useSessionStore.setState({
    upcomingSessions: [],
    sessionHistory: [],
    activeSession: null,
    liveElapsedSeconds: 0,
    safetyTimerActive: false,
    nextCheckInAt: null,
    chatMessages: [],
  });
  useRequestStore.setState({
    pendingRequests: [],
    reviewedRequests: [],
    selectedRequest: null,
    unreadCount: 0,
  });
  useEarningsStore.setState({
    availableBalance: 0,
    pendingClearance: 0,
    lifetimeEarnings: 0,
    recentTransactions: [],
  });
  useNotificationStore.setState({
    notifications: [],
    unreadCount: 0,
  });
  useAvailabilityStore.setState({
    isAvailable: false,
    vacationMode: { enabled: false, awayFrom: '', returnOn: '' },
    dateOverrides: [],
    slots: [],
    isLoading: false,
    error: null,
  });
  useReviewsStore.setState({
    reviews: [],
    ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    isLoading: false,
    error: null,
  });
  useSafetyStore.setState({
    sosStatus: 'idle',
    sosTriggeredAt: null,
    timer: {
      status: 'idle',
      durationMinutes: 0,
      startedAt: null,
      expiresAt: null,
      sessionId: null,
    },
    trustedContacts: [],
    incidentReports: [],
    blockedCustomers: [],
    currentVenueApproved: false,
    currentVenueName: null,
    isLoadingContacts: false,
    error: null,
  });
  useSupportStore.setState({
    tickets: [],
    disputes: [],
    liveChatMessages: [],
    isLoading: false,
    error: null,
  });
  useTrustStore.setState({
    score: 0,
    responseRate: 0,
    cancellationRate: 0,
    completedTasks: [],
    unlockedBadges: [],
    isLoading: false,
    error: null,
  });
  useTrainingStore.setState({
    completedLessons: [],
    isLoading: false,
    error: null,
  });
  // Always clear onboarding/KYC wizard state so a new Companion never inherits the prior user's 100% progress.
  useApplicationStore.getState().resetApplication();
  useSettingsStore.getState().resetSettings();
  void queryClient.clearAll();
}

let _restoreAuthInFlight: Promise<void> | null = null;

type ProgressFallback = {
  termsAccepted?: boolean;
  verificationStatus?: string;
  profileStatus?: string;
};

async function syncProgressWithBackend(fallback?: ProgressFallback): Promise<AuthStatus> {
  try {
    // /companion/profile already includes onboardingStatus; avoid hitting KYC status separately unless missing
    const profile = await ProfileService.getProfile(true).catch(() => null);
    let onboardingStatus = (profile as any)?.onboardingStatus ?? null;
    if (!onboardingStatus && profile !== null) {
      const kycRes = await KycService.getKycStatus().catch(() => null);
      onboardingStatus = kycRes?.onboardingStatus ?? null;
    }

    const appStore = useApplicationStore.getState();
    if (profile) {
      if (profile.companionId !== useAuthStore.getState().companionId) return 'onboarding';
      useProfileStore.getState().setProfile(profile);
      // Restore saved fields even when the user still needs to accept terms.
      if (onboardingStatus) appStore.hydrateOnboardingStatus(onboardingStatus);
      appStore.hydrateProfileData(profile);
    }

    if (!onboardingStatus) {
      // Transient backend/network failure must not kick an already-onboarded companion back to Terms.
      if (fallback?.termsAccepted) {
        const status = (fallback.verificationStatus || fallback.profileStatus || '').toLowerCase();
        if (['approved', 'published', 'active'].includes(status)) return 'active';
        if (['pending_review', 'submitted', 'under_review', 'pending'].includes(status)) return 'pending_verification';
        return 'applying';
      }
      const cachedStatus = await AsyncStorage.getItem(K.AUTH_STATUS).catch(() => null);
      if (cachedStatus === 'active' || cachedStatus === 'approved' || cachedStatus === 'published') return 'active';
      if (cachedStatus === 'pending_verification' || cachedStatus === 'submitted' || cachedStatus === 'under_review') {
        return 'pending_verification';
      }
      if (cachedStatus === 'applying') return 'applying';
      return 'onboarding';
    }
    
    // Check authoritative terms acceptance from backend
    // TODO: confirm exact field names with backend team; these are currently speculative guesses.
    const termsAccepted = !!(
      onboardingStatus.termsAccepted ||
      (profile as any)?.boundariesAccepted ||
      (profile as any)?.termsAccepted ||
      fallback?.termsAccepted
    );

    if (!termsAccepted) {
      return 'onboarding';
    }
    
    const verificationStatus = (onboardingStatus.verificationStatus || fallback?.verificationStatus || '').toLowerCase();
    const applicationStatus = (onboardingStatus.applicationStatus || fallback?.profileStatus || '').toLowerCase();

    // 2. Companion is verified/approved → Main Dashboard
    if (
      verificationStatus === 'approved' ||
      applicationStatus === 'approved' ||
      applicationStatus === 'published' ||
      applicationStatus === 'active'
    ) {
      return 'active';
    }

    // 2b. Submitted / pending review → VerificationNavigator (never MainApp before approval)
    if (
      verificationStatus === 'pending_review' ||
      verificationStatus === 'submitted' ||
      verificationStatus === 'under_review' ||
      applicationStatus === 'submitted' ||
      applicationStatus === 'under_review' ||
      applicationStatus === 'pending_review'
    ) {
      return 'pending_verification';
    }

    // 3. Rejected Application → VerificationNavigator (hosts RESUBMIT_VERIFICATION)
    if (verificationStatus === 'rejected' || applicationStatus === 'rejected') {
      appStore.setApplicationEntryRoute(Routes.RESUBMIT_VERIFICATION as any);
      return 'pending_verification';
    }

    // 5. Still applying — use backend resume route or default to JOURNEY_INTRO
    const VALID_APP_ROUTES = [
      Routes.JOURNEY_INTRO,
      Routes.ELIGIBILITY_CONFIRMATION,
      Routes.BASIC_DETAILS,
      Routes.BIO_INTRODUCTION,
      Routes.BACKGROUND_DECLARATION,
      Routes.EXPERIENCE_CATEGORIES,
      Routes.INTERESTS_PERSONALITY,
      Routes.WORK_PREFERENCE,
      Routes.CITY_SERVICE_AREA,
      Routes.SERVICE_STYLE_PREFERENCES,
      Routes.PUBLIC_VENUE_PREFERENCE,
      Routes.BOUNDARIES_SAFETY,
      Routes.COMPANION_PRICING,
      Routes.LANGUAGES_SELECTION,
      Routes.PROFILE_PHOTO_UPLOAD,
      Routes.GOVERNMENT_ID_TYPE,
      Routes.GOVERNMENT_ID_UPLOAD,
      Routes.SELFIE_CAPTURE,
      Routes.LIVENESS_DETECTION,
      Routes.ADDRESS_VERIFICATION,
      Routes.PAN_TAX_DETAILS,
      Routes.ADD_BANK_ACCOUNT,
      Routes.BANK_ACCOUNT_VERIFICATION,
      Routes.UPI_DETAILS,
      Routes.PROFILE_SETUP_INTRO,
      Routes.PROFILE_COMPLETION_CHECKLIST,
      Routes.APPLICATION_PROGRESS,
      Routes.APPLICATION_REVIEW_INFO,
      Routes.SUBMIT_PROFILE_FOR_APPROVAL,
      Routes.APPLICATION_SAVED_DRAFT,
    ];
    if (onboardingStatus.hasStarted && onboardingStatus.resumeRoute && VALID_APP_ROUTES.includes(onboardingStatus.resumeRoute as any)) {
      appStore.setApplicationEntryRoute(onboardingStatus.resumeRoute as any);
    } else {
      appStore.setApplicationEntryRoute(Routes.JOURNEY_INTRO as any);
    }

    return 'applying';
  } catch {
    return 'applying';
  }
}





export type AuthStatus =
  | 'unauthenticated'       // Not logged in
  | 'onboarding'            // Auth done, onboarding (CPN-010→012) in progress
  | 'applying'              // Onboarding done, KYC/application in progress
  | 'pending_verification'  // Application submitted, awaiting review
  | 'active'                // Verified companion, full access
  | 'suspended'             // Account suspended
  | 'deactivated';          // Account deactivated

const K = {
  TOKEN:        '@cb:at',
  REFRESH:      '@cb:rt',
  COMPANION_ID: '@cb:cid',
  AUTH_STATUS:  '@cb:as',
};

interface AuthState {
  authStatus: AuthStatus;
  companionId: string | null;
  token: string | null;
  refreshToken: string | null;
  pinSet: boolean;
  biometricEnabled: boolean;
  maskedPhone: string | null;     // e.g. +91 ••••••7890
  hasCompletedOnboarding: boolean;
  isLoading: boolean;
  error: string | null;

  // ── API Actions ────────────────────────────────────────────────────────────
  sendOtp: (phone: string, resend?: boolean) => Promise<{
    autoVerified?: boolean;
    isNewCompanion?: boolean;
    profileStatus?: string;
    hasPIN?: boolean;
  } | void>;
  verifyOtp: (phone: string, otp: string, deviceId?: string) => Promise<{
    isNewCompanion: boolean;
    profileStatus: string;
    hasPIN: boolean;
  }>;
  setPin: (pin: string, confirmPin: string) => Promise<void>;
  verifyPin: (pin: string) => Promise<void>;
  enrollBiometric: (deviceId: string, publicKey: string) => Promise<void>;
  acceptTerms: () => Promise<void>;
  logout: () => Promise<void>;
  restoreAuth: () => Promise<void>;
  updateAccessToken: (newToken: string, newRefreshToken?: string) => void;

  // ── Simple setters ─────────────────────────────────────────────────────────
  setAuthStatus: (status: AuthStatus) => void;
  setToken: (token: string, companionId: string) => void;
  setMaskedPhone: (masked: string) => void;
  setPinSet: (val: boolean) => void;
  setBiometricEnabled: (val: boolean) => void;
  setHasCompletedOnboarding: (val: boolean) => void;
  setLoading: (v: boolean) => void;
  setError: (e: string | null) => void;
}

async function completeVerifiedAuth(
  res: Awaited<ReturnType<typeof AuthService.verifyWidgetOtp>>,
  set: (partial: Partial<AuthState>) => void,
  get: () => AuthState,
) {
  const normalizedAccountStatus = (res.accountStatus || 'active').toLowerCase();
  if (['deleted', 'suspended', 'deactivated'].includes(normalizedAccountStatus)) {
    const inactiveMsg =
      normalizedAccountStatus === 'suspended'
        ? 'This companion account is temporarily suspended. Please contact support.'
        : normalizedAccountStatus === 'deactivated'
          ? 'This companion account is deactivated. Please contact support to reactivate.'
          : 'This companion account has been deleted. Please contact support.';
    throw new Error(inactiveMsg);
  }

  const prevCompanionId = get().companionId;
  if (prevCompanionId !== res.companionId) {
    resetCompanionAccountStores();
  }

  await Promise.all([
    AsyncStorage.setItem(K.TOKEN, res.accessToken),
    AsyncStorage.setItem(K.REFRESH, res.refreshToken),
    AsyncStorage.setItem(K.COMPANION_ID, res.companionId),
    AsyncStorage.setItem(K.AUTH_STATUS, res.profileStatus),
  ]);

  set({
    token: res.accessToken,
    refreshToken: res.refreshToken,
    companionId: res.companionId,
    maskedPhone: res.phone ? maskPhone(res.phone) : null,
    pinSet: res.hasPIN,
  });

  _wireApiClient(get);

  MasterDataService.fetchMasterData(false).catch(() => null);

  const fallbackProgress: ProgressFallback = {
    termsAccepted: res.termsAccepted,
    verificationStatus: res.verificationStatus,
    profileStatus: res.profileStatus,
  };
  const immediateVerification = (res.verificationStatus || res.profileStatus || '').toLowerCase();
  const canEnterImmediately =
    !res.isNewCompanion &&
    res.hasPIN &&
    res.termsAccepted === true &&
    ['approved', 'published', 'active'].includes(immediateVerification);

  if (!res.isNewCompanion && res.hasPIN) {
    if (canEnterImmediately) {
      set({ authStatus: 'active' });
      AsyncStorage.setItem(K.AUTH_STATUS, 'active').catch(() => {});
      syncProgressWithBackend(fallbackProgress)
        .then((calculatedStatus) => {
          if (!get().token) return;
          if (get().authStatus !== calculatedStatus) {
            set({ authStatus: calculatedStatus });
            AsyncStorage.setItem(K.AUTH_STATUS, calculatedStatus).catch(() => {});
          }
        })
        .catch(() => null);
    } else {
      const calculatedStatus = await syncProgressWithBackend(fallbackProgress);
      if (!get().token) {
        throw new Error('Your companion account could not be verified. Please contact support or try again.');
      }
      set({ authStatus: calculatedStatus });
    }
  } else {
    syncProgressWithBackend(fallbackProgress).catch(() => null);
  }

  return {
    isNewCompanion: res.isNewCompanion,
    profileStatus: res.profileStatus,
    hasPIN: res.hasPIN,
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  authStatus: 'unauthenticated',
  companionId: null,
  token: null,
  refreshToken: null,
  pinSet: false,
  biometricEnabled: false,
  maskedPhone: null,
  hasCompletedOnboarding: false,
  isLoading: false,
  error: null,

  // ── sendOtp ────────────────────────────────────────────────────────────────
  sendOtp: async (phone, resend) => {
    set({ isLoading: true, error: null });
    try {
      if (usesMsg91Widget()) {
        const outcome = await (resend ? resendWidgetOtp(phone) : sendWidgetOtp(phone));
        if (outcome.status === 'verified') {
          const res = await AuthService.verifyWidgetOtp({ phone, accessToken: outcome.accessToken });
          const authSummary = await completeVerifiedAuth(res, set, get);
          return { autoVerified: true, ...authSummary };
        }
        return { autoVerified: false };
      } else {
        await AuthService.sendOtp({ phone });
        return { autoVerified: false };
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to send OTP';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── verifyOtp ──────────────────────────────────────────────────────────────
  verifyOtp: async (phone, otp, deviceId) => {
    set({ isLoading: true, error: null });
    try {
      const res = usesMsg91Widget()
        ? await AuthService.verifyWidgetOtp({ phone, deviceId, accessToken: await verifyWidgetOtp(phone, otp) })
        : await AuthService.verifyOtp({ phone, otp, deviceId });
      return await completeVerifiedAuth(res, set, get);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'OTP verification failed';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── setPin ─────────────────────────────────────────────────────────────────
  setPin: async (pin, confirmPin) => {
    set({ isLoading: true, error: null });
    try {
      await AuthService.setPin({ pin, confirmPin });
      set({ pinSet: true });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to set PIN';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── verifyPin ──────────────────────────────────────────────────────────────
  verifyPin: async (pin) => {
    set({ isLoading: true, error: null });
    try {
      await AuthService.verifyPin({ pin });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Invalid PIN';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── enrollBiometric ────────────────────────────────────────────────────────
  enrollBiometric: async (deviceId, publicKey) => {
    set({ isLoading: true, error: null });
    try {
      await AuthService.enrollBiometric({ deviceId, publicKey });
      set({ biometricEnabled: true });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to enroll biometric';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── acceptTerms ────────────────────────────────────────────────────────────
  acceptTerms: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await KycService.acceptTerms();
      if (res?.onboardingStatus) {
        useApplicationStore.getState().hydrateOnboardingStatus(res.onboardingStatus);
        if (res.onboardingStatus.resumeRoute) {
          useApplicationStore.getState().setApplicationEntryRoute(res.onboardingStatus.resumeRoute as any);
        }
      }
      set({
        authStatus: 'applying',
        hasCompletedOnboarding: true,
      });
      await AsyncStorage.setItem(K.AUTH_STATUS, 'applying');
      MasterDataService.fetchMasterData(false).catch(() => null);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to save terms acceptance';
      set({ error: msg });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── logout ─────────────────────────────────────────────────────────────────
  logout: async (skipServerRevoke = false) => {
    if (!skipServerRevoke) {
      try {
        const deviceId = await AsyncStorage.getItem('@cb_device_id');
        await AuthService.logout(deviceId ? { deviceId } : undefined);
      } catch {
        // Swallow — logout locally regardless
      }
    }
    try {
      require('react-native').NativeModules?.LocationModule?.stopWatch?.();
    } catch {}
    try {
      require('../../services/api/services/socket.service').socketService?.disconnectAll?.();
    } catch {}
    await AsyncStorage.removeItem(K.TOKEN);
    await AsyncStorage.removeItem(K.REFRESH);
    await AsyncStorage.removeItem(K.COMPANION_ID);
    await AsyncStorage.removeItem(K.AUTH_STATUS);
    await FlowTracker.clearActiveScreen();
    
    useApplicationStore.getState().setApplicationEntryRoute(Routes.JOURNEY_INTRO as any);
    
    // Clear all stores and caches to prevent old user data leakage across accounts
    try {
      require('../../services/api/services/callManager').companionCallManager?.resetForLogout?.();
    } catch {}
    resetCompanionAccountStores();
    void require('./accountStatusStore').useAccountStatusStore.getState().clearAccountStatus().catch(() => {});


    set({
      authStatus: 'unauthenticated',
      companionId: null,
      token: null,
      refreshToken: null,
      pinSet: false,
      maskedPhone: null,
      hasCompletedOnboarding: false,
      error: null,
    });
    MasterDataService.fetchMasterData(false).catch(() => null);
  },

  // ── restoreAuth — call in App.tsx on mount ─────────────────────────────────
  restoreAuth: async () => {
    if (_restoreAuthInFlight) {
      return _restoreAuthInFlight;
    }
    _restoreAuthInFlight = (async () => {
      try {
        const [token, refreshToken, companionId] = await Promise.all([
          AsyncStorage.getItem(K.TOKEN),
          AsyncStorage.getItem(K.REFRESH),
          AsyncStorage.getItem(K.COMPANION_ID),
        ]);

        if (token && companionId) {
          set({ token, refreshToken, companionId });
          _wireApiClient(get);

          MasterDataService.fetchMasterData(false).catch(() => null);
          const calculatedStatus = await syncProgressWithBackend();
          if (!get().token) {
            return;
          }
          if (get().authStatus !== calculatedStatus) {
            set({ authStatus: calculatedStatus });
            await AsyncStorage.setItem(K.AUTH_STATUS, calculatedStatus);
          }
        }
      } catch {
        // AsyncStorage unavailable — start fresh
      } finally {
        _restoreAuthInFlight = null;
      }
    })();
    return _restoreAuthInFlight;
  },

  // ── updateAccessToken — called by Axios interceptor after silent refresh ───
  updateAccessToken: (newToken: string, newRefreshToken?: string) => {
    set({
      token: newToken,
      ...(newRefreshToken ? { refreshToken: newRefreshToken } : {}),
    });
    AsyncStorage.setItem(K.TOKEN, newToken).catch(() => {});
    if (newRefreshToken) {
      AsyncStorage.setItem(K.REFRESH, newRefreshToken).catch(() => {});
    }
  },

  // ── Simple setters ─────────────────────────────────────────────────────────
  setAuthStatus: status => {
    set({ authStatus: status });
    AsyncStorage.setItem(K.AUTH_STATUS, status).catch(() => {});
  },
  setToken: (token, companionId) => set({ token, companionId }),
  setMaskedPhone: masked => set({ maskedPhone: masked }),
  setPinSet: val => set({ pinSet: val }),
  setBiometricEnabled: val => set({ biometricEnabled: val }),
  setHasCompletedOnboarding: val => set({ hasCompletedOnboarding: val }),
  setLoading: v => set({ isLoading: v }),
  setError: e => set({ error: e }),
}));

// ─── Helper — wire API client (avoids circular dep) ───────────────────────────
function _wireApiClient(get: () => AuthState) {
  configureApiClient({
    getToken: () => get().token,
    getRefreshToken: () => get().refreshToken,
    // Clear only this device locally on failed refresh so we don't revoke other devices
    onUnauthorized: () => (get().logout as any)(true),
    onTokenRefreshed: (newToken, newRefreshToken) => get().updateAccessToken(newToken, newRefreshToken),
    onOnboardingStatusReceived: (status) => useApplicationStore.getState().hydrateOnboardingStatus(status),
  });
  try {
    const { socketService } = require('../../services/api/services/socket.service');
    socketService?.setSessionRevokedHandler?.(() => {
      void (get().logout as any)(true);
    });
  } catch {}
}
