import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Linking,
  PermissionsAndroid,
  Platform,
  AppState,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

type PermissionKey =
  | 'notifications'
  | 'camera'
  | 'microphone'
  | 'location'
  | 'photos'
  | 'bluetooth';

interface PermissionItemDef {
  key: PermissionKey;
  icon: string;
  title: string;
  description: string;
  required?: boolean;
}

const ITEMS: PermissionItemDef[] = [
  {
    key: 'notifications',
    icon: 'notifications-active',
    title: 'Notifications',
    description: 'Booking requests, messages, incoming calls, payout & safety alerts.',
    required: true,
  },
  {
    key: 'microphone',
    icon: 'mic',
    title: 'Microphone',
    description: 'Required for in-app voice and video calls with customers.',
    required: true,
  },
  {
    key: 'camera',
    icon: 'videocam',
    title: 'Camera',
    description: 'Required for live selfie KYC verification and video calls.',
    required: true,
  },
  {
    key: 'location',
    icon: 'location-on',
    title: 'Location',
    description: 'Venue directions, arrival check-in, and active-session safety sharing.',
    required: true,
  },
  {
    key: 'photos',
    icon: 'photo-library',
    title: 'Photos & Media',
    description: 'Upload profile photos, gallery pictures, and chat images.',
  },
  {
    key: 'bluetooth',
    icon: 'bluetooth-audio',
    title: 'Bluetooth Audio',
    description: 'Route voice & video calls to earbuds or Bluetooth headsets.',
  },
];

function getAndroidPermission(key: PermissionKey): string | null {
  if (Platform.OS !== 'android') return null;
  const P = PermissionsAndroid.PERMISSIONS as Record<string, string | undefined>;
  const api = Number(Platform.Version);
  switch (key) {
    case 'notifications':
      return api >= 33 ? P.POST_NOTIFICATIONS || null : null;
    case 'camera':
      return P.CAMERA || null;
    case 'microphone':
      return P.RECORD_AUDIO || null;
    case 'location':
      return P.ACCESS_FINE_LOCATION || null;
    case 'photos':
      return api >= 33 ? P.READ_MEDIA_IMAGES || null : P.READ_EXTERNAL_STORAGE || null;
    case 'bluetooth':
      return api >= 31 ? P.BLUETOOTH_CONNECT || null : null;
  }
}

