import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { handleError } from '../utils/errorHandler';
import { useAccountStatusStore } from '../store/slices/accountStatusStore';
import { compareSemver, shouldForceUpdate } from '../utils/appVersion';
import { apiClient } from '../services/api/client';
import { companionCallManager } from '../services/api/services/callManager';
import { CompanionProfileScreen } from '../screens/profile/CompanionProfileScreen';
import { PolicyViolationNoticeScreen } from '../screens/account/PolicyViolationNoticeScreen';
import { AccountSuspendedScreen } from '../screens/account/AccountSuspendedScreen';
import { useProfileStore } from '../store/slices/profileStore';
import { useReviewsStore } from '../store/slices/reviewsStore';

describe('Step 8 — Companion demo removal, real error mapping, appeals & call checks', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.spyOn(apiClient, 'get').mockResolvedValue({ data: {} } as any);
    await useAccountStatusStore.getState().clearAccountStatus();
  });

  it('never classifies a generic HTTP 403 or timeout as AUTH_ACCOUNT_SUSPENDED', () => {
    const generic403 = handleError({
      isAxiosError: true,
      response: { status: 403, data: { message: 'Forbidden resource' } },
      config: { url: '/companion/requests', baseURL: 'https://api.example' },
    });
    expect(generic403.code).toBe('FORBIDDEN');

    const timeout = handleError({
      code: 'ECONNABORTED',
      message: 'timeout',
      config: { url: '/companion/profile', baseURL: 'https://api.example' },
    });
    expect(timeout.code).toBe('NETWORK_TIMEOUT');

    const realSuspension = handleError({
      isAxiosError: true,
      response: { status: 403, data: { code: 'ACCOUNT_SUSPENDED', message: 'Suspended' } },
      config: { url: '/auth/companion/otp/verify', baseURL: 'https://api.example' },
    });
    expect(realSuspension.code).toBe('AUTH_ACCOUNT_SUSPENDED');
  });

  it('removes all DEV DEBUG system and test shortcuts from CompanionProfileScreen', async () => {
    const fpSpy = jest.spyOn(useProfileStore.getState(), 'fetchProfile').mockResolvedValue(undefined as any);
    const frSpy = jest.spyOn(useReviewsStore.getState(), 'fetchReviews').mockResolvedValue(undefined as any);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <NavigationContainer>
          <CompanionProfileScreen />
        </NavigationContainer>,
      );
    });
    const text = JSON.stringify(renderer.toJSON());
    expect(text).not.toContain('Incoming Call (test)');
    expect(text).not.toContain('Account Suspended');
    expect(text).not.toContain('Maintenance Mode');
    expect(text).not.toContain('Force Update');
    await act(async () => {
      renderer.unmount();
    });
    fpSpy.mockRestore();
    frSpy.mockRestore();
  });

  it('renders live appeal & policy notice state without hardcoded sample dates', async () => {
    await useAccountStatusStore.getState().applyServerStatus({
      accountStatus: 'suspended',
      reason: 'Safety check pending',
      appealEligible: true,
      appealToken: 'ap1.comp.sig',
    });

    jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <NavigationContainer>
          <AccountSuspendedScreen />
        </NavigationContainer>,
      );
    });
    const suspText = JSON.stringify(tree.toJSON());
    expect(suspText).not.toContain('28 Jun 2026');
    expect(suspText).not.toContain('12 Jul 2026');
    expect(suspText).toContain('Safety check pending');
    await act(async () => {
      tree.unmount();
    });

    await act(async () => {
      tree = ReactTestRenderer.create(
        <NavigationContainer>
          <PolicyViolationNoticeScreen />
        </NavigationContainer>,
      );
    });
    const polText = JSON.stringify(tree.toJSON());
    expect(polText).not.toContain('28 Jun 2026');
    expect(polText).toContain('No active policy violation notice');
    await act(async () => {
      tree.unmount();
    });
  });

  it('guards ForceUpdate behind fetched config + semver and blocks expired incoming calls', async () => {
    expect(compareSemver('1.0.0', '1.0.5')).toBe(-1);
    expect(shouldForceUpdate(false, { forceUpdateAndroid: true, minVersionAndroid: '2.0.0' })).toBe(false);
    expect(shouldForceUpdate(true, { forceUpdateAndroid: true, minVersionAndroid: '1.1.0' })).toBe(true);

    const navSpy = jest.fn();
    companionCallManager.registerNavigationHandler(navSpy);
    await companionCallManager.handleInboundSignal({
      callId: 'expired-comp-call',
      event: 'call_initiate',
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() - 10_000).toISOString(),
    });
    expect(navSpy).not.toHaveBeenCalled();
  });
});
