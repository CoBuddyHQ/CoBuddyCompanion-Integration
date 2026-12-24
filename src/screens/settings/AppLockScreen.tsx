/**
 * AppLockScreen (Companion)
 * Centralizes biometric / device lock, auto-lock timeout, and Change PIN
 * so AccountSettingsScreen has zero duplicate PIN rows.
 */
import React from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useAppLockStore, type AppLockTimeout } from '../../store/slices/appLockStore';
import { useThemeColors, useThemedStyles, useTextScale, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';

const TIMEOUT_OPTIONS: Array<{ key: AppLockTimeout; label: string }> = [
  { key: 'immediate', label: 'Immediately' },
  { key: '1min', label: 'After 1 minute' },
  { key: '5min', label: 'After 5 minutes' },
  { key: '15min', label: 'After 15 minutes' },
];

export function AppLockScreen(): React.JSX.Element {
  const { colors: tc, isDark } = useThemeColors();
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const s = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();

  const {
    enabled,
    timeout,
    enableWithBiometric,
    disableLock,
    setTimeoutOption,
  } = useAppLockStore();

  const handleToggleLock = async (next: boolean) => {
    if (next) {
      const res = await enableWithBiometric();
      if (!res.success) {
        if (res.notEnrolled) {
          Alert.alert(
            'Set Up Phone Lock First',
            res.error || 'Add a fingerprint or screen lock in Android Settings first.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings().catch(() => {}) },
            ],
          );
        } else if (res.error && res.error !== 'Cancelled.') {
          Alert.alert('Biometric Lock Unavailable', res.error);
        }
      }
    } else {
      await disableLock();
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={tc.rootBg} />
      <AppHeader
        title="App Lock & PIN"
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.heroCard}>
          <View style={s.heroIcon}>
            <Icon name="fingerprint" size={32} color={tc.gold} />
          </View>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.heroTitle, { fontSize: Math.round(17 * scale) }]}>
            Protect Your Workspace
          </Text>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.heroSub, { fontSize: Math.round(13 * scale) }]}>
            Manage fingerprint/device screen lock, auto-lock timing, and your 4-digit Companion PIN in one place.
          </Text>
        </View>

        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={s.sectionLabel}>BIOMETRIC / DEVICE LOCK</Text>
        <View style={s.card}>
          <View style={s.row}>
            <View style={s.iconWrap}>
              <Icon name="lock-outline" size={20} color={tc.gold} />
            </View>
            <View style={s.rowMid}>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.rowTitle, { fontSize: Math.round(15 * scale) }]}>
                App Lock
              </Text>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.rowSub, { fontSize: Math.round(12 * scale) }]}>
                {enabled ? 'Requires fingerprint or phone unlock on launch/resume' : 'Disabled — tap to enable'}
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={(v) => void handleToggleLock(v)}
              trackColor={{ false: tc.switchTrackOff, true: tc.switchTrackActive }}
              thumbColor={enabled ? tc.gold : tc.textMuted}
              accessibilityLabel="Toggle App Lock"
            />
          </View>
        </View>

        {enabled && (
          <>
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={s.sectionLabel}>AUTO-LOCK TIMEOUT</Text>
            <View style={s.card}>
              {TIMEOUT_OPTIONS.map((opt, idx) => {
                const active = timeout === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={[s.row, idx < TIMEOUT_OPTIONS.length - 1 && s.rowBorder]}
                    onPress={() => setTimeoutOption(opt.key)}
                    activeOpacity={0.75}
                  >
                    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.rowTitle, { flex: 1, fontSize: Math.round(14 * scale), color: active ? tc.gold : tc.textPrimary }]}>
                      {opt.label}
                    </Text>
                    <Icon
                      name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
                      size={20}
                      color={active ? tc.gold : tc.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={s.sectionLabel}>COMPANION PIN</Text>
        <View style={s.card}>
          <TouchableOpacity
            accessibilityRole="button"
            style={s.row}
            onPress={() => navigation.navigate(Routes.CHANGE_PIN)}
            activeOpacity={0.75}
          >
            <View style={s.iconWrap}>
              <Icon name="pin" size={20} color={tc.gold} />
            </View>
            <View style={s.rowMid}>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.rowTitle, { fontSize: Math.round(15 * scale) }]}>
                Change PIN
              </Text>
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.rowSub, { fontSize: Math.round(12 * scale) }]}>
                Verify your current 4-digit PIN and set a new one
              </Text>
            </View>
            <Icon name="chevron-right" size={20} color={tc.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default AppLockScreen;

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 48 },
    heroCard: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.border,
      padding: spacing.lg,
      alignItems: 'center',
      gap: 8,
    },
    heroIcon: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: tc.goldSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTitle: { fontFamily: fontFamily.interBold, color: tc.textPrimary, textAlign: 'center' },
    heroSub: { fontFamily: fontFamily.interRegular, color: tc.textSecondary, textAlign: 'center', lineHeight: 19 },
    sectionLabel: {
      fontFamily: fontFamily.interBold,
      fontSize: 11,
      color: tc.textMuted,
      letterSpacing: 1,
      marginTop: spacing.sm,
      paddingLeft: 4,
    },
    card: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      overflow: 'hidden',
    },
    row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md, minHeight: 56 },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: tc.hairline },
    iconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: tc.goldSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowMid: { flex: 1 },
    rowTitle: { fontFamily: fontFamily.interSemiBold, color: tc.textPrimary },
    rowSub: { fontFamily: fontFamily.interRegular, color: tc.textSecondary, marginTop: 2, lineHeight: 17 },
  });
