/**
 * MaintenanceModeScreen (CPN-205)
 * Full-screen takeover — shown during scheduled downtime.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { AdminConfig, useAdminConfig } from '../../config/adminValues';

export function MaintenanceModeScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  useAdminConfig();

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <View style={s.body}>

        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="engineering" size={64} color={_tc.gold} />
        </View>
        <Text style={s.title}> {t('system.we_ll_be_right_back')} </Text>
        <Text style={s.message}>
           {AdminConfig.appConfig.maintenanceMessage || t('system.cobuddy_is_currently_undergoing_scheduled_maintenance_to_improve_your_experience_we_apologise_for_the_inconvenience')} </Text>

        {/* ETA card */}
        <View style={s.etaCard}>
          <View style={s.etaRow}>
            <Icon name="schedule" size={16} color={_tc.gold} />
            <View style={s.etaTextWrap}>
              <Text style={s.etaLabel}> {t('system.estimated_completion')} </Text>
              <Text style={s.etaValue}> {t('system.approximately_2_hours')} </Text>
            </View>
          </View>
          <View style={s.etaSep} />
          <View style={s.etaRow}>
            <Icon name="calendar-today" size={16} color={_tc.textMuted} />
            <View style={s.etaTextWrap}>
              <Text style={s.etaLabel}> {t('system.maintenance_window')} </Text>
              <Text style={s.etaValue}> {t('system.01_jul_2026_02_00_04_00_am_ist')} </Text>
            </View>
          </View>
        </View>

        {/* What's being fixed */}
        <View style={s.workCard}>
          <Text style={s.workTitle}> {t('system.what_we_re_working_on')} </Text>
          {[
          { icon: 'speed', text: 'Performance improvements to booking flow' },
          { icon: 'security', text: 'Trust & Safety infrastructure upgrades' },
          { icon: 'payments', text: 'Payout engine reliability enhancements' }].
          map((row) =>
          <View key={row.text} style={s.workRow}>
              <Icon name={row.icon as any} size={14} color={_tc.safetyGreen} />
              <Text style={s.workText}>{row.text}</Text>
            </View>
          )}
        </View>

        {/* CTA */}
        <TouchableOpacity accessibilityRole="button" style={s.statusBtn} activeOpacity={0.8}
        onPress={() => Linking.openURL('https://cobuddy.club').catch(() => {})}>
          <Icon name="open-in-browser" size={16} color={_tc.textMuted} style={{ marginRight: 8 }} />
          <Text style={s.statusBtnText}> {t('system.check_status_page')} </Text>
        </TouchableOpacity>

        <Text style={s.footerNote}> {t('system.follow_cobuddyapp_for_live_updates')} </Text>
      </View>
    </SafeAreaView>);

}
export default MaintenanceModeScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
          heroCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(214,168,79,0.10)', borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.28)', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 26, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          etaCard: { width: '100%', backgroundColor: _tc.cardSurface, borderRadius: radius.xl, borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.md },
          etaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          etaTextWrap: { flex: 1 },
          etaLabel: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginBottom: 2 },
          etaValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          etaSep: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.md },
          workCard: { width: '100%', backgroundColor: 'rgba(109,214,165,0.05)', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(109,214,165,0.16)', padding: spacing.lg, marginBottom: spacing.xl },
          workTitle: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.safetyGreen, marginBottom: spacing.md },
          workRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 4 },
          workText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 19 },
          statusBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1.5, borderColor: _tc.hairline, backgroundColor: _tc.subtleTint, marginBottom: spacing.md },
          statusBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textMuted },
          footerNote: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, textAlign: 'center' }
        });