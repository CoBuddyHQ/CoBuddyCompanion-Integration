/**
 * CoBuddy Companion App — Axios API Client
 * Centralized HTTP client with:
 *   - Auth token interceptor (injects Bearer token from authStore)
 *   - Response error interceptor (maps to CoBuddyError via handleError)
 *   - 401 handling (triggers logout)
 *   - 15-second timeout
 *   - No API keys or secrets hardcoded — env config only
 *
 * SECURITY: Never log request bodies or response data.
 *           Only log method + path + status code.
 */

import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  type AxiosResponse,
  type AxiosError,
} from 'axios';
import {handleError, type CoBuddyError} from '../../utils/errorHandler';
import {logger} from '../../utils/logger';
import {ENV} from '../../config/env';

// ─── Environment Config ───────────────────────────────────────────────────────
// Backend: NestJS on port 4001 with global prefix 'api/v1' (see main.ts)
// For Android device testing: replace 'localhost' with your PC's local IP:
//   e.g. http://192.168.1.10:4001/api/v1
// For iOS Simulator: localhost works fine.
// For production: change to https://api.cobuddy.in/api/v1
const BASE_URL = ENV.API_BASE_URL;
const TIMEOUT_MS = 15_000;

// ─── Client Instance ──────────────────────────────────────────────────────────

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Client': 'CoBuddy-Companion/1.0',
    'X-Platform': 'mobile',
  },
});

// ─── Request Interceptor — Auth Token Injection ───────────────────────────────

/**
 * Token providers — injected at runtime by AuthStore.
 * Avoids direct Zustand import (circular dependency risk).
 */
let _getToken: (() => string | null) | null = null;
let _getRefreshToken: (() => string | null) | null = null;
let _onUnauthorized: (() => void) | null = null;
let _onTokenRefreshed: ((newToken: string, newRefreshToken?: string) => void) | null = null;
let _onOnboardingStatusReceived: ((status: any) => void) | null = null;

/**
 * Call this once at app startup (in App.tsx) to wire the auth store into
 * the API client without creating a circular import.
 */
export function configureApiClient(options: {
  getToken: () => string | null;
  getRefreshToken: () => string | null;
  onUnauthorized: () => void;
  onTokenRefreshed: (newToken: string, newRefreshToken?: string) => void;
  onOnboardingStatusReceived?: (status: any) => void;
}): void {
  _getToken = options.getToken;
  _getRefreshToken = options.getRefreshToken;
  _onUnauthorized = options.onUnauthorized;
  _onTokenRefreshed = options.onTokenRefreshed;
  _onOnboardingStatusReceived = options.onOnboardingStatusReceived || null;
}

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = _getToken?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const isFormData =
      config.data instanceof FormData ||
      (config.data && typeof config.data === 'object' && (
        Array.isArray((config.data as any)._parts) ||
        (config.data as any).constructor?.name === 'FormData'
      )) ||
      (config.headers && (
        config.headers['Content-Type'] === 'multipart/form-data' ||
        (config.headers as any)['content-type'] === 'multipart/form-data' ||
        String(config.headers['Content-Type'] || '').startsWith('multipart/form-data')
      ));

    if (isFormData) {
      if (config.headers) {
        if (typeof (config.headers as any).delete === 'function') {
          (config.headers as any).delete('Content-Type');
          (config.headers as any).delete('content-type');
        }
        delete (config.headers as any)['Content-Type'];
        delete (config.headers as any)['content-type'];
      }
      config.transformRequest = [(data) => data];
    }
    if (__DEV__ && ENV.ENABLE_LOGGING) {
      console.log(`🚀 [API SEND] ${config.method?.toUpperCase() ?? 'REQ'} ${config.url ?? ''}`);
    }
    logger.log(`→ ${config.method?.toUpperCase() ?? 'REQ'} ${config.url ?? ''}`);
    return config;
  },
  (error: unknown) => Promise.reject(error),
);

// ─── Response Interceptor — Error Mapping + Auto Token Refresh ───────────────

type RefreshQueueWaiter = {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
};

let _isRefreshing = false;
let _refreshQueue: RefreshQueueWaiter[] = [];

/** Queue requests while a refresh is in-flight, then replay or reject them all. */
function enqueueRefresh(resolve: (token: string) => void, reject: (error: unknown) => void) {
  _refreshQueue.push({ resolve, reject });
}
function drainQueue(token: string) {
  const queued = _refreshQueue;
  _refreshQueue = [];
  queued.forEach(waiter => waiter.resolve(token));
}
function rejectQueue(error: unknown) {
  const queued = _refreshQueue;
  _refreshQueue = [];
  queued.forEach(waiter => waiter.reject(error));
}

function isAuthCredentialEndpoint(url?: string): boolean {
  if (!url) {return false;}
  return (
    url.includes('/auth/companion/otp/') ||
    url.includes('/auth/companion/token/refresh') ||
    url.includes('/auth/companion/pin/verify')
  );
}

function extractBearerToken(headers: unknown): string | null {
  if (!headers || typeof headers !== 'object') {return null;}
  const h = headers as { get?: (name: string) => unknown; Authorization?: unknown; authorization?: unknown };
  const raw = typeof h.get === 'function' ? h.get('Authorization') : (h.Authorization ?? h.authorization);
  if (typeof raw !== 'string') {return null;}
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1] : null;
}

function setAuthorizationHeader(config: InternalAxiosRequestConfig, token: string): void {
  if (!config.headers) {return;}
  if (typeof (config.headers as any).set === 'function') {
    (config.headers as any).set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
}

function isConfirmedRefreshAuthFailure(err: unknown): boolean {
  if (err instanceof Error && err.message === 'no_refresh_token') {
    return true;
  }
  const status = (err as AxiosError | undefined)?.response?.status;
  return status === 401 || status === 403;
}

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    if (__DEV__ && ENV.ENABLE_LOGGING) {
      console.log(`✅ [API RESPONSE ${response.status}] ${response.config.url ?? ''}`);
    }
    if (response.data) {
      // Auto-hydrate onboarding status if it exists in the response payload
      if (response.data.onboardingStatus) {
        _onOnboardingStatusReceived?.(response.data.onboardingStatus);
      }
    }
    logger.log(`← ${response.status} ${response.config.url ?? ''}`);
    return response;
  },
  async (error: AxiosError) => {
    const status = error.response?.status;
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean; _getRetry?: boolean };

    // Retry idempotent GET requests once on transient network / gateway glitches (e.g. brief Azure restart)
    const method = (originalRequest?.method || '').toUpperCase();
    const isTransient =
      !status ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNABORTED';
    if (method === 'GET' && isTransient && originalRequest && !originalRequest._getRetry) {
      originalRequest._getRetry = true;
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 700));
      return apiClient(originalRequest);
    }

    // If logout endpoint returns 401 or any error, resolve silently so local cleanup proceeds without red screen
    if (originalRequest?.url?.endsWith('/logout')) {
      return Promise.resolve({ status: 200, data: { success: true, message: 'Logged out' } } as AxiosResponse);
    }

    // 401 — attempt silent token refresh only for protected endpoints (never OTP/PIN/refresh calls)
    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthCredentialEndpoint(originalRequest.url)) {
      const sentToken = extractBearerToken(originalRequest.headers);
      const currentToken = _getToken?.() ?? null;
      if (sentToken && currentToken && sentToken !== currentToken) {
        originalRequest._retry = true;
        setAuthorizationHeader(originalRequest, currentToken);
        return apiClient(originalRequest);
      }

      if (_isRefreshing) {
        // Wait for ongoing refresh, then retry (or reject promptly if refresh fails)
        return new Promise<AxiosResponse>((resolve, reject) => {
          enqueueRefresh(
            (newToken: string) => {
              setAuthorizationHeader(originalRequest, newToken);
              resolve(apiClient(originalRequest));
            },
            (queueError: unknown) => {
              reject(queueError);
            },
          );
        });
      }

      originalRequest._retry = true;
      _isRefreshing = true;
      const usedRefreshToken = _getRefreshToken?.() ?? null;

      try {
        // Attempt refresh — call the refresh endpoint directly (no interceptor loop)
        if (!usedRefreshToken) throw new Error('no_refresh_token');

        const res = await axios.post<{ success: boolean, data: { accessToken: string; refreshToken: string } }>(
          `${BASE_URL}/auth/companion/token/refresh`,
          { refreshToken: usedRefreshToken },
          { timeout: TIMEOUT_MS },
        );
        // The backend wraps responses in { success: true, data: ... }
        const newToken = res.data.data?.accessToken || (res.data as any).accessToken;
        const newRefreshToken = res.data.data?.refreshToken || (res.data as any).refreshToken;
        if (!newToken) throw new Error('refresh_token_missing_in_response');

        // Ignore stale refresh success if user logged out or switched accounts mid-flight
        if (!_getToken?.() || _getRefreshToken?.() !== usedRefreshToken) {
          const abortedError: CoBuddyError = handleError(error, 'ApiClient');
          rejectQueue(abortedError);
          return Promise.reject(abortedError);
        }

        _onTokenRefreshed?.(newToken, newRefreshToken);
        drainQueue(newToken);
        setAuthorizationHeader(originalRequest, newToken);
        return apiClient(originalRequest);
      } catch (refreshError: unknown) {
        const confirmedAuthFailure = isConfirmedRefreshAuthFailure(refreshError);
        const cobError: CoBuddyError = handleError(confirmedAuthFailure ? error : refreshError, 'ApiClient');
        rejectQueue(cobError);
        // ONLY clear local session on an explicit auth rejection (401/403 or missing refresh token).
        // Transient network drops, timeouts, and 5xx errors must preserve stored tokens so the
        // companion stays signed in and retries seamlessly when connectivity returns.
        const sameSession =
          !usedRefreshToken || (_getRefreshToken?.() ?? null) === usedRefreshToken;
        if (confirmedAuthFailure && sameSession && _getToken?.()) {
          _onUnauthorized?.();
        }
        return Promise.reject(cobError);
      } finally {
        _isRefreshing = false;
      }
    }

    logger.error(`← ${status ?? 'NET'} ${error.config?.url ?? 'unknown'}`);

    const cobError: CoBuddyError = handleError(error, 'ApiClient');
    return Promise.reject(cobError);
  },
);

