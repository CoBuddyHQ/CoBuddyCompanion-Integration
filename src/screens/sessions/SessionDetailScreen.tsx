import i18next from "i18next";
/**
 * CPN-097 — Session Detail Screen
 * Full details and management hub for a specific session.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, StatusBar, Animated, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';
import { useFocusEffect } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import GlassCard from '../../components/cards/GlassCard';
import { isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { useAdminConfig, formatCategoryLabel, formatVenueLocation } from '../../config/adminValues';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../../utils/bookingRef';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { isLiveSession } from '../../utils/sessionEntry';
import type { SessionsStackParamList } from '../../types/navigation.types';
import { SessionsService } from '../../services/api/services/sessions.service';

type Props = StackScreenProps<SessionsStackParamList, typeof Routes.SESSION_DETAIL>;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const categoryLabel = formatCategoryLabel;

function formatDateRange(isoStart: string, isoEnd: string): string {
  const s = new Date(isoStart),e = new Date(isoEnd),now = new Date();
  const tom = new Date(now);tom.setDate(tom.getDate() + 1);
  const isToday = s.toDateString() === now.toDateString();
  const isTomorrow = s.toDateString() === tom.toDateString();
  const day = isToday ? i18next.t("content.sessions.SessionDetailScreen.today") : isTomorrow ? i18next.t("content.sessions.SessionDetailScreen.tomorrow") :
  s.toLocaleDateString(i18next.language || 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const st = s.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const et = e.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day}, ${st} – ${et}`;
}

// ─── Pulsing dot ─────────────────────────────────────────────────────────────

const PulsingDot: React.FC = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
    Animated.timing(opacity, { toValue: 0.25, duration: 700, useNativeDriver: true }),
    Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true })]
    )).start();
  }, [opacity]);
  return <Animated.View style={[styles.pulseDot, { opacity }]} />;
};

// ─── Nav row ─────────────────────────────────────────────────────────────────

const NavRow: React.FC<{icon: string;label: string;onPress: () => void;}> = ({ icon, label, onPress }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<TouchableOpacity accessibilityRole="button" style={styles.navRow} onPress={onPress} activeOpacity={0.75}>
        <View style={styles.navRowLeft}>
          <Icon name={icon as any} size={18} color={_tc.gold} />
          <Text style={styles.navRowLabel}>{label}</Text>
        </View>
        <Icon name="chevron-right" size={20} color={_tc.textMuted} />
      </TouchableOpacity>);
    };


// ─── Screen ───────────────────────────────────────────────────────────────────

export function SessionDetailScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  useAdminConfig();
  const sessionId = route.params?.sessionId ?? '';

  const session = useSessionStore((s) => resolveSessionFromStore(s, sessionId));
  const upsertSession = useSessionStore((s) => s.upsertSession);
  const [loadingRemote, setLoadingRemote] = useState(!session && Boolean(sessionId));
  const [copiedBookingRef, setCopiedBookingRef] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      let inFlight = false;
      if (sessionId && !inFlight) {
        inFlight = true;
        if (!session) setLoadingRemote(true);
        SessionsService.getDetail(sessionId)
          .then((fetched) => {
            if (active && fetched?.sessionId) {
              upsertSession(fetched);
            }
          })
          .catch(() => {})
          .finally(() => {
            inFlight = false;
            if (active) setLoadingRemote(false);
          });
      }
      return () => { active = false; };
    }, [sessionId, upsertSession])
  );

  // ── Loading / Not found ───────────────────────────────────────────────────
  if (!session) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
        <AppHeader title={i18next.t('sessions.session_details')} showBack />
        <View style={styles.centeredMsg}>
          {loadingRemote ? (
            <>
              <ActivityIndicator size="large" color={_tc.gold} />
              <Text style={styles.centeredTitle}>Loading session...</Text>
            </>
          ) : (
            <>
              <Icon name="search-off" size={44} color={_tc.textMuted} />
              <Text style={styles.centeredTitle}> {i18next.t('sessions.session_not_found_1')} </Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.backBtn, { marginBottom: spacing.sm, borderColor: _tc.gold }]}
                onPress={() => {
                  if (!sessionId) return;
                  setLoadingRemote(true);
                  SessionsService.getDetail(sessionId)
                    .then((fetched) => { if (fetched?.sessionId) upsertSession(fetched); })
                    .catch(() => {})
                    .finally(() => setLoadingRemote(false));
                }}>
                <Text style={[styles.backBtnText, { color: _tc.gold }]}>Retry</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={styles.backBtn} onPress={() => navigation.goBack()}>
                <Text style={styles.backBtnText}> {i18next.t('sessions.go_back_1')} </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>);

  }

  const { sessionId: resolvedSessionId, status, category, customer, venue, scheduledStart, scheduledEnd,
    estimatedTotal, sessionPassCode, durationMinutes } = session;

  const isActive = isLiveSession(status);
  const awaitingCode = status === 'checked_in';
  const isCompleted = status === 'completed';
  const isCancelled = isTerminalSessionStatus(status) && !isCompleted;
  const isTerminal = isTerminalSessionStatus(status);
  const isUpcoming = !isActive && !isTerminal;
  const canContact = isActive || isUpcoming;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={i18next.t('sessions.session_details')} showBack />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>

        {/* ══════════════════════════════════════════
                SECTION 1 — STATUS BANNER
             ══════════════════════════════════════════ */}
        {isActive ? (
          <View style={styles.bannerGreen}>
            <PulsingDot />
            <Text style={styles.bannerGreenText}> {i18next.t('sessions.session_is_active')} </Text>
          </View>
        ) : isCompleted ? (
          <View style={styles.bannerGreen}>
            <Icon name="check-circle" size={16} color={_tc.safetyGreen} />
            <Text style={styles.bannerGreenText}> Session Completed </Text>
          </View>
        ) : isCancelled ? (
          <View style={styles.bannerRed}>
            <Icon name="cancel" size={16} color={_tc.softWarning} />
            <Text style={styles.bannerRedText}>
              {status === 'no_show'
                ? 'Customer No-Show'
                : status === 'disputed'
                ? 'Session Under Dispute'
                : 'Session Cancelled'}
            </Text>
          </View>
        ) : (
          <View style={styles.bannerGold}>
            <Icon name="event" size={15} color={_tc.gold} />
            <Text style={styles.bannerGoldText}> {awaitingCode ? 'Awaiting customer code' : i18next.t('sessions.upcoming_session')} </Text>
          </View>
        )}

        {/* ══════════════════════════════════════════
                SECTION 1 — CUSTOMER CARD
             ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          <View style={styles.customerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{customer.displayInitials}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.customerName}>{customer.displayInitials}</Text>
              <Text style={styles.customerMeta}>
                {i18next.t("content.sessions.SessionDetailScreen.text")} {(customer.trustScore / 20).toFixed(1)}{' '}
                {i18next.t("content.sessions.SessionDetailScreen.text_1")} {customer.sessionCountOverall} {i18next.t('sessions.sessions')}
              </Text>
              <View style={styles.tagsRow}>
                {customer.isVerified &&
                <View style={styles.tagGreen}>
                    <Icon name="verified" size={11} color={_tc.safetyGreen} />
                    <Text style={styles.tagGreenText}> {i18next.t('sessions.verified')} </Text>
                  </View>
                }
                {customer.safetyConsent &&
                <View style={styles.tagGreen}>
                    <Icon name="shield" size={11} color={_tc.safetyGreen} />
                    <Text style={styles.tagGreenText}> {i18next.t('sessions.safety_ok')} </Text>
                  </View>
                }
              </View>
            </View>
            {/* Contact actions */}
            <View style={styles.contactBtns}>
              <TouchableOpacity accessibilityRole="button"
                style={[styles.iconBtn, !canContact && styles.iconBtnMuted]}
                disabled={!canContact}
                onPress={() => (navigation as any).navigate(Routes.IN_SESSION_CHAT, { sessionId, customerName: customer.displayInitials || 'Customer' })}
                accessibilityLabel={i18next.t("accessibility.chat")}>
                <Icon name="chat" size={18} color={canContact ? _tc.gold : _tc.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button"
                style={[styles.iconBtn, !canContact && styles.iconBtnMuted]}
                disabled={!canContact}
                onPress={() => (navigation as any).navigate(Routes.IN_SESSION_CALL, { sessionId, customerName: customer.displayInitials || 'Customer' })}
                accessibilityLabel={i18next.t("accessibility.call")}>
                <Icon name="call" size={18} color={canContact ? _tc.gold : _tc.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </GlassCard>

        {/* ══════════════════════════════════════════
                SECTION 2 — ACTIVITY & VENUE
             ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          <Text style={styles.sectionHeader}> {i18next.t('sessions.activity_details')} </Text>
          {(() => {
            const publicBookingId = formatPublicBookingId(session.bookingRef);
            return (
              <View style={styles.detailRow}>
                <Icon name="confirmation-number" size={15} color={_tc.gold} />
                <Text style={styles.detailLabel}>Booking ID</Text>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                  <Text style={[styles.detailValue, publicBookingId ? { color: _tc.gold, fontFamily: fontFamily.interSemiBold } : undefined]} selectable>
                    {publicBookingId || 'Unavailable'}
                  </Text>
                  {publicBookingId ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Copy Booking ID"
                      onPress={async () => {
                        if (await copyBookingIdToClipboard(publicBookingId)) {
                          setCopiedBookingRef(true);
                          setTimeout(() => setCopiedBookingRef(false), 2000);
                        }
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: _tc.goldDim }}
                    >
                      <Icon name={copiedBookingRef ? 'check' : 'content-copy'} size={13} color={_tc.gold} />
                      <Text style={{ fontSize: 11, fontFamily: fontFamily.interSemiBold, color: _tc.gold }}>
                        {copiedBookingRef ? 'Copied' : 'Copy'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })()}
          {[
          { icon: 'local-activity', label: i18next.t("content.sessions.SessionDetailScreen.activity"), value: categoryLabel(category) },
          { icon: 'schedule', label: i18next.t("content.sessions.SessionDetailScreen.date_time"), value: formatDateRange(scheduledStart, scheduledEnd) },
          { icon: 'language', label: i18next.t("content.sessions.SessionDetailScreen.language"), value: session.language },
          { icon: 'timer', label: i18next.t("content.sessions.SessionDetailScreen.duration"), value: `${durationMinutes} minutes` }].
          map((row) =>
          <View key={row.label} style={styles.detailRow}>
              <Icon name={row.icon as any} size={15} color={_tc.textMuted} />
              <Text style={styles.detailLabel}>{row.label}</Text>
              <Text style={styles.detailValue}>{row.value}</Text>
            </View>
          )}

          <View style={styles.rowDivider} />

          {/* Venue */}
          <View style={styles.detailRow}>
            <Icon name="storefront" size={15} color={_tc.textMuted} />
            <Text style={styles.detailLabel}> {i18next.t('sessions.venue_1')} </Text>
            <Text style={styles.detailValue}>{venue.name}</Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="place" size={15} color={_tc.textMuted} />
            <Text style={styles.detailLabel}> {i18next.t('sessions.area')} </Text>
            <Text style={styles.detailValue}>{formatVenueLocation(venue)}</Text>
          </View>

          {/* Meeting point with navigate link */}
          <View style={styles.detailRow}>
            <Icon name="meeting-room" size={15} color={_tc.textMuted} />
            <Text style={styles.detailLabel}> {i18next.t('sessions.meet_at')} </Text>
            <View style={styles.meetRow}>
              <Text style={[styles.detailValue, { flex: 1 }]}>{venue.meetingPoint}</Text>
              {!isTerminal && (
                <TouchableOpacity accessibilityRole="button"
                  style={styles.navigateLink}
                  onPress={() => (navigation as any).navigate(Routes.NAVIGATION_TO_VENUE, { sessionId: resolvedSessionId })}
                  accessibilityLabel={i18next.t("accessibility.navigate_to_venue")}>
                  <Icon name="navigation" size={13} color={_tc.gold} />
                  <Text style={styles.navigateLinkText}> {i18next.t('sessions.navigate')} </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.rowDivider} />

          {/* Earnings */}
          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}> {i18next.t('sessions.estimated_earnings')} </Text>
            <Text style={styles.earningsValue}>{i18next.t("content.sessions.SessionDetailScreen.text_2")}{estimatedTotal.toLocaleString('en-IN')}</Text>
          </View>
          <View style={[styles.earningsRow, { marginTop: 4 }]}>
            <Text style={styles.baseLabel}> {i18next.t('sessions.base')} </Text>
            <Text style={styles.baseValue}>{i18next.t("content.sessions.SessionDetailScreen.text_2")}{session.baseEarning.toLocaleString('en-IN')}</Text>
          </View>
          {session.bonusEarning > 0 &&
          <View style={[styles.earningsRow, { marginTop: 4 }]}>
              <Text style={styles.baseLabel}> {i18next.t('sessions.safety_bonus_1')} </Text>
              <Text style={[styles.baseValue, { color: _tc.safetyGreen }]}>{i18next.t("content.sessions.SessionDetailScreen.text_3")}
              {session.bonusEarning.toLocaleString('en-IN')}
              </Text>
            </View>
          }
          <View style={[styles.earningsRow, { marginTop: 8 }]}>
            <Text style={styles.baseLabel}>Customer Payment</Text>
            <Text style={[styles.baseValue, { color: session.paymentStatus === 'paid' ? _tc.safetyGreen : session.paymentStatus === 'pending' ? _tc.gold : session.paymentStatus === 'failed' ? _tc.softWarning : _tc.textMuted, fontFamily: fontFamily.interSemiBold }]}>
              {session.paymentStatus === 'paid'
                ? 'Paid'
                : session.paymentStatus === 'refunded'
                  ? 'Refunded'
                  : session.paymentStatus === 'failed'
                    ? 'Failed'
                    : session.paymentStatus === 'pending'
                      ? 'Pending'
                      : 'Unavailable'}
            </Text>
          </View>
        </GlassCard>

        {/* ── Session Pass Code ── */}
        {sessionPassCode && !isTerminal &&
        <View style={styles.passCodeCard}>
            <Icon name="vpn-key" size={16} color={_tc.gold} />
            <Text style={styles.passCodeLabel}> {i18next.t('sessions.session_pass_code')} </Text>
            <Text style={styles.passCodeValue}>{sessionPassCode}</Text>
          </View>
        }

        {/* ══════════════════════════════════════════
                SECTION 3 — SAFETY & CHECKLIST
             ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          {!isTerminal && (
            <>
              <NavRow
                icon="place"
                label={i18next.t('sessions.view_meeting_point')}
                onPress={() => (navigation as any).navigate(Routes.VENUE_MEETING_POINT_DETAIL, { sessionId: resolvedSessionId })} />
              <View style={styles.navDivider} />
              <NavRow
                icon="navigation"
                label={i18next.t('sessions.navigate_to_venue')}
                onPress={() => (navigation as any).navigate(Routes.NAVIGATION_TO_VENUE, { sessionId: resolvedSessionId })} />
              <View style={styles.navDivider} />
              <NavRow
                icon="checklist"
                label={i18next.t('sessions.session_prep_checklist')}
                onPress={() => (navigation as any).navigate(Routes.SESSION_PREP_CHECKLIST, { sessionId: resolvedSessionId })} />
              <View style={styles.navDivider} />
            </>
          )}
          <NavRow
            icon="chat"
            label={isTerminal ? 'View Session Messages' : 'Chat with Customer'}
            onPress={() => (navigation as any).navigate(Routes.IN_SESSION_CHAT, { sessionId: resolvedSessionId })} />
          <View style={styles.navDivider} />
          {isCompleted && (
            <>
              <NavRow
                icon="star"
                label="Rate Customer & Feedback"
                onPress={() => (navigation as any).navigate(Routes.CUSTOMER_RATING_FEEDBACK, { sessionId: resolvedSessionId })} />
              <View style={styles.navDivider} />
            </>
          )}
          <NavRow
            icon="person-search"
            label={i18next.t('sessions.customer_safety_summary')}
            onPress={() => (navigation as any).navigate(Routes.CUSTOMER_PROFILE_SAFETY_SUMMARY, { customerId: customer.customerId })} />
          
          <View style={styles.navDivider} />
          <NavRow
            icon="shield"
            label={i18next.t('sessions.safety_hub_sos')}
            onPress={() => (navigation as any).navigate(Routes.COMPANION_SAFETY_HUB  )} />
          
          <View style={styles.navDivider} />
          <NavRow
            icon="place"
            label={i18next.t('sessions.view_approved_venue_rules')}
            onPress={() => (navigation as any).navigate(Routes.PUBLIC_VENUE_RULES  )} />
          
          <View style={styles.navDivider} />
          <NavRow
            icon="flag"
            label={i18next.t('sessions.report_customer')}
            onPress={() => (navigation as any).navigate(Routes.REPORT_CUSTOMER, { customerName: customer.displayInitials ?? 'Customer', customerId: customer.customerId })} />
          
          <View style={styles.navDivider} />
          <NavRow
            icon="block"
            label={i18next.t('sessions.block_customer')}
            onPress={() => (navigation as any).navigate(Routes.BLOCK_CUSTOMER, { customerName: customer.displayInitials ?? 'Customer', customerId: customer.customerId })} />

          {!isTerminal && (
            <>
              <View style={styles.navDivider} />
              <NavRow
                icon="notifications"
                label={i18next.t('sessions.set_session_reminder')}
                onPress={() => (navigation as any).navigate(Routes.SESSION_REMINDER, { sessionId: resolvedSessionId })} />
            </>
          )}
        </GlassCard>

        {/* ══════════════════════════════════════════
                SECTION 4 — DIGITAL PASS
             ══════════════════════════════════════════ */}
        {!isTerminal && (
          <TouchableOpacity accessibilityRole="button"
            style={styles.passCard}
            onPress={() => (navigation as any).navigate(Routes.DIGITAL_SESSION_PASS, { sessionId: resolvedSessionId })}
            activeOpacity={0.8}>
            <View style={styles.passIconWrap}>
              <Icon name="qr-code" size={28} color={_tc.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.passCardTitle}> {i18next.t('sessions.digital_session_pass')} </Text>
              <Text style={styles.passCardSub}> {i18next.t('sessions.required_for_entry_at_premium_venues')} </Text>
            </View>
            <Icon name="arrow-forward-ios" size={14} color={_tc.textMuted} />
          </TouchableOpacity>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>

      {/* ══════════════════════════════════════════
              BOTTOM STICKY ACTION BAR
           ══════════════════════════════════════════ */}
      <View style={styles.footer}>
        {awaitingCode ? (
          <TouchableOpacity accessibilityRole="button" style={styles.btnGold}
            onPress={() => navigation.navigate(Routes.ARRIVAL_CHECK_IN, { sessionId: resolvedSessionId })}>
            <Text style={styles.btnGoldText}>Enter customer code</Text>
          </TouchableOpacity>
        ) : isActive ? (
          <>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.btnGold, { marginBottom: spacing.sm }]}
              onPress={() => (navigation as any).navigate(Routes.ACTIVE_SESSION, { sessionId: resolvedSessionId })}
              activeOpacity={0.85}
              accessibilityLabel="Resume live session timer"
            >
              <Icon name="play-circle-filled" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
              <Text style={styles.btnGoldText}>Resume Live Session</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              style={[styles.btnRed, isSubmitting && { opacity: 0.6 }]}
              disabled={isSubmitting}
              onPress={() => {
                if (!resolvedSessionId || isSubmitting) return;
                Alert.alert(
                  i18next.t('sessions.end_session', 'End Session'),
                  'Are you sure you want to complete and end this live session?',
                  [
                    { text: i18next.t('common.cancel', 'Cancel'), style: 'cancel' },
                    {
                      text: i18next.t('sessions.end_session', 'End Session'),
                      style: 'destructive',
                      onPress: async () => {
                        setIsSubmitting(true);
                        try {
                          await useSessionStore.getState().endSession(resolvedSessionId);
                          navigation.navigate(Routes.SESSION_COMPLETE, { sessionId: resolvedSessionId });
                        } catch {
                          Alert.alert(
                            i18next.t('alerts.error', 'Error'),
                            'Could not end the session right now. Please retry.',
                          );
                        } finally {
                          setIsSubmitting(false);
                        }
                      },
                    },
                  ],
                );
              }}
              activeOpacity={0.85}
              accessibilityLabel={i18next.t("accessibility.end_session")}>
              <Icon name="stop-circle" size={18} color={_tc.white} style={{ marginRight: 8 }} />
              <Text style={styles.btnRedText}> {i18next.t('sessions.end_session')} </Text>
            </TouchableOpacity>
          </>
        ) : isTerminal ? (
          <>
            {isCompleted && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.btnGold, { marginBottom: spacing.sm }]}
                onPress={() => (navigation as any).navigate(Routes.CUSTOMER_RATING_FEEDBACK, { sessionId: resolvedSessionId })}
                activeOpacity={0.85}>
                <Icon name="star" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
                <Text style={styles.btnGoldText}>Rate Customer & Summary</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.btnOutline}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}>
              <Text style={styles.btnOutlineText}> {i18next.t('sessions.go_back_1')} </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {/* Secondary: Get Directions */}
            <TouchableOpacity accessibilityRole="button"
            style={styles.btnOutline}
            onPress={() => (navigation as any).navigate(Routes.NAVIGATION_TO_VENUE, { sessionId: resolvedSessionId })}
            activeOpacity={0.8}
            accessibilityLabel={i18next.t("accessibility.get_directions_to_venue")}>
              <Icon name="navigation" size={17} color={_tc.gold} style={{ marginRight: 8 }} />
              <Text style={styles.btnOutlineText}> {i18next.t('sessions.get_directions')} </Text>
            </TouchableOpacity>

            {/* Primary: I've Arrived */}
            <TouchableOpacity accessibilityRole="button"
            style={[styles.btnGold, { marginTop: spacing.sm }]}
            onPress={() => (navigation as any).navigate(Routes.PRE_ARRIVAL, { sessionId: resolvedSessionId })}
            activeOpacity={0.85}
            accessibilityLabel={i18next.t("accessibility.arrived_at_venue")}>
              <Icon name="location-on" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
              <Text style={styles.btnGoldText}> {i18next.t('sessions.i_ve_arrived_at_venue')} </Text>
            </TouchableOpacity>

            {/* Tertiary: Cancel link */}
            <TouchableOpacity accessibilityRole="button"
            style={styles.cancelLink}
            onPress={() => (navigation as any).navigate(Routes.CANCEL_SESSION_REQUEST, { sessionId: resolvedSessionId })}
            accessibilityLabel={i18next.t("accessibility.cancel_session")}>
              <Text style={styles.cancelLinkText}> {i18next.t('sessions.cancel_session')} </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>);

}

