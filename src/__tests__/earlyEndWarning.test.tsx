import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { EarlyEndSessionScreen } from '../screens/sessions/EarlyEndSessionScreen';
import { useSessionStore } from '../store/slices/sessionStore';

const mockReplace = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    replace: mockReplace,
    goBack: mockGoBack,
    canGoBack: () => true,
  }),
  useRoute: () => ({
    key: 'EarlyEnd',
    name: 'EarlyEndSessionScreen',
    params: { sessionId: 'sess-ee-1' },
  }),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock('../services/api/services/masterData.service', () => ({
  MasterDataService: { fetchMasterData: jest.fn().mockResolvedValue(undefined) },
}));

function extractText(node: any): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join(' ');
  if (node.children) return extractText(node.children);
  if (node.props?.children) return extractText(node.props.children);
  return '';
}

describe('EarlyEndSessionScreen voluntary refund warning & safety review', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSessionStore.setState({
      activeSession: {
        sessionId: 'sess-ee-1',
        status: 'active',
        durationMinutes: 60,
        baseEarning: 999,
      } as any,
      upcomingSessions: [],
      sessionHistory: [],
    });
  });

  it('shows exact voluntary full-refund/₹0-earning warning with no misleading prorated copy and separates safety review', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<EarlyEndSessionScreen />);
    });

    const initialText = extractText(tree.toJSON());
    expect(initialText).toContain(
      'If you end this session voluntarily, the customer will receive a full refund and you will not earn from this session.',
    );
    expect(initialText).toContain('₹0 (Payout blocked)');
    expect(initialText).toContain('100% refund (incl. eligible extensions)');
    expect(initialText).toContain('Confirm Early End');
    expect(initialText).toContain('Continue Session');
    expect(initialText).not.toMatch(/prorated/i);

    const safetyBtn = tree.root.findAll(
      (n) =>
        typeof n.props?.onPress === 'function' &&
        /safety|emergenc|unsafe/i.test(extractText(n)),
    )[0];
    await act(async () => {
      safetyBtn.props.onPress();
    });

    const safetyText = extractText(tree.toJSON());
    expect(safetyText).toContain('separate settlement review');
    expect(safetyText).toContain('Pending settlement review');

    await act(async () => {
      tree.unmount();
    });
  });
});
