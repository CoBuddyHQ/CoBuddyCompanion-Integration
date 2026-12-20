/**
 * Memory-only holder for transient bank verification payload passed from
 * AddBankAccountScreen -> BankAccountVerificationScreen.
 *
 * PRIVACY: Never persisted to AsyncStorage, Zustand, or React Navigation params.
 * Always cleared immediately after verification attempt or screen unmount.
 */

export interface TransientBankVerification {
  bankAccount: string;
  ifsc: string;
  name: string;
}

let pendingPayload: TransientBankVerification | null = null;

export function setTransientBankVerification(data: TransientBankVerification): void {
  pendingPayload = {
    bankAccount: data.bankAccount,
    ifsc: data.ifsc,
    name: data.name,
  };
}

export function getTransientBankVerification(): TransientBankVerification | null {
  return pendingPayload;
}

export function clearTransientBankVerification(): void {
  pendingPayload = null;
}