// ─── Typed Request Helpers ────────────────────────────────────────────────────

/**
 * GET request — returns unwrapped data.
 */
export async function apiGet<T>(
  path: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const response = await apiClient.get<{ success?: boolean; data?: T }>(path, {params});
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}

/**
 * POST request — returns unwrapped data.
 */
export async function apiPost<T>(
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await apiClient.post<{ success?: boolean; data?: T }>(path, body);
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}

/**
 * PATCH request — returns unwrapped data.
 */
export async function apiPatch<T>(
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await apiClient.patch<{ success?: boolean; data?: T }>(path, body);
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}

/**
 * DELETE request — returns unwrapped data.
 */
export async function apiDelete<T>(
  path: string,
): Promise<T> {
  const response = await apiClient.delete<{ success?: boolean; data?: T }>(path);
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}

/**
 * PUT request — returns unwrapped data.
 */
export async function apiPut<T>(
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await apiClient.put<{ success?: boolean; data?: T }>(path, body);
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}


/**
 * Multipart POST — for file uploads (KYC documents, photos, evidence).
 */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  timeoutMs = 60_000,
): Promise<T> {
  const response = await apiClient.post<{ success?: boolean; data?: T }>(path, formData, {
    timeout: timeoutMs,
    transformRequest: [(data) => data],
  });
  return response.data?.success && response.data?.data !== undefined ? response.data.data : (response.data as unknown as T);
}
