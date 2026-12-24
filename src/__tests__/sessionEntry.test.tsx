import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Animated } from 'react-native';
import { Routes } from '../navigation/routes';
import { useSessionStore } from '../store/slices/sessionStore';
import { SessionsService } from '../services/api/services/sessions.service';
import { sessionEntry } from '../utils/sessionEntry';
import { ActiveSessionScreen } from '../screens/sessions/ActiveSessionScreen';
import OTPVerificationScreen from '../screens/auth/OTPVerificationScreen';
import '../i18n';

const live = {
  sessionId: 'same', status: 'active', verified: true,
  checkInTime: new Date().toISOString(), durationMinutes: 60,
  customer: { displayInitials: 'AB' }, venue: { name: 'Cafe' }, category: 'coffee',
};
const flush = () => new Promise<void>(done => setImmediate(done));
const navigation = { navigate: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let tree: renderer.ReactTestRenderer | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  useSessionStore.setState({ activeSession: null, sessionHistory: [], upcomingSessions: [], liveElapsedSeconds: 0 });
  jest.spyOn(SessionsService, 'getExtensions').mockResolvedValue({
    serverTime: new Date().toISOString(),
    session: live as any,
    activeExtension: null,
    extensions: [],
  });
  jest.spyOn(Animated, 'loop').mockReturnValue({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as any);
  // Prevent a restored session from issuing a real API request during the test.
  jest.spyOn(SessionsService, 'getExtensions').mockResolvedValue({
    serverTime: new Date().toISOString(), session: live as any,
    activeExtension: null, extensions: [],
  });
});
afterEach(async () => {
  if (tree) await act(async () => { tree?.unmount(); });
  tree = undefined;
  jest.restoreAllMocks();
});

it.each([
  ['checked_in', Routes.ARRIVAL_CHECK_IN], ['upcoming', Routes.SESSION_DETAIL],
  ['cancelled', Routes.SESSION_DETAIL], ['active', Routes.ACTIVE_SESSION],
  ['extending', Routes.ACTIVE_SESSION],
])('routes %s to the correct screen', (status, screen) => {
  expect(sessionEntry(status)).toBe(screen);
});

it('rejects missing and malformed codes before requesting verification', async () => {
  const verify = jest.spyOn(SessionsService, 'verifyCustomer').mockResolvedValue(live);
  for (const value of ['', '123', '12345', 'abcd']) {
    await expect(useSessionStore.getState().startSession('same', value)).rejects.toThrow();
  }
  expect(verify).not.toHaveBeenCalled();
});

it.each([null, {}, { ...live, status: 'checked_in' }, { ...live, verified: false }, { ...live, sessionId: 'other' }])(
  'requires explicit confirmation for this session', async result => {
    jest.spyOn(SessionsService, 'verifyCustomer').mockResolvedValue(result);
    await expect(useSessionStore.getState().startSession('same', '1234')).rejects.toThrow();
    expect(useSessionStore.getState().activeSession).toBeNull();
  },
);

it('uses the matching verified response and prioritizes it over an earlier arrival', async () => {
  jest.spyOn(SessionsService, 'verifyCustomer').mockResolvedValue(live);
  jest.spyOn(SessionsService, 'getUpcoming').mockResolvedValue([
    { ...live, sessionId: 'other', status: 'checked_in' }, live,
  ] as any);
  await useSessionStore.getState().startSession('same', '1234');
  await flush();
  expect(useSessionStore.getState().activeSession).toMatchObject({ sessionId: 'same', status: 'active' });
});

it('never shows the live timer when a restored route points to an unverified arrival', async () => {
  useSessionStore.setState({ activeSession: live as any });
  jest.spyOn(SessionsService, 'getDetail').mockResolvedValue({ ...live, status: 'checked_in' } as any);
  await act(async () => {
    tree = renderer.create(<ActiveSessionScreen navigation={navigation as any} route={{ params: { sessionId: 'same' } } as any} />);
    await flush();
  });
  expect(navigation.replace).toHaveBeenCalledWith(Routes.ARRIVAL_CHECK_IN, {sessionId: 'same'});
  expect(JSON.stringify(tree!.toJSON())).not.toContain('LIVE SESSION');
});

it('shows the live timer for a verified session restored from the API', async () => {
  jest.spyOn(SessionsService, 'getDetail').mockResolvedValue(live as any);
  await act(async () => {
    tree = renderer.create(<ActiveSessionScreen navigation={navigation as any} route={{ params: { sessionId: 'same' } } as any} />);
    await flush();
  });
  expect(JSON.stringify(tree!.toJSON())).toContain('LIVE SESSION');
});

it('returns a restored OTP screen without a phone number to login', async () => {
  await act(async () => {
    tree = renderer.create(<OTPVerificationScreen navigation={navigation as any} route={{} as any} />);
  });
  const back = tree!.root.findAll(el => el.props.accessibilityRole === 'button' && el.props.onPress)[0];
  await act(async () => { back.props.onPress(); });
  expect(navigation.replace).toHaveBeenCalledWith(Routes.PHONE_LOGIN);
});
