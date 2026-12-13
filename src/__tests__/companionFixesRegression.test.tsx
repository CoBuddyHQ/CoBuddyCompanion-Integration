import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  isTerminalSessionStatus,
  resolveSessionFromStore,
  useSessionStore,
} from '../store/slices/sessionStore';
import { useProfileStore } from '../store/slices/profileStore';
import { MasterDataService } from '../services/api/services/masterData.service';
import { ProfileService } from '../services/api/services/profile.service';
import * as apiClientModule from '../services/api/client';
import PhoneLoginScreen from '../screens/auth/PhoneLoginScreen';
import ActionButton from '../components/actions/ActionButton';
import { useAuthStore } from '../store/slices/authStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  multiSet: jest.fn().mockResolvedValue(undefined),
  multiGet: jest.fn().mockResolvedValue([]),
  removeItem: jest.fn().mockResolvedValue(undefined),
  getAllKeys: jest.fn().mockResolvedValue([]),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: any) =>
      typeof fallback === 'string'
        ? fallback
        : fallback?.defaultValue || _key,
  }),
}));

jest.mock('../components/layout/ScreenTopBar', () => () => null);

describe('Companion reliability fixes regression suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSessionStore.setState({
      upcomingSessions: [],
      sessionHistory: [],
      activeSession: null,
    });
    useProfileStore.setState({
      profile: null,
      isLoading: false,
      error: null,
      lastFetchedAt: 0,
      lastMutatedAt: 0,
    });
  });

  describe('sessionStore terminal session eviction', () => {
    const makeSession = (overrides: any = {}) => ({
      sessionId: 'ses-1',
      requestId: 'req-1',
      status: 'upcoming',
      category: 'cafe_conversation',
      customer: { displayInitials: 'A.K.', isVerified: true, trustScore: 90, totalSessionsWithCompanion: 1 },
      venue: { name: 'Blue Tokai', area: 'Bandra', city: 'Mumbai', meetingPoint: 'Entrance', landmark: 'Main Road', isApproved: true, venueType: 'cafe' },
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
      durationMinutes: 60,
      baseEarning: 500,
      bonusEarning: 0,
      estimatedTotal: 500,
      sessionPassCode: '1234',
      ...overrides,
    });

    it('evicts completed or cancelled sessions from upcomingSessions and prefers history record', () => {
      const staleUpcoming = makeSession({ status: 'upcoming' });
      const completedSession = makeSession({ status: 'completed' });

      useSessionStore.setState({
        upcomingSessions: [staleUpcoming as any],
        activeSession: staleUpcoming as any,
        sessionHistory: [],
      });

      useSessionStore.getState().upsertSession(completedSession as any);

      const state = useSessionStore.getState();
      expect(state.upcomingSessions).toHaveLength(0);
      expect(state.activeSession).toBeNull();
      expect(state.sessionHistory).toHaveLength(1);
      expect(state.sessionHistory[0].status).toBe('completed');
      expect(resolveSessionFromStore(state, 'ses-1')?.status).toBe('completed');
      expect(resolveSessionFromStore(state, 'req-1')?.status).toBe('completed');
      expect(isTerminalSessionStatus('completed')).toBe(true);
      expect(isTerminalSessionStatus('cancelled')).toBe(true);
      expect(isTerminalSessionStatus('upcoming')).toBe(false);
    });

    it('removes stale upcoming sessions when fetchSessionHistory returns them', async () => {
      const SessionsService = require('../services/api/services/sessions.service').SessionsService;
      jest.spyOn(SessionsService, 'getHistory').mockResolvedValueOnce({
        sessions: [makeSession({ status: 'cancelled' })],
      });

      useSessionStore.setState({
        upcomingSessions: [makeSession({ status: 'upcoming' }) as any],
      });

      await useSessionStore.getState().fetchSessionHistory(1, 20);
      const state = useSessionStore.getState();
      expect(state.upcomingSessions).toHaveLength(0);
      expect(state.sessionHistory[0].status).toBe('cancelled');
    });
  });

  describe('profileStore and MasterDataService anti-loop protection', () => {
    it('prevents immediate redundant fetchProfile reload right after updateProfile', async () => {
      const serverProfile: any = {
        companionId: 'comp-1',
        displayName: 'Riya',
        bio: 'Updated professional bio',
        hourlyRate: 750,
        languages: ['English'],
        categories: ['cafe_conversation'],
        serviceAreas: ['Bandra'],
        galleryPhotos: [],
      };
      jest.spyOn(ProfileService, 'updateBio').mockResolvedValueOnce(serverProfile);
      const getProfileSpy = jest.spyOn(ProfileService, 'getProfile').mockResolvedValue(serverProfile);

      await useProfileStore.getState().updateProfile({ bio: 'Updated professional bio' });
      expect(useProfileStore.getState().profile?.bio).toBe('Updated professional bio');

      // Focus reload immediately after returning from Edit screen should skip duplicate HTTP fetch
      await useProfileStore.getState().fetchProfile(true);
      expect(getProfileSpy).not.toHaveBeenCalled();
    });

    it('deduplicates concurrent MasterDataService.fetchMasterData calls and uses TTL cache', async () => {
      (MasterDataService as any).cachedBundle = null;
      (MasterDataService as any).lastFetchedAt = 0;
      (MasterDataService as any).inFlight = null;

      const apiGetSpy = jest
        .spyOn(apiClientModule, 'apiGet')
        .mockResolvedValue({ cities: [{ id: 'c1', name: 'Mumbai' }], interests: [] } as any);

      await Promise.all([
        MasterDataService.fetchMasterData(false),
        MasterDataService.fetchMasterData(false),
      ]);
      // 2 endpoints (bundle + config) called only once across both concurrent callers
      expect(apiGetSpy).toHaveBeenCalledTimes(2);

      // Immediate subsequent refresh within cooldown returns cached bundle with 0 network calls
      await MasterDataService.fetchMasterData(true);
      expect(apiGetSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('PhoneLoginScreen sign-in help modal and double-tap lock', () => {
    it('opens the sign-in help modal when pressing "Need help signing in?"', async () => {
      const sendOtpMock = jest.fn().mockResolvedValue(undefined);
      useAuthStore.setState({ sendOtp: sendOtpMock } as any);

      let renderer!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        renderer = ReactTestRenderer.create(
          <PhoneLoginScreen
            navigation={{ goBack: jest.fn(), navigate: jest.fn(), getState: () => ({ index: 0, routes: [] }) } as any}
            route={{} as any}
          />,
        );
      });

      const helpBtn = renderer.root.findAll(
        (node) => node.props?.accessibilityLabel === 'Need help signing in?' && typeof node.props?.onPress === 'function',
      )[0];
      expect(helpBtn).toBeDefined();

      await act(async () => {
        helpBtn.props.onPress();
      });

      expect(JSON.stringify(renderer.toJSON())).toContain('Trouble Signing In?');
      await act(async () => renderer.unmount());
    }, 30000);

    it('guards double taps on Get OTP so sendOtp and navigation only trigger once', async () => {
      let resolveOtp!: () => void;
      const sendOtpMock = jest.fn(
        () =>
          new Promise<void>((res) => {
            resolveOtp = res;
          }),
      );
      useAuthStore.setState({ sendOtp: sendOtpMock } as any);
      const navigateMock = jest.fn();

      let renderer!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        renderer = ReactTestRenderer.create(
          <PhoneLoginScreen
            navigation={{ goBack: jest.fn(), navigate: navigateMock, getState: () => ({ index: 0, routes: [] }) } as any}
            route={{} as any}
          />,
        );
      });

      const phoneInput = renderer.root.findByProps({ keyboardType: 'phone-pad' });
      await act(async () => {
        phoneInput.props.onChangeText('9876543210');
      });

      const cta = renderer.root.findByType(ActionButton);
      act(() => {
        cta.props.onPress();
        cta.props.onPress();
      });

      expect(sendOtpMock).toHaveBeenCalledTimes(1);
      await act(async () => {
        resolveOtp();
      });
      expect(navigateMock).toHaveBeenCalledTimes(1);
      await act(async () => renderer.unmount());
    }, 30000);
  });
});
