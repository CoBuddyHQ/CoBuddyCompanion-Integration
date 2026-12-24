/**
 * RefundPenaltyExplanationScreen (CPN-110)
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";
import { useTransaction } from '../../hooks/useEarningsRecord';

const ERR = '#E74C3C';

export function RefundPenaltyExplanationScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const txId = route.params?.transactionId;
  const { tx, loading } = useTransaction(txId);
  const isPenalty = tx && (tx.type === 'cancellation_penalty' || /penalty/i.test(tx.description || ''));
  const rows = tx ? [
    { label: 'Transaction', value: tx.transactionId },
    { label: 'Status', value: tx.status?.replace(/_/g, ' ') || 'Unavailable' },
    { label: 'Date', value: tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-IN') : 'Unavailable' },
  ] : [];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('earnings.penalty_details')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {isPenalty && tx ? <>
        <View style={s.banner}>
          <Icon name="warning" size={18} color={ERR} />
          <Text style={s.bannerText}> {t('earnings.platform_penalty_applied')} </Text>
        </View>
        <View style={s.amountCard}>
          <Text style={s.amountLabel}> {t('earnings.penalty_deduction')} </Text>
          <Text style={s.amountValue}>{tx.amount < 0 ? '−' : ''}₹{Math.abs(tx.amount).toLocaleString('en-IN')}</Text>
        </View>
        <Text style={s.sectionLabel}> {t('earnings.reason')} </Text>
        <View style={s.reasonCard}>
          <Text style={s.reasonText}>{tx.description || 'Reason unavailable'}</Text>
        </View>
        <Text style={s.sectionLabel}> {t('earnings.breakdown')} </Text>
        <View style={s.tableCard}>
          {rows.map((r: any, i: number) =>
          <View key={r.label}>
              <View style={s.tableRow}>
                <Text style={s.tableKey}>{r.label}</Text>
                <Text style={s.tableVal}>{r.value}</Text>
              </View>
              {i < rows.length - 1 && <View style={s.divider} />}
            </View>
          )}
        </View>
        </> : (
          <Text style={s.reasonText}>
            {loading ? 'Loading penalty…' : txId ? 'Penalty details unavailable.' : 'Select a penalty from your transactions to view the deduction.'}
          </Text>
        )}
        <TouchableOpacity accessibilityRole="button" style={s.policyLink}
        onPress={() => navigation.navigate(Routes.POLICY_CENTER)} activeOpacity={0.7}>
          <Icon name="menu-book" size={16} color={_tc.gold} />
          <Text style={s.policyLinkText}> {t('earnings.view_cancellation_policy')} </Text>
          <Icon name="chevron-right" size={16} color={_tc.textMuted} />
        </TouchableOpacity>
        <View style={{ height: 100 }} />
      </ScrollView>
      {isPenalty && <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={s.btn}
        onPress={() => navigation.navigate(Routes.CREATE_SUPPORT_TICKET)} activeOpacity={0.85}>
          <Icon name="gavel" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.btnText}> {t('earnings.appeal_this_penalty')} </Text>
        </TouchableOpacity>
      </View>}
    </SafeAreaView>);

}
export default RefundPenaltyExplanationScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(231,76,60,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.22)', padding: spacing.md, marginBottom: spacing.md },
          bannerText: { fontFamily: fontFamily.interBold, fontSize: 14, color: ERR },
          amountCard: { backgroundColor: 'rgba(231,76,60,0.06)', borderRadius: radius.xl,
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.22)', padding: spacing.lg,
            alignItems: 'center', marginBottom: spacing.lg },
          amountLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, marginBottom: spacing.sm },
          amountValue: { fontFamily: fontFamily.playfairBold, fontSize: 44, color: ERR, lineHeight: 52 },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          reasonCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.lg },
          reasonText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, lineHeight: 21 },
          tableCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md },
          tableRow: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.md },
          tableKey: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          tableVal: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary, maxWidth: '55%', textAlign: 'right' },
          divider: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          policyLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.md, marginBottom: spacing.sm },
          policyLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold, flex: 1 },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });