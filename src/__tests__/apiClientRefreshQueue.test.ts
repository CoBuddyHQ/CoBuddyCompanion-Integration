import axios, { AxiosError, AxiosHeaders } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient, configureApiClient } from '../services/api/client';
import { AuthService } from '../services/api/services/auth.service';
import * as msg91Widget from '../services/api/services/msg91-widget';
import { useAuthStore } from '../store/slices/authStore';

describe('Companion apiClient concurrent 401 refresh & authStore guard', () => {
  const originalAdapter = apiClient.defaults.adapter;

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    jest.restoreAllMocks();
  });

  const make401Error = (config: any, message = 'Unauthorized'): AxiosError => {
    const err = new AxiosError(message, 'ERR_BAD_REQUEST', config);
    err.response = {
      status: 401,
      statusText: 'Unauthorized',
      headers: new AxiosHeaders(),
      config,
      data: { message },
    };
    return err;
  };

  it('rejects all queued concurrent 401 requests and calls onUnauthorized on HTTP 401 refresh failure', async () => {
    const onUnauthorized = jest.fn();
    configureApiClient({
      getToken: () => 'expired-token',
      getRefreshToken: () => 'bad-refresh-token',
      onUnauthorized,
      onTokenRefreshed: jest.fn(),
    });

    apiClient.defaults.adapter = jest.fn(async (config) => {
      throw make401Error(config, 'Account deleted');
    }) as any;

    const refreshErr = make401Error({ url: '/auth/companion/token/refresh' }, 'Invalid refresh token');
    const refreshSpy = jest.spyOn(axios, 'post').mockRejectedValue(refreshErr);

    const results = await Promise.allSettled([
      apiClient.get('/companion/kyc/status'),
      apiClient.get('/companion/profile'),
    ]);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(results[0].status).toBe('rejected');
    expect(results[1].status).toBe('rejected');
  });

  it.each([
    ['network error', Object.assign(new AxiosError('Network Error', 'ERR_NETWORK'))],
    ['timeout', Object.assign(new AxiosError('Timeout', 'ECONNABORTED'))],
    ['503 outage', Object.assign(new AxiosError('Service Unavailable', 'ERR_BAD_RESPONSE'), {
      response: { status: 503, statusText: 'Service Unavailable', headers: new AxiosHeaders(), config: {}, data: {} },
    })],
  ])('does NOT log out companion on transient refresh failure (%s)', async (_label, refreshErr) => {
    const onUnauthorized = jest.fn();
    configureApiClient({
      getToken: () => 'expired-token',
      getRefreshToken: () => 'valid-refresh-token',
      onUnauthorized,
      onTokenRefreshed: jest.fn(),
    });

    apiClient.defaults.adapter = jest.fn(async (config) => {
      throw make401Error(config, 'jwt expired');
    }) as any;

    jest.spyOn(axios, 'post').mockRejectedValue(refreshErr);

    const results = await Promise.allSettled([
      apiClient.get('/companion/profile'),
      apiClient.get('/companion/kyc/status'),
    ]);

    expect(results[0].status).toBe('rejected');
    expect(results[1].status).toBe('rejected');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('calls onUnauthorized on refresh HTTP 403 or missing refresh token', async () => {
    const onUnauthorized403 = jest.fn();
    configureApiClient({
      getToken: () => 'expired-token',
      getRefreshToken: () => 'suspended-refresh',
      onUnauthorized: onUnauthorized403,
      onTokenRefreshed: jest.fn(),
    });
    apiClient.defaults.adapter = jest.fn(async (config) => {
      throw make401Error(config, 'jwt expired');
    }) as any;
    const err403 = new AxiosError('Forbidden', 'ERR_BAD_REQUEST');
    err403.response = { status: 403, statusText: 'Forbidden', headers: new AxiosHeaders(), config: {} as any, data: {} };
    jest.spyOn(axios, 'post').mockRejectedValueOnce(err403);
    await expect(apiClient.get('/companion/profile')).rejects.toBeDefined();
    expect(onUnauthorized403).toHaveBeenCalledTimes(1);

    const onUnauthorizedMissing = jest.fn();
    configureApiClient({
      getToken: () => 'expired-token',
      getRefreshToken: () => null,
      onUnauthorized: onUnauthorizedMissing,
      onTokenRefreshed: jest.fn(),
    });
    await expect(apiClient.get('/companion/profile')).rejects.toBeDefined();
    expect(onUnauthorizedMissing).toHaveBeenCalledTimes(1);
  });

  it('retries with already-refreshed token instead of logging out on stale 401', async () => {
    let activeToken = 'old-token';
    const onUnauthorized = jest.fn();
    const refreshSpy = jest.spyOn(axios, 'post');
    configureApiClient({
      getToken: () => activeToken,
      getRefreshToken: () => 'valid-refresh',
      onUnauthorized,
      onTokenRefreshed: jest.fn(),
    });

    let calls = 0;
    apiClient.defaults.adapter = jest.fn(async (config) => {
      calls += 1;
      if (calls === 1) {
        activeToken = 'already-rotated-token';
        throw make401Error(config, 'jwt expired');
      }
      const authHeader = String(config.headers?.Authorization || config.headers?.get?.('Authorization') || '');
      expect(authHeader).toBe('Bearer already-rotated-token');
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { ok: true } } };
    }) as any;

    const res = await apiClient.get('/companion/profile');
    expect(res.data.data).toEqual({ ok: true });
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('does not resurrect tokens if user logs out while refresh is in flight', async () => {
    let activeToken: string | null = 'expired-token';
    let activeRefresh: string | null = 'valid-refresh';
    const onTokenRefreshed = jest.fn();
    const onUnauthorized = jest.fn();
    configureApiClient({
      getToken: () => activeToken,
      getRefreshToken: () => activeRefresh,
      onUnauthorized,
      onTokenRefreshed,
    });

    apiClient.defaults.adapter = jest.fn(async (config) => {
      throw make401Error(config, 'jwt expired');
    }) as any;

    jest.spyOn(axios, 'post').mockImplementation(async () => {
      activeToken = null;
      activeRefresh = null;
      return { data: { success: true, data: { accessToken: 'zombie-token', refreshToken: 'zombie-refresh' } } } as any;
    });

    await expect(apiClient.get('/companion/profile')).rejects.toBeDefined();
    expect(onTokenRefreshed).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('replays all queued concurrent 401 requests when token refresh succeeds', async () => {
    let activeToken = 'stale-token';
    const onTokenRefreshed = jest.fn((t: string) => {
      activeToken = t;
    });

    configureApiClient({
      getToken: () => activeToken,
      getRefreshToken: () => 'valid-refresh',
      onUnauthorized: jest.fn(),
      onTokenRefreshed,
    });

    apiClient.defaults.adapter = jest.fn(async (config) => {
      const authHeader = String(config.headers?.Authorization || config.headers?.get?.('Authorization') || '');
      if (authHeader !== 'Bearer fresh-token') {
        throw make401Error(config, 'Token expired');
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: { ok: true, url: config.url } },
      };
    }) as any;

    jest.spyOn(axios, 'post').mockResolvedValue({
      data: { success: true, data: { accessToken: 'fresh-token', refreshToken: 'new-refresh' } },
    } as any);

    const [r1, r2] = await Promise.all([
      apiClient.get('/companion/kyc/status'),
      apiClient.get('/companion/profile'),
    ]);

    expect(onTokenRefreshed).toHaveBeenCalledWith('fresh-token', 'new-refresh');
    expect(r1.data.data).toEqual({ ok: true, url: '/companion/kyc/status' });
    expect(r2.data.data).toEqual({ ok: true, url: '/companion/profile' });
  });

  it('does not attempt token refresh on OTP verification 401 errors', async () => {
    const onUnauthorized = jest.fn();
    configureApiClient({
      getToken: () => null,
      getRefreshToken: () => 'existing-refresh',
      onUnauthorized,
      onTokenRefreshed: jest.fn(),
    });

    apiClient.defaults.adapter = jest.fn(async (config) => {
      throw make401Error(config, 'Invalid OTP');
    }) as any;

    const refreshSpy = jest.spyOn(axios, 'post');

    await expect(
      apiClient.post('/auth/companion/otp/verify', { phone: '+919876543210', otp: '000000' }),
    ).rejects.toMatchObject({ message: 'Invalid OTP' });

    expect(refreshSpy).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('blocks deleted accounts cleanly in authStore.verifyOtp without saving tokens or changing authStatus', async () => {
    jest.spyOn(msg91Widget, 'usesMsg91Widget').mockReturnValue(false);
    await AsyncStorage.clear();
    useAuthStore.setState({ authStatus: 'unauthenticated', token: null, refreshToken: null });

    jest.spyOn(AuthService, 'verifyOtp').mockResolvedValue({
      accessToken: 'dead-access',
      refreshToken: 'dead-refresh',
      expiresIn: 900,
      isNewCompanion: false,
      companionId: 'comp-deleted',
      phone: '+91 ••••••2398',
      profileStatus: 'published',
      verificationStatus: 'approved',
      accountStatus: 'deleted',
      hasPIN: true,
    });

    await expect(
      useAuthStore.getState().verifyOtp('+918435892398', '123456'),
    ).rejects.toThrow(/deleted/i);

    expect(useAuthStore.getState().authStatus).toBe('unauthenticated');
    expect(useAuthStore.getState().token).toBeNull();
    expect(await AsyncStorage.getItem('@cb:at')).toBeNull();
  });
});
