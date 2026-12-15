import {handleError} from '../utils/errorHandler';

jest.mock('../utils/logger', () => ({logger: {error: jest.fn()}}));
jest.mock('i18next', () => ({
  t: (key: string, options?: {defaultValue?: string}) =>
    options?.defaultValue ?? key,
}));

describe('Companion OTP delivery errors', () => {
  const route = '/auth/companion/otp/send';
  const normalize = (url: string, status: number, code?: string) =>
    handleError({
      config: {url},
      response: {status, data: {code, message: 'Internal diagnostic'}},
    });

  it('explains failed SMS delivery without exposing internal details', () => {
    const error = normalize(route, 503);
    expect(error).toMatchObject({
      code: 'AUTH_OTP_UNAVAILABLE',
      retryable: true,
      supportable: true,
    });
    expect(error.message).toMatch(/SMS.*verification/i);
    expect(error.message).not.toContain('Internal diagnostic');
    expect(normalize('/auth/companion/otp/widget/verify', 503).code).toBe('AUTH_OTP_UNAVAILABLE');
  });

  it('does not relabel unrelated or explicitly declared maintenance', () => {
    expect(normalize('/auth/companion/otp/verify', 503).code)
      .toBe('SERVER_MAINTENANCE');
    expect(normalize(route, 503, 'SERVER_MAINTENANCE').code)
      .toBe('SERVER_MAINTENANCE');
    expect(normalize(route, 400).code).toBe('VALIDATION_ERROR');
  });
});