export default SessionDetailScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: 24 },

  // Banners
  bannerGold: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: 'rgba(214,168,79,0.10)',
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
    borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md
  },
  bannerGoldText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold },
  bannerGreen: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: 'rgba(109,214,165,0.10)',
    borderWidth: 1, borderColor: 'rgba(109,214,165,0.30)',
    borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md
  },
  bannerGreenText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.safetyGreen },
  bannerRed: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: 'rgba(217,108,108,0.12)',
    borderWidth: 1, borderColor: 'rgba(217,108,108,0.35)',
    borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md
  },
  bannerRedText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.softWarning },
  pulseDot: {
    width: 9, height: 9, borderRadius: 5, backgroundColor: _tc.safetyGreen
  },

  card: { marginBottom: spacing.md },
  sectionHeader: {
    fontFamily: fontFamily.playfairSemiBold, fontSize: 15, color: _tc.gold,
    marginBottom: spacing.md
  },

  // Customer
  customerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: _tc.elevatedSurface,
    borderWidth: 1.5, borderColor: _tc.border,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  avatarText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
  customerName: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
  customerMeta: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.gold, marginTop: 2 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 5, gap: 5 },
  tagGreen: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: _tc.safetyGreenSubtle,
    borderRadius: radius.full, paddingHorizontal: 7, paddingVertical: 2,
    borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)', gap: 3
  },
  tagGreenText: { fontFamily: fontFamily.interMedium, fontSize: 10, color: _tc.safetyGreen },
  contactBtns: { flexDirection: 'row', gap: spacing.xs, marginLeft: spacing.sm },
  iconBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: _tc.elevatedSurface,
    borderWidth: 1, borderColor: _tc.border,
    alignItems: 'center', justifyContent: 'center'
  },
  iconBtnMuted: { opacity: 0.4 },

  // Detail rows
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  detailLabel: {
    fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
    width: 80, marginLeft: spacing.sm, paddingTop: 1
  },
  detailValue: {
    fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary, flex: 1
  },
  rowDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.md },

  meetRow: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  navigateLink: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(214,168,79,0.10)',
    borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)', gap: 3, marginLeft: 6
  },
  navigateLinkText: { fontFamily: fontFamily.interMedium, fontSize: 11, color: _tc.gold },

  earningsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  earningsLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },
  earningsValue: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.gold },
  baseLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
  baseValue: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary },

  // Pass code row
  passCodeCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
    marginBottom: spacing.md
  },
  passCodeLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
  passCodeValue: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.gold, marginLeft: 'auto' },

  // Nav rows
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  navRowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  navRowLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },
  navDivider: { height: 1, backgroundColor: _tc.subtleTint },

  // Digital pass card
  passCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(214,168,79,0.06)',
    borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
    marginBottom: spacing.md, gap: spacing.md
  },
  passIconWrap: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: 'rgba(214,168,79,0.12)',
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  passCardTitle: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
  passCardSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 3 },

  // Footer
  footer: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
    backgroundColor: _tc.rootBg,
    borderTopWidth: 1, borderTopColor: _tc.hairline
  },
  btnGold: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: _tc.gold
  },
  btnGoldText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
  btnRed: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: _tc.softWarning
  },
  btnRedText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.white },
  cancelLink: { alignItems: 'center', marginTop: spacing.md },
  cancelLinkText: { fontFamily: fontFamily.interMedium, fontSize: 13, color: _tc.softWarning },

  btnOutline: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.50)',
    backgroundColor: 'rgba(214,168,79,0.07)'
  },
  btnOutlineText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },

  // Error state
  centeredMsg: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  centeredTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary, marginTop: spacing.md },
  backBtn: { marginTop: spacing.lg, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, borderRadius: radius.full, borderWidth: 1, borderColor: _tc.border },
  backBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary }
});