import { useTranslation } from 'react-i18next';
/**
 * CPN-082 — New Booking Request Detail Screen
 * Full details of a single pending booking request.
 * Accessed via "Review Request" from the Inbox (CPN-081).
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  StatusBar } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';

import AppHeader from '../../components/layout/AppHeader';
import GlassCard from '../../components/cards/GlassCard';
import { useRequestStore } from '../../store/slices/requestStore';
import { useAdminConfig, formatCategoryLabel, formatVenueLocation } from '../../config/adminValues';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../../utils/bookingRef';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { RequestsStackParamList } from '../../types/navigation.types';
import i18next from 'i18next';

type Props = StackScreenProps<RequestsStackParamList, typeof Routes.NEW_BOOKING_REQUEST_DETAIL>;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDateRange(isoStart: string, isoEnd: string, durationMinutes: number, t: any): string {
  const start = new Date(isoStart);
  const end = new Date(isoEnd);
  const now = new Date();
  const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const startYmd = ymdFmt.format(start);
  const nowYmd = ymdFmt.format(now);
  const tomorrowYmd = ymdFmt.format(new Date(now.getTime() + 86_400_000));
  const isToday = startYmd === nowYmd;
  const isTomorrow = startYmd === tomorrowYmd;
  const dayLabel = isToday ?
  t('application.date_today') :
  isTomorrow ?
  t('application.date_tomorrow') :
  start.toLocaleDateString(i18next.language || 'en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  const startTime = start.toLocaleTimeString(i18next.language || 'en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
  const endTime = end.toLocaleTimeString(i18next.language || 'en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
  const hrs = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  const dur = hrs > 0 && mins > 0 ? t('application.time_duration_h_m').replace('{hrs}', String(hrs)).replace('{mins}', String(mins)) : hrs > 0 ? t('application.time_duration_hr').replace('{hrs}', String(hrs)) : t('application.time_duration_mins').replace('{mins}', String(mins));
  return `${dayLabel}, ${startTime} – ${endTime} IST (${dur})`;
}

function formatDeadlineIst(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return `${d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })} IST`;
}

function trustScoreToStars(score: number): string {
  return (score / 20).toFixed(1);
}

// ─── Sub-components ──────────────────────────────────────────────────────────

const SectionHeader: React.FC<{title: string;}> = ({ title }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<Text style={styles.sectionHeader}>{title}</Text>);
    };


const DetailRow: React.FC<{icon: string;label: string;value: string;valueGold?: boolean;}> = ({
  icon, label, value, valueGold = false
}) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<View style={styles.detailRow}>
        <View style={styles.detailIconWrap}>
          <Icon name={icon as any} size={16} color={_tc.textMuted} />
        </View>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={[styles.detailValue, valueGold && styles.detailValueGold]}>
          {value}
        </Text>
      </View>);
    };


const TrustChip: React.FC<{icon: string;label: string;}> = ({ icon, label }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<View style={styles.trustChip}>
        <Icon name={icon as any} size={12} color={_tc.safetyGreen} />
        <Text style={styles.trustChipText}>{label}</Text>
      </View>);
    };


// ─── Screen ───────────────────────────────────────────────────────────────────

export function NewBookingRequestDetailScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  useAdminConfig();
  const requestId: string = route.params?.requestId ?? '';

  const request = useRequestStore(
    (s) => [...s.pendingRequests, ...s.reviewedRequests].find((r) => r.requestId === requestId) ?? null
  );
  const fetchRequests = useRequestStore((s) => s.fetchRequests);
  const [copiedRef, setCopiedRef] = useState(false);
  const [loadingReq, setLoadingReq] = useState(!request && Boolean(requestId));

  useEffect(() => {
    let active = true;
    if (!request && requestId) {
      setLoadingReq(true);
      fetchRequests(true).finally(() => {
        if (active) setLoadingReq(false);
      });
    }
    return () => { active = false; };
  }, [request, requestId, fetchRequests]);

  // ── Not found ───────────────────────────────────────────────────────────────
  if (!request) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
        <AppHeader title={t("application.request_detail")} showBack />
        <View style={styles.notFoundWrap}>
          {loadingReq ? (
            <>
              <ActivityIndicator size="large" color={_tc.gold} />
              <Text style={styles.notFoundTitle}>Loading request...</Text>
            </>
          ) : (
            <>
              <Icon name="search-off" size={48} color={_tc.textMuted} />
              <Text style={styles.notFoundTitle}>{t("application.request_not_found")}</Text>
              <Text style={styles.notFoundSub}>{t("application.this_request_may_have_expired_or_been_re")}

              </Text>
              <TouchableOpacity accessibilityRole="button"
                style={styles.notFoundBtn}
                onPress={() => navigation.goBack()}
                activeOpacity={0.8}>
                <Text style={styles.notFoundBtnText}>{t("application.go_back")}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>);

  }

  const { customer, venue, category, proposedStart, proposedEnd, durationMinutes,
    estimatedEarning, language, customerNote, matchScore } = request;

  // ── Expiry display ──────────────────────────────────────────────────────────
  const minsLeft = Math.floor((new Date(request.expiresAt).getTime() - Date.now()) / 60000);
  const isExpiringSoon = minsLeft > 0 && minsLeft <= 60;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t("application.request_detail")}
        showBack
        subtitle={isExpiringSoon ? t('application.expires_in_m').replace('{mins}', String(minsLeft)) : undefined} />


      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* ── Expiry banner ── */}
        {isExpiringSoon &&
        <View style={styles.expiryBanner}>
            <Icon name="timer" size={14} color={_tc.softWarning} />
            <Text style={styles.expiryBannerText}>
              {t("application.expiring_in")}{' '}
              {minsLeft} {t("application.min_review_quickly_to_confirm")}
            </Text>
          </View>
        }

        {/* ══════════════════════════════════════════
              SECTION 1 — CUSTOMER SNAPSHOT
           ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          <TouchableOpacity accessibilityRole="button"
            style={styles.customerTopRow}
            activeOpacity={0.75}
            onPress={() => navigation.navigate(Routes.CUSTOMER_TRUST_SNAPSHOT, { customerId: requestId })}
            accessibilityLabel={t("application.accessibility_view_customer_profile")}>
            <View style={styles.customerAvatar}>
              <Text style={styles.customerAvatarText}>{customer.displayInitials}</Text>
            </View>
            <View style={styles.customerInfo}>
              <Text style={styles.customerName}>{customer.displayInitials}</Text>
              <Text style={styles.customerRating}>
                {t("content.requests.NewBookingRequestDetailScreen.text")} {trustScoreToStars(customer.trustScore)}{' '}
                {t("content.requests.NewBookingRequestDetailScreen.text_1")} {customer.sessionCountOverall} {t("application.sessions")}
              </Text>
              <Text style={styles.customerSince}>{t("application.verified_member")}</Text>
            </View>
            <View style={styles.matchBadge}>
              <Text style={styles.matchPct}>{matchScore}{t("content.requests.NewBookingRequestDetailScreen.text_2")}</Text>
              <Text style={styles.matchLabel}>{t("application.match")}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={_tc.textMuted} style={{ marginLeft: 4 }} />
          </TouchableOpacity>

          <View style={styles.chipRow}>
            {customer.isVerified &&
            <TrustChip icon="verified-user" label={t("application.verified_customer")} />
            }
            {customer.safetyConsent &&
            <TrustChip icon="shield" label={t("application.safety_checked")} />
            }
            {customer.identityVerified &&
            <TrustChip icon="badge" label={t("application.id_verified")} />
            }
          </View>
        </GlassCard>

        {/* ══════════════════════════════════════════
              SECTION 2 — BOOKING DETAILS
           ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          <SectionHeader title={t("application.booking_details")} />
          {(() => {
            const publicBookingId = formatPublicBookingId(request.bookingRef);
            return (
              <>
                <View style={styles.detailRow}>
                  <View style={styles.detailIconWrap}>
                    <Icon name="confirmation-number" size={16} color={_tc.gold} />
                  </View>
                  <Text style={styles.detailLabel}>Booking ID</Text>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                    <Text style={[styles.detailValue, publicBookingId ? styles.detailValueGold : undefined]} selectable>
                      {publicBookingId || 'Unavailable'}
                    </Text>
                    {publicBookingId ? (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Copy Booking ID"
                        onPress={async () => {
                          if (await copyBookingIdToClipboard(publicBookingId)) {
                            setCopiedRef(true);
                            setTimeout(() => setCopiedRef(false), 2000);
                          }
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: _tc.goldDim }}
                      >
                        <Icon name={copiedRef ? 'check' : 'content-copy'} size={13} color={_tc.gold} />
                        <Text style={{ fontSize: 11, fontFamily: fontFamily.interSemiBold, color: _tc.gold }}>
                          {copiedRef ? 'Copied' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
                <View style={styles.rowDivider} />
              </>
            );
          })()}
          <DetailRow
            icon={request.bookingMode === 'book_now' ? 'bolt' : 'event'}
            label="Booking Mode"
            value={request.bookingMode === 'book_now' ? 'Book Now (Instant)' : request.bookingMode === 'scheduled' ? 'Schedule Later' : 'Standard Request'}
            valueGold={request.bookingMode === 'book_now'} />
          <View style={styles.rowDivider} />
          <DetailRow icon="local-activity" label={t("application.activity")} value={formatCategoryLabel(category)} />
          <View style={styles.rowDivider} />
          <DetailRow
            icon="schedule"
            label={t("application.date_time")}
            value={formatDateRange(proposedStart, proposedEnd, durationMinutes, t)} />
          <View style={styles.rowDivider} />
          <DetailRow
            icon="timer"
            label="Respond By"
            value={formatDeadlineIst(request.expiresAt)}
            valueGold={isExpiringSoon} />

          <View style={styles.rowDivider} />
          <DetailRow
            icon="place"
            label={t("application.location")}
            value={formatVenueLocation(venue)} />

          <View style={styles.rowDivider} />
          <DetailRow
            icon="meeting-room"
            label={t("application.meeting_point")}
            value={venue?.meetingPoint?.trim() || 'At venue entrance'} />

          <View style={styles.rowDivider} />
          <DetailRow icon="language" label={t("application.language")} value={language} />
          <View style={styles.rowDivider} />
          <DetailRow
            icon="account-balance-wallet"
            label={t("application.your_earnings")}
            value={`₹${estimatedEarning.toLocaleString('en-IN')}`}
            valueGold />
          <View style={styles.rowDivider} />
          <DetailRow
            icon="payments"
            label="Payment Status"
            value={request.paymentStatus === 'paid' ? 'Paid by Customer' : 'Pending Customer Payment'} />

        </GlassCard>

        {/* ══════════════════════════════════════════
              SECTION 3 — VENUE
           ══════════════════════════════════════════ */}
        <GlassCard style={styles.card}>
          <SectionHeader title={t("application.venue")} />
          <View style={styles.venueRow}>
            <View style={styles.venueIconWrap}>
              <Icon name="storefront" size={20} color={_tc.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.venueName}>{venue.name}</Text>
              <Text style={styles.venueType}>{venue.venueType}</Text>
              <View style={styles.venueApprovedRow}>
                <Icon name="check-circle" size={12} color={_tc.safetyGreen} />
                <Text style={styles.venueApproved}>{t("application.cobuddy_approved_venue")}</Text>
              </View>
              {venue.landmark ?
              <Text style={styles.venueLandmark}>{t("application.near")} {venue.landmark}</Text> :
              null}
            </View>
          </View>
        </GlassCard>

        {/* ══════════════════════════════════════════
              SECTION 4 — CUSTOMER NOTE / PREFERENCES
           ══════════════════════════════════════════ */}
        {customerNote ?
        <GlassCard style={styles.card}>
            <SectionHeader title={t("application.note_from_customer")} />
            <Text style={styles.customerNote}>"{customerNote}"</Text>
          </GlassCard> :
        null}

        {/* ══════════════════════════════════════════
              SECTION 5 — SAFETY HIGHLIGHT
           ══════════════════════════════════════════ */}
        <View style={styles.safetyCard}>
          <View style={styles.safetyIconWrap}>
            <Icon name="shield" size={22} color={_tc.safetyGreen} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.safetyTitle}>{t("application.your_safety_is_our_priority")}</Text>
            <Text style={styles.safetyBody}>
              {t("application.share_live_location_during_the_session_a").replace(/\s+/g, ' ').trim()}
            </Text>
          </View>
        </View>

        {/* Spacer for sticky footer */}
        <View style={{ height: 16 }} />
      </ScrollView>

      {/* ══════════════════════════════════════════
            BOTTOM STICKY ACTION BAR
         ══════════════════════════════════════════ */}
      {['pending', 'new'].includes(String((request as any).status || '').toLowerCase()) ? (
        <View style={styles.footer}>
          <TouchableOpacity accessibilityRole="button"
            style={styles.btnAccept}
            onPress={() => navigation.navigate(Routes.BOOKING_ACCEPT_CONFIRMATION, { requestId })}
            activeOpacity={0.8}
            accessibilityLabel={t("application.accessibility_accept_request")}>
            <Icon name="check" size={18} color={_tc.onGold} style={{ marginRight: 6 }} />
            <Text style={styles.btnAcceptText}>{t("application.accept")}</Text>
          </TouchableOpacity>

          <View style={styles.footerSecondaryRow}>
            <TouchableOpacity accessibilityRole="button"
              style={styles.btnDecline}
              onPress={() => navigation.navigate(Routes.BOOKING_REJECT_REASON, { requestId })}
              activeOpacity={0.75}
              accessibilityLabel={t("application.accessibility_decline_request")}>
              <Text style={styles.btnDeclineText}>{t("application.decline")}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              style={styles.btnSuggest}
              onPress={() => navigation.navigate(Routes.SUGGEST_DIFFERENT_TIME, { requestId })}
              activeOpacity={0.75}
              accessibilityLabel={t("application.accessibility_suggest_time")}>
              <Icon name="schedule" size={15} color={_tc.gold} style={{ marginRight: 4 }} />
              <Text style={styles.btnSuggestText}>{t("application.suggest_time")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.footer}>
          <Text style={{ color: _tc.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 8 }}>
            Status: {String((request as any).status || 'closed').replace(/_/g, ' ').toUpperCase()}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.btnDecline}
            onPress={() => navigation.goBack()}
            activeOpacity={0.75}>
            <Text style={styles.btnDeclineText}>Back to Inbox</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>);

}

