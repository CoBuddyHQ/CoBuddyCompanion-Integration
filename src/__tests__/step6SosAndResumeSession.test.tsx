import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Animated, AppState } from 'react-native';
import { SOSScreen } from '../screens/safety/SOSScreen';
import { ResumeSessionBanner } from '../components/sessions/ResumeSessionBanner';
import { useSafetyStore } from '../store/slices/safetyStore';
import { Routes } from '../navigation/routes';
import { useSessionStore } from '../store/slices/sessionStore';
import { SessionsService } from '../services/api/services/sessions.service';
import { MasterDataService } from '../services/api/services/masterData.service';

const mockNavigate = jest.fn();
const mockParentNavigate = jest.fn();
const mockAppStateCallbacks: Array<(s: string) => void> = [];

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    const ReactLib = require('react');
    ReactLib.useEffect(() => cb(), [cb]);
  },
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
    canGoBack: () => true,
    getParent: () => ({ navigate: mockParentNavigate }),
    addListener: () => () => {},
  }),
}));

const flushPromises = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

describe('Companion Step 6: SOS hold cancel on background/release & Resume Session persistence', () => {
  let tree: renderer.ReactTestRenderer | undefined;

  beforeEach(() => {
    // Keep React act’s async scheduler real while simulating hold and tick timers.
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'clearImmediate'] });
    jest.clearAllMocks();
    jest.spyOn(Animated, 'loop').mockImplementation(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    } as ReturnType<typeof Animated.loop>));
    mockAppStateCallbacks.length = 0;
    jest.spyOn(MasterDataService, 'fetchMasterData').mockResolvedValue({} as any);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_evt: any, cb: any) => {
      mockAppStateCallbacks.push(cb);
      return { remove: jest.fn() } as any;
    });
  });

  afterEach(async () => {
    try {
      if (tree) await act(async () => { tree?.unmount(); });
    } finally {
      tree = undefined;
      jest.clearAllTimers();
      jest.restoreAllMocks();
      jest.useRealTimers();
    }
  });

  it('cancels SOSScreen hold on early release and app backgrounding', async () => {
    const triggerSosMock = jest.fn().mockResolvedValue(undefined);
    useSafetyStore.setState({ triggerSOS: triggerSosMock } as any);

    await act(async () => {
      tree = renderer.create(<SOSScreen />);
    });

    const btn = tree!.root.find(
      (n) => typeof n.props?.onPressIn === 'function' && typeof n.props?.onPressOut === 'function',
    );

    // Early release after 1s -> no SOS
    await act(async () => {
      btn.props.onPressIn();
      jest.advanceTimersByTime(1000);
      btn.props.onPressOut();
      jest.advanceTimersByTime(3000);
    });
    expect(triggerSosMock).not.toHaveBeenCalled();

    // Backgrounding after 1.5s -> no SOS
    await act(async () => {
      btn.props.onPressIn();
      jest.advanceTimersByTime(1500);
      mockAppStateCallbacks.forEach((cb) => cb('background'));
      jest.advanceTimersByTime(3000);
    });
    expect(triggerSosMock).not.toHaveBeenCalled();

    // Full 3s hold -> fires SOS once
    await act(async () => {
      btn.props.onPressIn();
      jest.advanceTimersByTime(3100);
    });
    expect(triggerSosMock).toHaveBeenCalledTimes(1);

  });

  it('reopens arrival verification after check-in rather than showing a live timer', async () => {
    const arrivedAt = new Date().toISOString();
    jest.spyOn(SessionsService, 'getUpcoming').mockResolvedValueOnce([
      {
        sessionId: 'sess-awaiting-code',
        status: 'checked_in',
        customer: { displayInitials: 'A.S.' },
        checkInTime: arrivedAt,
        durationMinutes: 60,
      } as any,
    ]);

    await act(async () => {
      tree = renderer.create(<ResumeSessionBanner />);
      await flushPromises();
    });

    const button = tree!.root.find(
      (node) => typeof node.props?.onPress === 'function' &&
        node.props.accessibilityLabel === 'Continue session verification',
    );
    expect(JSON.stringify(tree!.toJSON())).toContain('Waiting for the customer');
    expect(JSON.stringify(tree!.toJSON())).not.toContain(' elapsed');
    await act(async () => { button.props.onPress(); });
    expect(mockParentNavigate).toHaveBeenCalledWith('SessionsTab', {
      screen: Routes.ARRIVAL_CHECK_IN,
      params: { sessionId: 'sess-awaiting-code' },
    });
  });

  it('supports extending sessions in fetchActiveSession and hides ResumeSessionBanner when ended', async () => {
    const startIso = new Date(Date.now() - 15 * 60_000).toISOString();
    jest.spyOn(SessionsService, 'getUpcoming').mockResolvedValueOnce([
      {
        sessionId: 'sess-ext-1',
        bookingRef: 'CB-7H4K9M2P',
        status: 'extending',
        category: 'cafe_conversation',
        customer: { displayInitials: 'A.S.' },
        venue: { name: 'Blue Tokai' },
        scheduledStart: startIso,
        scheduledEnd: new Date(Date.now() + 45 * 60_000).toISOString(),
        checkInTime: startIso,
        durationMinutes: 60,
        extensionMinutes: 30,
        createdAt: startIso,
      } as any,
    ]).mockResolvedValueOnce([]);

    await act(async () => {
      tree = renderer.create(<ResumeSessionBanner />);
      await flushPromises();
    });

    expect(useSessionStore.getState().activeSession?.sessionId).toBe('sess-ext-1');
    const bannerBtn = tree!.root.find(
      (n) => typeof n.props?.onPress === 'function' && n.props.accessibilityLabel === 'Resume active session',
    );
    await act(async () => {
      bannerBtn.props.onPress();
    });
    expect(mockParentNavigate).toHaveBeenCalledWith('SessionsTab', {
      screen: Routes.ACTIVE_SESSION,
      params: { sessionId: 'sess-ext-1' },
    });

    // When backend returns no live sessions, ResumeSessionBanner disappears
    await act(async () => {
      await useSessionStore.getState().fetchActiveSession();
      await flushPromises();
    });
    expect(tree!.toJSON()).toBeNull();

  });
});
