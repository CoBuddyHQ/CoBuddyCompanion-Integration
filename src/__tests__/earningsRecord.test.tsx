import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { EarningsService } from '../services/api/services/earnings.service';
import { useEarningsStore } from '../store/slices/earningsStore';
import { useApplicationStore } from '../store/slices/applicationStore';
import { Routes } from '../navigation/routes';
import { TaxInvoiceDetailsScreen } from '../screens/earnings/TaxInvoiceDetailsScreen';
import { TransactionDetailScreen } from '../screens/earnings/TransactionDetailScreen';
import { RefundPenaltyExplanationScreen } from '../screens/earnings/RefundPenaltyExplanationScreen';
import { PayoutSuccessScreen } from '../screens/earnings/PayoutSuccessScreen';
import { PayoutReviewScreen } from '../screens/earnings/PayoutReviewScreen';
import '../i18n';

const mockRoute = { params: {} as any };
const mockNavigation = { replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => mockRoute,
  useNavigation: () => mockNavigation,
}));
let tree: renderer.ReactTestRenderer | undefined;
async function mount(element: React.ReactElement, params = {}) {
  mockRoute.params = params;
  await act(async () => {
    tree = renderer.create(element);
    await new Promise<void>(done => setImmediate(done));
  });
  return JSON.stringify(tree!.toJSON());
}
afterEach(async () => {
  if (tree) await act(async () => { tree?.unmount(); });
  tree = undefined;
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it('shows no sample invoice on an empty account', async () => {
  jest.spyOn(EarningsService, 'getInvoices').mockResolvedValue({ invoices: [] });
  const text = await mount(<TaxInvoiceDetailsScreen />);
  expect(text).toMatch(/No (statement|invoice) available/i);
  expect(text).not.toMatch(/INV-2026|1,000|Paid/);
});

it('uses server invoice amounts, including GST, only for the requested session', async () => {
  jest.spyOn(EarningsService, 'getInvoiceDetail').mockResolvedValue({
    invoiceId: 'INV-12345678', sessionId: 'session1', baseAmount: 900, platformFee: 122, gst: 21, netPayout: 757,
  });
  const text = await mount(<TaxInvoiceDetailsScreen />, { invoiceId: 'INV-12345678', sessionId: 'session1' });
  expect(text).toContain('₹757');
  expect(text).toContain('₹21');
  expect(text).not.toContain('Paid');
});

it('never displays a deduction on a failed lookup', async () => {
  jest.spyOn(EarningsService, 'getTransactionDetail').mockRejectedValue(new Error('offline'));
  const text = await mount(<RefundPenaltyExplanationScreen />, {transactionId: 'id'});
  expect(text).toContain('Penalty details unavailable');
  expect(text).not.toContain('150');
});

it('renders a pending transaction using the source ID and status', async () => {
  jest.spyOn(EarningsService, 'getTransactionDetail').mockResolvedValue({
    transactionId: 'tx-123', status: 'pending_review', amount: 473, sessionId: null,
  } as any);
  const text = await mount(<TransactionDetailScreen />, {transactionId: 'tx-123'});
  expect(text).toContain('pending review');
  expect(text).toContain('tx-123');
  expect(text).not.toContain('Completed');
});

it('does not show a successful transfer for a processing payout', async () => {
  jest.spyOn(EarningsService, 'getPayoutDetail').mockResolvedValue({payoutId:'p1',status:'processing',amount:200} as any);
  const text = await mount(<PayoutSuccessScreen />, {payoutId: 'p1'});
  expect(text).toContain('processing');
  expect(text).not.toMatch(/Payout Successful|sent to your bank/i);
});

it.each([
  ['requested', Routes.PAYOUT_PENDING], ['processing', Routes.PAYOUT_PENDING],
  ['failed', Routes.PAYOUT_FAILED], ['completed', Routes.PAYOUT_SUCCESS], ['unknown', ''],
])('handles %s without manufacturing a reference or changing the balance locally', async (status, expected) => {
  useApplicationStore.setState({bankAccountLast4: '0000'});
  useEarningsStore.setState({ availableBalance: 900, fetchSummary: jest.fn().mockResolvedValue(undefined) });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const request = jest.spyOn(EarningsService, 'requestPayout').mockResolvedValue(
    status === 'unknown' ? {} as any : {status, payoutId: 'record1', amount: 100} as any,
  );
  await mount(<PayoutReviewScreen />, { amount: 100 });
  const button = tree!.root.findAll(el => el.props.onPress && el.props.accessibilityLabel === 'Confirm payout')[0];
  await act(async () => { await Promise.all([button.props.onPress(), button.props.onPress()]); });
  expect(request).toHaveBeenCalledTimes(1);
  expect(useEarningsStore.getState().availableBalance).toBe(900);
  if (expected) expect(mockNavigation.replace).toHaveBeenCalledWith(expected, {payoutId: 'record1'});
  else expect(mockNavigation.replace).not.toHaveBeenCalled();
});
