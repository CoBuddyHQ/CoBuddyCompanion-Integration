import i18next from "i18next"; /**
* CPN-122 — Transaction History Screen  (mapped to TRANSACTION_HISTORY route)
* Full filterable list of the companion's earnings and withdrawals.
*/
import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, StatusBar, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useEarningsStore } from '../../store/slices/earningsStore';
import type { Transaction } from '../../store/types/store.types';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

// ─── Filter config ────────────────────────────────────────────────────────────

type FilterKey = 'all' | 'credit' | 'debit' | 'pending';

const FILTERS: {key: FilterKey;label: string;}[] = [{ key: "all", label: "content.earnings.PayoutHistoryScreen.filters.0.label" }, { key: "credit", label: "content.earnings.PayoutHistoryScreen.filters.1.label" }, { key: "debit", label: "content.earnings.PayoutHistoryScreen.filters.2.label" }, { key: "pending", label: "content.earnings.PayoutHistoryScreen.filters.3.label" }] as any[];






// ─── Transaction icon/color maps (matches EarningsDashboardScreen) ────────────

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
const TX_ICON_COLORS: Record<string, string> = {
  credit: '#059669',
  debit: '#DC2626',
  pending: '#B08520'
};
const TX_BG: Record<string, string> = {
  credit: 'rgba(109,214,165,0.10)',
  debit: 'rgba(217,108,108,0.10)',
  pending: 'rgba(214,168,79,0.10)'
};

