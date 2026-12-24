import i18next from "i18next";
/**
 * CPN-061 — Home Dashboard Screen
 * First screen companions see after login. All 6 sections per design spec.
 */
import { formatCategoryLabel } from '../../config/adminValues';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  StatusBar,
  RefreshControl } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import { useProfileStore } from '../../store/slices/profileStore';
import { isTerminalSessionStatus, useSessionStore } from '../../store/slices/sessionStore';
import { useRequestStore } from '../../store/slices/requestStore';
import { useEarningsStore } from '../../store/slices/earningsStore';
import { useAvailabilityStore } from '../../store/slices/availabilityStore';
import { useNotificationStore } from '../../store/slices/notificationStore';
import { useSafetyStore } from '../../store/slices/safetyStore';
import { socketService } from '../../services/api/services/socket.service';
import { ResumeSessionBanner } from '../../components/sessions/ResumeSessionBanner';
import ProfileAvatar from '../../components/profile/ProfileAvatar';
import { resolveMediaUrl } from '../../utils/chatMedia';
import { ENV } from '../../config/env';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { Routes } from '../../navigation/routes';
import { isLiveSession, sessionEntry } from '../../utils/sessionEntry';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getGreeting(): string {
  const h = new Date().getHours();
  return h < 12 ? i18next.t("content.dashboard.HomeDashboardScreen.good_morning") : h < 17 ? i18next.t("content.dashboard.HomeDashboardScreen.good_afternoon") : i18next.t("content.dashboard.HomeDashboardScreen.good_evening");
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function fmtINR(val: number): string {
  return `₹${val.toLocaleString('en-IN')}`;
}

// ─── Category label helper ───────────────────────────────────────────────────

const catLabel = formatCategoryLabel;

function fmtDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((d.getTime() - now.getTime()) / 86_400_000);
  const timeStr = d.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 0) {return `Today • ${timeStr}`;}
  if (diffDays === 1) {return `Tomorrow • ${timeStr}`;}
  return `${d.toLocaleDateString(i18next.language || 'en-IN', { day: 'numeric', month: 'short' })} • ${timeStr}`;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

const Divider: React.FC = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  return (<View style={styles.divider} />);
};

const Chip: React.FC<{
  icon: string;
  label: string;
  color: string;
  bg: string;
}> = ({ icon, label, color, bg }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<View style={[styles.chip, { backgroundColor: bg }]}>
        <Icon name={icon} size={12} color={color} />
        <Text style={[styles.chipText, { color }]}>{label}</Text>
      </View>);
    };


const StatusChip: React.FC<{label: string;color: string;bg: string;border?: string;}> = ({
  label, color, bg, border
}) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<View style={[styles.statusChip, { backgroundColor: bg, borderColor: border ?? 'transparent', borderWidth: border ? 1 : 0 }]}>
        <Text style={[styles.statusChipText, { color }]}>{label}</Text>
      </View>);
    };


const SectionLabel: React.FC<{label: string;}> = ({ label }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<Text style={styles.sectionLabel}>{label}</Text>);
    };


// ─── Pulsing dot (used in upcoming session) ───────────────────────────────────

const PulsingDot: React.FC = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
      Animated.timing(opacity, { toValue: 0.3, duration: 750, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true })]
      )
    ).start();
  }, [opacity]);
  return <Animated.View style={[styles.pulsingDot, { opacity }]} />;
};

// ─── Stat Card (Today Snapshot) ───────────────────────────────────────────────

const StatCard: React.FC<{
  icon?: string;
  iconText?: string;
  value: string;
  label: string;
  onPress: () => void;
  mr?: boolean;
}> = ({ icon, iconText, value, label, onPress, mr }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<TouchableOpacity accessibilityRole="button"
      style={[styles.statCard, mr && { marginRight: 10 }]}
      onPress={onPress}
      activeOpacity={0.75}>
        {iconText ?
      <Text style={styles.statIconText}>{iconText}</Text> :

      <Icon name={icon!} size={22} color={_tc.gold} />
      }
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </TouchableOpacity>);
    };


// ─── Main Screen ──────────────────────────────────────────────────────────────


export function HomeDashboardScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  // useNavigation typed as any — this screen is a cross-stack hub; strict
  // CompositeNavigationProp would require threading every reachable stack.

  const navigation = useNavigation<any>();
  const profile = useProfileStore((s) => s.profile);
  const upcomingSessions = useSessionStore((s) => s.upcomingSessions);
  const pendingRequests = useRequestStore((s) => s.pendingRequests);
  const pendingClearance = useEarningsStore((s) => s.pendingClearance);
  const recentTransactions = useEarningsStore((s) => s.recentTransactions);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const sosStatus = useSafetyStore((s) => s.sosStatus);
  const venueApproved = useSafetyStore((s) => s.currentVenueApproved);

  const fetchProfile = useProfileStore((s) => s.fetchProfile);
  const fetchUpcomingSessions = useSessionStore((s) => s.fetchUpcomingSessions);
  const fetchRequests = useRequestStore((s) => s.fetchRequests);
  const fetchSummary = useEarningsStore((s) => s.fetchSummary);
  const fetchTransactions = useEarningsStore((s) => s.fetchTransactions);
  const fetchAvailability = useAvailabilityStore((s) => s.fetchAvailability);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);

  const [refreshing, setRefreshing] = useState(false);
  const refreshInFlightRef = useRef(false);
  const lastRefreshedAtRef = useRef(0);

  const refreshAll = useCallback(async (force = false) => {
    if (refreshInFlightRef.current) return;
    const now = Date.now();
    if (!force && now - lastRefreshedAtRef.current < 8_000) return;
    refreshInFlightRef.current = true;
    lastRefreshedAtRef.current = now;
    try {
      await Promise.allSettled([
        fetchProfile(false),
        fetchUpcomingSessions(),
        fetchRequests(false),
        fetchSummary(),
        fetchTransactions(1, 10),
        fetchAvailability(),
        fetchNotifications(),
      ]);
    } catch {
      // Non-blocking
    } finally {
      refreshInFlightRef.current = false;
    }
  }, [fetchProfile, fetchUpcomingSessions, fetchRequests, fetchSummary, fetchTransactions, fetchAvailability, fetchNotifications]);

  useFocusEffect(
    useCallback(() => {
      socketService.connectApp();
      void refreshAll(false);
      const interval = setInterval(() => { void refreshAll(false); }, 30_000);
      return () => clearInterval(interval);
    }, [refreshAll])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshAll(true);
    setRefreshing(false);
  }, [refreshAll]);

  const [showRequest, setShowRequest] = useState(true);

  const displayName = profile?.displayName ?? 'Companion';
  const city = profile?.city ?? 'Your City';
  const initials = getInitials(displayName);
  const resolvedAvatarUri = resolveMediaUrl(
    profile?.photoUrl || profile?.galleryPhotos?.[0],
    ENV.API_BASE_URL,
  );
  const isPublished = profile?.verificationStatus === 'approved';
  const isSafetyActive = sosStatus === 'idle' && venueApproved;
  const pendingCount = pendingRequests?.length ?? 0;
  const availableSlots = useAvailabilityStore((s) => s.slots.length);
  const liveUpcomingSessions = [...upcomingSessions]
    .filter((s) => !isTerminalSessionStatus(s.status))
    .sort((a, b) => {
      const rank = (s: typeof a) => {
        const st = String(s.status || '').toLowerCase();
        const paid = ['paid', 'completed'].includes(String((s as any).paymentStatus || '').toLowerCase());
        if (st === 'active' || st === 'extending') return 0;
        if ((st === 'checked_in' || st === 'pre_arrival') && paid) return 1;
        if (st === 'upcoming' && paid) return 2;
        if (st === 'checked_in' || st === 'pre_arrival') return 3;
        return 4;
      };
      return rank(a) - rank(b);
    });
  const todaySessionCount = liveUpcomingSessions.length;
  const todayEarnings = useEarningsStore((s) => s.todayEarnings);
  // Week earnings: sum credits from recentTransactions
  const weekEarnings = recentTransactions
    .filter((t) => Number(t.amount) > 0 || t.status === 'pending_review')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const pendingEarnings = pendingClearance;

  const firstRequest = pendingRequests?.[0] ?? null;
  const firstSession = liveUpcomingSessions[0] ?? null;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      {/* ══════════════════════════════════════════
              TOP BAR
           ══════════════════════════════════════════ */}
      <View style={styles.topBar}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.topBarBrand}> {i18next.t('dashboard.cobuddy')} </Text>
          <Text style={styles.topBarGreeting}>{getGreeting()}, {displayName.split(' ')[0]}</Text>
        </View>
        <View style={styles.topBarRight}>
          {/* Bell */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.bellWrap}
            onPress={() => navigation.navigate(Routes.NOTIFICATION_CENTER)}
            accessibilityLabel={i18next.t("accessibility.notifications")}>
            <Icon name="notifications" size={24} color={_tc.textSecondary} />
            {unreadCount > 0 && <View style={styles.bellBadge} />}
          </TouchableOpacity>
          {/* Avatar */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.avatarBtn}
            onPress={() => navigation.navigate('GlobalProfileStack', { screen: Routes.COMPANION_PROFILE })}
            accessibilityLabel={i18next.t("accessibility.profile")}>
            <ProfileAvatar
              uri={resolvedAvatarUri}
              initials={initials}
              size="sm"
              verified={isPublished}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={_tc.gold} />}>
        <ResumeSessionBanner />

        {/* ══════════════════════════════════════════
                SECTION 1 — PROFILE STATUS HERO
             ══════════════════════════════════════════ */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>
            {isPublished
              ? ` ${i18next.t('dashboard.your_profile_is_live')} `
              : profile?.verificationStatus === 'pending_review'
                ? 'Verification Under Review'
                : profile?.verificationStatus === 'rejected'
                  ? 'Verification Action Needed'
                  : 'Complete Your Profile'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {isPublished
              ? ` ${i18next.t('dashboard.you_are_visible_to_vetted_clients_and_ready_to_receive_verified_requests')} `
              : profile?.verificationStatus === 'pending_review'
                ? 'Your KYC & profile are under admin review. You will appear in customer discovery once approved.'
                : profile?.verificationStatus === 'rejected'
                  ? 'Please review and resubmit your verification documents to go live in discovery.'
                  : 'Finish verification steps to publish your profile and start receiving bookings.'}
          </Text>
          <View style={styles.chipRow}>
            {isPublished ? (
              <Chip icon="check-circle" label={i18next.t('dashboard.published')} color={_tc.safetyGreen} bg={_tc.safetyGreenSubtle} />
            ) : (
              <Chip
                icon="hourglass-top"
                label={profile?.verificationStatus === 'pending_review' ? 'Pending Review' : 'Not Live Yet'}
                color={_tc.gold}
                bg={_tc.goldSubtle}
              />
            )}
            {isSafetyActive &&
            <Chip icon="shield" label={i18next.t('dashboard.safety_active')} color={_tc.safetyGreen} bg={_tc.safetyGreenSubtle} />
            }
            <Chip icon="place" label={i18next.t('dashboard.public_venues_only')} color={_tc.gold} bg={_tc.goldSubtle} />
          </View>
          <View style={styles.heroIdentityRow}>
            <ProfileAvatar
              uri={resolvedAvatarUri}
              initials={initials}
              size="md"
              verified={isPublished}
            />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.heroName}>{displayName}</Text>
              <View style={styles.heroVerifiedRow}>
                <Icon name={isPublished ? 'verified' : 'schedule'} size={12} color={_tc.gold} />
                <Text style={styles.heroVerified}>
                  {isPublished
                    ? `  ${i18next.t('dashboard.verified_companion')} `
                    : profile?.verificationStatus === 'pending_review'
                      ? '  Pending Admin Approval '
                      : '  Verification Incomplete '}
                </Text>
              </View>
              <Text style={styles.heroCity}>{city}</Text>
            </View>
          </View>
          <TouchableOpacity accessibilityRole="button"
            style={styles.heroCTA}
            onPress={() => navigation.navigate(Routes.TODAY_OVERVIEW)}
            activeOpacity={0.8}>
            <Text style={styles.heroCTAText}> {i18next.t('dashboard.view_today')} </Text>
          </TouchableOpacity>
        </View>

        {/* ══════════════════════════════════════════
                SECTION 2 — TODAY SNAPSHOT 2×2 GRID
             ══════════════════════════════════════════ */}
        <View style={{ marginBottom: 16 }}>
          <SectionLabel label={i18next.t('dashboard.today_snapshot')} />
          <View style={styles.gridRow}>
            <StatCard
              icon="mail"
              value={String(pendingCount)}
              label={i18next.t('dashboard.new_requests')}
              onPress={() => navigation.navigate('RequestsTab', { screen: Routes.BOOKING_REQUESTS_INBOX })}
              mr />
            <StatCard
              icon="event-available"
              value={String(availableSlots)}
              label={i18next.t('dashboard.available_slots')}
              onPress={() => navigation.navigate(Routes.AVAILABILITY_CALENDAR)} />
          </View>
          <View style={[styles.gridRow, { marginTop: 10 }]}>
            <StatCard
              icon="schedule"
              value={String(todaySessionCount)}
              label={i18next.t('dashboard.upcoming_sessions')}
              onPress={() => navigation.navigate('SessionsTab', { screen: Routes.UPCOMING_SESSIONS })}
              mr />
            <StatCard
              iconText="₹"
              value={fmtINR(todayEarnings)}
              label={i18next.t('dashboard.today_earnings')}
              onPress={() => navigation.navigate('EarningsTab', { screen: Routes.EARNINGS_DASHBOARD })} />
          </View>
        </View>

        {/* ══════════════════════════════════════════
                SECTION 3 — BOOKING REQUESTS CARD
             ══════════════════════════════════════════ */}
        <View style={[styles.card, { marginBottom: 16 }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Icon name="mail" size={20} color={_tc.gold} />
              <Text style={styles.cardTitle}> {i18next.t('dashboard.booking_requests')} </Text>
            </View>
            <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('RequestsTab', { screen: Routes.BOOKING_REQUESTS_INBOX })}>
              <Text style={styles.viewAll}> {i18next.t('dashboard.view_all')} </Text>
            </TouchableOpacity>
          </View>

          {firstRequest && showRequest ?
          <>
              <View style={{ marginTop: 12 }}>
                <View style={styles.requestTopRow}>
                  <Text style={styles.requestActivity}>
                    {catLabel(firstRequest.category)}
                  </Text>
                  <Text style={styles.requestPrice}>{i18next.t("content.dashboard.HomeDashboardScreen.text")}{firstRequest.estimatedEarning}</Text>
                </View>
                <View style={styles.requestMetaRow}>
                  <Icon name="place" size={14} color={_tc.textSecondary} />
                  <Text style={styles.requestMeta}>
                    {' '}
                    {[firstRequest.venue?.area || firstRequest.venue?.name || 'Public Venue', fmtDate(firstRequest.proposedStart)]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>
                </View>
                <View style={styles.chipRow}>
                  <Chip icon="verified-user" label={i18next.t('dashboard.verified_customer')} color={_tc.safetyGreen} bg={_tc.safetyGreenSubtle} />
                  <Chip icon="shield" label={i18next.t('dashboard.safety_checked')} color={_tc.safetyGreen} bg={_tc.safetyGreenSubtle} />
                </View>
              </View>
              <Divider />
              <View style={styles.requestBtnRow}>
                <TouchableOpacity accessibilityRole="button"
                style={[styles.requestBtnFilled, { flex: 1 }]}
                onPress={() => navigation.navigate('RequestsTab', { screen: Routes.BOOKING_REQUESTS_INBOX })}
                activeOpacity={0.8}>
                  <Text style={styles.requestBtnFilledText}> {i18next.t('dashboard.review')} </Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button"
                style={[styles.requestBtnOutline, { flex: 1, marginLeft: 10 }]}
                onPress={() => setShowRequest(false)}
                activeOpacity={0.8}>
                  <Text style={styles.requestBtnOutlineText}> {i18next.t('dashboard.later')} </Text>
                </TouchableOpacity>
              </View>
            </> :

          <View style={styles.emptyState}>
              <Icon name="inbox" size={32} color={_tc.textMuted} />
              <Text style={styles.emptyTitle}> {i18next.t('dashboard.no_pending_requests')} </Text>
              <Text style={styles.emptySubtitle}> {i18next.t('dashboard.new_requests_will_appear_here')} </Text>
            </View>
          }
        </View>

        {/* ══════════════════════════════════════════
                SECTION 4 — UPCOMING SESSION CARD
             ══════════════════════════════════════════ */}
        <View style={[styles.card, { marginBottom: 16 }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Icon name="event" size={20} color={_tc.gold} />
              <Text style={styles.cardTitle}> {i18next.t('dashboard.upcoming_session')} </Text>
            </View>
            {firstSession &&
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                navigation.navigate('SessionsTab', {
                  screen: sessionEntry(firstSession.status),
                  params: { sessionId: firstSession.sessionId },
                });
              }}>
                <Text style={styles.viewAll}>
                  {firstSession.status === 'checked_in' ? 'Enter customer code' : isLiveSession(firstSession.status)
                    ? 'Resume Session'
                    : ` ${i18next.t('dashboard.details')} `}
                </Text>
              </TouchableOpacity>
            }
          </View>

          {firstSession ?
          <>
              <View style={[styles.sessionNameRow, { marginTop: 12 }]}>
                <Text style={styles.sessionName}>{catLabel(firstSession.category)}</Text>
                {firstSession.status === 'upcoming' && <PulsingDot />}
              </View>
              <View style={styles.sessionMetaRow}>
                <Icon name="event" size={14} color={_tc.textSecondary} />
                <Text style={styles.sessionMeta}> {fmtDate(firstSession.scheduledStart)}</Text>
              </View>
              <View style={styles.sessionMetaRow}>
                <Icon name="place" size={14} color={_tc.textSecondary} />
                <Text style={styles.sessionMeta}> {firstSession.venue?.name ?? 'Venue TBD'}</Text>
              </View>
              <Divider />
              <View style={styles.sessionStatusRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionStatusLabel}> {i18next.t('dashboard.status')} </Text>
                  <StatusChip
                    label={
                      firstSession.status === 'active' || firstSession.status === 'extending'
                        ? 'Live Now'
                        : firstSession.status === 'checked_in'
                          ? 'Checked In'
                          : firstSession.status === 'pre_arrival'
                            ? 'On the Way'
                            : i18next.t('dashboard.confirmed')
                    }
                    color={
                      isLiveSession(firstSession.status)
                        ? _tc.safetyGreen
                        : _tc.gold
                    }
                    bg={
                      isLiveSession(firstSession.status)
                        ? _tc.safetyGreenSubtle
                        : _tc.goldSubtle
                    }
                    border={
                      isLiveSession(firstSession.status)
                        ? _tc.safetyGreenSubtle
                        : _tc.goldSubtle
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionStatusLabel}> {i18next.t('dashboard.safety')} </Text>
                  <Text style={styles.sessionStatusValue}>
                    {firstSession.status === 'checked_in' ? 'Awaiting customer code' : isLiveSession(firstSession.status)
                      ? 'Active Safety Monitor'
                      : i18next.t('dashboard.check_in_required')}
                  </Text>
                </View>
              </View>
            </> :

          <View style={styles.emptyState}>
              <Icon name="event" size={32} color={_tc.textMuted} />
              <Text style={styles.emptyTitle}> {i18next.t('dashboard.no_sessions_today')} </Text>
              <Text style={styles.emptySubtitle}> {i18next.t('dashboard.update_your_availability_to_get_bookings')} </Text>
            </View>
          }
        </View>

        {/* ══════════════════════════════════════════
                SECTION 5 — EARNINGS CARD
             ══════════════════════════════════════════ */}
        <View style={[styles.card, { marginBottom: 16 }]}>
          <View style={styles.cardHeaderLeft}>
            <Icon name="account-balance-wallet" size={20} color={_tc.gold} />
            <Text style={styles.cardTitle}> {i18next.t('dashboard.earnings')} </Text>
          </View>
          <View style={[styles.earningsRow, { marginTop: 14 }]}>
            <Text style={styles.earningsLabel}> {i18next.t('dashboard.this_week')} </Text>
            <Text style={styles.earningsValueGold}>{fmtINR(weekEarnings)}</Text>
          </View>
          <View style={[styles.earningsRow, { marginTop: 8 }]}>
            <Text style={styles.earningsLabel}> {i18next.t('dashboard.pending')} </Text>
            <Text style={styles.earningsValueMuted}>{fmtINR(pendingEarnings)}</Text>
          </View>
          <Text style={styles.earningsNote}> {i18next.t('dashboard.next_payout_after_completed_sessions')} </Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => navigation.navigate('EarningsTab', { screen: Routes.EARNINGS_DASHBOARD })}
            style={{ marginTop: 12, alignItems: 'flex-end' }}>
            <Text style={styles.earningsCTA}> {i18next.t('dashboard.view_earnings')} </Text>
          </TouchableOpacity>
        </View>

        {/* ══════════════════════════════════════════
                SECTION 6 — AVAILABILITY QUICK ACCESS
             ══════════════════════════════════════════ */}
        <TouchableOpacity accessibilityRole="button"
          style={[styles.card, styles.availabilityTile]}
          onPress={() => navigation.navigate(Routes.AVAILABILITY_CALENDAR)}
          activeOpacity={0.82}
          accessibilityLabel={i18next.t("accessibility.manage_availability")}>
          <View style={styles.availabilityLeft}>
            <View style={styles.availabilityIconWrap}>
              <Icon name="calendar-today" size={22} color={_tc.gold} />
            </View>
            <View>
              <Text style={styles.availabilityTitle}> {i18next.t('dashboard.manage_availability')} </Text>
              <Text style={styles.availabilitySubtitle}> {i18next.t('dashboard.set_your_working_hours_days_off')} </Text>
            </View>
          </View>
          <Icon name="chevron-right" size={22} color={_tc.gold} />
        </TouchableOpacity>

        {/* ══════════════════════════════════════════
                SECTION 7 — SAFETY STATUS
             ══════════════════════════════════════════ */}
        <TouchableOpacity accessibilityRole="button"
          style={[styles.card, { marginBottom: 16 }]}
          onPress={() => navigation.navigate('GlobalProfileStack', { screen: Routes.COMPANION_SAFETY_HUB })}
          activeOpacity={0.85}>
          <View style={styles.cardHeaderLeft}>
            <Icon name="shield" size={20} color={_tc.gold} />
            <Text style={styles.cardTitle}> {i18next.t('dashboard.safety_status')} </Text>
          </View>
          {[
          { icon: 'security', label: i18next.t("content.dashboard.HomeDashboardScreen.safety_tools"), chip: 'Active', green: true },
          { icon: 'location-on', label: i18next.t("content.dashboard.HomeDashboardScreen.live_location"), chip: 'Ready', green: true },
          { icon: 'headset-mic', label: i18next.t("content.dashboard.HomeDashboardScreen.cobuddy_support"), chip: 'Available', green: true },
          { icon: 'lock', label: i18next.t("content.dashboard.HomeDashboardScreen.public_venue_policy"), chip: 'Locked', green: false }].
          map((row, i, arr) =>
          <View key={row.label}>
              <View style={styles.safetyRow}>
                <View style={styles.safetyLeft}>
                  <Icon name={row.icon as any} size={18} color={_tc.textSecondary} />
                  <Text style={styles.safetyLabel}>{row.label}</Text>
                </View>
                <StatusChip
                label={row.chip}
                color={row.green ? _tc.safetyGreen : _tc.gold}
                bg={row.green ? _tc.safetyGreenSubtle : _tc.goldSubtle} />
              
              </View>
              {i < arr.length - 1 && <View style={styles.safetyDivider} />}
            </View>
          )}
        </TouchableOpacity>

        {/* ═══ QUICK LINKS ROW ═══ */}
        <View style={styles.quickLinksRow}>
          {[
          { icon: 'bar-chart', label: i18next.t("content.dashboard.HomeDashboardScreen.insights"), route: Routes.PERFORMANCE_INSIGHTS },
          { icon: 'campaign', label: i18next.t("content.dashboard.HomeDashboardScreen.news"), route: Routes.IMPORTANT_ANNOUNCEMENTS },
          { icon: 'flash-on', label: i18next.t("content.dashboard.HomeDashboardScreen.quick_actions"), route: Routes.QUICK_ACTIONS }].
          map((q) =>
          <TouchableOpacity accessibilityRole="button" key={q.label} style={styles.quickLinkBtn}
          onPress={() => navigation.navigate(q.route)} activeOpacity={0.75}>
              <Icon name={q.icon as any} size={18} color={_tc.gold} />
              <Text style={styles.quickLinkText}>{q.label}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ═══ SUPPORT LINK ═══ */}
        <TouchableOpacity accessibilityRole="button"
          onPress={() => navigation.navigate(Routes.SUPPORT_CENTER)}
          style={styles.supportLink}
          activeOpacity={0.7}
          accessibilityLabel={i18next.t("accessibility.contact_support_1")}>
          <Icon name="headset-mic" size={16} color={_tc.textMuted} />
          <Text style={styles.supportLinkText}> {i18next.t('dashboard.need_help_contact_support')} </Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>);

}

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12 },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    backgroundColor: _tc.rootBg
  },
  topBarBrand: { fontFamily: fontFamily.playfairBold, fontSize: 22, color: _tc.gold },
  topBarGreeting: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, marginTop: 1 },
  topBarRight: { flexDirection: 'row', alignItems: 'center' },
  bellWrap: { marginRight: 14, position: 'relative' },
  bellBadge: {
    position: 'absolute', top: 0, right: 0,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: _tc.softWarning,
    borderWidth: 1.5, borderColor: _tc.rootBg
  },
  avatarBtn: {
    alignItems: 'center', justifyContent: 'center',
  },
  avatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: _tc.gold, alignItems: 'center', justifyContent: 'center'
  },
  avatarText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold },

  // Chips
  chip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999, marginRight: 8, marginTop: 8
  },
  chipText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, marginLeft: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },

  // Hero card
  heroCard: {
    backgroundColor: _tc.cardSurface,
    borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
    marginBottom: 16
  },
  heroTitle: { fontFamily: fontFamily.playfairBold, fontSize: 18, color: _tc.textPrimary },
  heroSubtitle: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, marginTop: 4, lineHeight: 19 },
  heroIdentityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  heroAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: _tc.gold, alignItems: 'center', justifyContent: 'center'
  },
  heroAvatarText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold },
  heroName: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
  heroVerifiedRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  heroVerified: { fontFamily: fontFamily.interMedium, fontSize: 12, color: _tc.gold },
  heroCity: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, marginTop: 1 },
  heroCTA: {
    marginTop: 14, alignSelf: 'flex-start',
    backgroundColor: _tc.gold, borderRadius: 10,
    paddingVertical: 10, paddingHorizontal: 20
  },
  heroCTAText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold },

  // Section label
  sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary, marginBottom: 10 },

  // Stat grid
  gridRow: { flexDirection: 'row' },
  statCard: {
    flex: 1, backgroundColor: _tc.cardSurface,
    borderRadius: 12, padding: 14
  },
  statIconText: { fontFamily: fontFamily.interBold, fontSize: 22, color: _tc.gold },
  statValue: { fontFamily: fontFamily.interBold, fontSize: 26, color: _tc.textPrimary, marginTop: 6 },
  statLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },

  // General card
  card: {
    backgroundColor: _tc.cardSurface,
    borderRadius: 16, padding: 16
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary, marginLeft: 8 },
  viewAll: { fontFamily: fontFamily.interMedium, fontSize: 13, color: _tc.gold },

  // Divider
  divider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: 12 },

  // Requests
  requestTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  requestActivity: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
  requestPrice: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.gold },
  requestMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  requestMeta: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary },
  requestBtnRow: { flexDirection: 'row' },
  requestBtnFilled: {
    backgroundColor: _tc.gold, borderRadius: 10,
    paddingVertical: 10, alignItems: 'center'
  },
  requestBtnFilledText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold },
  requestBtnOutline: {
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.4)',
    borderRadius: 10, paddingVertical: 10, alignItems: 'center'
  },
  requestBtnOutlineText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 20 },
  emptyTitle: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary, marginTop: 8 },
  emptySubtitle: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, marginTop: 4 },

  // Session
  sessionNameRow: { flexDirection: 'row', alignItems: 'center' },
  sessionName: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary },
  pulsingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: _tc.gold, marginLeft: 8 },
  sessionMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  sessionMeta: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary },
  sessionStatusRow: { flexDirection: 'row' },
  sessionStatusLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginBottom: 4 },
  sessionStatusValue: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, marginTop: 4 },

  // Status chip
  statusChip: {
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 999
  },
  statusChipText: { fontFamily: fontFamily.interSemiBold, fontSize: 12 },

  // Earnings
  earningsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  earningsLabel: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary },
  earningsValueGold: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.gold },
  earningsValueMuted: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary },
  earningsNote: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 6 },
  earningsCTA: { fontFamily: fontFamily.interMedium, fontSize: 14, color: _tc.gold },

  // Safety
  safetyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  safetyLeft: { flexDirection: 'row', alignItems: 'center' },
  safetyLabel: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, marginLeft: 10 },
  safetyDivider: { height: 1, backgroundColor: _tc.subtleTint },

  // Availability tile
  availabilityTile: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 16,
    borderColor: 'rgba(214,168,79,0.22)'
  },
  availabilityLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  availabilityIconWrap: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: _tc.goldSubtle,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  availabilityTitle: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
  availabilitySubtitle: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 3 },

  // Support link
  supportLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 16, gap: 8
  },
  supportLinkText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },

  // Quick links row
  quickLinksRow: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    backgroundColor: _tc.cardSurface, borderRadius: 14,
    borderWidth: 1, borderColor: _tc.borderSurface,
    paddingVertical: 14, marginBottom: 16
  },
  quickLinkBtn: { flex: 1, alignItems: 'center', gap: 6 },
  quickLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.textMuted }
});

export default HomeDashboardScreen;