import i18next from "i18next";
/**
 * CPN-098 — Digital Session Pass Screen
 * Shows booking details and directs companions to the customer-held code.
 */
import React from 'react';
import {
  View, Text, ScrollView, StyleSheet, StatusBar, TouchableOpacity } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';

import AppHeader from '../../components/layout/AppHeader';
import { isSessionPaymentConfirmed, isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { useFocusEffect } from '@react-navigation/native';
import { formatCategoryLabel } from '../../config/adminValues';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../../utils/bookingRef';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { SessionsStackParamList } from '../../types/navigation.types';
import { useTranslation } from "react-i18next";

type Props = StackScreenProps<SessionsStackParamList, typeof Routes.DIGITAL_SESSION_PASS>;

const categoryLabel = formatCategoryLabel;

function formatShort(iso: string): string {
  const d = new Date(iso);
  const now = new Date(),tom = new Date(now);
  tom.setDate(tom.getDate() + 1);
  const isToday = d.toDateString() === now.toDateString();
  const isTomorrow = d.toDateString() === tom.toDateString();
  const day = isToday ? i18next.t("content.sessions.DigitalSessionPassScreen.today") : isTomorrow ? i18next.t("content.sessions.DigitalSessionPassScreen.tomorrow") :
  d.toLocaleDateString(i18next.language || 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const t = d.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day}, ${t}`;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export function DigitalSessionPassScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const sessionId: string = route.params?.sessionId ?? '';

  const session = useSessionStore((s) => resolveSessionFromStore(s, sessionId));
  const upsertSession = useSessionStore((s) => s.upsertSession);
  const isTerminalSession = isTerminalSessionStatus(session?.status);
  const isExpiredWindow = (() => {
    if (!session) return false;
    const st = String(session.status || '').toLowerCase();
    if (st !== 'upcoming' && st !== 'pre_arrival') return false;
    const endMs = new Date(session.scheduledEnd || 0).getTime();
    return Number.isFinite(endMs) && endMs > 0 && Date.now() > endMs + 15 * 60 * 1000;
  })();
  const isAwaitingPayment = Boolean(session && !isTerminalSession && !isExpiredWindow && !isSessionPaymentConfirmed(session));
  const isPassInactive = isTerminalSession || isExpiredWindow || isAwaitingPayment;

  useFocusEffect(
    React.useCallback(() => {
      if (!sessionId) return;
      let active = true;
      SessionsService.getDetail(sessionId)
        .then((fetched) => {
          if (active && fetched) upsertSession(fetched);
        })
        .catch(() => {});
      return () => { active = false; };
    }, [sessionId, upsertSession])
  );

  const activity = session ? categoryLabel(session.category) : '—';
  const venueName = session?.venue.name ?? '—';
  const dateLabel = session ? formatShort(session.scheduledStart) : '—';
  const customerInit = session?.customer.displayInitials ?? '—';
  const publicBookingId = formatPublicBookingId(session?.bookingRef);
  const [copiedRef, setCopiedRef] = React.useState(false);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={i18next.t('sessions.digital_pass')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Session context strip ── */}
        <View style={styles.contextStrip}>
          <Icon name="event" size={14} color={_tc.textMuted} />
          <Text style={styles.contextText}>
            {[activity, dateLabel].filter(Boolean).join(` ${i18next.t("content.sessions.DigitalSessionPassScreen.text")} `)}
          </Text>
        </View>

        {/* ─────────────────── PASS CARD ─────────────────── */}
        <View style={styles.passCard}>
          {/* Pass header */}
          <View style={styles.passHeader}>
            <View style={styles.passLogoRow}>
              <Icon name="shield" size={20} color={_tc.gold} />
              <Text style={styles.passLogoText}> {i18next.t('sessions.cobuddy')} </Text>
            </View>
            <View style={styles.passBadge}>
              <Text style={styles.passBadgeText}> {t('sessions.booking_details', { defaultValue: 'Booking details' })} </Text>
            </View>
          </View>

          <View style={styles.passDividerDashed} />

          {/* QR Code */}
          <View style={styles.qrWrap}>
            {isPassInactive ? (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <Icon name={isAwaitingPayment ? 'hourglass-empty' : 'block'} size={44} color={isAwaitingPayment ? '#D97706' : '#DC2626'} />
                <Text style={{ fontFamily: fontFamily.interBold, color: isAwaitingPayment ? '#B45309' : '#DC2626', marginTop: 8, textAlign: 'center' }}>
                  {isAwaitingPayment
                    ? 'Payment Pending — Pass Locked'
                    : isExpiredWindow
                      ? 'Pass Inactive (WINDOW EXPIRED)'
                      : `Pass Inactive (${session?.status?.replace('_', ' ').toUpperCase()})`}
                </Text>
              </View>
            ) : (
              <Icon name="confirmation-number" size={52} color="#B08520" accessibilityElementsHidden importantForAccessibility="no" />
            )}
          </View>

          {/* Pass code */}
          <Text style={styles.passCode}>
            {isAwaitingPayment
              ? 'AWAITING PAYMENT'
              : isTerminalSession || isExpiredWindow
                ? 'EXPIRED'
                : i18next.t('sessions.customer_holds_pass_code', 'Ask the customer for their session code')}
          </Text>

          <View style={styles.passDividerDashed} />

          {/* Venue info rows */}
          <View style={styles.passInfoGrid}>
            <View style={styles.passInfoCell}>
              <Text style={styles.passInfoLabel}>BOOKING ID</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.passInfoValue, publicBookingId ? { color: _tc.gold } : undefined]} selectable>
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
                  >
                    <Icon name={copiedRef ? 'check' : 'content-copy'} size={14} color={_tc.gold} />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
            <View style={styles.passInfoCell}>
              <Text style={styles.passInfoLabel}> {i18next.t('sessions.activity')} </Text>
              <Text style={styles.passInfoValue}>{activity}</Text>
            </View>
            <View style={styles.passInfoCell}>
              <Text style={styles.passInfoLabel}> {i18next.t('sessions.with')} </Text>
              <Text style={styles.passInfoValue}>{customerInit}</Text>
            </View>
            <View style={styles.passInfoCell}>
              <Text style={styles.passInfoLabel}> {i18next.t('sessions.venue')} </Text>
              <Text style={styles.passInfoValue}>{venueName}</Text>
            </View>
            <View style={styles.passInfoCell}>
              <Text style={styles.passInfoLabel}> {i18next.t('sessions.date_time')} </Text>
              <Text style={styles.passInfoValue}>{dateLabel}</Text>
            </View>
          </View>

          {/* Pass footer */}
          <View style={styles.passFooter}>
            <Icon name="verified-user" size={13} color={_tc.safetyGreen} />
            <Text style={styles.passFooterText}> {i18next.t('sessions.issued_by_cobuddy_trust_safety')} </Text>
          </View>
        </View>

        {/* ── Instructions ── */}
        <View style={styles.instructionCard}>
          <Icon name="info-outline" size={16} color={_tc.textMuted} style={{ flexShrink: 0 }} />
          <Text style={styles.instructionText}>
            {t('sessions.customer_code_check_in_instruction', { defaultValue: 'This screen is not a scannable venue pass. At check-in, ask the customer for their session code.' })}
          </Text>
        </View>

        {/* ── Safety reminder ── */}
        <View style={styles.safetyReminder}>
          <Icon name="shield" size={15} color={_tc.safetyGreen} />
          <Text style={styles.safetyReminderText}>
             {i18next.t('sessions.safety_tools_activate_automatically_once_your_session_begins')} </Text>
        </View>

        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>);

}

export default DigitalSessionPassScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          content: {
            paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxxl,
            alignItems: 'center'
          },

          contextStrip: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            marginBottom: spacing.lg
          },
          contextText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },

          // Pass card — light theme to stand out against dark bg
          passCard: {
            width: '100%', maxWidth: 340,
            backgroundColor: '#F7F8FA',
            borderRadius: radius.xxl,
            overflow: 'hidden',
            shadowColor: '#000',
            shadowOpacity: 0.25, shadowRadius: 20,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10
          },

          passHeader: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            backgroundColor: _tc.elevatedSurface
          },
          passLogoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
          passLogoText: { fontFamily: fontFamily.interBold, fontSize: 16, color: '#F7F8FA' },
          passBadge: {
            backgroundColor: 'rgba(214,168,79,0.18)',
            borderRadius: radius.full,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.50)',
            paddingHorizontal: 10, paddingVertical: 3
          },
          passBadgeText: { fontFamily: fontFamily.interBold, fontSize: 10, color: _tc.gold, letterSpacing: 1 },

          passDividerDashed: {
            height: 1, marginHorizontal: 0,
            borderStyle: 'dashed', borderWidth: 1, borderColor: '#D0D5DE'
          },

          qrWrap: { alignItems: 'center', paddingVertical: spacing.lg },

          passCode: {
            fontFamily: 'Courier New',
            fontSize: 22, fontWeight: '700',
            color: '#1A2540', textAlign: 'center',
            letterSpacing: 4, paddingBottom: spacing.md
          },

          passInfoGrid: {
            flexDirection: 'row', flexWrap: 'wrap',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md
          },
          passInfoCell: { width: '50%', paddingVertical: 6 },
          passInfoLabel: {
            fontFamily: fontFamily.interMedium, fontSize: 9,
            color: '#8A92A0', letterSpacing: 1.2, marginBottom: 3
          },
          passInfoValue: { fontFamily: fontFamily.interBold, fontSize: 12, color: '#1A2540' },

          passFooter: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
            backgroundColor: '#EFF1F5',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.sm
          },
          passFooterText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: '#6B7280' },

          // Instructions
          instructionCard: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            marginTop: spacing.lg, paddingHorizontal: spacing.md
          },
          instructionText: {
            fontFamily: fontFamily.interRegular, fontSize: 13,
            color: _tc.textMuted, lineHeight: 20, flex: 1, textAlign: 'center'
          },

          safetyReminder: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            marginTop: spacing.md,
            backgroundColor: 'rgba(109,214,165,0.08)',
            borderRadius: radius.md, borderWidth: 1,
            borderColor: 'rgba(109,214,165,0.20)',
            paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
            alignSelf: 'stretch'
          },
          safetyReminderText: {
            fontFamily: fontFamily.interRegular, fontSize: 12,
            color: _tc.safetyGreen, lineHeight: 18, flex: 1
          }
        });