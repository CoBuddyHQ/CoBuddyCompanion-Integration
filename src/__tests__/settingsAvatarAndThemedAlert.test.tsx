import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Image } from 'react-native';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), canGoBack: () => false, goBack: jest.fn() }),
  useFocusEffect: (cb: () => void) => cb(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));
jest.mock('react-native-vector-icons/MaterialIcons', () => {
  const ReactLib = require('react');
  const { Text } = require('react-native');
  return ({ name }: any) => ReactLib.createElement(Text, null, name);
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, d?: any) => (typeof d === 'string' ? d : d?.defaultValue || k),
  }),
}));
jest.mock('../store/slices/authStore', () => ({
  useAuthStore: (sel: any) =>
    sel({
      logout: jest.fn(),
      maskedPhone: '+91 9999992398',
    }),
}));
jest.mock('../store/slices/settingsStore', () => ({
  useSettingsStore: (sel: any) => sel({ fetchSettings: jest.fn() }),
}));
jest.mock('../store/slices/uiStore', () => ({
  TEXT_SCALE_MAP: { Small: 0.9, Default: 1.0, Large: 1.15, 'Extra Large': 1.3 },
  getSafeMaxFontSizeMultiplier: () => 1.45,
  useUIStore: (sel: any) =>
    sel({
      isDarkMode: true,
      themePreference: 'dark',
      setThemePreference: jest.fn(),
      setDarkMode: jest.fn(),
      language: 'en',
      textSize: 'Default',
      highContrast: false,
    }),
}));
jest.mock('../store/slices/profileStore', () => {
  const mockState = {
    profile: {
      companionId: 'c1',
      displayName: 'Avinash Sharma',
      photoUrl: '/uploads/public/avinash.jpg',
      galleryPhotos: [],
      verificationStatus: 'approved',
      maskedPhone: '+91 9999992398',
    },
    fetchProfile: jest.fn(),
  };
  const hook: any = (sel: any) => sel(mockState);
  hook.getState = () => mockState;
  return { useProfileStore: hook };
});

import { AccountSettingsScreen } from '../screens/settings/AccountSettingsScreen';
import { ThemedAlertHost } from '../components/feedback/ThemedAlertHost';
import { detectAlertVariant } from '../services/alerts/themedAlertStore';

describe('Settings avatar & ThemedAlertHost regressions', () => {
  it('renders resolved companion profile photo in AccountSettingsScreen header', async () => {
    let tree: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(React.createElement(AccountSettingsScreen));
    });
    const imgs = tree!.root.findAllByType(Image);
    expect(imgs.length).toBeGreaterThanOrEqual(1);
    expect(imgs[0].props.source.uri).toContain('/uploads/public/avinash.jpg');
  });

  it('intercepts Alert.alert into dark-gold ThemedAlertHost, queues alerts, and restores on unmount', async () => {
    const orig = Alert.alert;
    let tree: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(React.createElement(ThemedAlertHost));
    });

    const onGallery = jest.fn();
    await act(async () => {
      Alert.alert('Update Profile Photo', 'Choose an option', [
        { text: 'Take Photo' },
        { text: 'Choose from Gallery', onPress: onGallery },
        { text: 'Cancel', style: 'cancel' },
      ]);
      Alert.alert('Success', 'Profile photo updated.');
    });

    const photoTitle = tree!.root.findByProps({ children: 'Update Profile Photo' });
    expect(photoTitle).toBeTruthy();

    const galleryBtn = tree!.root.findByProps({ accessibilityLabel: 'Choose from Gallery' });
    await act(async () => {
      galleryBtn.props.onPress();
    });
    expect(onGallery).toHaveBeenCalledTimes(1);

    // Queued second alert appears immediately after dismissing first
    expect(tree!.root.findByProps({ children: 'Profile photo updated.' })).toBeTruthy();
    expect(detectAlertVariant('Error', 'Upload failed')).toBe('error');
    expect(detectAlertVariant('Log Out', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Log Out', style: 'destructive' }])).toBe('danger');

    await act(async () => {
      tree!.unmount();
    });
    expect(Alert.alert).toBe(orig);
  }, 15000);
});
