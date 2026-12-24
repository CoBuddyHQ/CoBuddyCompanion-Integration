/**
 * CPN-187 — Account Settings Screen
 * Central hub for all companion preferences, accessed via the gear icon on
 * the Profile tab. App Lock, auto-lock timeout, and Change PIN are consolidated
 * inside the dedicated AppLockScreen (Routes.APP_LOCK) to eliminate duplicates.
 */
import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import AppHeader from '../../components/layout/AppHeader';
import ProfileAvatar from '../../components/profile/ProfileAvatar';
import { useAuthStore } from '../../store/slices/authStore';
import { useProfileStore } from '../../store/slices/profileStore';
import { useSettingsStore } from '../../store/slices/settingsStore';
import { useUIStore, type ThemePreference } from '../../store/slices/uiStore';
import { useAppLockStore, type AppLockTimeout } from '../../store/slices/appLockStore';
import { resolveMediaUrl } from '../../utils/chatMedia';
import { ENV } from '../../config/env';
import { CURRENT_RELEASE_VERSION } from '../../config/releaseBuild';
import {
  useThemeColors,
  useThemedStyles,
  useTextScale,
  type ThemeColors,
} from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { maskPhone } from '../../utils/masking';

const TIMEOUT_LABELS: Record<AppLockTimeout, string> = {
  immediate: 'Immediately',
  '1min': 'After 1 minute',
  '5min': 'After 5 minutes',
  '15min': 'After 15 minutes',
};

// ─── Section card ─────────────────────────────────────────────────────────────

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const styles = useThemedStyles(createStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  return (
    <View style={styles.sectionWrap}>
      <Text
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[styles.sectionLabel, { fontSize: Math.round(11 * scale) }]}
      >
        {title}
      </Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
};

// ─── Setting row ──────────────────────────────────────────────────────────────

interface RowProps {
  icon: string;
  label: string;
  subtitle?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
}

