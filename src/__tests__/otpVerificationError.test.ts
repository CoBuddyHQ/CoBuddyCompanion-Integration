import { getOtpVerificationErrorMessage } from '../utils/otpVerificationError';
import { handleError } from '../utils/errorHandler';
import i18n from '../i18n';

describe('OTP verification errors', () => {
  it('distinguishes expired and missing OTP challenges', () => {
    expect(getOtpVerificationErrorMessage(new Error('OTP has expired'))).toMatch(/expired/i);
    expect(getOtpVerificationErrorMessage(new Error('No OTP found'))).toMatch(/request a new code/i);
  });

  it('preserves throttling and invalid-code guidance', () => {
    expect(getOtpVerificationErrorMessage(new Error('Too many attempts. Request a new OTP.'))).toMatch(/too many attempts/i);
    expect(getOtpVerificationErrorMessage(new Error('Invalid OTP'))).toMatch(/invalid verification code/i);
  });

  it('shows network failures as connection problems instead of wrong-code errors', () => {
    expect(getOtpVerificationErrorMessage({ code: 'NETWORK_TIMEOUT', message: 'Request timed out' })).toBe('Request timed out');
    expect(getOtpVerificationErrorMessage({ code: 'NETWORK_OFFLINE', message: 'Network unavailable' })).toBe('Network unavailable');
  });

  it('uses the server message for other failures and has a safe fallback', () => {
    expect(getOtpVerificationErrorMessage(new Error('Account suspended'))).toBe('Account suspended');
    expect(getOtpVerificationErrorMessage(null)).toMatch(/unable to verify/i);
  });

  it('shows explicit OTP service unavailability instead of under-maintenance copy', () => {
    const otp503 = handleError({
      response: {
        status: 503,
        data: { message: 'SMS OTP delivery is unavailable because no SMS sender is integrated. Please contact support.' },
      },
      config: { url: '/auth/companion/otp/send' },
    });
    expect(otp503.message).toContain('SMS OTP delivery is unavailable');
    expect(otp503.message.toLowerCase()).not.toContain('maintenance');
    expect(otp503.supportable).toBe(true);
  });

  it('shows OTP unavailability on /otp/send 503 while keeping maintenance handling on other 503 routes', () => {
    const otpSend503 = handleError({
      response: { status: 503, data: { message: 'Internal server error' } },
      config: { url: '/auth/companion/otp/send' },
    });
    expect(otpSend503.code).toBe('AUTH_OTP_UNAVAILABLE');
    expect(otpSend503.message).toContain('SMS OTP verification is currently unavailable');
    expect(otpSend503.message.toLowerCase()).not.toContain('maintenance');

    const server503 = handleError({
      response: { status: 503, data: { message: 'Internal server error' } },
      config: { url: '/companion/requests' },
    });
    expect(server503.code).toBe('SERVER_MAINTENANCE');
    expect(server503.message).not.toBe('Internal server error');

    const forbidden403 = handleError({
      response: { status: 403, data: { message: 'This companion account has been deleted. Please contact support.' } },
      config: { url: '/auth/companion/otp/verify' },
    });
    expect(forbidden403.message).toContain('deleted');
  });

  it('preserves explicit fallback strings on missing i18n keys such as sign-in help copy', () => {
    expect(i18n.t('auth.sign_in_help_title', 'Trouble Signing In?')).toBe('Trouble Signing In?');
    expect(i18n.t('common.got_it', 'Got It')).toBe('Got It');
  });

  it('shows storage/upload/DigiLocker 503 messages truthfully instead of under-maintenance copy', () => {
    const upload503 = handleError({
      response: {
        status: 503,
        data: { message: 'Persistent media storage is not configured' },
      },
      config: { url: '/companion/uploads/profile-photo' },
    });
    expect(upload503.code).toBe('SERVER_ERROR');
    expect(upload503.message).toBe('Persistent media storage is not configured');
    expect(upload503.message.toLowerCase()).not.toContain('maintenance');

    const private503 = handleError({
      response: {
        status: 503,
        data: { message: 'Private document storage is not configured' },
      },
      config: { url: '/companion/uploads/kyc/selfie' },
    });
    expect(private503.code).toBe('SERVER_ERROR');
    expect(private503.message).toBe('Private document storage is not configured');
  });
});
