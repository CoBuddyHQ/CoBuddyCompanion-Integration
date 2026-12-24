/**
 * NotificationPreferencesScreen
 * Companion controls push/email notification preferences per event category.
 * Accessed from: AccountSettingsScreen → Preferences → "Notification Preferences".
 * Fully theme-aware (Light / Dark / System / High Contrast) and text-scale aware.
 */
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import AppHeader from '../../components/layout/AppHeader';
import { useSettingsStore, type NotificationPrefs } from '../../store/slices/settingsStore';
import {
  useThemeColors,
  useThemedStyles,
  useTextScale,
  type ThemeColors,
} from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { togglePreference } from '../../utils/companionScreenValidation';

// ─── Types ────────────────────────────────────────────────────────────────────

type Channel = 'Push' | 'Email';

interface NotifItem {
  key: string;
  label: string;
  subtitle?: string;
  channel: Channel;
  locked?: boolean;
}

interface NotifGroup {
  titleKey: string;
  icon: string;
  iconColor: string;
  itemsKey: string;
}

// ─── Channel badge ────────────────────────────────────────────────────────────

const ChannelBadge: React.FC<{ channel: Channel }> = ({ channel }) => {
  const { colors: tc } = useThemeColors();
  const s = useThemedStyles(createBadgeStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const isEmail = channel === 'Email';
  return (
    <View style={[s.wrap, isEmail ? s.email : s.push]}>
      <Icon
        name={isEmail ? 'email' : 'notifications'}
        size={10}
        color={isEmail ? tc.infoBlue : tc.gold}
      />
      <Text
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        style={[s.text, { fontSize: Math.round(10 * scale) }, isEmail && s.textEmail]}
      >
        {channel}
      </Text>
    </View>
  );
};

const createBadgeStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: radius.full,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderWidth: 1,
    },
    push: { backgroundColor: tc.goldSubtle, borderColor: tc.border },
    email: { backgroundColor: tc.infoBlueSubtle, borderColor: tc.infoBlue },
    text: { fontFamily: fontFamily.interSemiBold, color: tc.gold },
    textEmail: { color: tc.infoBlue },
  });

// ─── Notif Row ────────────────────────────────────────────────────────────────

interface NotifRowProps {
  item: NotifItem;
  value: boolean;
  onToggle: () => void;
  last?: boolean;
}

const NotifRow: React.FC<NotifRowProps> = ({ item, value, onToggle, last }) => {
  const { colors: tc } = useThemeColors();
  const s = useThemedStyles(createRowStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  return (
    <View style={[s.row, last && s.rowLast]}>
      <View style={s.mid}>
        <View style={s.labelRow}>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.label, { fontSize: Math.round(13 * scale) }]}
          >
            {item.label}
          </Text>
          <ChannelBadge channel={item.channel} />
          {item.locked && <Icon name="lock" size={12} color={tc.textMuted} />}
        </View>
        {item.subtitle ? (
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.subtitle, { fontSize: Math.round(11 * scale) }]}
          >
            {item.subtitle}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={item.label}
        value={value}
        onValueChange={item.locked ? undefined : onToggle}
        disabled={item.locked}
        trackColor={{ false: tc.switchTrackOff, true: tc.safetyGreenSubtle }}
        thumbColor={item.locked ? tc.safetyGreen : value ? tc.gold : tc.textMuted}
      />
    </View>
  );
};

const createRowStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      minHeight: 52,
      borderBottomWidth: 1,
      borderBottomColor: tc.hairline,
      gap: spacing.sm,
    },
    rowLast: { borderBottomWidth: 0 },
    mid: { flex: 1 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    label: { fontFamily: fontFamily.interSemiBold, color: tc.textPrimary },
    subtitle: { fontFamily: fontFamily.interRegular, color: tc.textMuted, marginTop: 3 },
  });

// ─── Group card ───────────────────────────────────────────────────────────────

interface GroupCardProps {
  group: NotifGroup;
  state: NotificationPrefs;
  onToggle: (key: string) => void;
}

const GroupCard: React.FC<GroupCardProps> = ({ group, state, onToggle }) => {
  const { t } = useTranslation();
  const s = useThemedStyles(createGroupStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const rawItems = t(group.itemsKey as any, { returnObjects: true });
  const items: NotifItem[] = Array.isArray(rawItems) ? (rawItems as NotifItem[]) : [];
  const enabledCount = items.filter((it) => state[it.key]).length;

  return (
    <View style={s.card}>
      <View style={s.header}>
        <View style={[s.iconWrap, { backgroundColor: `${group.iconColor}18` }]}>
          <Icon name={group.icon as any} size={17} color={group.iconColor} />
        </View>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.title, { fontSize: Math.round(14 * scale) }]}
        >
          {t(group.titleKey)}
        </Text>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.count, { fontSize: Math.round(11 * scale) }]}
        >
          {enabledCount}/{items.length} {t('settings.on')}
        </Text>
      </View>

      {items.map((item, idx) => (
        <NotifRow
          key={`ui-opt-${idx}-${item.key || idx}`}
          item={item}
          value={state[item.key] ?? true}
          onToggle={() => onToggle(item.key)}
          last={idx === items.length - 1}
        />
      ))}
    </View>
  );
};

const createGroupStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      marginBottom: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
      paddingBottom: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: tc.hairline,
    },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    title: { fontFamily: fontFamily.interBold, color: tc.textPrimary, flex: 1 },
    count: { fontFamily: fontFamily.interRegular, color: tc.textMuted },
  });

// ─── Screen ───────────────────────────────────────────────────────────────────

