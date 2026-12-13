import { Clipboard, Share } from 'react-native';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PUBLIC_BOOKING_REF_REGEX = /^(CB|BK)-[A-Z0-9-]{4,16}$/i;

export function formatPublicBookingId(bookingRef: unknown): string | null {
  if (typeof bookingRef !== 'string') return null;
  const trimmed = bookingRef.trim();
  if (!trimmed || trimmed.length > 24 || UUID_REGEX.test(trimmed)) {
    return null;
  }
  if (!PUBLIC_BOOKING_REF_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed.toUpperCase();
}

export async function copyBookingIdToClipboard(bookingRef: unknown): Promise<boolean> {
  const formatted = formatPublicBookingId(bookingRef);
  if (!formatted) return false;
  try {
    if (typeof (Clipboard as any)?.setString === 'function') {
      (Clipboard as any).setString(formatted);
      return true;
    }
    await Share.share({ message: formatted });
    return true;
  } catch {
    return false;
  }
}
