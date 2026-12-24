import { useTranslation } from 'react-i18next';
/**
 * CPN-085 — Booking Accepted Success Screen
 * Full-screen celebration state after a companion confirms acceptance.
 */
import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { StackScreenProps } from '@react-navigation/stack';

import { useRequestStore } from '../../store/slices/requestStore';
import { RequestsService } from '../../services/api/services/requests.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { RequestsStackParamList } from '../../types/navigation.types';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../../utils/bookingRef';
import i18next from 'i18next';

type Props = StackScreenProps<RequestsStackParamList, typeof Routes.BOOKING_ACCEPTED_SUCCESS>;

function formatShortDateTime(isoStart: string): string {
  const d = new Date(isoStart);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isToday = d.toDateString() === now.toDateString();
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const day = isToday ? 'today' : isTomorrow ? 'tomorrow' :
  d.toLocaleDateString(i18next.language || 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day} at ${time}`;
}

const NEXT_STEPS = [
{ icon: 'chat-bubble-outline', text: 'Send a friendly message to greet your customer.' },
{ icon: 'directions-walk', text: 'Plan your route and aim to arrive 10 minutes early.' },
{ icon: 'shield', text: 'Safety tools and SOS will be active during your session.' }];


export function BookingAcceptedSuccessScreen({ route }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const navigation = useNavigation<any>();
  const { requestId } = route.params;

  // Look in reviewedRequests because updateRequestStatus moves it there
  const request = useRequestStore((s) =>
  [...s.pendingRequests, ...s.reviewedRequests].find((r) => r.requestId === requestId) ?? null
  );

  const [detail, setDetail] = React.useState<any>(null);

  React.useEffect(() => {
    if (!request && requestId) {
      RequestsService.getDetail(requestId).then((data) => {
        if (data) setDetail(data);
      }).catch(() => {});
    }
  }, [request, requestId]);

  const activeReq = request || detail;

  // Entrance animation
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
    Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
    Animated.timing(opacityAnim, { toValue: 1, duration: 400, useNativeDriver: true })]
    ).start();
  }, [scaleAnim, opacityAnim]);

  const customerInitials = activeReq?.customer?.displayInitials ?? (activeReq as any)?.customerInitials ?? 'C.U.';
  const dateLabel = activeReq?.proposedStart ? formatShortDateTime(activeReq.proposedStart) : 'Today';
  const earning = activeReq?.estimatedEarning ? `₹${Number(activeReq.estimatedEarning).toLocaleString('en-IN')}` : '';
  const publicBookingId = formatPublicBookingId((activeReq as any)?.bookingRef);
  const [copiedId, setCopiedId] = React.useState(false);

  const handleGoToUpcoming = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('SessionsTab', { screen: Routes.UPCOMING_SESSIONS });
    } else {
      navigation.navigate('MainApp', { screen: 'SessionsTab', params: { screen: Routes.UPCOMING_SESSIONS } });
    }
  };

  const handleGoToDashboard = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('DashboardTab');
    } else {
      navigation.navigate('MainApp', { screen: 'DashboardTab' });
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Hero ── */}
        <Animated.View style={[styles.heroWrap, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}>
          <View style={styles.checkCircle}>
            <Icon name="check" size={52} color={_tc.onGold} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="star" size={14} color={_tc.gold} />
          </View>
        </Animated.View>

        <Text style={styles.heroTitle}>{t("application.booking_confirmed")}</Text>
        <Text style={styles.heroSubtitle}>
          {t("application.your_session_with")} {customerInitials} {t("application.is_set_for")}{'\n'}
          <Text style={styles.heroDateHighlight}>{dateLabel}</Text>
        </Text>

        {/* ── Earning pill ── */}
        {publicBookingId ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Copy Booking ID"
            onPress={async () => {
              if (await copyBookingIdToClipboard(publicBookingId)) {
                setCopiedId(true);
                setTimeout(() => setCopiedId(false), 2000);
              }
            }}
            style={[styles.earningPill, { marginBottom: spacing.sm }]}
          >
            <Icon name="confirmation-number" size={15} color={_tc.gold} />
            <Text style={styles.earningPillText} selectable>Booking ID: {publicBookingId}</Text>
            <Icon name={copiedId ? 'check' : 'content-copy'} size={14} color={_tc.gold} />
          </TouchableOpacity>
        ) : null}
        {earning ?
        <View style={styles.earningPill}>
            <Icon name="account-balance-wallet" size={15} color={_tc.gold} />
            <Text style={styles.earningPillText}>{earning} {t("application.will_be_credited_after_the_session")}</Text>
          </View> :
        null}

        {/* ── Next steps ── */}
        <View style={styles.nextCard}>
          <Text style={styles.nextTitle}>{t("application.what_s_next")}</Text>
          {NEXT_STEPS.map((step, i) =>
          <View key={i} style={styles.nextRow}>
              <View style={styles.nextStepNumber}>
                <Text style={styles.nextStepNumText}>{i + 1}</Text>
              </View>
              <Icon name={step.icon as any} size={18} color={_tc.gold} style={{ marginHorizontal: spacing.sm, flexShrink: 0 }} />
              <Text style={styles.nextStepText}>{step.text}</Text>
            </View>
          )}
        </View>

        {/* ── Actions ── */}
        <View style={styles.actions}>
          <TouchableOpacity accessibilityRole="button"
            style={styles.btnPrimary}
            onPress={handleGoToUpcoming}
            activeOpacity={0.85}
            accessibilityLabel={t("accessibility.go_to_upcoming_sessions")}>
            <Icon name="event-available" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={styles.btnPrimaryText}>{t("application.go_to_upcoming_sessions")}</Text>
          </TouchableOpacity>

          <TouchableOpacity accessibilityRole="button"
            style={styles.btnSecondary}
            onPress={handleGoToDashboard}
            activeOpacity={0.75}
            accessibilityLabel={t("accessibility.back_to_dashboard")}>
            <Text style={styles.btnSecondaryText}>{t("application.back_to_dashboard")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default BookingAcceptedSuccessScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          content: {
            flexGrow: 1,
            alignItems: 'center',
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xxxl
          },

          heroWrap: { alignSelf: 'center', position: 'relative', marginBottom: spacing.xl },
          checkCircle: {
            width: 100, height: 100, borderRadius: 50,
            backgroundColor: _tc.gold,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.gold, shadowOpacity: 0.45,
            shadowOffset: { width: 0, height: 0 }, shadowRadius: 24, elevation: 10
          },
          heroBadge: {
            position: 'absolute', bottom: -4, right: -4,
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1.5, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },

          heroTitle: {
            fontFamily: fontFamily.playfairBold,
            fontSize: 28,
            color: _tc.gold,
            textAlign: 'center',
            marginBottom: spacing.md
          },
          heroSubtitle: {
            fontFamily: fontFamily.interRegular,
            fontSize: 15,
            color: _tc.textSecondary,
            textAlign: 'center',
            lineHeight: 23,
            marginBottom: spacing.lg
          },
          heroDateHighlight: {
            fontFamily: fontFamily.interBold,
            color: _tc.textPrimary
          },

          earningPill: {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.30)',
            borderRadius: radius.full,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            marginBottom: spacing.xl,
            gap: spacing.sm
          },
          earningPillText: {
            fontFamily: fontFamily.interMedium,
            fontSize: 13,
            color: _tc.gold
          },

          nextCard: {
            width: '100%',
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.xl,
            borderWidth: 1,
            borderColor: _tc.hairline
          },
          nextTitle: {
            fontFamily: fontFamily.interBold,
            fontSize: 14,
            color: _tc.textPrimary,
            marginBottom: spacing.md,
            textTransform: 'uppercase',
            letterSpacing: 0.8
          },
          nextRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            marginBottom: spacing.md
          },
          nextStepNumber: {
            width: 22, height: 22, borderRadius: 11,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          nextStepNumText: {
            fontFamily: fontFamily.interBold,
            fontSize: 11,
            color: _tc.gold
          },
          nextStepText: {
            fontFamily: fontFamily.interRegular,
            fontSize: 13,
            color: _tc.textSecondary,
            lineHeight: 19,
            flex: 1
          },

          actions: { width: '100%' },
          btnPrimary: {
            height: 52,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.md,
            backgroundColor: _tc.gold,
            marginBottom: spacing.md
          },
          btnPrimaryText: {
            fontFamily: fontFamily.interBold,
            fontSize: 15,
            color: _tc.onGold
          },
          btnSecondary: {
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: _tc.hairline
          },
          btnSecondaryText: {
            fontFamily: fontFamily.interSemiBold,
            fontSize: 14,
            color: _tc.textSecondary
          }
        });