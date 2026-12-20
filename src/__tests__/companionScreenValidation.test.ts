import { parseWholeRupees, PROFILE_PHOTO_LIMIT_BYTES, togglePreference, validateProfilePhoto } from '../utils/companionScreenValidation';
import type { NotificationPrefs } from '../store/slices/settingsStore';

describe('Companion payout entry', () => {
  it.each(['100.50', '-500', '1,000', '1e3', '12345678', ''])('rejects %j rather than altering it', input => {
    expect(parseWholeRupees(input)).toBeNull();
  });
  it('accepts whole rupees', () => {
    expect(parseWholeRupees('100')).toBe(100);
    expect(parseWholeRupees(' 500 ')).toBe(500);
  });
});

describe('Companion notification draft', () => {
  it('records only the edited toggle and preserves it over a late load', () => {
    const stored = {new_booking_push: true, promo_email: false} as NotificationPrefs;
    const edits = togglePreference(stored, {}, 'new_booking_push');
    expect(edits).toEqual({new_booking_push: false});
    expect({...stored, promo_email: true, ...edits}).toEqual({new_booking_push: false, promo_email: true});
    expect(togglePreference(stored, edits, 'new_booking_push')).toEqual({new_booking_push: true});
  });
  it('keeps safety alerts locked', () => {
    expect(togglePreference({safety_alerts: true} as NotificationPrefs, {}, 'safety_alerts')).toEqual({});
  });
});

describe('Companion profile photo selection', () => {
  const uri = 'content://photo/1';
  it.each(['image/gif', 'image/heic', 'application/pdf'])('rejects unsupported %s', type => {
    expect(validateProfilePhoto({uri, type})).toEqual({error: 'format'});
  });
  it('normalizes types and can infer missing type from filename', () => {
    expect(validateProfilePhoto({uri, type: 'image/jpg'})).toEqual({uri, type: 'image/jpeg', extension: 'jpg'});
    expect(validateProfilePhoto({uri, fileName: 'PICTURE.WEBP'})).toEqual({uri, type: 'image/webp', extension: 'webp'});
  });
  it('rejects missing URI and oversize photos', () => {
    expect(validateProfilePhoto({type: 'image/png'})).toEqual({error: 'missing'});
    expect(validateProfilePhoto({uri, type: 'image/png', fileSize: PROFILE_PHOTO_LIMIT_BYTES})).toEqual({error: 'size'});
    expect(validateProfilePhoto({uri, type: 'image/png', fileSize: PROFILE_PHOTO_LIMIT_BYTES - 1})).toEqual({uri, type: 'image/png', extension: 'png'});
  });
});
