import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppLockStore } from '../store/slices/appLockStore';
import { getThemeColors } from '../theme/colors';

describe('Companion biometric AppLock, screenshot unlock & Dark/Light theme tokens', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAppLockStore.setState({
      hydrated: false,
      enabled: false,
      timeout: 'immediate',
      hideScreen: false,
      isLocked: false,
      authInFlight: false,
      suppressLockUntil: 0,
      backgroundedAt: null,
      lastError: null,
    });
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    NativeModules.CoBuddyBiometric = {
      isAvailable: jest.fn().mockResolvedValue({
        available: true,
        biometricReady: true,
        canUseDeviceCredential: true,
        status: 'BIOMETRIC_READY',
      }),
      authenticate: jest.fn().mockResolvedValue({ success: true }),
      setSecureScreen: jest.fn().mockResolvedValue(true),
    };
  });

  afterEach(() => {
    delete NativeModules.CoBuddyBiometric;
  });

  it('enables only after native prompt and always keeps FLAG_SECURE disabled for screenshots', async () => {
    await AsyncStorage.setItem('@cobuddy_companion_applock_hide_screen', 'true');
    await useAppLockStore.getState().hydrate();
    expect(useAppLockStore.getState().hideScreen).toBe(false);
    expect(NativeModules.CoBuddyBiometric.setSecureScreen).toHaveBeenCalledWith(false);

    const res = await useAppLockStore.getState().enableWithBiometric();
    expect(res.success).toBe(true);
    expect(useAppLockStore.getState().enabled).toBe(true);
    await useAppLockStore.getState().setHideScreen(true);
    expect(NativeModules.CoBuddyBiometric.setSecureScreen).toHaveBeenLastCalledWith(false);

    useAppLockStore.setState({ suppressLockUntil: 0 });
    useAppLockStore.getState().noteBackgrounded();
    useAppLockStore.getState().noteForegrounded();
    expect(useAppLockStore.getState().isLocked).toBe(true);
  });

  it('suppresses lock loops during system prompts and resets lock on logout', () => {
    useAppLockStore.setState({ hydrated: true, enabled: true, suppressLockUntil: 0, authInFlight: true });
    useAppLockStore.getState().noteBackgrounded();
    expect(useAppLockStore.getState().backgroundedAt).toBeNull();

    useAppLockStore.setState({ authInFlight: false });
    useAppLockStore.getState().forceUnlockOnLogout();
    expect(useAppLockStore.getState().enabled).toBe(false);
    expect(useAppLockStore.getState().isLocked).toBe(false);
  });

  it('does not enable when prompt fails or is cancelled', async () => {
    NativeModules.CoBuddyBiometric.authenticate.mockResolvedValueOnce({
      success: false,
      code: 'CANCELLED',
    });
    const res = await useAppLockStore.getState().enableWithBiometric();
    expect(res.success).toBe(false);
    expect(useAppLockStore.getState().enabled).toBe(false);
  });

  it('provides distinct high-contrast dark and light palettes', () => {
    const dark = getThemeColors(true);
    const light = getThemeColors(false);
    expect(dark.rootBg).not.toBe(light.rootBg);
    expect(dark.cardSurface).not.toBe(light.cardSurface);
    expect(dark.textPrimary).not.toBe(light.textPrimary);
  });
});
