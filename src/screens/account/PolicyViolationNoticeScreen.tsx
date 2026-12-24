/**
 * PolicyViolationNoticeScreen (CPN-200)
 * Takeover notice — companion must acknowledge before continuing.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { useAccountStatusStore } from '../../store/slices/accountStatusStore';
import { Routes } from '../../navigation/routes';

export function PolicyViolationNoticeScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const policyViolation = useAccountStatusStore((st) => st.policyViolation);
  const appealEligible = useAccountStatusStore((st) => st.appealEligible);
  const refreshStatus = useAccountStatusStore((st) => st.refreshStatus);
  const acknowledgeViolation = useAccountStatusStore((st) => st.acknowledgeViolation);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleAcknowledge = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (policyViolation?.id) {
        await acknowledgeViolation(policyViolation.id);
      }
      if (navigation.canGoBack()) navigation.goBack();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('account.important_notice')} showBack={navigation.canGoBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="warning" size={60} color={_tc.softWarning} />
        </View>
        <Text style={s.title}> {t('account.policy_violation_warning')} </Text>

        {!policyViolation ? (
          <View style={s.violationCard}>
            <Text style={s.violationValue}>No active policy violation notice is assigned to your account.</Text>
          </View>
        ) : (
          <>
            <Text style={s.message}>{policyViolation.description}</Text>

            {/* Violation detail */}
            <View style={s.violationCard}>
              <View style={s.violationRow}>
                <Icon name="report-problem" size={15} color={_tc.softWarning} />
                <Text style={s.violationLabel}> {t('account.violation_type')} </Text>
                <Text style={s.violationValue}>{policyViolation.category}</Text>
              </View>
              <View style={s.sep} />
              <View style={s.violationRow}>
                <Icon name="event" size={15} color={_tc.textMuted} />
                <Text style={s.violationLabel}> {t('account.session_date')} </Text>
                <Text style={s.violationValue}>
                  {new Date(policyViolation.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Text>
              </View>
              {policyViolation.referenceCode ? (
                <>
                  <View style={s.sep} />
                  <View style={s.violationRow}>
                    <Icon name="gavel" size={15} color={_tc.textMuted} />
                    <Text style={s.violationLabel}>Reference</Text>
                    <Text style={[s.violationValue, { color: _tc.softWarning }]}>{policyViolation.referenceCode}</Text>
                  </View>
                </>
              ) : null}
            </View>

            {/* Acknowledgement checkbox row */}
            <TouchableOpacity accessibilityRole="button" style={s.checkRow} onPress={() => setAcknowledged((a) => !a)} activeOpacity={0.75}>
              <View style={[s.checkbox, acknowledged && s.checkboxChecked]}>
                {acknowledged && <Icon name="check" size={14} color={_tc.onGold} />}
              </View>
              <Text style={s.checkLabel}>
                {t('account.i_have_read_and_understood_this_notice_i_acknowledge_the_violation_and_promise_to_comply_with_cobuddy_s_community_guidelines_going_forward')}
              </Text>
            </TouchableOpacity>
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      <View style={s.footer}>
        {policyViolation ? (
          <TouchableOpacity accessibilityRole="button"
            style={[s.ackBtn, (!acknowledged || submitting) && s.ackBtnDisabled]}
            onPress={() => void handleAcknowledge()}
            disabled={!acknowledged || submitting}
            activeOpacity={0.85}>
            {submitting ? (
              <ActivityIndicator color={_tc.onGold} />
            ) : (
              <>
                <Icon name="check-circle" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
                <Text style={s.ackBtnText}> {t('account.acknowledge')} </Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity accessibilityRole="button" style={s.ackBtn} onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}>
            <Text style={s.ackBtnText}>Close</Text>
          </TouchableOpacity>
        )}

        {policyViolation && appealEligible ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={{ marginTop: 10, paddingVertical: 12, alignItems: 'center' }}
            onPress={() => navigation.navigate(Routes.ACCOUNT_REACTIVATION_REQUEST)}
          >
            <Text style={{ color: _tc.gold, fontFamily: fontFamily.interSemiBold }}>Submit Appeal</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>);
}
export default PolicyViolationNoticeScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          content: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
          heroCircle: { width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(245,166,35,0.10)', borderWidth: 1.5, borderColor: 'rgba(245,166,35,0.30)', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 24, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          highlight: { fontFamily: fontFamily.interBold, color: _tc.softWarning },
          violationCard: { width: '100%', backgroundColor: _tc.cardSurface, borderRadius: radius.xl, borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.md },
          violationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
          violationLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1 },
          violationValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          sep: { height: 1, backgroundColor: _tc.subtleTint },
          guideCard: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, backgroundColor: 'rgba(214,168,79,0.07)', borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.md, marginBottom: spacing.lg },
          guideText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 19 },
          guideLink: { fontFamily: fontFamily.interBold, color: _tc.gold },
          checkRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, backgroundColor: _tc.cardSurface, borderRadius: radius.xl, borderWidth: 1.5, borderColor: _tc.hairline, padding: spacing.lg },
          checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: _tc.border, backgroundColor: _tc.elevatedSurface, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 },
          checkboxChecked: { backgroundColor: _tc.safetyGreen, borderColor: _tc.safetyGreen },
          checkLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 20 },
          footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: _tc.hairline },
          ackBtn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: _tc.gold, borderRadius: radius.md },
          ackBtnDisabled: { opacity: 0.38 },
          ackBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });