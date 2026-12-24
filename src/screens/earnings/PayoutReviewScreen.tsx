/**
 * PayoutReviewScreen (CPN-106)
 */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useEarningsStore } from '../../store/slices/earningsStore';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { useTranslation } from "react-i18next";
import { EarningsService } from '../../services/api/services/earnings.service';

function fmtINR(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

export function PayoutReviewScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const amount: number = route.params?.amount ?? 0;
  const method: 'bank' | 'upi' = route.params?.method === 'upi' ? 'upi' : 'bank';
  const useDemoBalance: boolean = Boolean(route.params?.useDemoBalance);
  const [loading, setLoading] = useState(false);

  const submitting = React.useRef(false);
  const fetchSummary = useEarningsStore(s => s.fetchSummary);

  const [fetchedBank, setFetchedBank] = useState<{ bankName?: string; last4?: string } | null>(null);
  const storeBankName = useApplicationStore((s) => s.bankName);
  const storeLast4 = useApplicationStore((s) => s.bankAccountLast4);

  React.useEffect(() => {
    if (storeLast4) return;
    import('../../services/api/client')
      .then(({ apiGet }) =>
        import('../../services/api/endpoints').then(({ Endpoints }) =>
          apiGet<any>(Endpoints.SETTINGS.GET_BANK),
        ),
      )
      .then((b: any) => {
        const rawMasked = b?.maskedBankAccount || '';
        if (rawMasked) {
          const digits = String(rawMasked).replace(/\D/g, '').slice(-4);
          const bankName = b?.bankName || 'Bank Account';
          setFetchedBank({ bankName, last4: digits });
          if (digits) {
            useApplicationStore.getState().setBankAccount(digits, bankName, b?.bankIfsc || '', 'savings');
            useApplicationStore.getState().setBankVerified(b?.bankVerified === true);
          }
        }
      })
      .catch(() => {});
  }, [storeLast4]);

  const bankName = storeBankName || fetchedBank?.bankName || '';
  const last4 = storeLast4 || fetchedBank?.last4 || '';

  const handleConfirm = async () => {
    if (submitting.current || !Number.isFinite(amount) || amount <= 0) return;
    submitting.current = true;
    setLoading(true);
    try {
      const response = await EarningsService.requestPayout({ amount, method, useDemoBalance });
      if (!response?.payoutId || !['requested', 'processing', 'completed', 'failed'].includes(response.status)) {
        throw new Error('Payout status unavailable. Check your history before trying again.');
      }
      void fetchSummary();
      const destination = response.status === 'completed' ? Routes.PAYOUT_SUCCESS
        : response.status === 'failed' ? Routes.PAYOUT_FAILED : Routes.PAYOUT_PENDING;
      navigation.replace(destination, { payoutId: response.payoutId });
    } catch (e: any) {
      submitting.current = false;
      Alert.alert(
        t('alerts.error', { defaultValue: 'Payout Failed' }),
        e?.message || 'Unable to submit payout request right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const details = [
    { icon: method === 'upi' ? 'qr-code-2' : 'account-balance', label: method === 'upi' ? 'Method' : t('content.earnings.PayoutReviewScreen.details.0.label'), value: method === 'upi' ? 'RazorpayX UPI Payout' : (bankName || 'No Bank Linked') },
    { icon: 'credit-card', label: t('content.earnings.PayoutReviewScreen.details.1.label'), value: method === 'upi' ? (useDemoBalance ? 'TEST MODE · UPI' : 'Verified UPI on file') : (last4 ? `**** **** **** ${last4}` : (useDemoBalance ? 'TEST MODE · BANK' : 'Not linked')) },
    { icon: 'schedule', label: t('content.earnings.PayoutReviewScreen.details.2.label'), value: useDemoBalance ? 'TEST MODE – NO REAL TRANSFER' : 'Approval + webhook confirmation' },
  ] as any[];





  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('earnings.review_payout')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Amount card */}
        <View style={s.amountCard}>
          <Text style={s.amountLabel}> {t('earnings.amount_to_withdraw')} </Text>
          <Text style={s.amountValue}>{fmtINR(amount)}</Text>
          <Text style={s.amountSub}> {t('earnings.from_your_cobuddy_wallet')} </Text>
        </View>

        {/* Transfer details */}
        <Text style={s.sectionLabel}> {t('earnings.transfer_details')} </Text>
        <View style={s.detailsCard}>
          {details.map((row, i) =>
          <View key={row.icon}>
              <View style={s.detailRow}>
                <View style={s.detailIcon}>
                  <Icon name={row.icon as any} size={18} color={_tc.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.detailLabel}>{row.label}</Text>
                  <Text style={s.detailValue}>{row.value}</Text>
                </View>
              </View>
              {i < details.length - 1 && <View style={s.divider} />}
            </View>
          )}
        </View>

        {/* Fee note */}
        <View style={s.feeNote}>
          <Icon name="info-outline" size={14} color={_tc.textMuted} />
          <Text style={s.feeNoteText}> {'Confirm the linked bank account before submitting.'} </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={[s.btn, loading && s.btnDisabled]}
        accessibilityLabel="Confirm payout" onPress={handleConfirm} disabled={loading || !Number.isFinite(amount) || amount <= 0} activeOpacity={0.85}>
          <Icon name="send" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.btnText}>{loading ? t("content.earnings.PayoutReviewScreen.processing") : `Confirm ${fmtINR(amount)}`}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default PayoutReviewScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          amountCard: { backgroundColor: _tc.gold, borderRadius: radius.xxl, padding: spacing.lg,
            alignItems: 'center', marginBottom: spacing.md },
          amountLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: 'rgba(10,18,32,0.65)', marginBottom: spacing.sm },
          amountValue: { fontFamily: fontFamily.playfairBold, fontSize: 44, color: _tc.onGold, lineHeight: 52 },
          amountSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: 'rgba(10,18,32,0.55)', marginTop: 4 },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          detailsCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md },
          detailRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
          detailIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(214,168,79,0.10)',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          detailLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginBottom: 2 },
          detailValue: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },
          divider: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          feeNote: { flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: 'rgba(109,214,165,0.06)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.15)', padding: spacing.md },
          feeNoteText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, flex: 1 },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnDisabled: { opacity: 0.55 },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });