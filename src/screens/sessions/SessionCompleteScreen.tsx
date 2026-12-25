/**
 * CPN-119 — Session Complete Screen
 * Full-screen celebration state after a session ends.
 */
import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  StatusBar, Animated, ScrollView, BackHandler } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { StackScreenProps } from '@react-navigation/stack';

import { useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { SessionsStackParamList } from '../../types/navigation.types';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

type Props = StackScreenProps<SessionsStackParamList, typeof Routes.SESSION_COMPLETE>;

export function SessionCompleteScreen({ route }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);

  const navigation = useNavigation<any>();
  const sessionId: string = route.params?.sessionId ?? '';

  // Session may now be in history after updateSessionStatus('completed')
  const storeSession = useSessionStore((s) =>
  [...s.sessionHistory, ...(s.activeSession ? [s.activeSession] : [])].
  find((ses) => ses.sessionId === sessionId) ?? null
  );
  const [remoteSession, setRemoteSession] = useState<any>(null);
  const session = storeSession ?? remoteSession;

  useEffect(() => {
    let active = true;
    if (!storeSession && sessionId) {
      SessionsService.getDetail(sessionId)
        .then((res) => {
          if (active && res) setRemoteSession(res);
        })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [sessionId, storeSession]);

  const rawStatus = String(session?.status || 'completed').toLowerCase();
  const isNormalCompletion = rawStatus === 'completed';
  const heroTitleText =
    rawStatus === 'no_show'
      ? 'Customer Marked No-Show'
      : rawStatus === 'cancelled'
        ? 'Session Cancelled'
        : rawStatus === 'ended_early'
          ? 'Session Ended Early'
          : t('sessions.session_completed');
  const heroSubtitleText =
    rawStatus === 'no_show'
      ? 'This session was closed as a customer no-show.'
      : rawStatus === 'cancelled'
        ? 'This session has been cancelled.'
        : rawStatus === 'ended_early'
          ? 'This session ended before its scheduled end time.'
          : `${t('sessions.great_job_you_ve_successfully_finished_your_session')}${session?.customer ? ` with ${session.customer.displayInitials}` : ''}.`;

  const customer = session?.customer;
  const baseEarning = typeof session?.baseEarning === 'number' ? session.baseEarning : null;
  const bonusEarning = session?.bonusEarning ?? 0;
  const total = typeof session?.estimatedTotal === 'number' ? session.estimatedTotal : null;
  const confirmedEarn = typeof session?.confirmedEarning === 'number' ? session.confirmedEarning : null;
  const displayTotal = confirmedEarn ?? total;

  const handleBackToDashboard = useCallback(() => {
    try {
      useSessionStore.getState().clearActiveSession();
      useSessionStore.getState().fetchUpcomingSessions();
      if (navigation.canGoBack()) {
        navigation.popToTop();
      }
    } catch (_) {}
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('DashboardTab');
    } else {
      navigation.navigate('MainApp', { screen: 'DashboardTab' });
    }
  }, [navigation]);

  useEffect(() => {
    useSessionStore.getState().clearActiveSession();
    const onBackPress = () => {
      handleBackToDashboard();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [handleBackToDashboard]);

  // Entrance animation
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
    Animated.spring(scaleAnim, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
    Animated.timing(opacityAnim, { toValue: 1, duration: 500, useNativeDriver: true })]
    ).start();
  }, [scaleAnim, opacityAnim]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Hero ── */}
        <Animated.View style={[styles.heroWrap, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}>
          <View style={[styles.heroCircle, !isNormalCompletion && { backgroundColor: _tc.softWarning }]}>
            <Icon name={isNormalCompletion ? 'star' : 'info-outline'} size={52} color={_tc.onGold} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name={isNormalCompletion ? 'check' : 'schedule'} size={14} color={isNormalCompletion ? _tc.safetyGreen : _tc.softWarning} />
          </View>
        </Animated.View>

        <Text style={styles.heroTitle}> {heroTitleText} </Text>
        <Text style={styles.heroSubtitle}>
          {heroSubtitleText}
        </Text>

        {/* ── Earnings card ── */}
        <View style={styles.earningsCard}>
          <Text style={styles.earningsCardTitle}> {t('sessions.earnings_summary')} </Text>

          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}> {t('sessions.base_pay')} </Text>
            <Text style={styles.earningsValue}>
              {baseEarning !== null ? `₹${baseEarning.toLocaleString('en-IN')}` : '—'}
            </Text>
          </View>

          {bonusEarning > 0 &&
          <View style={styles.earningsRow}>
              <Text style={styles.earningsLabel}> {t('sessions.safety_bonus')} </Text>
              <Text style={[styles.earningsValue, { color: _tc.safetyGreen }]}>
                +₹{bonusEarning.toLocaleString('en-IN')}
              </Text>
            </View>
          }

          {/* Platform fee note */}
          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}> {t('sessions.platform_fee')} ({admin.commission.platformFeePercentage}%) </Text>
            <Text style={[styles.earningsValue, { color: 'rgba(255,100,100,0.80)' }]}>
              {displayTotal !== null && baseEarning !== null && confirmedEarn !== null
                ? `-₹${Math.max(0, Math.round(baseEarning + bonusEarning - confirmedEarn)).toLocaleString('en-IN')}`
                : 'Per payout policy'}
            </Text>
          </View>

          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}> {t('sessions.tips')} </Text>
            <Text style={[styles.earningsValue, { color: _tc.textMuted }]}> {t('sessions.pending')} </Text>
          </View>

          <View style={styles.earningsDivider} />

          <View style={styles.earningsRow}>
            <Text style={styles.earningsTotalLabel}> {t('sessions.total_earned')} </Text>
            <Text style={styles.earningsTotalValue}>
              {displayTotal !== null ? `₹${displayTotal.toLocaleString('en-IN')}` : '—'}
            </Text>
          </View>

          <View style={styles.earningsNote}>
            <Icon name="info-outline" size={13} color={_tc.textMuted} />
            <Text style={styles.earningsNoteText}>
               {t('sessions.payout_will_be_credited_within_24_hours')} </Text>
          </View>
        </View>

        {/* ── Rating prompt ── */}
        <View style={styles.ratingPrompt}>
          <Icon name="rate-review" size={18} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={styles.ratingPromptText}>
             {t('sessions.please_rate_the_customer_to_help_keep_the_community_safe_and_improve_future_matches')} </Text>
        </View>

        {/* ── Next steps ── */}
        <View style={styles.nextCard}>
          <Text style={styles.nextTitle}> {t('sessions.what_s_next')} </Text>
          {[
          { icon: 'star-rate', text: 'Rate your customer experience.' },
          { icon: 'account-balance-wallet', text: 'Earnings clear after the 48h review hold.' },
          { icon: 'event-available', text: 'Update your availability for more bookings.' }].
          map((step, i) =>
          <View key={i} style={styles.nextRow}>
              <View style={styles.nextNum}>
                <Text style={styles.nextNumText}>{i + 1}</Text>
              </View>
              <Icon name={step.icon as any} size={16} color={_tc.gold} style={{ marginHorizontal: 8, flexShrink: 0 }} />
              <Text style={styles.nextText}>{step.text}</Text>
            </View>
          )}
        </View>

        {/* ── Actions ── */}
        <View style={styles.actions}>
          <TouchableOpacity accessibilityRole="button"
            style={styles.btnPrimary}
            onPress={() => navigation.navigate(Routes.CUSTOMER_RATING_FEEDBACK, { sessionId })}
            activeOpacity={0.85}
            accessibilityLabel={t("accessibility.rate_customer")}>
            <Icon name="star" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={styles.btnPrimaryText}> {t('sessions.rate_customer')} </Text>
          </TouchableOpacity>

          <TouchableOpacity accessibilityRole="button"
            style={styles.btnSecondary}
            onPress={() => navigation.navigate(Routes.POST_SESSION_NOTES, { sessionId })}
            activeOpacity={0.75}
            accessibilityLabel={t("accessibility.add_session_notes")}>
            <Text style={styles.btnSecondaryText}> {t('sessions.add_session_notes')} </Text>
          </TouchableOpacity>

          <TouchableOpacity accessibilityRole="button"
            style={styles.btnSecondary}
            onPress={handleBackToDashboard}
            activeOpacity={0.75}
            accessibilityLabel={t("accessibility.back_to_dashboard")}>
            <Text style={styles.btnSecondaryText}> {t('sessions.back_to_dashboard')} </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>);

}

