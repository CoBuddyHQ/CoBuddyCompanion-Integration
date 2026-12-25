import i18next from "i18next";
/**
 * CPN-096 — Upcoming Sessions Screen
 * Landing page for the Sessions tab.
 * Shows confirmed and upcoming sessions from sessionStore.
 */
import { useTranslation } from 'react-i18next';
import React, { useMemo, useState, useEffect } from 'react';
import {
  AppState, View, Text, FlatList, TouchableOpacity,
  StyleSheet, StatusBar } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';

import AppHeader from '../../components/layout/AppHeader';
import { isSessionPaymentConfirmed, isTerminalSessionStatus, useSessionStore } from '../../store/slices/sessionStore';
import type { Session, SessionStatus } from '../../store/types/store.types';
import { useAdminConfig, formatCategoryLabel } from '../../config/adminValues';
import { formatPublicBookingId } from '../../utils/bookingRef';
import { ResumeSessionBanner } from '../../components/sessions/ResumeSessionBanner';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { isLiveSession, sessionEntry } from '../../utils/sessionEntry';

// ─── Types ───────────────────────────────────────────────────────────────────

type TabKey = 'upcoming' | 'completed' | 'cancelled';

const TAB_STATUSES: Record<TabKey, SessionStatus[]> = {
  upcoming: ['upcoming', 'pre_arrival', 'checked_in', 'active', 'extending'],
  completed: ['completed'],
  cancelled: ['cancelled', 'no_show', 'disputed']
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const categoryLabel = formatCategoryLabel;

function formatSessionTime(isoStart: string, isoEnd: string): string {
  const start = new Date(isoStart);
  const end = new Date(isoEnd);
  const now = new Date();
  const tom = new Date(now);tom.setDate(tom.getDate() + 1);
  const isToday = start.toDateString() === now.toDateString();
  const isTomorrow = start.toDateString() === tom.toDateString();
  const day = isToday ? i18next.t("content.sessions.UpcomingSessionsScreen.today") : isTomorrow ? i18next.t("content.sessions.UpcomingSessionsScreen.tomorrow") :
  start.toLocaleDateString(i18next.language || 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const s = start.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const e = end.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day} • ${s} – ${e}`;
}

function isStartingSoon(isoStart: string): boolean {
  const diff = new Date(isoStart).getTime() - Date.now();
  return diff > 0 && diff <= 60 * 60 * 1000; // within 1 hour
}

function isExpiredUnstartedSession(session: Session): boolean {
  const st = String(session?.status || '').toLowerCase();
  if (st !== 'upcoming' && st !== 'pre_arrival') return false;
  const endMs = new Date(session?.scheduledEnd || 0).getTime();
  return Number.isFinite(endMs) && endMs > 0 && Date.now() > endMs + 15 * 60 * 1000;
}

// ─── Session Card ─────────────────────────────────────────────────────────────

interface SessionCardProps {
  session: Session;
  onViewPass: () => void;
  onDetails: () => void;
  onReminder: () => void;
}

const SessionCard: React.FC<SessionCardProps> = ({ session, onViewPass, onDetails, onReminder }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const isCompleted = session.status === 'completed';
  const isExpiredUnstarted = isExpiredUnstartedSession(session);
  const isCancelled = session.status === 'cancelled' || session.status === 'no_show' || session.status === 'disputed' || isExpiredUnstarted;
  const isTerminal = isCompleted || isCancelled;
  const isPaid = isSessionPaymentConfirmed(session);
  const isActive = isLiveSession(session.status);
  const soon = !isTerminal && isPaid && isStartingSoon(session.scheduledStart);

  return (
    <View style={styles.card}>
      {/* ── Status chip + reminder ── */}
      <View style={styles.cardTopRow}>
        <Text style={styles.cardDateTime}>
          {formatSessionTime(session.scheduledStart, session.scheduledEnd)}
        </Text>
        {isCompleted ? (
          <View style={styles.chipGreen}>
            <Icon name="check-circle" size={12} color={_tc.safetyGreen} />
            <Text style={styles.chipGreenText}>Completed</Text>
          </View>
        ) : isCancelled ? (
          <View style={styles.chipRed}>
            <Text style={styles.chipRedText}>
              {session.status === 'no_show' || isExpiredUnstarted ? 'Expired' : session.status === 'disputed' ? 'Disputed' : 'Cancelled'}
            </Text>
          </View>
        ) : !isPaid ? (
          <View style={styles.chipAmber}>
            <Text style={styles.chipAmberText}>Awaiting Payment</Text>
          </View>
        ) : session.status === 'checked_in' ? (
          <View style={styles.chipGold}>
            <Text style={styles.chipGoldText}>Awaiting code</Text>
          </View>
        ) : soon || isActive ? (
          <View style={styles.chipGreen}>
            <View style={styles.pulseDot} />
            <Text style={styles.chipGreenText}>{isActive ? i18next.t("content.sessions.UpcomingSessionsScreen.active") : i18next.t("content.sessions.UpcomingSessionsScreen.starting_soon")}</Text>
          </View>
        ) : (
          <View style={styles.chipGold}>
            <Text style={styles.chipGoldText}>{i18next.t("content.sessions.UpcomingSessionsScreen.confirmed")}</Text>
          </View>
        )}
        {!isTerminal && (
          <TouchableOpacity accessibilityRole="button"
            style={styles.reminderBtn}
            onPress={onReminder}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={i18next.t("accessibility.set_session_reminder")}>
            <Icon name="notifications-none" size={18} color={_tc.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Activity title ── */}
      <Text style={styles.activityTitle}>{categoryLabel(session.category)}</Text>
      {(() => {
        const publicBookingId = formatPublicBookingId(session.bookingRef);
        return publicBookingId ? (
          <Text style={{ fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold, marginBottom: 6 }} selectable>
            Booking ID: {publicBookingId}
          </Text>
        ) : null;
      })()}

      {/* ── Customer row ── */}
      <View style={styles.customerRow}>
        <View style={styles.customerAvatar}>
          <Text style={styles.customerAvatarText}>{session.customer.displayInitials}</Text>
        </View>
        <Text style={styles.customerInitials}>{session.customer.displayInitials}</Text>
        {session.customer.isVerified &&
        <Icon name="verified" size={14} color={_tc.safetyGreen} style={{ marginLeft: 4 }} />
        }
      </View>

      {/* ── Location row ── */}
      <View style={styles.detailRow}>
        <Icon name="place" size={14} color={_tc.textMuted} />
        <Text style={styles.detailText}>{session.venue.name}</Text>
      </View>

      {/* ── Meeting point (skip if empty or duplicates venue name) ── */}
      {Boolean(session.venue.meetingPoint?.trim()) &&
        session.venue.meetingPoint.trim().toLowerCase() !== session.venue.name.trim().toLowerCase() && (
        <View style={styles.detailRow}>
          <Icon name="meeting-room" size={14} color={_tc.textMuted} />
          <Text style={styles.detailText}>{session.venue.meetingPoint}</Text>
        </View>
      )}

      {/* ── Pass code ── */}
      {session.sessionPassCode && !isTerminal ?
      <View style={styles.passCodeRow}>
          <Icon name="vpn-key" size={13} color={_tc.gold} />
          <Text style={styles.passCodeText}>
            {i18next.t("content.sessions.UpcomingSessionsScreen.pass").trim()} {session.sessionPassCode}
          </Text>
        </View> :
      null}

      {/* ── Earnings ── */}
      <View style={styles.earningsRow}>
        <Icon name="account-balance-wallet" size={14} color={_tc.textMuted} />
        <Text style={styles.earningsText}>
          {i18next.t("content.sessions.UpcomingSessionsScreen.estimated").trim()}{' '}
          <Text style={styles.earningsValue}>{i18next.t("content.sessions.UpcomingSessionsScreen.text")}{session.estimatedTotal.toLocaleString('en-IN')}</Text>
        </Text>
      </View>

      <View style={styles.divider} />

      {/* ── Action buttons ── */}
      <View style={styles.actionRow}>
        {!isTerminal && isPaid && (
          <TouchableOpacity accessibilityRole="button"
            style={styles.btnPass}
            onPress={onViewPass}
            activeOpacity={0.75}
            accessibilityLabel={i18next.t("accessibility.view_digital_session_pass")}>
            <Icon name="confirmation-number" size={15} color={_tc.gold} style={{ marginRight: 5 }} />
            <Text style={styles.btnPassText}>{i18next.t("content.sessions.UpcomingSessionsScreen.digital_pass")}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity accessibilityRole="button"
          style={styles.btnDetails}
          onPress={onDetails}
          activeOpacity={0.8}
          accessibilityLabel={i18next.t("accessibility.view_session_details")}>
          <Text style={styles.btnDetailsText}>
            {isTerminal ? 'View Summary' : i18next.t("content.sessions.UpcomingSessionsScreen.session_details")}
          </Text>
          <Icon name="arrow-forward" size={15} color={_tc.onGold} style={{ marginLeft: 5 }} />
        </TouchableOpacity>
      </View>
    </View>);

};

// ─── Empty State ──────────────────────────────────────────────────────────────

const EmptyState: React.FC<{tab: TabKey;onViewRequests: () => void;}> = ({ tab, onViewRequests }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const msgs: Record<TabKey, {icon: string;title: string;sub: string;}> = {
    upcoming: { icon: 'event', title: i18next.t("content.sessions.UpcomingSessionsScreen.no_upcoming_sessions"), sub: 'When you accept booking requests, they will appear here.' },
    completed: { icon: 'event-available', title: i18next.t("content.sessions.UpcomingSessionsScreen.no_completed_sessions_yet"), sub: 'Your completed sessions history will appear here.' },
    cancelled: { icon: 'event-busy', title: i18next.t("content.sessions.UpcomingSessionsScreen.no_cancelled_sessions"), sub: 'Cancelled sessions will be shown here.' }
  };
  const { icon, title, sub } = msgs[tab];

  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIconCircle}>
        <Icon name={icon as any} size={40} color={_tc.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{sub}</Text>
      {tab === 'upcoming' &&
      <TouchableOpacity accessibilityRole="button" style={styles.emptyBtn} onPress={onViewRequests} activeOpacity={0.75}>
          <Icon name="inbox" size={16} color={_tc.gold} />
          <Text style={styles.emptyBtnText}>{i18next.t("content.sessions.UpcomingSessionsScreen.view_booking_requests")}</Text>
        </TouchableOpacity>
      }
    </View>);

};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function UpcomingSessionsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  useAdminConfig();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');

  // Stable-ref selectors — no derivation inside the hook (prevents infinite loop)
  const { upcomingSessions, sessionHistory, fetchUpcomingSessions, fetchSessionHistory, isLoadingUpcoming } = useSessionStore(
    useShallow((s) => ({
      upcomingSessions: s.upcomingSessions,
      sessionHistory: s.sessionHistory,
      fetchUpcomingSessions: s.fetchUpcomingSessions,
      fetchSessionHistory: s.fetchSessionHistory,
      isLoadingUpcoming: s.isLoadingUpcoming,
    }))
  );

  // Load data on mount, focus, and app resume
  useFocusEffect(
    React.useCallback(() => {
      fetchUpcomingSessions();
      fetchSessionHistory();
    }, [fetchUpcomingSessions, fetchSessionHistory])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchUpcomingSessions();
        fetchSessionHistory();
      }
    });
    return () => sub.remove();
  }, [fetchUpcomingSessions, fetchSessionHistory]);

  // All sessions pool — deduplicated with terminal history taking precedence over stale upcoming
  const allSessions = useMemo(() => {
    const byId = new Map<string, Session>();
    for (const s of upcomingSessions) {
      if (!isTerminalSessionStatus(s.status) && !isExpiredUnstartedSession(s)) {
        byId.set(s.sessionId, s);
      } else if (isExpiredUnstartedSession(s)) {
        byId.set(s.sessionId, { ...s, status: 'no_show' });
      }
    }
    for (const s of sessionHistory) {
      byId.set(s.sessionId, s);
    }
    return Array.from(byId.values());
  }, [upcomingSessions, sessionHistory]);

  const filteredSessions = useMemo(
    () => allSessions.filter((s) => TAB_STATUSES[activeTab].includes(s.status)),
    [allSessions, activeTab]
  );

  const TABS: {key: TabKey;label: string;}[] = [{ key: "upcoming", label: "content.sessions.UpcomingSessionsScreen.tabs.0.label" }, { key: "completed", label: "content.sessions.UpcomingSessionsScreen.tabs.1.label" }, { key: "cancelled", label: "content.sessions.UpcomingSessionsScreen.tabs.2.label" }] as any[];





  const isTabRoot = Boolean((navigation.getParent()?.getState()?.routeNames || []).includes('DashboardTab'));

  return (
    <SafeAreaView style={styles.root} edges={isTabRoot ? ['top'] : ['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        tabScreen
        title={i18next.t("content.sessions.UpcomingSessionsScreen.sessions")}
        subtitle={i18next.t("content.sessions.UpcomingSessionsScreen.upcoming_history")}
        rightIcon="calendar-today"
        showBack={false}
        onRightPress={() => navigation.navigate(Routes.AVAILABILITY_CALENDAR)} />
      

      {/* ── Tab bar ── */}
      <View style={styles.tabBar}>
        {TABS.map((tab) =>
        <TouchableOpacity accessibilityRole="button"
          key={tab.key}
          style={styles.tabItem}
          onPress={() => setActiveTab(tab.key)}
          
          accessibilityState={{ selected: activeTab === tab.key }}>
            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {t(tab.label)}
            </Text>
            {activeTab === tab.key && <View style={styles.tabUnderline} />}
          </TouchableOpacity>
        )}
      </View>

      <FlatList<Session>
        data={filteredSessions}
        keyExtractor={(item) => item.sessionId}
        ListHeaderComponent={<ResumeSessionBanner />}
        renderItem={({ item }) =>
        <SessionCard
          session={item}
          onViewPass={() => navigation.navigate(Routes.DIGITAL_SESSION_PASS, { sessionId: item.sessionId })}
          onDetails={() =>
            navigation.navigate(
              sessionEntry(item.status),
              { sessionId: item.sessionId },
            )
          }
          onReminder={() => navigation.navigate(Routes.SESSION_REMINDER, { sessionId: item.sessionId })} />

        }
        contentContainerStyle={[
        styles.listContent,
        filteredSessions.length === 0 && styles.listContentEmpty]
        }
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
        <EmptyState
          tab={activeTab}
          onViewRequests={() => (navigation as any).navigate('RequestsTab', { screen: Routes.BOOKING_REQUESTS_INBOX })} />

        } />
      
    </SafeAreaView>);

}

export default UpcomingSessionsScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },

          // Tabs
          tabBar: {
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderBottomColor: _tc.hairline,
            backgroundColor: _tc.rootBg
          },
          tabItem: {
            flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative'
          },
          tabText: {
            fontFamily: fontFamily.interMedium, fontSize: 14, color: _tc.textMuted
          },
          tabTextActive: {
            fontFamily: fontFamily.interBold, color: _tc.gold
          },
          tabUnderline: {
            position: 'absolute', bottom: 0, left: '20%', right: '20%',
            height: 2, backgroundColor: _tc.gold, borderRadius: 1
          },

          // List
          listContent: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: 100
          },
          listContentEmpty: { flex: 1, justifyContent: 'center' },

          // Card
          card: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.lg,
            borderWidth: 1,
            borderColor: _tc.hairline
          },
          cardTopRow: {
            flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
            marginBottom: spacing.sm
          },
          cardDateTime: {
            fontFamily: fontFamily.interMedium, fontSize: 12, color: _tc.textMuted, flex: 1
          },

          // Status chips
          chipGold: {
            backgroundColor: 'rgba(214,168,79,0.10)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.35)',
            borderRadius: radius.full,
            paddingHorizontal: 10, paddingVertical: 3
          },
          chipGoldText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.gold
          },
          chipAmber: {
            backgroundColor: _tc.warningAmberSubtle,
            borderWidth: 1, borderColor: _tc.warningAmber,
            borderRadius: radius.full,
            paddingHorizontal: 10, paddingVertical: 3
          },
          chipAmberText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.warningAmber
          },
          chipGreen: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: 'rgba(109,214,165,0.10)',
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.30)',
            borderRadius: radius.full,
            paddingHorizontal: 10, paddingVertical: 3, gap: 5
          },
          chipGreenText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.safetyGreen
          },
          chipRed: {
            backgroundColor: 'rgba(217,108,108,0.12)',
            borderWidth: 1, borderColor: 'rgba(217,108,108,0.35)',
            borderRadius: radius.full,
            paddingHorizontal: 10, paddingVertical: 3
          },
          chipRedText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.softWarning
          },
          pulseDot: {
            width: 7, height: 7, borderRadius: 4, backgroundColor: _tc.safetyGreen
          },

          // Activity
          activityTitle: {
            fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary,
            marginBottom: spacing.sm
          },

          // Customer
          customerRow: {
            flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs
          },
          customerAvatar: {
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm
          },
          customerAvatarText: {
            fontFamily: fontFamily.interBold, fontSize: 10, color: _tc.gold
          },
          customerInitials: {
            fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary
          },

          // Detail rows
          detailRow: {
            flexDirection: 'row', alignItems: 'center', marginBottom: 4
          },
          detailText: {
            fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            marginLeft: 6, flex: 1
          },
          passCodeRow: {
            flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs
          },
          passCodeText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold, marginLeft: 5
          },
          earningsRow: {
            flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs
          },
          earningsText: {
            fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, marginLeft: 6
          },
          earningsValue: {
            fontFamily: fontFamily.interBold, color: _tc.gold
          },

          divider: {
            height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.md
          },

          // Action buttons
          actionRow: { flexDirection: 'row' },
          reminderBtn: {
            width: 32, height: 32, borderRadius: 16,
            alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.subtleTint,
            marginLeft: spacing.xs
          },
          btnPass: {
            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            paddingVertical: 11, borderRadius: radius.md,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.35)',
            marginRight: spacing.sm
          },
          btnPassText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold
          },
          btnDetails: {
            flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            paddingVertical: 11, borderRadius: radius.md,
            backgroundColor: _tc.gold
          },
          btnDetailsText: {
            fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold
          },

          // Empty state
          emptyWrap: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xxxxl },
          emptyIconCircle: {
            width: 80, height: 80, borderRadius: 40,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.borderSurface,
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg
          },
          emptyTitle: {
            fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary,
            textAlign: 'center', marginBottom: spacing.sm
          },
          emptySubtitle: {
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted,
            textAlign: 'center', lineHeight: 21, marginBottom: spacing.xl
          },
          emptyBtn: {
            flexDirection: 'row', alignItems: 'center',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
            borderRadius: radius.full,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
            backgroundColor: 'rgba(214,168,79,0.08)'
          },
          emptyBtnText: {
            fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold, marginLeft: spacing.xs
          }
        });