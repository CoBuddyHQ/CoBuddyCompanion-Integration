import { Routes } from '../navigation/routes';

export function isLiveSession(status?: string) {
  return status === 'active' || status === 'extending';
}

export function sessionEntry(status?: string) {
  if (isLiveSession(status)) return Routes.ACTIVE_SESSION;
  if (status === 'checked_in') return Routes.ARRIVAL_CHECK_IN;
  return Routes.SESSION_DETAIL;
}
