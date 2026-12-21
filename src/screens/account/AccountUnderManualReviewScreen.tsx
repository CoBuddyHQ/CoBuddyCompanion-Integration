/**
 * AccountUnderManualReviewScreen (CPN-198)
 * Shown when the Trust & Safety team is reviewing profile updates.
 */
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";
import { useAccountStatusStore } from '../../store/slices/accountStatusStore';

export function AccountUnderManualReviewScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const reason = useAccountStatusStore((st) => st.reason);
  const reviewStatus = useAccountStatusStore((st) => st.reviewStatus);
  const refreshStatus = useAccountStatusStore((st) => st.refreshStatus);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('account.profile_review')} showBack={false} />

      <View style={s.body}>
        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="hourglass-empty" size={60} color={_tc.softWarning} />
        </View>
        <Text style={s.title}> {t('account.profile_under_review')} </Text>
        <Text style={s.message}>
          {reason || (
            <>
              {t('account.our_trust_safety_team_is_verifying_your_recent_profile_updates_this_usually_takes')} {' '}
              <Text style={s.bold}> {t('account.24_48_hours')} </Text>.
            </>
          )}
        </Text>
        {reviewStatus ? (
          <Text style={[s.bold, { marginBottom: 12, fontSize: 13 }]}>{`Review status: ${reviewStatus}`}</Text>
        ) : null}

        {/* Progress steps */}
        <View style={s.stepsCard}>
          {[
          { icon: 'check-circle', label: t('account.profile_update_submitted') as string, done: true },
          { icon: 'pending', label: t('account.team_review_in_progress') as string, done: false, active: true },
          { icon: 'radio-button-unchecked', label: t('account.verification_complete') as string, done: false }].
          map((step, i, arr) =>
          <View key={step.label} style={s.stepWrap}>
              <View style={s.stepLeft}>
                <Icon
                name={step.icon as any}
                size={20}
                color={step.done ? _tc.safetyGreen : step.active ? _tc.softWarning : _tc.textMuted} />
              
                {i < arr.length - 1 &&
              <View style={[s.stepLine, { backgroundColor: step.done ? _tc.safetyGreen : 'rgba(255,255,255,0.08)' }]} />
              }
              </View>
              <Text style={[s.stepLabel, step.done && s.stepDone, step.active && s.stepActive]}>
                {step.label}
              </Text>
            </View>
          )}
        </View>

        {/* Info strip */}
        <View style={s.infoStrip}>
          <Icon name="info-outline" size={14} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={s.infoText}>
             {t('account.your_profile_remains_active_and_visible_to_customers_until_the_review_is_complete')} </Text>
        </View>

        {/* CTAs */}
        <TouchableOpacity accessibilityRole="button" style={s.dashBtn} activeOpacity={0.85}
        onPress={() => navigation.navigate('MainApp', { screen: 'DashboardTab' })}>
          <Icon name="dashboard" size={17} color={_tc.rootBg} style={{ marginRight: 8 }} />
          <Text style={s.dashBtnText}> {t('account.go_to_dashboard')} </Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={s.supportBtn} activeOpacity={0.75}
        onPress={() => navigation.navigate(Routes.CREATE_SUPPORT_TICKET)}>
          <Icon name="headset-mic" size={16} color={_tc.gold} style={{ marginRight: 8 }} />
          <Text style={s.supportBtnText}> {t('account.contact_support')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default AccountUnderManualReviewScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
          heroCircle: { width: 110, height: 110, borderRadius: 55,
            backgroundColor: 'rgba(245,166,35,0.10)', borderWidth: 1.5, borderColor: 'rgba(245,166,35,0.30)',
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 24, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          bold: { fontFamily: fontFamily.interBold, color: _tc.softWarning },
          stepsCard: { width: '100%', backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.md },
          stepWrap: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.sm },
          stepLeft: { alignItems: 'center', width: 20 },
          stepLine: { width: 2, flex: 1, minHeight: 18, marginTop: 4, borderRadius: 1 },
          stepLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1, paddingTop: 2 },
          stepDone: { color: _tc.safetyGreen, fontFamily: fontFamily.interSemiBold },
          stepActive: { color: _tc.softWarning, fontFamily: fontFamily.interSemiBold },
          infoStrip: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.07)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.md, marginBottom: spacing.xl },
          infoText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, flex: 1, lineHeight: 18 },
          dashBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.gold, borderRadius: radius.md, marginBottom: spacing.sm },
          dashBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg },
          supportBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.40)',
            backgroundColor: 'rgba(214,168,79,0.06)' },
          supportBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold }
        });