function fmtAmount(tx: Transaction): string {
  const sign = tx.amount < 0 ? '-' : '+';
  return `${sign}₹${Math.abs(tx.amount).toLocaleString('en-IN')}`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const TransactionRow: React.FC<{tx: Transaction;last: boolean;}> = ({ tx, last }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const iconType = getIconType(tx);
  return (
    <View style={[styles.txRow, last && styles.txRowLast]}>
    <View style={[styles.txIconWrap, { backgroundColor: TX_BG[iconType] }]}>
      <Icon name={TX_ICONS[iconType] as any} size={18} color={TX_ICON_COLORS[iconType]} />
    </View>
    <View style={styles.txMid}>
      <Text style={styles.txTitle} numberOfLines={1}>{tx.description}</Text>
      <Text style={styles.txDate}>{new Date(tx.createdAt).toLocaleDateString()}</Text>
    </View>
    <View style={styles.txRight}>
      <Text style={[
        styles.txAmount,
        iconType === 'credit' && styles.txAmountCredit,
        iconType === 'debit' && styles.txAmountDebit,
        iconType === 'pending' && styles.txAmountPending]
        }>
        {fmtAmount(tx)}
      </Text>
      {iconType === 'pending' &&
        <Text style={styles.txPendingTag}> {t('earnings.pending')} </Text>
        }
    </View>
  </View>);

};

const EmptyState: React.FC<{filter: FilterKey;}> = ({ filter }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const labels: Record<FilterKey, string> = {
    all: 'No transactions yet.',
    credit: 'No earnings recorded yet.',
    debit: 'No withdrawals made yet.',
    pending: 'No pending transactions.'
  };
  return (
    <View style={styles.emptyWrap}>
      <Icon name="receipt-long" size={44} color={_tc.textMuted} />
      <Text style={styles.emptyTitle}>{labels[filter]}</Text>
      <Text style={styles.emptySubtitle}>
         {t('earnings.transactions_will_appear_here_after_your_sessions_are_completed')} </Text>
    </View>);

};

// ─── Header (ListHeaderComponent) ────────────────────────────────────────────

const ListHeader: React.FC<{
  activeFilter: FilterKey;
  onFilter: (k: FilterKey) => void;
  totalCount: number;
}> = ({ activeFilter, onFilter, totalCount }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  return (
    <View>
    {/* Filter pill row */}
    <View style={styles.filterRow}>
      {FILTERS.map((f) => {
          const active = f.key === activeFilter;
          return (
            <TouchableOpacity accessibilityRole="button"
              key={f.key}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => onFilter(f.key)}
              activeOpacity={0.75}>
            <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
              {t(f.label)}
            </Text>
          </TouchableOpacity>);

        })}
    </View>

    {/* Count strip */}
    {totalCount > 0 &&
      <Text style={styles.countStrip}>{totalCount}  {t('earnings.transaction')} {totalCount !== 1 ? 's' : ''}</Text>
      }
  </View>);

};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function PayoutHistoryScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();


  const navigation = useNavigation<any>();
  const recentTransactions = useEarningsStore((s) => s.recentTransactions);
  const fetchTransactions = useEarningsStore((s) => s.fetchTransactions);
  const fetchSummary = useEarningsStore((s) => s.fetchSummary);

  // Load data on mount — screen may open before HomeDashboard has fetched
  useEffect(() => {
    fetchTransactions();
    fetchSummary();
  }, [fetchTransactions, fetchSummary]);

  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  const filtered = useMemo(() => {
    if (activeFilter === 'all') {return recentTransactions;}
    return recentTransactions.filter((tx) => {
      if (activeFilter === 'credit') return tx.amount > 0 && tx.status !== 'pending_review';
      if (activeFilter === 'debit') return tx.amount < 0;
      if (activeFilter === 'pending') return tx.status === 'pending_review';
      return true;
    });
  }, [recentTransactions, activeFilter]);

  // Earnings/debit summaries for the header badge
  const totalEarned = useMemo(
    () => recentTransactions.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0),
    [recentTransactions]
  );
  const totalWithdrawn = useMemo(
    () => Math.abs(recentTransactions.filter((t) => t.amount < 0).reduce((a, t) => a + t.amount, 0)),
    [recentTransactions]
  );

  const handleDownload = () => {

    Alert.alert(t("alerts.download_statement"), t("alerts.your_earnings_statement_will_be_sent_to"),


    [{ text: t("alerts.ok") }]
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('earnings.transaction_history')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      

      {/* Summary pills row */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryPill}>
          <Icon name="arrow-downward" size={13} color={_tc.safetyGreen} />
          <Text style={styles.summaryPillLabel}> {t('earnings.earned')} </Text>
          <Text style={[styles.summaryPillValue, { color: _tc.safetyGreen }]}>{t("content.earnings.PayoutHistoryScreen.text")}
            {totalEarned.toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={[styles.summaryPill, { borderColor: 'rgba(217,108,108,0.22)' }]}>
          <Icon name="arrow-upward" size={13} color={_tc.softWarning} />
          <Text style={styles.summaryPillLabel}> {t('earnings.withdrawn')} </Text>
          <Text style={[styles.summaryPillValue, { color: _tc.softWarning }]}>{t("content.earnings.PayoutHistoryScreen.text")}
            {totalWithdrawn.toLocaleString('en-IN')}
          </Text>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.transactionId}
        renderItem={({ item, index }) =>
        <TransactionRow tx={item} last={index === filtered.length - 1} />
        }
        ListHeaderComponent={
        <ListHeader
          activeFilter={activeFilter}
          onFilter={setActiveFilter}
          totalCount={filtered.length} />

        }
        ListEmptyComponent={<EmptyState filter={activeFilter} />}
        ListFooterComponent={
        filtered.length > 0 ?
        <View>
              {recentTransactions.some((t) => t.status === 'pending_review') &&
          activeFilter !== 'debit' && activeFilter !== 'credit' &&
          <View style={styles.pendingNote}>
                  <Icon name="info-outline" size={12} color={_tc.textMuted} />
                  <Text style={styles.pendingNoteText}>
                     {t('earnings.pending_earnings_clear_within_48h_of_session_completion', 'Pending earnings clear after the 48h review hold.')} </Text>
                </View>
          }
              <View style={{ height: 120 }} />
            </View> :

        <View style={{ height: 80 }} />

        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[0]} />
      

      {/* Floating download button */}
      <View style={styles.fab}>
        <TouchableOpacity accessibilityRole="button"
          style={styles.fabBtn}
          onPress={handleDownload}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.download_statement")}>
          <Icon name="file-download" size={18} color={_tc.gold} style={{ marginRight: 8 }} />
          <Text style={styles.fabBtnText}> {t('earnings.download_statement')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default PayoutHistoryScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          listContent: { paddingHorizontal: spacing.lg },

          // Summary row
          summaryRow: {
            flexDirection: 'row', gap: spacing.sm,
            paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline
          },
          summaryPill: {
            flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5,
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(109,214,165,0.18)',
            paddingHorizontal: spacing.md, paddingVertical: 8
          },
          summaryPillLabel: {
            fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, flex: 1
          },
          summaryPillValue: { fontFamily: fontFamily.interBold, fontSize: 13 },

          // Filter row — sticky
          filterRow: {
            flexDirection: 'row', gap: spacing.sm,
            backgroundColor: _tc.rootBg,
            paddingVertical: spacing.sm
          },
          filterPill: {
            flex: 1, alignItems: 'center', paddingVertical: 8,
            borderRadius: radius.full, borderWidth: 1.5, borderColor: _tc.border,
            backgroundColor: _tc.cardSurface
          },
          filterPillActive: {
            backgroundColor: _tc.goldSubtle,
            borderColor: 'rgba(214,168,79,0.45)'
          },
          filterPillText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted },
          filterPillTextActive: { color: _tc.gold },

          // Count strip
          countStrip: {
            fontFamily: fontFamily.interRegular, fontSize: 11,
            color: _tc.textMuted, marginBottom: spacing.xs
          },

          // Transaction rows — inside a card wrapper look
          txRow: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.cardSurface,
            paddingHorizontal: spacing.md, paddingVertical: 13,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline,
            borderLeftWidth: 1, borderRightWidth: 1, borderColor: _tc.hairline
          },
          txRowLast: {
            borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl,
            borderBottomWidth: 1
          },
          txIconWrap: {
            width: 40, height: 40, borderRadius: 20,
            alignItems: 'center', justifyContent: 'center',
            marginRight: spacing.md, flexShrink: 0
          },
          txMid: { flex: 1 },
          txTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          txDate: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginTop: 2 },
          txRight: { alignItems: 'flex-end', marginLeft: spacing.sm },
          txAmount: { fontFamily: fontFamily.interBold, fontSize: 14 },
          txAmountCredit: { color: _tc.safetyGreen },
          txAmountDebit: { color: _tc.softWarning },
          txAmountPending: { color: _tc.gold },
          txPendingTag: {
            fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.gold, marginTop: 2
          },

          // Empty state
          emptyWrap: {
            alignItems: 'center', paddingVertical: spacing.xl * 2
          },
          emptyTitle: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textSecondary, marginTop: 14, marginBottom: 8 },
          emptySubtitle: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, textAlign: 'center', maxWidth: 260, lineHeight: 20 },

          // Pending note
          pendingNote: {
            flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingTop: spacing.md
          },
          pendingNoteText: {
            fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, fontStyle: 'italic', flex: 1
          },

          // FAB
          fab: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          fabBtn: {
            height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.35)',
            backgroundColor: 'rgba(214,168,79,0.07)'
          },
          fabBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold }
        });