/**
 * CompletedPayoutsScreen (CPN-104)
 * Shows past withdrawals from earningsStore.recentTransactions (debit type).
 */
import React, { useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useEarningsStore } from '../../store/slices/earningsStore';
import type { Transaction } from '../../store/types/store.types';
import { useTranslation } from "react-i18next";

// Nested component extraction: ItemSeparator was defined inside CompletedPayoutsScreen render.
// It uses no parent state/props (only global spacing theme). Extracted to module level.
const ItemSeparator = () => <View style={{ height: spacing.sm }} />;

export function CompletedPayoutsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  // ── Store data ──────────────────────────────────────────────────────────────
  const lifetimeEarnings = useEarningsStore((s) => s.lifetimeEarnings);
  const recentTransactions = useEarningsStore((s) => s.recentTransactions);
  const fetchTransactions = useEarningsStore((s) => s.fetchTransactions);
  const fetchSummary = useEarningsStore((s) => s.fetchSummary);

  useEffect(() => {
    fetchTransactions();
    fetchSummary();
  }, [fetchTransactions, fetchSummary]);

  const lifetimeStr = `₹${lifetimeEarnings.toLocaleString('en-IN')}`;

  // Show only debit (withdrawal) transactions as "completed payouts"
  const payouts = recentTransactions.filter((tx) => tx.type === 'payout_transfer' || tx.amount < 0);

  const renderItem = ({ item }: {item: Transaction;}) =>
  <View style={s.row}>
      <View style={s.rowIcon}>
        <Icon name="check-circle" size={20} color={_tc.safetyGreen} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{item.description}</Text>
        <Text style={s.rowDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
      </View>
      <Text style={s.rowAmount}>{t("content.earnings.CompletedPayoutsScreen.text")}{Math.abs(item.amount).toLocaleString('en-IN')}</Text>
    </View>;


  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('earnings.payout_history')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      <View style={s.lifetimeCard}>
        <Icon name="account-balance" size={18} color={_tc.textMuted} />
        <Text style={s.lifetimeLabel}> {t('earnings.lifetime_paid_out')} </Text>
        <Text style={s.lifetimeAmount}>{lifetimeStr}</Text>
      </View>
      <FlatList
        data={payouts}
        keyExtractor={(i) => i.transactionId}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        ItemSeparatorComponent={ItemSeparator}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
        <View style={s.emptyWrap}>
            <Icon name="account-balance-wallet" size={40} color={_tc.textMuted} />
            <Text style={s.emptyText}> {t('earnings.no_completed_payouts_yet')} </Text>
          </View>
        } />
      
    </SafeAreaView>);

}
export default CompletedPayoutsScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          lifetimeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.cardSurface, marginHorizontal: spacing.lg, marginVertical: spacing.md,
            borderRadius: radius.xl, padding: spacing.md, borderWidth: 1, borderColor: _tc.hairline },
          lifetimeLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1 },
          lifetimeAmount: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary },
          list: { paddingHorizontal: spacing.lg },
          row: { flexDirection: 'row', alignItems: 'center', backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.md, borderWidth: 1, borderColor: _tc.hairline },
          rowIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(109,214,165,0.10)',
            alignItems: 'center', justifyContent: 'center', marginRight: spacing.md, flexShrink: 0 },
          rowLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },
          rowDate: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },
          rowAmount: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.safetyGreen, marginLeft: spacing.md },
          emptyWrap: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md },
          emptyText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted }
        });