import { useEffect, useState } from 'react';
import { EarningsService } from '../services/api/services/earnings.service';
import type { Transaction, PayoutRecord } from '../store/types/store.types';

// Never render the previous record when navigation changes the requested ID.
export function useEarningsRecord<T>(id: string | undefined, fetchRecord: (key: string) => Promise<T>) {
  const [result, setResult] = useState<{ id: string; value?: T }>();
  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setResult(undefined);
    fetchRecord(id).then(value => {
      if (mounted) setResult({id, value});
    }).catch(() => { if (mounted) setResult({id}); });
    return () => { mounted = false; };
  }, [id, fetchRecord]);
  return { data: result && result.id === id ? result.value : undefined, loading: Boolean(id && result?.id !== id) };
}

export function useTransaction(id?: string) {
  const { data, loading } = useEarningsRecord<Transaction>(id, EarningsService.getTransactionDetail);
  const tx = data && data.transactionId === id && Number.isFinite(data.amount) ? data : undefined;
  return { tx, loading };
}

export function usePayout(id?: string) {
  const { data, loading } = useEarningsRecord<PayoutRecord>(id, EarningsService.getPayoutDetail);
  const payout = data && data.payoutId === id && Number.isFinite(data.amount) ? data : undefined;
  return { payout, loading };
}
