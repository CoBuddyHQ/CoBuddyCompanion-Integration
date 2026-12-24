declare const require: any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18next from '../i18n';
import {
  TEXT_SCALE_MAP,
  UI_PREFS_KEY,
  computeScaledFontSize,
  getSafeMaxFontSizeMultiplier,
  useUIStore,
} from '../store/slices/uiStore';
import { getThemeColors } from '../theme/colors';
import { useSettingsStore } from '../store/slices/settingsStore';

const ROOT = path.resolve(__dirname, '..', '..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Companion Settings, Accessibility, High Contrast & Language', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await i18next.changeLanguage('en');
    useUIStore.setState({
      hydrated: false,
      themePreference: 'system',
      isDarkMode: true,
      language: 'en',
      textSize: 'Default',
      highContrast: false,
    });
    useSettingsStore.getState().resetSettings();
  });

  it('supports all 4 Text Size levels and caps combined OS+app scale near 1.45x without clamping Default', () => {
    expect(Object.keys(TEXT_SCALE_MAP)).toEqual([
      'Small',
      'Default',
      'Large',
      'Extra Large',
    ]);
    expect(computeScaledFontSize(15, 'Small')).toBe(14);
    expect(computeScaledFontSize(15, 'Default')).toBe(15);
    expect(computeScaledFontSize(15, 'Large')).toBe(17);
    expect(computeScaledFontSize(15, 'Extra Large')).toBe(20);

    // Respects OS scaling on Default (1.45x ceiling)
    expect(getSafeMaxFontSizeMultiplier('Default')).toBe(1.45);
    // Prevents double-scaling on Large and Extra Large
    expect(getSafeMaxFontSizeMultiplier('Large') * TEXT_SCALE_MAP.Large).toBeLessThanOrEqual(1.46);
    expect(
      getSafeMaxFontSizeMultiplier('Extra Large') * TEXT_SCALE_MAP['Extra Large'],
    ).toBeLessThanOrEqual(1.46);
    expect(getSafeMaxFontSizeMultiplier('Small') * TEXT_SCALE_MAP.Small).toBeLessThanOrEqual(1.46);
  });

  it('applies high contrast tokens globally for both Light and Dark modes', () => {
    const darkHC = getThemeColors(true, true);
    expect(darkHC.rootBg).toBe('#000000');
    expect(darkHC.textPrimary).toBe('#FFFFFF');

    const lightHC = getThemeColors(false, true);
    expect(lightHC.rootBg).toBe('#FFFFFF');
    expect(lightHC.textPrimary).toBe('#000000');
  });

  it('switches immediately between English and Hindi, falls back to English for unbundled languages, and persists across hydrate', async () => {
    useUIStore.getState().setLanguage('hi');
    expect(i18next.language).toBe('hi');
    expect(i18next.t('settings.settings')).toBe('सेटिंग्स');
    expect(i18next.t('settings.app_lock_and_pin')).toBe('ऐप लॉक और PIN');
    expect(i18next.t('content.layout.BottomTabBar.home')).toBe('होम');

    // Missing key safely falls back to English instead of empty string
    expect(i18next.t('settings.version_1_0_4')).toBe('Version 1.0.4');

    useUIStore.getState().setTextSize('Extra Large');
    useUIStore.getState().setHighContrast(true);

    // Wait for serialized async persistence queue to settle
    await new Promise<void>((r) => setTimeout(() => r(), 50));
    const saved = JSON.parse((await AsyncStorage.getItem(UI_PREFS_KEY)) || '{}');
    expect(saved.language).toBe('hi');
    expect(saved.textSize).toBe('Extra Large');
    expect(saved.highContrast).toBe(true);

    // Reset memory & rehydrate (simulates app restart)
    useUIStore.setState({ language: 'en', textSize: 'Default', highContrast: false, hydrated: false });
    await i18next.changeLanguage('en');
    await useUIStore.getState().hydrate();
    expect(useUIStore.getState().language).toBe('hi');
    expect(useUIStore.getState().textSize).toBe('Extra Large');
    expect(useUIStore.getState().highContrast).toBe(true);
    expect(i18next.language).toBe('hi');

    // Unbundled language falls back cleanly to English
    useUIStore.getState().setLanguage('ta');
    expect(i18next.language).toBe('en');
  });

  it('resets settings store on logout for account isolation', () => {
    useSettingsStore.setState({
      notificationPrefs: {
        ...useSettingsStore.getState().notificationPrefs,
        promo_email: true,
        new_booking_push: false,
      },
      privacySettings: {
        showAge: false,
        allowPromo: true,
        showInSearch: false,
      },
    });
    useSettingsStore.getState().resetSettings();
    const after = useSettingsStore.getState();
    expect(after.notificationPrefs.new_booking_push).toBe(true);
    expect(after.notificationPrefs.promo_email).toBe(false);
    expect(after.notificationPrefs.safety_alerts).toBe(true);
    expect(after.privacySettings).toEqual({
      showAge: true,
      allowPromo: false,
      showInSearch: true,
    });
  });

  it('removes duplicate Change PIN from AccountSettingsScreen and keeps it inside AppLockScreen', () => {
    const accountSettings = readRel('src/screens/settings/AccountSettingsScreen.tsx');
    expect(accountSettings).toContain('Routes.APP_LOCK');
    expect(accountSettings).not.toContain('Routes.CHANGE_PIN');
    expect(accountSettings).toContain('CURRENT_RELEASE_VERSION');
    expect(accountSettings).not.toMatch(/\bcolors\./);

    const appLockScreen = readRel('src/screens/settings/AppLockScreen.tsx');
    expect(appLockScreen).toContain('Routes.CHANGE_PIN');
    expect(appLockScreen).toContain('enableWithBiometric');
    expect(appLockScreen).toContain('TIMEOUT_OPTIONS');
  });

  it('ships clean light/dark, Extra Large, privacy copy, and dynamic BottomTabBar fixes', () => {
    const access = readRel('src/screens/settings/AccessibilitySettingsScreen.tsx');
    expect(access).toContain("'Extra Large'");
    expect(access).not.toContain('will roll out in a future update');
    expect(access).not.toContain('#0A0F1A');

    const notif = readRel('src/screens/settings/NotificationPreferencesScreen.tsx');
    expect(notif).not.toMatch(/\bcolors\./);
    expect(notif).toContain('tc.onGold');

    const privacy = readRel('src/screens/settings/PrivacyControlsScreen.tsx');
    expect(privacy).not.toContain('Google search results');
    expect(privacy).toContain('in-app discovery');

    const dataDownload = readRel('src/screens/settings/DataDownloadScreen.tsx');
    expect(dataDownload).toContain('_tc.onGold');

    const bankDetails = readRel('src/screens/settings/BankDetailsScreen.tsx');
    expect(bankDetails).not.toContain('#0D1B2E');

    const changePin = readRel('src/screens/settings/ChangePinScreen.tsx');
    expect(changePin).not.toContain('#E74C3C');

    const tabBar = readRel('src/components/layout/BottomTabBar.tsx');
    expect(tabBar).not.toContain('i18next.t(');
    expect(tabBar).toContain('useTranslation()');

    const authStore = readRel('src/store/slices/authStore.ts');
    expect(authStore).toContain('useSettingsStore.getState().resetSettings()');
  });
});
