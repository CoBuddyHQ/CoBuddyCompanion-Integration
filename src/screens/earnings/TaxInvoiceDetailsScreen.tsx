/**
 * TaxInvoiceDetailsScreen (CPN-111)
 */
import React from 'react';
import { View, Text, StyleSheet, StatusBar, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { EarningsService } from '../../services/api/services/earnings.service';
import { useEarningsRecord } from '../../hooks/useEarningsRecord';

type Invoice = {
  invoiceId: string; sessionId: string; date?: string; companionCode?: string;
  baseAmount: number; platformFee: number; gst: number; netPayout: number;
  documentType?: 'tax_invoice' | 'statement';
  taxInvoiceAvailable?: boolean;
  disclaimer?: string | null;
  billedTo?: string | null;
  gstin?: string | null;
};
async function fetchInvoice(key: string) {
  let id = key;
  if (key === 'latest') {
    const list = await EarningsService.getInvoices() as { invoices: {invoiceId: string}[] };
    id = list?.invoices?.[0]?.invoiceId;
  }
  if (!id || !/^INV-[a-z0-9]+$/i.test(id)) return;
  const record = await EarningsService.getInvoiceDetail(id) as Invoice;
  if (record?.invoiceId !== id || ![record.baseAmount, record.platformFee, record.gst, record.netPayout].every(Number.isFinite)) return;
  return record;
}

export function TaxInvoiceDetailsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, loading } = useEarningsRecord(route.params?.invoiceId || 'latest', fetchInvoice);
  const invoice = !route.params?.sessionId || route.params.sessionId === data?.sessionId ? data : undefined;
  const isTaxInvoice = invoice?.documentType === 'tax_invoice' && Boolean(invoice?.billedTo && invoice?.gstin);
  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN');
  const items = invoice ? [
    { label: 'Session earning', value: fmt(invoice.baseAmount) },
    ...(invoice.platformFee > 0 ? [{ label: 'Platform fee deduction', value: '−' + fmt(invoice.platformFee) }] : []),
    ...(invoice.gst > 0 ? [{ label: 'GST on fee', value: '−' + fmt(invoice.gst) }] : []),
  ] : [];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={isTaxInvoice ? t('earnings.tax_invoice') : 'Earnings Statement'}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
      />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {invoice ? (
          <View style={s.invoiceDoc}>
            <Text style={s.invoiceNum}>{invoice.invoiceId}</Text>
            {invoice.date && <Text style={s.invoiceDate}>{new Date(invoice.date).toLocaleDateString('en-IN')}</Text>}
            {invoice.companionCode && <Text style={s.partyName}>{invoice.companionCode}</Text>}
            {isTaxInvoice && invoice.billedTo && invoice.gstin ? (
              <Text style={s.partyDetail}>{invoice.billedTo} · GSTIN: {invoice.gstin}</Text>
            ) : null}
            <View style={s.invoiceDivider} />
            {items.map(item => (
              <View key={item.label} style={s.lineItem}>
                <Text style={s.lineItemLabel}>{item.label}</Text>
                <Text style={s.lineItemValue}>{item.value}</Text>
              </View>
            ))}
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Net payout</Text>
              <Text style={s.totalValue}>{fmt(invoice.netPayout)}</Text>
            </View>
            <Text style={s.invoiceFooterText}>
              {invoice.disclaimer || 'Session summary only. This does not confirm a bank transfer.'}
            </Text>
          </View>
        ) : <Text style={{ color: _tc.textSecondary }}>{loading ? 'Loading statement…' : 'No statement available.'}</Text>}
      </ScrollView>
    </SafeAreaView>);

}
export default TaxInvoiceDetailsScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          invoiceDoc: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.borderSubtle, marginBottom: spacing.md },
          invoiceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.md },
          invoiceNum: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
          invoiceDate: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, marginTop: 2 },
          invoiceBadge: { flexDirection: 'row', alignItems: 'center', gap: 4,
            backgroundColor: 'rgba(109,214,165,0.15)', borderRadius: radius.full,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.40)', paddingHorizontal: 8, paddingVertical: 3 },
          invoiceBadgeText: { fontFamily: fontFamily.interBold, fontSize: 11, color: '#059669' },
          invoiceDivider: { height: 1, backgroundColor: _tc.borderSubtle, marginVertical: spacing.md },
          partiesRow: { flexDirection: 'row', gap: spacing.lg },
          partyCol: { flex: 1 },
          partyLabel: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
          partyName: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.textPrimary, marginBottom: 2 },
          partyDetail: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textSecondary },
          lineItemsTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.textSecondary,
            textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: spacing.sm },
          lineItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
          lineItemLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary },
          lineItemValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          lineItemNeg: { color: '#DC2626' },
          totalRow: { flexDirection: 'row', justifyContent: 'space-between',
            borderTopWidth: 2, borderTopColor: _tc.textPrimary, paddingTop: spacing.sm, marginTop: spacing.sm },
          totalLabel: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
          totalValue: { fontFamily: fontFamily.playfairBold, fontSize: 18, color: _tc.textPrimary },
          invoiceFooter: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.lg },
          invoiceFooterText: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textMuted },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });