/**
 * AccountSuspendedScreen (CPN-196)
 * Full-screen takeover — shown when account is suspended due to violations.
 */
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";
import { useAccountStatusStore } from '../../store/slices/accountStatusStore';
import { useAuthStore } from '../../store/slices/authStore';

export function AccountSuspendedScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const reason = useAccountStatusStore((st) => st.reason);
  const reviewStatus = useAccountStatusStore((st) => st.reviewStatus);
  const appealEligible = useAccountStatusStore((st) => st.appealEligible);
  const latestAppeal = useAccountStatusStore((st) => st.latestAppeal);
  const policyViolation = useAccountStatusStore((st) => st.policyViolation);
  const refreshStatus = useAccountStatusStore((st) => st.refreshStatus);
  const clearAccountStatus = useAccountStatusStore((st) => st.clearAccountStatus);
  const logout = useAuthStore((st) => st.logout);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="block" size={64} color="#D96C6C" />
        </View>
        <Text style={s.title}> {t('account.account_suspended')} </Text>
        <Text style={s.message}>
          {t('account.your_account_has_been_temporarily_suspended_due_to_multiple_policy_violations_you_cannot_accept_new_bookings_during_this_period')}
        </Text>

        {/* Reason card */}
        {reason ? (
          <View style={s.reasonCard}>
            <View style={s.reasonHeader}>
              <Icon name="report-problem" size={16} color={_tc.softWarning} />
              <Text style={s.reasonHeaderText}> {t('account.violation_reason')} </Text>
            </View>
            <Text style={s.reasonBody}>{reason}</Text>
          </View>
        ) : null}

        {/* Live appeal & review state */}
        {(latestAppeal || reviewStatus) ? (
          <View style={s.timelineCard}>
            <View style={s.timelineRow}>
              <Icon name="gavel" size={15} color={_tc.textMuted} />
              <Text style={s.timelineLabel}>Review Status</Text>
              <Text style={s.timelineValue}>{latestAppeal?.status || reviewStatus || 'Restricted'}</Text>
            </View>
            {latestAppeal?.referenceCode ? (
              <>
                <View style={s.sep} />
                <View style={s.timelineRow}>
                  <Icon name="confirmation-number" size={15} color={_tc.textMuted} />
                  <Text style={s.timelineLabel}>Reference ID</Text>
                  <Text style={s.timelineValue}>{latestAppeal.referenceCode}</Text>
                </View>
              </>
            ) : null}
            {latestAppeal?.reviewNote ? (
              <>
                <View style={s.sep} />
                <View style={s.timelineRow}>
                  <Icon name="notes" size={15} color={_tc.textMuted} />
                  <Text style={s.timelineLabel}>Note</Text>
                  <Text style={[s.timelineValue, { flex: 1, textAlign: 'right' }]}>{latestAppeal.reviewNote}</Text>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        {/* CTAs */}
        {policyViolation ? (
          <TouchableOpacity accessibilityRole="button" style={[s.appealBtn, { borderColor: _tc.softWarning, marginBottom: spacing.md }]} activeOpacity={0.85}
          onPress={() => navigation.navigate(Routes.POLICY_VIOLATION_NOTICE)}>
            <Icon name="warning" size={17} color={_tc.softWarning} style={{ marginRight: 8 }} />
            <Text style={[s.appealBtnText, { color: _tc.softWarning }]}>View Violation Notice</Text>
          </TouchableOpacity>
        ) : null}

        {appealEligible ? (
          <TouchableOpacity accessibilityRole="button" style={s.appealBtn} activeOpacity={0.85}
          onPress={() => navigation.navigate(Routes.ACCOUNT_REACTIVATION_REQUEST)}>
            <Icon name="send" size={17} color="#D96C6C" style={{ marginRight: 8 }} />
            <Text style={s.appealBtnText}>{latestAppeal ? 'View Appeal Status' : t('account.submit_appeal')}</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity accessibilityRole="button" style={s.logoutBtn} activeOpacity={0.7}
        onPress={async () => {
          await clearAccountStatus();
          await logout().catch(() => {});
        }}>
          <Text style={s.logoutBtnText}> {t('account.log_out')} </Text>
        </TouchableOpacity>

        <Text style={s.footerNote}>
           {t('account.questions_email')} {' '}
          <Text style={s.footerEmail}>support@cobuddy.club</Text>
        </Text>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default AccountSuspendedScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          content: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xxxxl },
          heroCircle: { width: 110, height: 110, borderRadius: 55,
            backgroundColor: 'rgba(217,108,108,0.10)', borderWidth: 1.5, borderColor: 'rgba(217,108,108,0.30)',
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 26, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          reasonCard: { width: '100%', backgroundColor: 'rgba(217,108,108,0.06)', borderRadius: radius.xl,
            borderWidth: 1, borderColor: 'rgba(217,108,108,0.22)', padding: spacing.lg, marginBottom: spacing.md },
          reasonHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
          reasonHeaderText: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.softWarning },
          reasonBody: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, lineHeight: 20 },
          timelineCard: { width: '100%', backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.xl },
          timelineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
          timelineLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1 },
          timelineValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          sep: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: 2 },
          appealBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, borderWidth: 1.5, borderColor: 'rgba(217,108,108,0.50)',
            backgroundColor: 'rgba(217,108,108,0.08)', marginBottom: spacing.sm },
          appealBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: '#D96C6C' },
          logoutBtn: { width: '100%', height: 48, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          logoutBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textMuted },
          footerNote: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, textAlign: 'center' },
          footerEmail: { fontFamily: fontFamily.interBold, color: _tc.gold }
        });