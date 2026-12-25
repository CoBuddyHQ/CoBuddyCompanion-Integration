/**
 * CoBuddy Companion — Earnings API Service
 * Wraps all /companion/earnings/* endpoints.
 */

import { apiGet, apiPost } from '../client';
import { Endpoints, buildPath } from '../endpoints';
import type { EarningsSummary, Transaction, PayoutRecord } from '../../../store/types/store.types';

export interface PayoutRequestDto {
  amount: number;  // INR
  method?: 'bank' | 'upi';
  useDemoBalance?: boolean;
}

export interface PayoutConfigResponse {
  mode: 'test' | 'live' | 'disabled';
  isTestMode: boolean;
  configured: boolean;
  bankPayoutsEnabled: boolean;
  upiPayoutsEnabled: boolean;
  dummyBalanceEnabled: boolean;
  dummyAvailableBalance: number;
  bankVerified: boolean;
  bankSandboxVerified: boolean;
  bankVerificationStatus?: 'verified' | 'sandbox_verified' | 'name_mismatch' | 'failed' | 'pending';
  bankNameMatchResult?: string | null;
  bankCheckedAt?: string | null;
  upiVerified: boolean;
  upiSandboxVerified: boolean;
  bankFundAccountLinked: boolean;
  upiFundAccountLinked: boolean;
  maskedBank: string | null;
  bankName: string | null;
  maskedUpi: string | null;
  minimumPayoutAmount: number;
  testModeLabel: string | null;
  reason: string | null;
}

export interface EarningsResponse {
  summary: EarningsSummary;
}

export interface TransactionListResponse {
  transactions: Transaction[];
  total: number;
  page: number;
}

export const EarningsService = {
  getSummary: (): Promise<EarningsSummary> =>
    apiGet<EarningsSummary>(Endpoints.EARNINGS.SUMMARY),

  getTransactions: (page = 1, limit = 20): Promise<TransactionListResponse> =>
    apiGet<TransactionListResponse>(`${Endpoints.EARNINGS.TRANSACTIONS}?page=${page}&limit=${limit}`),

  getTransactionDetail: (transactionId: string): Promise<Transaction> =>
    apiGet<Transaction>(buildPath(Endpoints.EARNINGS.TRANSACTION_DETAIL, { transactionId })),

  getPayoutConfig: (): Promise<PayoutConfigResponse> =>
    apiGet<PayoutConfigResponse>(Endpoints.EARNINGS.PAYOUT_CONFIG),

  getPayoutHistory: (): Promise<PayoutRecord[]> =>
    apiGet<PayoutRecord[]>(Endpoints.EARNINGS.PAYOUT_HISTORY),

  getPayoutDetail: (payoutId: string): Promise<PayoutRecord> =>
    apiGet<PayoutRecord>(buildPath(Endpoints.EARNINGS.PAYOUT_DETAIL, { payoutId })),

  requestPayout: (dto: PayoutRequestDto) =>
    apiPost<PayoutRecord & { method?: 'bank' | 'upi'; isTestMode?: boolean; dummyBalanceUsed?: boolean; testModeLabel?: string | null }>(Endpoints.EARNINGS.PAYOUT_REQUEST, dto),

  approveTestPayout: (payoutId: string) =>
    apiPost<PayoutRecord & { isTestMode?: boolean; method?: 'bank' | 'upi'; awaitingWebhook?: boolean; message?: string }>(
      buildPath(Endpoints.EARNINGS.PAYOUT_APPROVE_TEST, { payoutId }),
      {},
    ),

  clearEligible: () =>
    apiPost('/companion/earnings/clear-eligible', {}),

  getWeeklyEarnings: () =>
    apiGet(Endpoints.EARNINGS.WEEKLY),

  getDailyEarnings: (dateStr?: string) =>
    apiGet(dateStr ? `${Endpoints.EARNINGS.DAILY}?date=${dateStr}` : Endpoints.EARNINGS.DAILY),

  getPendingEarnings: () =>
    apiGet(Endpoints.EARNINGS.PENDING),

  getInvoices: () =>
    apiGet(Endpoints.EARNINGS.INVOICE_LIST),

  getInvoiceDetail: (invoiceId: string) =>
    apiGet(buildPath(Endpoints.EARNINGS.INVOICE_DETAIL, { invoiceId })),
};