export default NewBookingRequestDetailScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 24
  },

  // Expiry banner
  expiryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(217,108,108,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(217,108,108,0.30)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md
  },
  expiryBannerText: {
    fontFamily: fontFamily.interMedium,
    fontSize: 13,
    color: _tc.softWarning,
    marginLeft: 8,
    flex: 1
  },

  // Cards
  card: { marginBottom: spacing.md },

  // Section header
  sectionHeader: {
    fontFamily: fontFamily.playfairSemiBold,
    fontSize: 15,
    color: _tc.gold,
    marginBottom: spacing.md
  },

  // Customer card
  customerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md
  },
  customerAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: _tc.elevatedSurface,
    borderWidth: 1.5,
    borderColor: _tc.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  customerAvatarText: {
    fontFamily: fontFamily.interBold,
    fontSize: 16,
    color: _tc.gold
  },
  customerInfo: {
    flex: 1,
    marginLeft: spacing.md
  },
  customerName: {
    fontFamily: fontFamily.interBold,
    fontSize: 16,
    color: _tc.textPrimary
  },
  customerRating: {
    fontFamily: fontFamily.interMedium,
    fontSize: 13,
    color: _tc.gold,
    marginTop: 2
  },
  customerSince: {
    fontFamily: fontFamily.interRegular,
    fontSize: 12,
    color: _tc.textMuted,
    marginTop: 2
  },
  matchBadge: {
    alignItems: 'center',
    backgroundColor: _tc.goldSubtle,
    borderWidth: 1,
    borderColor: 'rgba(214,168,79,0.30)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs
  },
  matchPct: {
    fontFamily: fontFamily.interBold,
    fontSize: 18,
    color: _tc.gold
  },
  matchLabel: {
    fontFamily: fontFamily.interRegular,
    fontSize: 10,
    color: _tc.textMuted
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  trustChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: _tc.safetyGreenSubtle,
    borderWidth: 1,
    borderColor: 'rgba(109,214,165,0.30)',
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4
  },
  trustChipText: {
    fontFamily: fontFamily.interMedium,
    fontSize: 11,
    color: _tc.safetyGreen,
    marginLeft: 5
  },

  // Detail rows
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 2
  },
  detailIconWrap: {
    width: 24,
    alignItems: 'center',
    paddingTop: 1
  },
  detailLabel: {
    fontFamily: fontFamily.interRegular,
    fontSize: 13,
    color: _tc.textMuted,
    width: 100
  },
  detailValue: {
    fontFamily: fontFamily.interSemiBold,
    fontSize: 13,
    color: _tc.textPrimary,
    flex: 1,
    textAlign: 'right'
  },
  detailValueGold: {
    fontFamily: fontFamily.interBold,
    fontSize: 16,
    color: _tc.gold
  },
  rowDivider: {
    height: 1,
    backgroundColor: _tc.subtleTint,
    marginVertical: spacing.sm
  },

  // Venue
  venueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  venueIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: _tc.elevatedSurface,
    borderWidth: 1,
    borderColor: _tc.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    flexShrink: 0
  },
  venueName: {
    fontFamily: fontFamily.interBold,
    fontSize: 14,
    color: _tc.textPrimary
  },
  venueType: {
    fontFamily: fontFamily.interRegular,
    fontSize: 12,
    color: _tc.textMuted,
    marginTop: 2
  },
  venueApprovedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4
  },
  venueApproved: {
    fontFamily: fontFamily.interMedium,
    fontSize: 11,
    color: _tc.safetyGreen
  },
  venueLandmark: {
    fontFamily: fontFamily.interRegular,
    fontSize: 11,
    color: _tc.textMuted,
    marginTop: 2
  },

  // Customer note
  customerNote: {
    fontFamily: fontFamily.interRegular,
    fontSize: 14,
    color: _tc.textSecondary,
    lineHeight: 22,
    fontStyle: 'italic'
  },

  // Safety card
  safetyCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(109,214,165,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(109,214,165,0.25)',
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  safetyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(109,214,165,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    flexShrink: 0
  },
  safetyTitle: {
    fontFamily: fontFamily.interBold,
    fontSize: 13,
    color: _tc.safetyGreen,
    marginBottom: 4
  },
  safetyBody: {
    fontFamily: fontFamily.interRegular,
    fontSize: 12,
    color: _tc.textSecondary,
    lineHeight: 18
  },

  // Not-found state
  notFoundWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl
  },
  notFoundTitle: {
    fontFamily: fontFamily.interBold,
    fontSize: 18,
    color: _tc.textPrimary,
    marginTop: spacing.lg
  },
  notFoundSub: {
    fontFamily: fontFamily.interRegular,
    fontSize: 14,
    color: _tc.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 21
  },
  notFoundBtn: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: _tc.border
  },
  notFoundBtnText: {
    fontFamily: fontFamily.interSemiBold,
    fontSize: 14,
    color: _tc.textPrimary
  },

  // Footer action bar
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: _tc.rootBg,
    borderTopWidth: 1,
    borderTopColor: _tc.hairline,
    gap: spacing.md
  },
  footerSecondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  btnAccept: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: _tc.gold
  },
  btnAcceptText: {
    fontFamily: fontFamily.interBold,
    fontSize: 15,
    color: _tc.onGold
  },
  btnSuggest: {
    flex: 1,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'rgba(214,168,79,0.40)',
    backgroundColor: 'rgba(214,168,79,0.06)'
  },
  btnSuggestText: {
    fontFamily: fontFamily.interSemiBold,
    fontSize: 13,
    color: _tc.gold
  },
  btnDecline: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(217,108,108,0.40)'
  },
  btnDeclineText: {
    fontFamily: fontFamily.interSemiBold,
    fontSize: 14,
    color: _tc.softWarning
  }
});