export function AppPermissionsScreen(): React.JSX.Element {
  const { colors: tc, isDark } = useThemeColors();
  const s = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();

  const [statuses, setStatuses] = useState<Record<PermissionKey, boolean>>({
    notifications: Platform.OS === 'android' && Number(Platform.Version) < 33,
    camera: false,
    microphone: false,
    location: false,
    photos: false,
    bluetooth: Platform.OS === 'android' && Number(Platform.Version) < 31,
  });

  const refresh = useCallback(async () => {
    if (Platform.OS !== 'android') return;
    const P = PermissionsAndroid.PERMISSIONS as Record<string, string | undefined>;
    const api = Number(Platform.Version);
    const next: Partial<Record<PermissionKey, boolean>> = {};
    await Promise.all(
      ITEMS.map(async (item) => {
        const perm = getAndroidPermission(item.key);
        if (!perm) {
          next[item.key] =
            (item.key === 'notifications' && api < 33) ||
            (item.key === 'bluetooth' && api < 31);
          return;
        }
        try {
          let granted = await PermissionsAndroid.check(perm as any);
          if (!granted && item.key === 'photos' && api >= 34 && P.READ_MEDIA_VISUAL_USER_SELECTED) {
            granted = await PermissionsAndroid.check(P.READ_MEDIA_VISUAL_USER_SELECTED as any);
          }
          next[item.key] = Boolean(granted);
        } catch {
          next[item.key] = false;
        }
      }),
    );
    setStatuses((prev) => ({ ...prev, ...next }));
  }, []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const requestOne = async (item: PermissionItemDef) => {
    if (Platform.OS !== 'android') {
      void Linking.openSettings().catch(() => {});
      return;
    }
    const perm = getAndroidPermission(item.key);
    if (!perm) {
      void Linking.openSettings().catch(() => {});
      return;
    }
    try {
      const result = await PermissionsAndroid.request(perm as any, {
        title: `${item.title} Permission`,
        message: item.description,
        buttonPositive: 'Allow',
        buttonNegative: 'Not Now',
      });
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      setStatuses((prev) => ({ ...prev, [item.key]: granted }));
      if (!granted) {
        Alert.alert(
          `${item.title} Not Enabled`,
          'You can enable this permission anytime in Android App Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings().catch(() => {}) },
          ],
        );
      }
    } catch {
      void refresh();
    }
  };

  const allowAllMissing = async () => {
    for (const item of ITEMS) {
      if (!statuses[item.key]) {
        await requestOne(item);
      }
    }
  };

  const missingCount = ITEMS.filter((i) => !statuses[i.key]).length;

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={tc.rootBg} />
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Icon name="arrow-back" size={24} color={tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>App Permissions</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <View style={s.heroIcon}>
            <Icon name="admin-panel-settings" size={30} color={tc.gold} />
          </View>
          <Text style={s.heroTitle}>Allow Device Permissions</Text>
          <Text style={s.heroSub}>
            Turn on Notifications, Camera, Microphone, and Location so calls, alerts, and safety features work smoothly.
          </Text>
          {missingCount > 0 ? (
            <TouchableOpacity style={s.allowAllBtn} onPress={() => void allowAllMissing()} activeOpacity={0.85}>
              <Icon name="check-circle" size={18} color={tc.onGold} />
              <Text style={s.allowAllText}>Allow Remaining ({missingCount})</Text>
            </TouchableOpacity>
          ) : (
            <View style={s.allDonePill}>
              <Icon name="verified" size={16} color={tc.safetyGreen} />
              <Text style={s.allDoneText}>All permissions are allowed</Text>
            </View>
          )}
        </View>

        {ITEMS.map((item) => {
          const allowed = statuses[item.key];
          return (
            <View key={item.key} style={s.card}>
              <View style={[s.iconBox, { backgroundColor: allowed ? 'rgba(16,185,129,0.12)' : tc.goldSubtle }]}>
                <Icon name={item.icon} size={22} color={allowed ? tc.safetyGreen : tc.gold} />
              </View>
              <View style={s.cardBody}>
                <View style={s.titleRow}>
                  <Text style={s.cardTitle}>{item.title}</Text>
                  {item.required ? <Text style={s.reqBadge}>ESSENTIAL</Text> : null}
                </View>
                <Text style={s.cardDesc}>{item.description}</Text>
              </View>
              <TouchableOpacity
                style={[s.actionPill, allowed ? s.actionAllowed : s.actionAllow]}
                onPress={() =>
                  allowed ? void Linking.openSettings().catch(() => {}) : void requestOne(item)
                }
                activeOpacity={0.8}
              >
                <Text style={allowed ? s.actionAllowedText : s.actionAllowText}>
                  {allowed ? 'Allowed' : 'Allow'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <TouchableOpacity
          style={s.sysSettingsBtn}
          onPress={() => void Linking.openSettings().catch(() => {})}
          activeOpacity={0.85}
        >
          <Icon name="settings" size={18} color={tc.textPrimary} />
          <Text style={s.sysSettingsText}>Open Android App Settings</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

export default AppPermissionsScreen;

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      height: 56,
      borderBottomWidth: 1,
      borderBottomColor: tc.borderSurface,
    },
    backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: tc.textPrimary },
    content: { padding: spacing.lg, paddingBottom: 48 },
    hero: {
      alignItems: 'center',
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    heroIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: tc.goldSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    heroTitle: { fontFamily: fontFamily.interBold, fontSize: 19, color: tc.textPrimary, marginBottom: 6 },
    heroSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: tc.textSecondary, textAlign: 'center', lineHeight: 19 },
    allowAllBtn: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: tc.gold,
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: radius.full,
    },
    allowAllText: { fontFamily: fontFamily.interBold, fontSize: 13, color: tc.onGold },
    allDonePill: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(16,185,129,0.12)',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.full,
    },
    allDoneText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: tc.safetyGreen },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      padding: spacing.md,
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardBody: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    cardTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 15, color: tc.textPrimary },
    reqBadge: {
      fontFamily: fontFamily.interBold,
      fontSize: 9,
      color: tc.gold,
      backgroundColor: tc.goldSubtle,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      overflow: 'hidden',
    },
    cardDesc: { fontFamily: fontFamily.interRegular, fontSize: 12, color: tc.textSecondary, marginTop: 3, lineHeight: 17 },
    actionPill: { minWidth: 72, minHeight: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
    actionAllow: { backgroundColor: tc.gold },
    actionAllowText: { fontFamily: fontFamily.interBold, fontSize: 12, color: tc.onGold },
    actionAllowed: { backgroundColor: 'rgba(16,185,129,0.12)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.35)' },
    actionAllowedText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: tc.safetyGreen },
    sysSettingsBtn: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      paddingVertical: 14,
    },
    sysSettingsText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: tc.textPrimary },
  });