const SettingRow: React.FC<RowProps> = ({
  icon,
  label,
  subtitle,
  onPress,
  danger,
  last,
}) => {
  const { colors: tc } = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      style={[styles.row, last && styles.rowLast]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      <View
        style={[
          styles.rowIconWrap,
          danger && styles.rowIconWrapDanger,
        ]}
      >
        <Icon
          name={icon as any}
          size={18}
          color={danger ? tc.softWarning : tc.gold}
        />
      </View>
      <View style={styles.rowMid}>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[
            styles.rowLabel,
            { fontSize: Math.round(14 * scale) },
            danger && styles.rowLabelDanger,
          ]}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.rowSubtitle, { fontSize: Math.round(11 * scale) }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Icon
          name="chevron-right"
          size={18}
          color={danger ? tc.softWarning : tc.textMuted}
        />
      ) : null}
    </TouchableOpacity>
  );
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function AccountSettingsScreen(): React.JSX.Element {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { colors: tc, isDark: isDarkMode } = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();

  const logout = useAuthStore((s) => s.logout);
  const maskedPhone = useAuthStore((s) => s.maskedPhone);
  const profile = useProfileStore((s) => s.profile);

  const themePreference = useUIStore((s) => s.themePreference);
  const setThemePreference = useUIStore((s) => s.setThemePreference);
  const appLanguage = useUIStore((s) => s.language);
  const textSize = useUIStore((s) => s.textSize);
  const highContrast = useUIStore((s) => s.highContrast);

  const appLockEnabled = useAppLockStore((s) => s.enabled);
  const lockTimeout = useAppLockStore((s) => s.timeout);
  const fetchSettings = useSettingsStore((s) => s.fetchSettings);

  const APPEARANCE_OPTIONS: Array<{ key: ThemePreference; label: string; icon: string }> = [
    { key: 'light', label: t('settings.light_mode', { defaultValue: 'Light Mode' }), icon: 'light-mode' },
    { key: 'dark', label: t('settings.dark_mode', { defaultValue: 'Dark Mode' }), icon: 'dark-mode' },
    { key: 'system', label: t('settings.system_default', { defaultValue: 'System Default' }), icon: 'settings-brightness' },
  ];

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useFocusEffect(
    React.useCallback(() => {
      useProfileStore.getState().fetchProfile(false);
    }, []),
  );

  const displayName = profile?.displayName ?? 'Companion';
  const rawPhone = maskedPhone ?? profile?.maskedPhone ?? '';
  const phone = rawPhone ? maskPhone(rawPhone) : '';
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const resolvedAvatarUri = resolveMediaUrl(
    profile?.photoUrl || profile?.galleryPhotos?.[0],
    ENV.API_BASE_URL,
  );

  const appLockSubtitle = appLockEnabled
    ? t('settings.app_lock_on_subtitle', {
        defaultValue: `On (${TIMEOUT_LABELS[lockTimeout]}) · Biometric & PIN`,
      })
    : t('settings.app_lock_off_subtitle', {
        defaultValue: 'Off · Manage fingerprint lock & 4-digit PIN',
      });

  const confirmLogout = () => {
    Alert.alert(
      t('alerts.log_out'),
      t('alerts.are_you_sure_you_want_to_log_out_of_cobu'),
      [
        { text: t('alerts.cancel'), style: 'cancel' },
        {
          text: t('alerts.log_out'),
          style: 'destructive',
          onPress: () => logout(),
        },
      ],
    );
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      t('alerts.delete_account'),
      t('alerts.this_action_is_permanent_and_cannot_be_u'),
      [
        { text: t('alerts.cancel'), style: 'cancel' },
        {
          text: t('alerts.continue'),
          style: 'destructive',
          onPress: () => navigation.navigate(Routes.DELETE_ACCOUNT),
        },
      ],
    );
  };

  const appearanceHint =
    themePreference === 'system'
      ? `System Default — following device (${isDarkMode ? 'Dark' : 'Light'})`
      : themePreference === 'dark'
        ? 'Dark Mode active across app'
        : 'Light Mode active across app';

  const accessibilitySubtitle = `${textSize}${highContrast ? ' · High Contrast' : ''}`;
  const languageLabel = appLanguage === 'hi' ? 'हिन्दी (Hindi)' : 'English';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={tc.rootBg}
      />
      <AppHeader
        title={t('settings.settings')}
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ═══ PROFILE SUMMARY ═══ */}
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.profileRow}
          onPress={() => navigation.navigate(Routes.EDIT_BASIC_PROFILE)}
          activeOpacity={0.8}
        >
          <ProfileAvatar
            uri={resolvedAvatarUri}
            initials={initials}
            size="md"
            verified={profile?.verificationStatus === 'approved'}
          />
          <View style={styles.profileInfo}>
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.profileName, { fontSize: Math.round(15 * scale) }]}
            >
              {displayName}
            </Text>
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.profilePhone, { fontSize: Math.round(12 * scale) }]}
            >
              {phone}
            </Text>
          </View>
          <View style={styles.profileEditBadge}>
            <Icon name="edit" size={14} color={tc.gold} />
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.profileEditText, { fontSize: Math.round(12 * scale) }]}
            >
              {t('settings.edit')}
            </Text>
          </View>
        </TouchableOpacity>

        {/* ═══ GROUP 1: APPEARANCE ═══ */}
        <SectionCard title={t('settings.appearance', { defaultValue: 'APPEARANCE' })}>
          <View style={styles.appearanceBody}>
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.appearanceHint, { fontSize: Math.round(12 * scale) }]}
            >
              {appearanceHint}
            </Text>
            <View style={styles.appearanceRow}>
              {APPEARANCE_OPTIONS.map((opt) => {
                const selected = themePreference === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    activeOpacity={0.75}
                    onPress={() => setThemePreference(opt.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={opt.label}
                    style={[
                      styles.appearanceOption,
                      selected && styles.appearanceOptionSelected,
                    ]}
                  >
                    <Icon
                      name={opt.icon as any}
                      size={20}
                      color={selected ? tc.gold : tc.textSecondary}
                    />
                    <Text
                      maxFontSizeMultiplier={maxFontSizeMultiplier}
                      numberOfLines={2}
                      style={[
                        styles.appearanceOptionText,
                        { fontSize: Math.round(11 * scale) },
                        selected && styles.appearanceOptionTextSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </SectionCard>

        {/* ═══ GROUP 2: SECURITY & PRIVACY (consolidated — zero duplicate Change PIN) ═══ */}
        <SectionCard title={t('settings.security_privacy', { defaultValue: 'SECURITY & PRIVACY' })}>
          <SettingRow
            icon="fingerprint"
            label={t('settings.app_lock_and_pin', { defaultValue: 'App Lock & PIN' })}
            subtitle={appLockSubtitle}
            onPress={() => navigation.navigate(Routes.APP_LOCK)}
          />

          <SettingRow
            icon="devices"
            label={t('settings.active_sessions', { defaultValue: 'Active Sessions & Devices' })}
            subtitle={t('settings.active_sessions_sub', {
              defaultValue: 'See signed-in devices and log out others',
            })}
            onPress={() => navigation.navigate(Routes.ACTIVE_SESSIONS)}
          />

          <SettingRow
            icon="admin-panel-settings"
            label={t('settings.app_permissions', { defaultValue: 'App Permissions' })}
            subtitle={t('settings.app_permissions_sub', {
              defaultValue: 'Notifications, Camera, Mic, Location & Bluetooth',
            })}
            onPress={() => navigation.navigate(Routes.APP_PERMISSIONS)}
          />

          <SettingRow
            icon="security"
            label={t('settings.privacy_controls')}
            subtitle={t('settings.manage_who_can_see_your_profile')}
            onPress={() => navigation.navigate(Routes.PRIVACY_CONTROLS)}
            last
          />
        </SectionCard>

        {/* ═══ GROUP 3: ACCOUNT ═══ */}
        <SectionCard title={t('settings.account_section', { defaultValue: 'ACCOUNT' })}>
          <SettingRow
            icon="person"
            label={t('settings.personal_information')}
            subtitle={t('settings.name_bio_and_public_details')}
            onPress={() => navigation.navigate(Routes.EDIT_BASIC_PROFILE)}
          />

          <SettingRow
            icon="account-balance"
            label={t('settings.bank_payout_details')}
            subtitle={t('settings.manage_your_withdrawal_account')}
            onPress={() => navigation.navigate(Routes.BANK_DETAILS)}
            last
          />
        </SectionCard>

        {/* ═══ GROUP 4: PREFERENCES ═══ */}
        <SectionCard title={t('settings.preferences')}>
          <SettingRow
            icon="notifications"
            label={t('settings.notification_preferences')}
            subtitle={t('settings.manage_push_email_and_safety_alerts')}
            onPress={() => navigation.navigate(Routes.NOTIFICATION_PREFERENCES)}
          />

          <SettingRow
            icon="language"
            label={t('settings.language_preferences')}
            subtitle={`${t('settings.app_display_language')} · ${languageLabel}`}
            onPress={() => navigation.navigate(Routes.LANGUAGE_SETTINGS)}
          />

          <SettingRow
            icon="accessibility"
            label={t('settings.text_size_accessibility')}
            subtitle={accessibilitySubtitle}
            onPress={() => navigation.navigate(Routes.ACCESSIBILITY_TEXT_SIZE)}
            last
          />
        </SectionCard>

        {/* ═══ GROUP 5: ABOUT & SUPPORT ═══ */}
        <SectionCard title={t('settings.about_support')}>
          <SettingRow
            icon="help-center"
            label={t('settings.help_center')}
            subtitle={t('settings.faqs_and_guides')}
            onPress={() => navigation.navigate(Routes.SUPPORT_CENTER)}
          />

          <SettingRow
            icon="policy"
            label={t('settings.terms_privacy_policy')}
            onPress={() => navigation.navigate(Routes.POLICY_CENTER)}
          />

          <SettingRow
            icon="gavel"
            label={t('settings.legal_agreements')}
            onPress={() => navigation.navigate(Routes.LEGAL_AGREEMENTS)}
          />

          <SettingRow
            icon="download"
            label={t('settings.download_my_data')}
            subtitle={t('settings.request_a_copy_of_your_account_data')}
            onPress={() => navigation.navigate(Routes.DATA_DOWNLOAD)}
            last
          />
        </SectionCard>

        {/* App version strip */}
        <View style={styles.versionStrip}>
          <Icon name="info-outline" size={14} color={tc.textMuted} />
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.versionText, { fontSize: Math.round(12 * scale) }]}
          >
            {`KoBuddy Companion v${CURRENT_RELEASE_VERSION}`}
          </Text>
        </View>

        {/* ═══ DANGER ZONE ═══ */}
        <SectionCard title={t('settings.danger_zone')}>
          <SettingRow
            icon="logout"
            label={t('settings.log_out')}
            subtitle={t('settings.you_will_need_to_sign_in_again')}
            onPress={confirmLogout}
            danger
          />

          <SettingRow
            icon="delete-forever"
            label={t('settings.delete_account')}
            subtitle={t('settings.permanently_remove_your_data')}
            onPress={confirmDeleteAccount}
            danger
            last
          />
        </SectionCard>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default AccountSettingsScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    scroll: { flex: 1, backgroundColor: tc.rootBg },
    content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: tc.border,
      marginBottom: spacing.lg,
      gap: spacing.md,
    },
    profileInfo: { flex: 1 },
    profileName: { fontFamily: fontFamily.interBold, color: tc.textPrimary },
    profilePhone: { fontFamily: fontFamily.interRegular, color: tc.textSecondary, marginTop: 2 },
    profileEditBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: tc.goldSubtle,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: tc.border,
      paddingHorizontal: 10,
      paddingVertical: 6,
      minHeight: 32,
    },
    profileEditText: { fontFamily: fontFamily.interSemiBold, color: tc.gold },

    appearanceBody: { padding: spacing.md },
    appearanceHint: {
      fontFamily: fontFamily.interRegular,
      color: tc.textSecondary,
      marginBottom: 10,
    },
    appearanceRow: { flexDirection: 'row', gap: 8 },
    appearanceOption: {
      flex: 1,
      paddingVertical: 11,
      paddingHorizontal: 6,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: tc.borderSurface,
      backgroundColor: tc.secondaryBg,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minHeight: 62,
    },
    appearanceOptionSelected: {
      borderColor: tc.gold,
      backgroundColor: tc.goldSubtle,
    },
    appearanceOptionText: {
      fontFamily: fontFamily.interSemiBold,
      textAlign: 'center',
      color: tc.textPrimary,
    },
    appearanceOptionTextSelected: {
      fontFamily: fontFamily.interBold,
      color: tc.gold,
    },

    sectionWrap: { marginBottom: spacing.lg },
    sectionLabel: {
      fontFamily: fontFamily.interSemiBold,
      color: tc.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: spacing.sm,
      paddingLeft: 4,
    },
    sectionCard: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      overflow: 'hidden',
    },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 13,
      minHeight: 56,
      borderBottomWidth: 1,
      borderBottomColor: tc.hairline,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: tc.goldSubtle,
      borderWidth: 1,
      borderColor: tc.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
      flexShrink: 0,
    },
    rowIconWrapDanger: {
      backgroundColor: tc.softWarningSubtle,
      borderColor: tc.softWarning,
    },
    rowMid: { flex: 1 },
    rowLabel: { fontFamily: fontFamily.interSemiBold, color: tc.textPrimary },
    rowLabelDanger: { color: tc.softWarning },
    rowSubtitle: {
      fontFamily: fontFamily.interRegular,
      color: tc.textMuted,
      marginTop: 2,
      lineHeight: 16,
    },

    versionStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: spacing.sm,
      marginBottom: spacing.md,
    },
    versionText: { fontFamily: fontFamily.interRegular, color: tc.textMuted },
  });
