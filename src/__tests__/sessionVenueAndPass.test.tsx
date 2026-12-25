import React from 'react';
import { Linking, Text, TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { NavigationToVenueScreen } from '../screens/sessions/NavigationToVenueScreen';
import { DigitalSessionPassScreen } from '../screens/sessions/DigitalSessionPassScreen';

const mockNavigation = { replace: jest.fn(), navigate: jest.fn(), canGoBack: () => false };
const mockSession = {
  sessionId: 'synthetic',
  status: 'pre_arrival',
  scheduledStart: '2026-12-20T10:00:00.000Z',
  category: 'coffee',
  venue: { name: 'Synthetic venue', city: 'Mumbai', latitude: 19.076, longitude: 72.8777 },
  customer: { displayInitials: 'QA' },
  paymentStatus: 'paid',
};
const mockUpsert = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: { sessionId: 'synthetic' } }),
  useFocusEffect: (cb: () => void | (() => void)) => require('react').useEffect(cb, [cb]),
}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, opts?: { defaultValue?: string }) => opts?.defaultValue || key }),
}));
jest.mock('i18next', () => ({ t: (key: string, fallback?: string) => fallback || key, language: 'en-IN' }));
jest.mock('../components/layout/AppHeader', () => 'AppHeader');
jest.mock('../config/adminValues', () => ({ formatCategoryLabel: (key: string) => key }));
jest.mock('../utils/bookingRef', () => ({ formatPublicBookingId: jest.fn().mockReturnValue('CB-TEST'), copyBookingIdToClipboard: jest.fn() }));
jest.mock('../services/api/services/sessions.service', () => ({
  SessionsService: { getDetail: jest.fn().mockResolvedValue(null) },
}));
jest.mock('../store/slices/sessionStore', () => ({
  resolveSessionFromStore: () => mockSession,
  isTerminalSessionStatus: () => false,
  isSessionPaymentConfirmed: () => true,
  useSessionStore: (selector: Function) => selector({ upsertSession: mockUpsert }),
}));

const renderedText = (view: renderer.ReactTestRenderer) => view.root.findAllByType(Text)
  .flatMap((node) => node.props.children).filter(value => typeof value === 'string').join(' ');

it('opens Google Maps with the chosen mode and makes no simulated ETA claim', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  let view!: renderer.ReactTestRenderer;
  try {
    await act(async () => { view = renderer.create(<NavigationToVenueScreen />); });
    expect(renderedText(view)).toContain('current travel time');
    expect(renderedText(view)).not.toMatch(/~(?:15|20|45) min/);
    const buttons = view.root.findAllByType(TouchableOpacity);
    const options = buttons.filter(button => button.props.accessibilityState?.selected !== undefined);
    expect(options).toHaveLength(3);
    await act(async () => { options[2].props.onPress(); });
    await act(async () => { buttons.find(button => button.props.accessibilityLabel === 'Directions in Google Maps')!.props.onPress(); });
    expect(open).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=19.076%2C72.8777&travelmode=walking');
  } finally {
    await act(async () => { view?.unmount(); });
    open.mockRestore();
  }
});

it('shows booking details without claiming a decorative QR is a scannable pass', async () => {
  let view!: renderer.ReactTestRenderer;
  try {
    await act(async () => { view = renderer.create(<DigitalSessionPassScreen route={{ params: { sessionId: 'synthetic' } } as any} navigation={mockNavigation as any} />); });
    const output = renderedText(view);
    expect(output).toContain('not a scannable venue pass');
    expect(output).toContain('ask the customer for their session code');
    expect(view.root.findAll(node => node.props.name === 'qr-code-2')).toHaveLength(0);
  } finally {
    await act(async () => { view?.unmount(); });
  }
});
