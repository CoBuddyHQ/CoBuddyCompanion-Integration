import { Clipboard } from 'react-native';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../utils/bookingRef';

describe('Companion Booking ID formatting and clipboard copy', () => {
  it('accepts valid CB/BK short references and rejects raw UUIDs', async () => {
    expect(formatPublicBookingId('CB-7H4K9M2P')).toBe('CB-7H4K9M2P');
    expect(formatPublicBookingId('bk-cust-1')).toBe('BK-CUST-1');
    expect(formatPublicBookingId('550e8400-e29b-41d4-a716-446655440099')).toBeNull();
    expect(formatPublicBookingId(undefined)).toBeNull();

    const spy = jest.fn();
    (Clipboard as any).setString = spy;
    expect(await copyBookingIdToClipboard('CB-7H4K9M2P')).toBe(true);
    expect(spy).toHaveBeenCalledWith('CB-7H4K9M2P');
  });
});
