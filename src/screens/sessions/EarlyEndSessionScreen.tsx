 /**
* EarlyEndSessionScreen (CPN-113)
* Companion ends session before scheduled time with reason selection and earnings impact.
*/
import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useSessionStore } from '../../store/slices/sessionStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";

import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

export function EarlyEndSessionScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const rawMasterReasons = admin.sessionReasons
    .filter(r => r.appliesTo.includes('COMPANION_EARLY_END') || r.appliesTo.includes('ANY'));

  const structuredReasons: Array<{
    code: string;
    label: string;
    category: 'voluntary' | 'safety_emergency' | 'customer_request' | 'mutual_agreement';
  }> = [
    ...rawMasterReasons.map((r) => ({
      code: r.code,
      label: r.label,
      category: /safety|emergenc|unsafe|harass|threat|medical/i.test(`${r.code} ${r.label}`)
        ? ('safety_emergency' as const)
        : /customer|client/i.test(`${r.code} ${r.label}`)
          ? ('customer_request' as const)
          : /mutual/i.test(`${r.code} ${r.label}`)
            ? ('mutual_agreement' as const)
            : ('voluntary' as const),
    })),
    ...(rawMasterReasons.some((r) => /safety|emergenc/i.test(`${r.code} ${r.label}`))
      ? []
      : [{ code: 'safety_emergency', label: 'Safety concern or emergency (Leave safely now)', category: 'safety_emergency' as const }]),
    ...(rawMasterReasons.some((r) => /customer|client/i.test(`${r.code} ${r.label}`))
      ? []
      : [{ code: 'customer_request', label: 'Customer asked to end early (Settlement review)', category: 'customer_request' as const }]),
    ...(rawMasterReasons.some((r) => /mutual/i.test(`${r.code} ${r.label}`))
      ? []
      : [{ code: 'mutual_agreement', label: 'Mutual agreement (Settlement review)', category: 'mutual_agreement' as const }]),
  ];

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const endEarly = useSessionStore((s) => s.endEarly);
  const session = useSessionStore((s) =>
    [...s.upcomingSessions, ...(s.activeSession ? [s.activeSession] : []), ...s.sessionHistory].
    find((ses) => ses.sessionId === sessionId) ?? null
  );

  const scheduledMins = session?.durationMinutes ?? 0;
  const scheduledEarn = Number(session?.baseEarning ?? 0);
  const scheduledLabel = scheduledMins >= 60 ?
    `${Math.floor(scheduledMins / 60)} hr${Math.floor(scheduledMins / 60) > 1 ? 's' : ''} = ₹${scheduledEarn.toLocaleString('en-IN')}` :
    `${scheduledMins} min = ₹${scheduledEarn.toLocaleString('en-IN')}`;

  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const endInFlightRef = React.useRef(false);

  const selectedReasonObj = structuredReasons.find((r) => r.code === selected) || null;
  const isVoluntary = !selectedReasonObj || selectedReasonObj.category === 'voluntary';

  const handleConfirm = async () => {
    if (!selected || !selectedReasonObj || loading || endInFlightRef.current) { return; }
    endInFlightRef.current = true;
    setLoading(true);
    try {
      await endEarly(sessionId, selectedReasonObj.label, selectedReasonObj.category);
      navigation.replace(Routes.CANCELLATION_REVIEW_PENDING, { sessionId });
    } catch (e: any) {
      Alert.alert(t('alerts.error'), e?.message || 'Failed to end session early');
    } finally {
      endInFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.end_session_early')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Prominent Voluntary Cancellation / Safety Review Warning */}
        <View style={[s.warnCard, !isVoluntary && { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.09)' }]}>
          <Icon name={isVoluntary ? 'warning-amber' : 'shield'} size={22} color={isVoluntary ? _tc.softWarning : _tc.gold} />
          <Text style={[s.warnText, !isVoluntary && { color: _tc.textPrimary }]}>
            {isVoluntary
              ? 'If you end this session voluntarily, the customer will receive a full refund and you will not earn from this session.'
              : selectedReasonObj?.category === 'safety_emergency'
                ? 'Your safety comes first. Exit safely right away — safety concerns and emergencies go to a separate settlement review and are never discouraged.'
                : 'This early end will be routed to a separate settlement review. Payout stays on hold until review completes.'}
          </Text>
        </View>

        {/* Reason selection */}
        <Text style={s.sectionTitle}> {t('sessions.select_reason')} </Text>
        {structuredReasons.map((r) =>
        <TouchableOpacity accessibilityRole="button"
          key={r.code}
          style={[s.reasonPill, selected === r.code && s.reasonPillActive]}
          onPress={() => setSelected(r.code)}
          activeOpacity={0.75}>
            <View style={[s.reasonRadio, selected === r.code && s.reasonRadioActive]}>
              {selected === r.code && <View style={s.reasonRadioInner} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.reasonLabel, selected === r.code && s.reasonLabelActive]}>{r.label}</Text>
              <Text style={{ fontFamily: fontFamily.interRegular, fontSize: 11, color: r.category === 'voluntary' ? _tc.softWarning : _tc.gold, marginTop: 2 }}>
                {r.category === 'voluntary'
                  ? 'Voluntary exit · 100% customer refund · ₹0 earning'
                  : 'Separate settlement review · Payout held pending review'}
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Clear Earnings & Refund Impact Summary */}
        <Text style={[s.sectionTitle, { marginTop: spacing.lg }]}> {t('sessions.earnings_impact')} </Text>
        <View style={s.earningsCard}>
          <View style={s.earningsRow}>
            <Text style={s.earningsLabel}> {t('sessions.scheduled')} </Text>
            <Text style={s.earningsValue}>{scheduledLabel}</Text>
          </View>
          <View style={s.earningsDivider} />
          <View style={s.earningsRow}>
            <Text style={s.earningsLabel}>Customer refund</Text>
            <Text style={s.earningsValue}>
              {isVoluntary ? '100% refund (incl. eligible extensions)' : 'Pending settlement review'}
            </Text>
          </View>
          <View style={s.earningsDivider} />
          <View style={s.earningsRow}>
            <Text style={s.earningsLabel}>Your earning</Text>
            <Text style={s.earningsRed}>
              {isVoluntary ? '₹0 (Payout blocked)' : '₹0 automatic (Review pending)'}
            </Text>
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Sticky buttons */}
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button"
          style={[s.btnRed, (!selected || loading) && s.btnDisabled]}
          onPress={handleConfirm} disabled={!selected || loading}
          activeOpacity={0.85} accessibilityLabel={t("accessibility.confirm_early_end")}>
          <Icon name="stop-circle" size={18} color="#fff" style={{ marginRight: 8 }} />
          <Text style={s.btnRedText}> {loading ? t('common.processing', { defaultValue: 'Ending...' }) : 'Confirm Early End'} </Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={s.btnOutline}
        onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        activeOpacity={0.75} accessibilityLabel={t("accessibility.continue_session")}>
          <Text style={s.btnOutlineText}>Continue Session</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default EarlyEndSessionScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          warnCard: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(255,171,64,0.09)', borderRadius: radius.xl,
            borderWidth: 1, borderColor: 'rgba(255,171,64,0.28)',
            padding: spacing.lg, marginBottom: spacing.lg
          },
          warnText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.softWarning, flex: 1, lineHeight: 21 },

          sectionTitle: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },

          reasonPill: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1.5, borderColor: _tc.border,
            padding: spacing.md, marginBottom: spacing.sm
          },
          reasonPillActive: { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.07)' },
          reasonRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          reasonRadioActive: { borderColor: _tc.gold },
          reasonRadioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: _tc.gold },
          reasonLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textSecondary },
          reasonLabelActive: { color: _tc.textPrimary },

          earningsCard: {
            backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            padding: spacing.lg, borderWidth: 1, borderColor: _tc.hairline
          },
          earningsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
          earningsDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.sm },
          earningsLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          earningsValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          earningsRed: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.softWarning },

          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.hairline, gap: spacing.sm },
          btnRed: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.softWarning },
          btnDisabled: { opacity: 0.45 },
          btnRedText: { fontFamily: fontFamily.interBold, fontSize: 15, color: '#fff' },
          btnOutline: { height: 48, alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.40)' },
          btnOutlineText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold }
        });