export default SessionCompleteScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          content: {
            flexGrow: 1, alignItems: 'center',
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.xxxxl, paddingBottom: spacing.xxxxl
          },

          heroWrap: { alignSelf: 'center', position: 'relative', marginBottom: spacing.xl },
          heroCircle: {
            width: 100, height: 100, borderRadius: 50,
            backgroundColor: _tc.gold,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.gold, shadowOpacity: 0.50,
            shadowOffset: { width: 0, height: 0 }, shadowRadius: 24, elevation: 10
          },
          heroBadge: {
            position: 'absolute', bottom: -4, right: -4,
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.secondaryBg, borderWidth: 1.5, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },

          heroTitle: {
            fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.gold,
            textAlign: 'center', marginBottom: spacing.sm
          },
          heroSubtitle: {
            fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl
          },

          earningsCard: {
            width: '100%', backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md
          },
          earningsCardTitle: {
            fontFamily: fontFamily.playfairSemiBold, fontSize: 15, color: _tc.gold,
            marginBottom: spacing.md
          },
          earningsRow: {
            flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm
          },
          earningsLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          earningsValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          earningsDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.sm },
          earningsTotalLabel: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
          earningsTotalValue: { fontFamily: fontFamily.interBold, fontSize: 20, color: _tc.gold },
          earningsNote: {
            flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: spacing.sm
          },
          earningsNoteText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },

          ratingPrompt: {
            width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            padding: spacing.md, marginBottom: spacing.md
          },
          ratingPromptText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, lineHeight: 18, flex: 1 },

          nextCard: {
            width: '100%', backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.xl
          },
          nextTitle: {
            fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textPrimary,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md
          },
          nextRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.md },
          nextNum: {
            width: 22, height: 22, borderRadius: 11,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          nextNumText: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.gold },
          nextText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, lineHeight: 19, flex: 1 },

          actions: { width: '100%' },
          btnPrimary: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold, marginBottom: spacing.md
          },
          btnPrimaryText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
          btnSecondary: { height: 44, alignItems: 'center', justifyContent: 'center' },
          btnSecondaryText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textMuted }
        });