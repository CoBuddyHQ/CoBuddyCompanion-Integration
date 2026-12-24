/**
 * CPN-137 — Earnings Dashboard Screen
 * Root tab screen for the Earnings stack.
 * Shows available balance, lifetime stats, and recent transactions.
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, RefreshControl } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useEarningsStore } from '../../store/slices/earningsStore';
import type { Transaction } from '../../store/types/store.types';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { formatDisplayDate } from '../../utils/datetime';
import { useTranslation } from "react-i18next";

// ─── Transaction Row ──────────────────────────────────────────────────────────

const getIconType = (tx: Transaction) => {
  if (tx.status === 'pending_review') return 'pending';
  if (tx.amount < 0) return 'debit';
  return 'credit';
};

const TX_ICONS: Record<string, string> = {
  credit: 'arrow-downward',
  debit: 'arrow-upward',
  pending: 'access-time'
};
const getTxIconColors = (tc: ThemeColors): Record<string, string> => ({
  credit: tc.safetyGreen,
  debit: tc.softWarning,
  pending: tc.gold
});
const getTxBg = (tc: ThemeColors): Record<string, string> => ({
  credit: tc.safetyGreenSubtle,
  debit: tc.softWarningSubtle,
  pending: tc.goldSubtle
});

const TransactionRow: React.FC<{tx: Transaction;onPress: () => void;}> = ({ tx, onPress }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const iconType = getIconType(tx);
  const iconColor = getTxIconColors(_tc)[iconType];
  const bgColor = getTxBg(_tc)[iconType];
  const isDebit = tx.amount < 0;
  const isPending = tx.status === 'pending_review';
  const amountStr = `${isDebit ? '-' : '+'}₹${Math.abs(tx.amount).toLocaleString('en-IN')}`;

  return (
    <TouchableOpacity accessibilityRole="button" style={styles.txRow} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.txIconWrap, { backgroundColor: bgColor }]}>
        <Icon name={TX_ICONS[iconType] as any} size={18} color={iconColor} />
      </View>
      <View style={styles.txMid}>
        <Text style={styles.txTitle} numberOfLines={1}>{tx.description}</Text>
        <Text style={styles.txDate}>{formatDisplayDate(tx.createdAt)}</Text>
      </View>
      <Text style={[
      styles.txAmount,
      isDebit ? styles.txAmountDebit : null,
      isPending ? styles.txAmountPending : styles.txAmountCredit]
      }>
        {amountStr}
        {isPending ? ' *' : ''}
      </Text>
      <Icon name="chevron-right" size={16} color={_tc.textMuted} style={{ marginLeft: 4 }} />
    </TouchableOpacity>);

};

// ─── Stat Cell ────────────────────────────────────────────────────────────────

const StatCell: React.FC<{label: string;value: string;icon: string;}> = ({ label, value, icon }) =>
{
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
      return (<View style={styles.statCell}>
        <View style={styles.statIconWrap}>
          <Icon name={icon as any} size={16} color={_tc.gold} />
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>);
    };


// ─── Screen ───────────────────────────────────────────────────────────────────

export function EarningsDashboardScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const availableBalance = useEarningsStore((s) => s.availableBalance);
  const pendingClearance = useEarningsStore((s) => s.pendingClearance);
  const safetyHoldAmount = useEarningsStore((s) => s.safetyHoldAmount);
  const lifetimeEarnings = useEarningsStore((s) => s.lifetimeEarnings);
  const totalSessions = useEarningsStore((s) => s.totalSessions);
  const recentTransactions = useEarningsStore((s) => s.recentTransactions);
  const fetchSummary = useEarningsStore((s) => s.fetchSummary);
  const fetchTransactions = useEarningsStore((s) => s.fetchTransactions);

  const [refreshing, setRefreshing] = useState(false);

  const refreshEarnings = useCallback(async () => {
    try {
      await Promise.allSettled([
        fetchSummary(),
        fetchTransactions(1, 10),
      ]);
    } catch {
      // Non-blocking
    }
  }, [fetchSummary, fetchTransactions]);

  useFocusEffect(
    useCallback(() => {
      refreshEarnings();
    }, [refreshEarnings])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshEarnings();
    setRefreshing(false);
  }, [refreshEarnings]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        tabScreen
        title={t('earnings.earnings')}
        subtitle={t('earnings.balance_payouts')}
        rightIcon="account-balance"
        showBack={false}
        onRightPress={() => navigation.navigate(Routes.COMPLETED_PAYOUTS)} />
      

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={_tc.gold} />}>

        {/* ══════════════════════════════════════════
               TOP BALANCE CARD
            ══════════════════════════════════════════ */}
        <View style={styles.balanceCard}>
          {/* Decorative glow ring */}
          <View style={styles.balanceGlowRing} />

          <View style={styles.balanceIconRow}>
            <View style={styles.balanceIconWrap}>
              <Icon name="account-balance-wallet" size={22} color={_tc.gold} />
            </View>
            <Text style={styles.balanceIconLabel}> {t('earnings.cobuddy_wallet')} </Text>
          </View>

          <Text style={styles.balanceMutedLabel}> {t('earnings.available_for_withdrawal')} </Text>
          <Text style={styles.balanceAmount}>{t("content.earnings.EarningsDashboardScreen.text")}
            {availableBalance.toLocaleString('en-IN')}
          </Text>

          <View style={styles.pendingRow}>
            <Icon name="access-time" size={13} color={_tc.textMuted} />
            <Text style={styles.pendingText}>
               {t('earnings.pending_clearance')} {' '}
              <Text style={styles.pendingHighlight}>{t("content.earnings.EarningsDashboardScreen.text")}
                {pendingClearance.toLocaleString('en-IN')}
              </Text>
            </Text>
          </View>

          <TouchableOpacity accessibilityRole="button"
            style={styles.withdrawBtn}
            onPress={() => navigation.navigate(Routes.PAYOUT_REQUEST)}
            activeOpacity={0.85}
            accessibilityLabel={t("accessibility.withdraw_funds")}>
            <Icon name="send" size={16} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={styles.withdrawBtnText}> {t('earnings.withdraw_funds')} </Text>
          </TouchableOpacity>

          {/* Daily breakdown link */}
          <TouchableOpacity accessibilityRole="button" style={styles.breakdownLink}
          onPress={() => navigation.navigate(Routes.DAILY_EARNINGS_BREAKDOWN)}
          activeOpacity={0.7}>
            <Icon name="today" size={14} color={_tc.gold} />
            <Text style={styles.breakdownLinkText}> {t('earnings.view_today_s_breakdown')} </Text>
            <Icon name="chevron-right" size={14} color={_tc.textMuted} />
          </TouchableOpacity>
        </View>

        {/* ══════════════════════════════════════════
               LIFETIME STATS ROW
            ══════════════════════════════════════════ */}
        <View style={styles.statsRow}>
          <StatCell
            icon="show-chart"
            label={t('earnings.lifetime_earnings')}
            value={`₹${lifetimeEarnings.toLocaleString('en-IN')}`} />
          
          <View style={styles.statsDivider} />
          <StatCell
            icon="event-available"
            label={t('earnings.total_sessions')}
            value={String(totalSessions)} />
          
        </View>

        {/* Transparent Gross / Deductions / Net Breakdown */}
        <View style={styles.breakdownCard}>
          <Text style={styles.breakdownCardTitle}>Earnings Breakdown</Text>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Gross balance (available + pending + hold)</Text>
            <Text style={styles.breakdownVal}>
              ₹{(availableBalance + pendingClearance + safetyHoldAmount).toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Pending clearance</Text>
            <Text style={styles.breakdownSubVal}>
              -₹{pendingClearance.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Safety hold / deductions</Text>
            <Text style={styles.breakdownSubVal}>
              {safetyHoldAmount > 0 ? `-₹${safetyHoldAmount.toLocaleString('en-IN')}` : '₹0'}
            </Text>
          </View>
          <View style={styles.breakdownDivider} />
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownNetLabel}>Net withdrawable payout</Text>
            <Text style={styles.breakdownNetVal}>₹{availableBalance.toLocaleString('en-IN')}</Text>
          </View>
          <Text style={styles.breakdownHint}>
            Commission &amp; tax deductions for each session appear in Tax Invoice details.
          </Text>
        </View>

        {/* Completed payouts link */}
        <TouchableOpacity accessibilityRole="button" style={styles.payoutsLink}
        onPress={() => navigation.navigate(Routes.COMPLETED_PAYOUTS)}
        activeOpacity={0.75}>
          <Icon name="account-balance" size={16} color={_tc.textMuted} />
          <Text style={styles.payoutsLinkText}> {t('earnings.view_payout_history')} </Text>
          <Icon name="chevron-right" size={16} color={_tc.textMuted} />
        </TouchableOpacity>

        {/* ══════════════════════════════════════════
               QUICK LINKS
            ══════════════════════════════════════════ */}
        <View style={styles.quickLinks}>
          {[
          { icon: 'pending-actions', label: t("content.earnings.EarningsDashboardScreen.pending"), route: Routes.PENDING_EARNINGS },
          { icon: 'receipt-long', label: t("content.earnings.EarningsDashboardScreen.history"), route: Routes.TRANSACTION_HISTORY },
          { icon: 'description', label: t("content.earnings.EarningsDashboardScreen.tax_invoice"), route: Routes.TAX_INVOICE_DETAILS },
          { icon: 'bar-chart', label: t("content.earnings.EarningsDashboardScreen.weekly"), route: Routes.WEEKLY_MONTHLY_EARNINGS }].
          map((link) =>
          <TouchableOpacity accessibilityRole="button"
            key={link.label}
            style={styles.quickLinkTile}
            onPress={() => navigation.navigate(link.route)}
            activeOpacity={0.75}>
              <View style={styles.quickLinkIconWrap}>
                <Icon name={link.icon as any} size={20} color={_tc.gold} />
              </View>
              <Text style={styles.quickLinkLabel}>{link.label}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ══════════════════════════════════════════
               RECENT TRANSACTIONS
            ══════════════════════════════════════════ */}
        <View style={styles.txSection}>
          <View style={styles.txSectionHeader}>
            <Text style={styles.txSectionTitle}> {t('earnings.recent_transactions')} </Text>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => navigation.navigate(Routes.TRANSACTION_HISTORY)}
              accessibilityLabel={t("accessibility.view_all_transactions")}>
              <Text style={styles.viewAllText}> {t('earnings.view_all')} </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.txList}>
            {recentTransactions.slice(0, 5).map((tx) =>
            <TransactionRow key={tx.transactionId} tx={tx}
            onPress={() => navigation.navigate(Routes.TRANSACTION_DETAIL, { transactionId: tx.transactionId })} />
            )}
          </View>

          {recentTransactions.some((tx) => tx.status === 'pending_review') &&
          <View style={styles.pendingNote}>
              <Text style={styles.pendingNoteText}>
                 {t('earnings.pending_transactions_clear_within_24_hours_after_session_completion')} </Text>
            </View>
          }
        </View>

        {/* ══════════════════════════════════════════
               HELP STRIP
            ══════════════════════════════════════════ */}
        <TouchableOpacity accessibilityRole="button"
          style={styles.helpStrip}
          onPress={() => navigation.navigate(Routes.REFUND_PENALTY_EXPLANATION)}
          activeOpacity={0.75}>
          <Icon name="help-outline" size={16} color={_tc.textMuted} />
          <Text style={styles.helpStripText}>
             {t('earnings.understand_deductions_refunds_penalties')} </Text>
          <Icon name="chevron-right" size={16} color={_tc.textMuted} />
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>);

}

