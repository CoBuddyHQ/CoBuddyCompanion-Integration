/**
 * AccountDeactivatedScreen (CPN-197)
 * Full-screen state — account is deactivated (no back button).
 */
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { useAccountStatusStore } from '../../store/slices/accountStatusStore';
import { useAuthStore } from '../../store/slices/authStore';
import { Routes } from '../../navigation/routes';

export function AccountDeactivatedScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const reason = useAccountStatusStore((st) => st.reason);
  const appealEligible = useAccountStatusStore((st) => st.appealEligible);
  const latestAppeal = useAccountStatusStore((st) => st.latestAppeal);
  const refreshStatus = useAccountStatusStore((st) => st.refreshStatus);
  const clearAccountStatus = useAccountStatusStore((st) => st.clearAccountStatus);
  const logout = useAuthStore((st) => st.logout);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <View style={s.body}>

        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="person-off" size={60} color={_tc.textMuted} />
        </View>
        <Text style={s.title}> {t('account.account_deactivated')} </Text>
        <Text style={s.message}>
           {reason || t('account.your_cobuddy_profile_is_no_longer_visible_to_customers_pending_payouts_will_be_processed_on_the_next_payout_cycle')} </Text>

        {/* Status checklist */}
        <View style={s.statusCard}>
          {[
          { icon: 'visibility-off', text: t('account.profile_hidden_from_all_customers') as string, done: true },
          { icon: 'event-busy', text: t('account.no_new_bookings_will_be_accepted') as string, done: true },
          { icon: 'payments', text: t('account.pending_payouts_queued_for_next_cycle') as string, done: false },
          { icon: 'chat-bubble-outline', text: t('account.chat_history_preserved_for_90_days') as string, done: true }].
          map((row) =>
          <View key={row.text} style={s.statusRow}>
              <Icon name={row.icon as any} size={16} color={row.done ? _tc.safetyGreen : _tc.softWarning} />
              <Text style={s.statusText}>{row.text}</Text>
              <Icon name={row.done ? 'check-circle' : 'hourglass-empty'} size={15}
            color={row.done ? _tc.safetyGreen : _tc.softWarning} />
            </View>
          )}
        </View>

        {latestAppeal ? (
          <View style={s.noteCard}>
            <Icon name="info-outline" size={15} color={_tc.gold} style={{ flexShrink: 0, marginTop: 1 }} />
            <Text style={s.noteText}>
              {`Appeal ${latestAppeal.referenceCode || ''} · Status: ${latestAppeal.status}`}
            </Text>
          </View>
        ) : null}

        {appealEligible ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={s.exitBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate(Routes.ACCOUNT_REACTIVATION_REQUEST)}
          >
            <Icon name="send" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={s.exitBtnText}>{latestAppeal ? 'View Appeal Status' : 'Request Reactivation'}</Text>
          </TouchableOpacity>
        ) : null}

        {/* CTA */}
        <TouchableOpacity accessibilityRole="button" style={[s.exitBtn, appealEligible ? { backgroundColor: 'rgba(255,255,255,0.08)' } : null]} activeOpacity={0.85}
        onPress={async () => {
          await clearAccountStatus();
          await logout().catch(() => {});
        }}>
          <Icon name="login" size={18} color={appealEligible ? _tc.textPrimary : _tc.onGold} style={{ marginRight: 8 }} />
          <Text style={[s.exitBtnText, appealEligible ? { color: _tc.textPrimary } : null]}> {t('account.exit_to_login')} </Text>
        </TouchableOpacity>

        <Text style={s.helpText}>
           {t('account.need_help_email')} {' '}
          <Text style={s.helpEmail}>support@cobuddy.club</Text>
        </Text>
      </View>
    </SafeAreaView>);

}
export default AccountDeactivatedScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xxxxl, justifyContent: 'center' },
          heroCircle: { width: 110, height: 110, borderRadius: 55,
            backgroundColor: _tc.subtleTint, borderWidth: 1.5, borderColor: _tc.hairline,
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 26, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          statusCard: { width: '100%', backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.md },
          statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7 },
          statusText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1 },
          noteCard: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.07)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)', padding: spacing.md, marginBottom: spacing.xl },
          noteText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 20 },
          noteBold: { fontFamily: fontFamily.interBold, color: _tc.gold },
          exitBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.gold, borderRadius: radius.md, marginBottom: spacing.md },
          exitBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
          helpText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, textAlign: 'center' },
          helpEmail: { fontFamily: fontFamily.interBold, color: _tc.gold }
        });