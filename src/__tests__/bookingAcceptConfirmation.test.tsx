import React from 'react';
import { TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { BookingAcceptConfirmationScreen } from '../screens/requests/BookingAcceptConfirmationScreen';

const mockAccept = jest.fn();
const mockUpdate = jest.fn();
const mockReplace = jest.fn();
const mockRequest = {
  requestId: 'synthetic', status: 'pending', category: 'coffee',
  proposedStart: '2026-12-20T10:00:00.000Z', proposedEnd: '2026-12-20T11:00:00.000Z',
  venue: { name: 'Synthetic venue' }, estimatedEarning: 200,
  customer: { displayInitials: 'QA', trustScore: 80, sessionCountOverall: 1, isVerified: true },
};
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('i18next', () => ({ t: (key: string) => key, language: 'en-IN' }));
jest.mock('../components/layout/AppHeader', () => 'AppHeader');
jest.mock('../components/cards/GlassCard', () => 'GlassCard');
jest.mock('../config/adminValues', () => ({ formatCategoryLabel: (key: string) => key, formatVenueLocation: () => 'Mumbai' }));
jest.mock('../store/slices/requestStore', () => ({
  useRequestStore: (selector: Function) => selector({
    pendingRequests: [mockRequest], reviewedRequests: [], updateRequestStatus: mockUpdate, fetchRequests: jest.fn(),
  }),
}));
jest.mock('../store/slices/sessionStore', () => ({
  useSessionStore: (selector: Function) => selector({ upcomingSessions: [] }),
}));
jest.mock('../services/api/services/requests.service', () => ({
  RequestsService: { acceptRequest: (...args: unknown[]) => mockAccept(...args) },
}));

it('submits one booking acceptance even when confirmation is tapped twice before React rerenders', async () => {
  let resolveAccept!: (result: unknown) => void;
  mockAccept.mockImplementation(() => new Promise(resolve => { resolveAccept = resolve; }));
  let view!: renderer.ReactTestRenderer;
  try {
    await act(async () => {
      view = renderer.create(<BookingAcceptConfirmationScreen route={{ params: { requestId: 'synthetic' } } as any} navigation={{ replace: mockReplace } as any} />);
    });
    const buttons = view.root.findAllByType(TouchableOpacity);
    const confirm = buttons.find(btn => btn.props.accessibilityLabel === 'accessibility.confirm_and_accept_booking')!;
    expect(confirm.props.disabled).toBe(true);
    await act(async () => buttons.filter(btn => btn.props.accessibilityRole === 'checkbox').forEach(btn => btn.props.onPress()));
    const accept = confirm.props.onPress;
    expect(confirm.props.disabled).toBe(false);
    await act(async () => { void accept(); void accept(); });
    expect(mockAccept).toHaveBeenCalledTimes(1);
    expect(mockAccept).toHaveBeenCalledWith('synthetic');
    await act(async () => resolveAccept({}));
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => { view?.unmount(); });
  }
});
