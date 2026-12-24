/**
 * AccessibilitySettingsScreen (CPN-146)
 * textSize (Small / Default / Large / Extra Large) and highContrast persist to uiStore
 * and apply immediately through useTextScale() and getThemeColors(isDark, highContrast).
 */
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  ScrollView,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useUIStore, TEXT_SCALE_MAP, type TextSize } from '../../store/slices/uiStore';
import { useProfileStore } from '../../store/slices/profileStore';
import {
  useThemeColors,
  useThemedStyles,
  useTextScale,
  type ThemeColors,
} from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

const SIZE_OPTIONS: Array<{ key: TextSize; labelKey: string; defaultLabel: string; hint: string }> = [
  { key: 'Small', labelKey: 'settings.size_small', defaultLabel: 'Small', hint: '90%' },
  { key: 'Default', labelKey: 'settings.size_default', defaultLabel: 'Default', hint: '100%' },
  { key: 'Large', labelKey: 'settings.size_large', defaultLabel: 'Large', hint: '115%' },
  { key: 'Extra Large', labelKey: 'settings.size_extra_large', defaultLabel: 'Extra Large', hint: '130%' },
];

export function AccessibilitySettingsScreen(): React.JSX.Element {
  const { colors: _tc, isDark: _isDark } = useThemeColors();
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const textSize = useUIStore((st) => st.textSize);
  const highContrast = useUIStore((st) => st.highContrast);
  const setTextSize = useUIStore((st) => st.setTextSize);
  const setHighContrast = useUIStore((st) => st.setHighContrast);

  const profile = useProfileStore((st) => st.profile);
  const previewName = profile?.displayName ?? 'Companion';
  const previewRating = profile?.rating ?? 0;
  const previewSessions = profile?.totalSessions ?? 0;
  const previewReviews = profile?.totalReviews ?? 0;

  const previewScale = TEXT_SCALE_MAP[textSize] ?? 1.0;
  const previewFontSize = Math.round(15 * previewScale);

  const handleSave = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('common.back', { defaultValue: 'Back' })}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          style={s.hBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.hTitle, { fontSize: Math.round(17 * scale) }]}
          numberOfLines={1}
        >
          {t('settings.accessibility')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('common.done', { defaultValue: 'Done' })}
          onPress={handleSave}
          style={s.hBtn}
        >
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.saveText, { fontSize: Math.round(15 * scale) }]}
          >
            {t('common.done', { defaultValue: 'Done' })}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Text Size (2×2 responsive grid so Extra Large never clips) */}
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.sectionLabel, { fontSize: Math.round(11 * scale) }]}
        >
          {t('settings.text_size')}
        </Text>
        <View style={s.pillsGrid}>
          {SIZE_OPTIONS.map((opt) => {
            const active = textSize === opt.key;
            const label = t(opt.labelKey, { defaultValue: opt.defaultLabel });
            return (
              <TouchableOpacity
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${label} (${opt.hint})`}
                key={opt.key}
                style={[s.pill, active && s.pillActive]}
                onPress={() => setTextSize(opt.key)}
                activeOpacity={0.75}
              >
                <Text
                  maxFontSizeMultiplier={maxFontSizeMultiplier}
                  style={[s.pillText, { fontSize: Math.round(14 * scale) }, active && s.pillTextActive]}
                >
                  {label}
                </Text>
                <Text
                  maxFontSizeMultiplier={maxFontSizeMultiplier}
                  style={[s.pillHint, { fontSize: Math.round(11 * scale) }, active && s.pillHintActive]}
                >
                  {opt.hint}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Preview card — uses dynamic high-contrast theme tokens */}
        <View style={[s.previewCard, highContrast && s.previewCardHighContrast]}>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.previewLabel, { fontSize: Math.round(10 * scale) }, highContrast && { color: _tc.gold }]}
          >
            {t('settings.preview')}
          </Text>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.previewHeading, { fontSize: previewFontSize + 4 }]}
          >
            {previewName}
          </Text>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.previewBody, { fontSize: previewFontSize }]}
          >
            {profile?.city ?? 'Your City'} {t('settings.cobuddy_companion')}
          </Text>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.previewMuted, { fontSize: Math.max(11, previewFontSize - 2) }]}
          >
            {previewRating.toFixed(1)} {t('content.settings.AccessibilitySettingsScreen.text', { defaultValue: '★ |' })}{' '}
            {previewReviews} {t('settings.reviews')} {previewSessions} {t('settings.sessions')}
          </Text>
        </View>

        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.previewNote, { fontSize: Math.round(12 * scale), lineHeight: Math.round(18 * scale) }]}
        >
          {t('settings.accessibility_live_note', {
            defaultValue:
              'Changes save automatically and apply immediately across Settings, App Lock, navigation, and updated screens. Android system font scaling is respected with a 1.45× cap to prevent clipping or double-scaling.',
          })}
        </Text>

        {/* Contrast */}
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.sectionLabel, { marginTop: spacing.lg, fontSize: Math.round(11 * scale) }]}
        >
          {t('settings.contrast')}
        </Text>
        <View style={s.card}>
          <View style={s.row}>
            <View style={s.rowText}>
              <Text
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[s.rowLabel, { fontSize: Math.round(14 * scale) }]}
              >
                {t('settings.high_contrast_mode')}
              </Text>
              <Text
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[s.rowSub, { fontSize: Math.round(12 * scale), lineHeight: Math.round(17 * scale) }]}
              >
                {t('settings.increases_text_contrast_for_better_readability')}
              </Text>
            </View>
            <Switch
              accessibilityLabel={t('settings.high_contrast_mode')}
              value={highContrast}
              onValueChange={setHighContrast}
              trackColor={{ false: _tc.switchTrackOff, true: _tc.switchTrackActive }}
              thumbColor={highContrast ? _tc.gold : _tc.textMuted}
            />
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default AccessibilitySettingsScreen;

const _create_s = (_tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: _tc.hairline,
      minHeight: 56,
    },
    hBtn: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    hTitle: { fontFamily: fontFamily.interBold, color: _tc.textPrimary, flex: 1, textAlign: 'center' },
    saveText: { fontFamily: fontFamily.interBold, color: _tc.gold },
    scroll: { flex: 1 },
    content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
    sectionLabel: {
      fontFamily: fontFamily.interBold,
      color: _tc.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: spacing.sm,
    },
    pillsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    pill: {
      width: '48%',
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: spacing.sm,
      minHeight: 58,
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1.5,
      borderColor: _tc.hairline,
      gap: 2,
    },
    pillActive: { backgroundColor: _tc.goldSubtle, borderColor: _tc.gold },
    pillText: { fontFamily: fontFamily.interSemiBold, color: _tc.textSecondary, textAlign: 'center' },
    pillTextActive: { fontFamily: fontFamily.interBold, color: _tc.gold },
    pillHint: { fontFamily: fontFamily.interRegular, color: _tc.textMuted },
    pillHintActive: { color: _tc.gold },
    previewCard: {
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: _tc.hairline,
      padding: spacing.lg,
      gap: 6,
    },
    previewCardHighContrast: {
      borderColor: _tc.gold,
      borderWidth: 2,
    },
    previewLabel: {
      fontFamily: fontFamily.interBold,
      color: _tc.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    previewHeading: { fontFamily: fontFamily.interBold, color: _tc.textPrimary },
    previewBody: { fontFamily: fontFamily.interRegular, color: _tc.textSecondary },
    previewMuted: { fontFamily: fontFamily.interRegular, color: _tc.textMuted },
    card: {
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: _tc.borderSurface,
    },
    row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md, minHeight: 64 },
    rowText: { flex: 1 },
    rowLabel: { fontFamily: fontFamily.interSemiBold, color: _tc.textPrimary, marginBottom: 2 },
    rowSub: { fontFamily: fontFamily.interRegular, color: _tc.textMuted },
    previewNote: {
      fontFamily: fontFamily.interRegular,
      color: _tc.textSecondary,
      marginTop: spacing.sm,
    },
  });
