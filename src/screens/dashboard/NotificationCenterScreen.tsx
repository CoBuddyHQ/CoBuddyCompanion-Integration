/**
 * NotificationCenterScreen (CPN-065)
 * Connected to useNotificationStore — badge on HomeDashboard stays in sync.
 */
import React, { useEffect, useState } from 'react';
import { AppState, View, Text, FlatList, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { Routes } from '../../navigation/routes';
import { useNotificationStore } from '../../store/slices/notificationStore';
import {
  areOsNotificationsEnabled,
  openOsNotificationSettings,
  requestOsNotificationPermission,
} from '../../services/notifications/notificationBridge';
import { firebaseService } from '../../services/firebase/firebase.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { AppNotification } from '../../store/types/store.types';
import { useTranslation } from "react-i18next";

// ─── Icon map per notification category ───────────────────────────────────────

function iconForCategory(cat: AppNotification['category']): {name: string;color: string;bg: string;} {
  switch (cat) {
    case 'request':return { name: 'event', color: colors.gold, bg: 'rgba(214,168,79,0.12)' };
    case 'payout':return { name: 'account-balance-wallet', color: colors.safetyGreen, bg: 'rgba(109,214,165,0.10)' };
    case 'safety':return { name: 'shield', color: '#E74C3C', bg: 'rgba(231,76,60,0.12)' };
    case 'session':return { name: 'schedule', color: '#74B9FF', bg: 'rgba(116,185,255,0.10)' };
    case 'system':return { name: 'campaign', color: '#FDCB6E', bg: 'rgba(253,203,110,0.10)' };
    case 'support':return { name: 'headset-mic', color: '#A29BFE', bg: 'rgba(162,155,254,0.10)' };
    case 'policy':return { name: 'gavel', color: '#FD79A8', bg: 'rgba(253,121,168,0.10)' };
    case 'training':return { name: 'school', color: '#55EFC4', bg: 'rgba(85,239,196,0.10)' };
    case 'wallet':return { name: 'account-balance-wallet', color: colors.gold, bg: 'rgba(214,168,79,0.10)' };
    case 'promotion':return { name: 'local-offer', color: '#FF9FF3', bg: 'rgba(255,159,243,0.10)' };
    case 'reminder':return { name: 'access-alarm', color: '#00CEC9', bg: 'rgba(0,206,201,0.10)' };
    default:return { name: 'notifications', color: colors.textMuted, bg: 'rgba(255,255,255,0.06)' };
  }
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) {return 'Just now';}
  if (mins < 60) {return `${mins} min ago`;}
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {return `${hrs} hr ago`;}
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Row card ─────────────────────────────────────────────────────────────────

const NotifCard: React.FC<{item: AppNotification;onPress: () => void;}> = ({ item, onPress }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { name, color, bg } = iconForCategory(item.category);
  return (
    <TouchableOpacity accessibilityRole="button" style={[s.card, !item.isRead && s.cardUnread]}
    onPress={onPress} activeOpacity={0.8}>
      {!item.isRead && <View style={s.unreadDot} />}
      <View style={[s.iconWrap, { backgroundColor: bg }]}>
        <Icon name={name as any} size={20} color={color} />
      </View>
      <View style={s.cardText}>
        <Text style={[s.cardTitle, !item.isRead && s.cardTitleUnread]}>{item.title}</Text>
        <Text style={s.cardSub} numberOfLines={2}>{item.body}</Text>
      </View>
      <Text style={s.cardTime}>{relativeTime(item.createdAt)}</Text>
    </TouchableOpacity>);

};

// Nested component extraction: ItemSeparator was defined inside NotificationCenterScreen render.
// It uses no parent state/props (only global spacing theme). Extracted to module level.
const ItemSeparator = () => <View style={{ height: spacing.sm }} />;

// ─── Screen ───────────────────────────────────────────────────────────────────

export function NotificationCenterScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const error = useNotificationStore((s) => s.error);
  const actionError = useNotificationStore((s) => s.actionError);
  const clearActionError = useNotificationStore((s) => s.clearActionError);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const isLoading = useNotificationStore((s) => s.isLoading);
  const [osNotifEnabled, setOsNotifEnabled] = useState<boolean>(true);
  const [permBusy, setPermBusy] = useState(false);

  const checkOsPermission = React.useCallback(async () => {
    const enabled = await areOsNotificationsEnabled();
    setOsNotifEnabled(enabled);
  }, []);

  useEffect(() => {
    fetchNotifications();
    void checkOsPermission();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkOsPermission();
    });
    return () => sub.remove();
  }, [fetchNotifications, checkOsPermission]);

  const handleEnablePush = async () => {
    if (permBusy) return;
    setPermBusy(true);
    try {
      const outcome = await requestOsNotificationPermission();
      if (outcome === 'granted' || outcome === 'not-required') {
        setOsNotifEnabled(true);
        await firebaseService.registerFcmToken().catch(() => null);
      } else if (outcome === 'blocked') {
        await openOsNotificationSettings();
      } else {
        setOsNotifEnabled(false);
      }
    } finally {
      setPermBusy(false);
    }
  };

  const handlePressNotification = (item: AppNotification) => {
    const notifId = item.notificationId || (item as any).id;
    if (notifId) markAsRead(notifId);

    const targetRoute = item.actionRoute || (item as any).actionUrl || (item.data as any)?.route;
    const targetParams = item.actionParams || (item.data as any)?.params;
    const reqId = (item.data as any)?.requestId || (item as any).requestId;
    const sessId = (item.data as any)?.sessionId || (item as any).sessionId;
    const isSessionNotification = item.category === 'session' || (item.title && item.title.includes('Accepted')) || (item.title && item.title.includes('Session')) || (item.title && item.title.includes('Checked In'));

    if (targetRoute && typeof targetRoute === 'string' && !targetRoute.startsWith('/')) {
      navigation.navigate(targetRoute, targetParams || (sessId ? { sessionId: sessId } : reqId ? { requestId: reqId } : undefined));
    } else if (isSessionNotification && sessId) {
      navigation.navigate(Routes.SESSION_DETAIL, { sessionId: sessId });
    } else if (isSessionNotification) {
      navigation.navigate(Routes.UPCOMING_SESSIONS);
    } else if (reqId && item.category === 'request') {
      navigation.navigate(Routes.NEW_BOOKING_REQUEST_DETAIL, { requestId: reqId });
    } else if (sessId) {
      navigation.navigate(Routes.SESSION_DETAIL, { sessionId: sessId });
    } else if (item.category === 'booking' || item.category === 'request') {
      navigation.navigate(Routes.BOOKING_REQUESTS_INBOX);
    } else if (item.category === 'session') {
      navigation.navigate(Routes.UPCOMING_SESSIONS);
    } else if (item.category === 'payout' || item.category === 'wallet') {
      navigation.navigate(Routes.EARNINGS_DASHBOARD);
    } else if (
      ['kyc', 'verification', 'policy'].includes(String(item.category || '').toLowerCase()) ||
      /kyc|verification|profile.*approved|profile.*published/i.test(String(item.title || ''))
    ) {
      navigation.navigate(Routes.VERIFICATION_HUB);
    }
  };

  const renderItem = ({ item }: {item: AppNotification;}) => (
    <NotifCard
      item={item}
      onPress={() => handlePressNotification(item)}
    />
  );



  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('dashboard.notifications')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        rightIcon={unreadCount > 0 ? 'done-all' : undefined}
        onRightPress={markAllAsRead} />
      
      <FlatList
        data={notifications}
        keyExtractor={(n, idx) => n.notificationId || (n as any).id || `notif_${idx}`}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshing={isLoading}
        onRefresh={() => fetchNotifications(true)}
        ListHeaderComponent={
          <View>
            {!osNotifEnabled ? (
              <View style={s.permCard}>
                <View style={s.permIconWrap}>
                  <Icon name="notifications-off" size={20} color={_tc.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.permTitle}>Enable mobile alerts</Text>
                  <Text style={s.permSub}>Allow notifications so new booking requests pop up even when the app is closed.</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Allow notifications"
                  disabled={permBusy}
                  onPress={() => void handleEnablePush()}
                  style={[s.permBtn, permBusy && { opacity: 0.7 }]}
                >
                  <Text style={s.permBtnText}>Allow</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {actionError ? (
              <View style={s.actionErrorCard}>
                <Icon name="error-outline" size={16} color="#E74C3C" />
                <Text style={s.actionErrorText} numberOfLines={2}>{actionError}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Retry marking notifications as read"
                  onPress={() => {
                    clearActionError();
                    void markAllAsRead();
                  }}
                  style={s.retryPill}
                >
                  <Text style={s.retryPillText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {unreadCount > 0 ? (
              <View style={s.banner}>
                <Icon name="notifications-active" size={14} color={_tc.gold} />
                <Text style={s.bannerText}>{unreadCount} {t('dashboard.unread')}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
        error ? (
          <View style={s.empty}>
            <Icon name="error-outline" size={40} color="#E74C3C" />
            <Text style={s.emptyText}>{error}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Retry loading notifications"
              onPress={() => fetchNotifications(true)}
              style={{ marginTop: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: _tc.gold }}
            >
              <Text style={{ fontFamily: fontFamily.interSemiBold, color: _tc.rootBg }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <View style={s.empty}>
            <Icon name="notifications-none" size={40} color={_tc.textMuted} />
            <Text style={s.emptyText}> {t('dashboard.no_notifications_yet')} </Text>
          </View>
        )}
        ItemSeparatorComponent={ItemSeparator}
        ListFooterComponent={<View style={{ height: 40 }} />} />
      
    </SafeAreaView>);

}
export default NotificationCenterScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          list: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          banner: { flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            padding: spacing.sm, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
          bannerText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold },
          permCard: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.09)',
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.28)',
            padding: spacing.md,
            marginBottom: spacing.sm,
          },
          permIconWrap: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: 'rgba(214,168,79,0.16)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          permTitle: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textPrimary },
          permSub: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textSecondary, marginTop: 2, lineHeight: 15 },
          permBtn: {
            backgroundColor: _tc.gold,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: radius.lg,
          },
          permBtnText: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.rootBg },
          actionErrorCard: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: 'rgba(231,76,60,0.10)',
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: 'rgba(231,76,60,0.30)',
            padding: spacing.sm,
            paddingHorizontal: spacing.md,
            marginBottom: spacing.sm,
          },
          actionErrorText: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 12, color: '#FCA5A5' },
          retryPill: {
            backgroundColor: '#E74C3C',
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: radius.md,
          },
          retryPillText: { fontFamily: fontFamily.interBold, fontSize: 11, color: '#fff' },
          card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, borderWidth: 1, borderColor: _tc.hairline,
            padding: spacing.md, position: 'relative' },
          cardUnread: { backgroundColor: 'rgba(214,168,79,0.06)', borderColor: 'rgba(214,168,79,0.20)' },
          unreadDot: { position: 'absolute', top: 12, left: 10,
            width: 7, height: 7, borderRadius: 4, backgroundColor: _tc.gold },
          iconWrap: { width: 42, height: 42, borderRadius: 21,
            alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          cardText: { flex: 1 },
          cardTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 13,
            color: _tc.textSecondary, lineHeight: 18, marginBottom: 2 },
          cardTitleUnread: { fontFamily: fontFamily.interBold, color: _tc.textPrimary },
          cardSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          cardTime: { fontFamily: fontFamily.interRegular, fontSize: 11,
            color: _tc.textMuted, flexShrink: 0, alignSelf: 'flex-start' },
          empty: { flex: 1, alignItems: 'center', justifyContent: 'center',
            paddingTop: 80, gap: spacing.md },
          emptyText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted }
        });