export default EarningsDashboardScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  breakdownCard: {
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: _tc.borderSurface,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: 8,
  },
  breakdownCardTitle: {
    fontFamily: fontFamily.interBold,
    fontSize: 12,
    color: _tc.gold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  breakdownLabel: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary },
  breakdownVal: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
  breakdownSubVal: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted },
  breakdownDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: 2 },
  breakdownNetLabel: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textPrimary },
  breakdownNetVal: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.safetyGreen },
  breakdownHint: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, lineHeight: 15 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

  // ── Balance card ──────────────────────────────────────────────────────────
  balanceCard: {
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(214,168,79,0.20)',
    marginBottom: spacing.md,
    overflow: 'hidden',
    position: 'relative'
  },
  balanceGlowRing: {
    position: 'absolute', top: -60, right: -60,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(214,168,79,0.06)'
  },
  balanceIconRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    marginBottom: spacing.md
  },
  balanceIconWrap: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: _tc.goldSubtle,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
    alignItems: 'center', justifyContent: 'center'
  },
  balanceIconLabel: {
    fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted
  },
  balanceMutedLabel: {
    fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted,
    marginBottom: spacing.xs
  },
  balanceAmount: {
    fontFamily: fontFamily.playfairBold, fontSize: 44, color: _tc.gold,
    marginBottom: spacing.sm, letterSpacing: -1
  },
  pendingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    marginBottom: spacing.lg, flexWrap: 'wrap'
  },
  pendingText: {
    fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
    flexShrink: 1
  },
  pendingHighlight: {
    fontFamily: fontFamily.interSemiBold, color: _tc.gold
  },
  withdrawBtn: {
    height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: _tc.gold
  },
  withdrawBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
  breakdownLink: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: spacing.md, paddingVertical: 6
  },
  breakdownLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold, flex: 1 },

  // Payout history link
  payoutsLink: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: _tc.borderSurface,
    padding: spacing.md, marginBottom: spacing.md
  },
  payoutsLinkText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1 },

  // Stats
  statsRow: {
    flexDirection: 'row',
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.xl,
    borderWidth: 1, borderColor: _tc.borderSurface,
    marginBottom: spacing.md,
    overflow: 'hidden'
  },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: spacing.lg },
  statsDivider: { width: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.md },
  statIconWrap: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: _tc.goldSubtle,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)',
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm
  },
  statValue: {
    fontFamily: fontFamily.interBold, fontSize: 20, color: _tc.textPrimary, marginBottom: 3
  },
  statLabel: {
    fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted
  },

  // Quick links
  quickLinks: {
    flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md
  },
  quickLinkTile: {
    flex: 1, backgroundColor: _tc.cardSurface,
    borderRadius: radius.lg, padding: spacing.sm,
    alignItems: 'center', borderWidth: 1, borderColor: _tc.borderSurface
  },
  quickLinkIconWrap: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: _tc.goldSubtle,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 5
  },
  quickLinkLabel: {
    fontFamily: fontFamily.interMedium, fontSize: 10, color: _tc.textSecondary, textAlign: 'center'
  },

  // Transactions
  txSection: {
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.xl, padding: spacing.lg,
    borderWidth: 1, borderColor: _tc.borderSurface,
    marginBottom: spacing.md
  },
  txSectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: spacing.md
  },
  txSectionTitle: {
    fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary
  },
  viewAllText: {
    fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold
  },
  txList: { gap: spacing.sm },
  txRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: spacing.xs
  },
  txIconWrap: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.md, flexShrink: 0
  },
  txMid: { flex: 1 },
  txTitle: {
    fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary
  },
  txDate: {
    fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginTop: 2
  },
  txAmount: {
    fontFamily: fontFamily.interBold, fontSize: 14, marginLeft: spacing.sm
  },
  txAmountCredit: { color: _tc.safetyGreen },
  txAmountDebit: { color: _tc.softWarning },
  txAmountPending: { color: _tc.gold },
  pendingNote: { marginTop: spacing.sm },
  pendingNoteText: {
    fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, fontStyle: 'italic'
  },

  // Help strip
  helpStrip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: _tc.cardSurface,
    borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: _tc.borderSurface
  },
  helpStripText: {
    fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1
  }
});