export function NotificationPreferencesScreen(): React.JSX.Element {
  const { colors: tc, isDark } = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const storedPrefs = useSettingsStore((s) => s.notificationPrefs);
  const fetchSettings = useSettingsStore((s) => s.fetchSettings);
  const updateNotificationPrefs = useSettingsStore((s) => s.updateNotificationPrefs);

  const [edits, setEdits] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const savingRef = useRef(false);
  const initialLoad = useRef<Promise<void> | null>(null);
  const prefs = { ...storedPrefs, ...edits, safety_alerts: true };

  const groups: NotifGroup[] = useMemo(
    () => [
      {
        titleKey: 'content.settings.NotificationPreferencesScreen.groups.0.title',
        icon: 'event-available',
        iconColor: tc.gold,
        itemsKey: 'content.settings.NotificationPreferencesScreen.groups.0.items',
      },
      {
        titleKey: 'content.settings.NotificationPreferencesScreen.groups.1.title',
        icon: 'shield',
        iconColor: tc.safetyGreen,
        itemsKey: 'content.settings.NotificationPreferencesScreen.groups.1.items',
      },
      {
        titleKey: 'content.settings.NotificationPreferencesScreen.groups.2.title',
        icon: 'account-balance-wallet',
        iconColor: tc.infoBlue,
        itemsKey: 'content.settings.NotificationPreferencesScreen.groups.2.items',
      },
      {
        titleKey: 'content.settings.NotificationPreferencesScreen.groups.3.title',
        icon: 'campaign',
        iconColor: tc.bronze,
        itemsKey: 'content.settings.NotificationPreferencesScreen.groups.3.items',
      },
    ],
    [tc],
  );

  useEffect(() => {
    initialLoad.current = fetchSettings();
  }, [fetchSettings]);

  const toggle = (key: string) => {
    if (!savingRef.current) {
      setEdits((prev) => togglePreference(storedPrefs, prev, key));
    }
  };

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setLoading(true);
    try {
      if (Object.keys(edits).length > 0) {
        await initialLoad.current;
        await updateNotificationPrefs(edits);
      }
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (e: any) {
      Alert.alert(
        t('alerts.error') || 'Error',
        e?.message || 'Unable to save notification preferences.',
      );
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  const totalOn = Object.values(prefs).filter(Boolean).length;
  const totalAll = Object.keys(prefs).length;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={tc.rootBg} />
      <AppHeader
        title={t('settings.notifications')}
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoBanner}>
          <Icon name="info-outline" size={16} color={tc.gold} style={{ flexShrink: 0, marginTop: 1 }} />
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[
              styles.infoBannerText,
              { fontSize: Math.round(13 * scale), lineHeight: Math.round(19 * scale) },
            ]}
          >
            {t('settings.choose_how_you_want_to_be_notified_we_recommend_keeping')}{' '}
            <Text style={styles.infoBannerBold}>{t('settings.booking')}</Text>{' '}
            {t('settings.and')}{' '}
            <Text style={styles.infoBannerBold}>{t('settings.safety')}</Text>{' '}
            {t('settings.alerts_on')}
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <Icon name="notifications-active" size={14} color={tc.safetyGreen} />
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.summaryText, { fontSize: Math.round(13 * scale) }]}
          >
            {totalOn} {t('settings.of')} {totalAll} {t('settings.notifications_active')}
          </Text>
        </View>

        {groups.map((group) => (
          <GroupCard
            key={group.titleKey}
            group={group}
            state={prefs}
            onToggle={toggle}
          />
        ))}

        <View style={styles.lockNote}>
          <Icon name="lock" size={13} color={tc.textMuted} />
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[
              styles.lockNoteText,
              { fontSize: Math.round(11 * scale), lineHeight: Math.round(17 * scale) },
            ]}
          >
            {t('settings.safety_alerts_cannot_be_turned_off_they_are_required_to_keep_you_and_your_customers_safe')}
          </Text>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <View style={styles.stickyBar}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.saveBtn, loading && styles.saveBtnLoading]}
          onPress={handleSave}
          disabled={loading}
          activeOpacity={0.85}
          accessibilityLabel={t('accessibility.save_notification_preferences')}
        >
          {loading ? (
            <ActivityIndicator size="small" color={tc.onGold} />
          ) : (
            <>
              <Icon name="check-circle" size={18} color={tc.onGold} style={{ marginRight: 8 }} />
              <Text
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[styles.saveBtnText, { fontSize: Math.round(15 * scale) }]}
              >
                {t('settings.save_preferences')}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default NotificationPreferencesScreen;

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    scroll: { flex: 1 },
    content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

    infoBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      backgroundColor: tc.goldSubtle,
      borderWidth: 1,
      borderColor: tc.border,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    infoBannerText: { fontFamily: fontFamily.interRegular, color: tc.textSecondary, flex: 1 },
    infoBannerBold: { fontFamily: fontFamily.interBold, color: tc.gold },

    summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.md },
    summaryText: { fontFamily: fontFamily.interSemiBold, color: tc.safetyGreen },

    lockNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingHorizontal: spacing.xs },
    lockNoteText: { fontFamily: fontFamily.interRegular, color: tc.textMuted, flex: 1 },

    stickyBar: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      paddingBottom: spacing.xl,
      backgroundColor: tc.rootBg,
      borderTopWidth: 1,
      borderTopColor: tc.hairline,
    },
    saveBtn: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: tc.gold,
    },
    saveBtnLoading: { opacity: 0.75 },
    saveBtnText: { fontFamily: fontFamily.interBold, color: tc.onGold },
  });
