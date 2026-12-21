/**
 * TransactionDetailScreen (CPN-105)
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
import { useTransaction } from '../../hooks/useEarningsRecord';
import { useTranslation } from "react-i18next";

export function TransactionDetailScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const transactionId = route.params?.transactionId;
  const { tx, loading } = useTransaction(transactionId);
  const isDebit = tx ? tx.amount < 0 : false;
  const isPositive = !isDebit;
  const isPenalty = tx?.type === 'cancellation_penalty' || (tx?.description?.toLowerCase().includes('penalty') ?? false);
  const amountColor = isPositive ? _tc.safetyGreen : '#E74C3C';
  const amountText = tx ?
  `${isDebit ? '−' : '+'}₹${Math.abs(tx.amount).toLocaleString('en-IN')}` :
  '—';

  const rows = tx ? [
    { label: 'Transaction', value: tx.transactionId },
    { label: 'Description', value: tx.description || 'Unavailable' },
    { label: 'Date', value: tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-IN') : 'Unavailable' },
    { label: 'Session', value: tx.sessionId || '—' },
  ] : [];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('earnings.transaction_info')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Hero amount */}
        <View style={s.amountWrap}>
          <Text style={[s.amount, { color: amountColor }]}>{amountText}</Text>
          <View style={s.statusBadge}>
            <Text style={[s.statusText, { color: _tc.textSecondary }]}>
              {loading ? 'Loading transaction…' : tx?.status?.replace(/_/g, ' ') || 'Transaction unavailable'}
            </Text>
          </View>
        </View>

        {/* Info table */}
        <View style={s.tableCard}>
          {rows.map((row, i) =>
          <View key={row.label}>
              <View style={s.tableRow}>
                <Text style={s.tableKey}>{row.label}</Text>
                <Text style={s.tableVal} numberOfLines={1}>{row.value}</Text>
              </View>
              {i < rows.length - 1 && <View style={s.divider} />}
            </View>
          )}
        </View>

        {/* Penalty link — only shown when this transaction has an associated penalty */}
        {isPenalty &&
        <TouchableOpacity accessibilityRole="button" style={s.penaltyLink}
        onPress={() => navigation.navigate(Routes.REFUND_PENALTY_EXPLANATION, { transactionId })}
        activeOpacity={0.75}>
            <Icon name="gavel" size={16} color={'#E74C3C'} />
            <Text style={s.penaltyLinkText}> {t('earnings.view_penalty_details')} </Text>
            <Icon name="chevron-right" size={16} color={_tc.textMuted} />
          </TouchableOpacity>
        }

        <View style={{ height: 40 }} />
      </ScrollView>

      {tx?.sessionId && !isDebit && <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={s.btnGold}
          onPress={() => navigation.navigate(Routes.TAX_INVOICE_DETAILS, {
            invoiceId: 'INV-' + tx.sessionId!.slice(0, 8).toUpperCase(), sessionId: tx.sessionId,
          })}>
          <Text style={s.btnGoldText}>View invoice</Text>
        </TouchableOpacity>
      </View>}
    </SafeAreaView>);

}
export default TransactionDetailScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          amountWrap: { alignItems: 'center', paddingVertical: spacing.xl,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline, marginBottom: spacing.lg },
          amount: { fontFamily: fontFamily.playfairBold, fontSize: 48, lineHeight: 56 },
          statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: 'rgba(109,214,165,0.10)', borderRadius: radius.full,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)',
            paddingHorizontal: 12, paddingVertical: 5, marginTop: spacing.md },
          statusText: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.safetyGreen },
          tableCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline },
          tableRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md },
          tableKey: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          tableVal: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary, maxWidth: '55%', textAlign: 'right' },
          divider: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btnGold: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnGoldText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg },
          penaltyLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(231,76,60,0.06)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.22)', padding: spacing.md, marginBottom: spacing.sm },
          penaltyLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: '#E74C3C', flex: 1 }
        });