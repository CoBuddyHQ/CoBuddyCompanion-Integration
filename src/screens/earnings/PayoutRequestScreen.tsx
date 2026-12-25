/**
 * CPN-123 — Payout Request Screen
 * Companion initiates a withdrawal of their available earnings balance.
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useEarningsStore } from '../../store/slices/earningsStore';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';
import { EarningsService, type PayoutConfigResponse } from '../../services/api/services/earnings.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from '../../config/adminValues';
import { parseWholeRupees } from '../../utils/companionScreenValidation';
import { MasterDataService } from '../../services/api/services/masterData.service';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtINR(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export function PayoutRequestScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const MIN_PAYOUT = admin.commission.minimumPayoutThreshold ?? admin.commission.minimumWithdrawalAmount ?? 100;

  const navigation = useNavigation<any>();

  const availableBalance = useEarningsStore((s) => s.availableBalance);
  const pendingClearance = useEarningsStore((s) => s.pendingClearance);
  const storeBankName = useApplicationStore((s) => s.bankName);
  const storeLast4 = useApplicationStore((s) => s.bankAccountLast4);
  const storeBankVerified = useApplicationStore((s) => s.bankVerified);
  const [kycBank, setKycBank] = useState<{ bankName?: string; last4?: string } | null>(null);
  const [payoutCfg, setPayoutCfg] = useState<PayoutConfigResponse | null>(null);
  const [payoutMethod, setPayoutMethod] = useState<'bank' | 'upi'>('bank');

  useFocusEffect(
    useCallback(() => {
      EarningsService.getPayoutConfig()
        .then((cfg) => setPayoutCfg(cfg))
        .catch(() => {});
      import('../../services/api/client')
        .then(({ apiGet }) =>
          import('../../services/api/endpoints').then(({ Endpoints }) =>
            apiGet<any>(Endpoints.SETTINGS.GET_BANK),
          ),
        )
        .then((b: any) => {
          const rawMasked = b?.maskedBankAccount || b?.steps?.bank?.maskedAccount || '';
          const bankName = b?.bankName || b?.steps?.bank?.bankName || 'Bank Account';
          const ifsc = b?.bankIfsc || b?.steps?.bank?.ifsc || '';
          if (rawMasked) {
            const digits = String(rawMasked).replace(/[^A-Za-z0-9]/g, '').slice(-4);
            setKycBank({ bankName, last4: digits });
            if (digits) {
              useApplicationStore.getState().setBankAccount(digits, bankName, ifsc, 'savings');
              useApplicationStore.getState().setBankVerified(b?.bankVerified === true);
            }
          }
        })
        .catch(() => {});
    }, []),
  );

  const bankName = storeBankName || kycBank?.bankName || '';
  const last4 = storeLast4 || kycBank?.last4 || '';
  const useDemoBalance = Boolean(payoutCfg?.isTestMode && payoutCfg?.dummyBalanceEnabled);
  const effectiveAvailableBalance =
    availableBalance > 0 || !useDemoBalance
      ? availableBalance
      : payoutCfg?.dummyAvailableBalance ?? 0;

  const bankVerified = Boolean(payoutCfg?.bankVerified ?? storeBankVerified);
  const bankSandboxVerified = Boolean(payoutCfg?.bankSandboxVerified);
  const bankStatus =
    payoutCfg?.bankVerificationStatus ??
    (bankVerified ? 'verified' : bankSandboxVerified ? 'sandbox_verified' : 'pending');
  const upiVerified = Boolean(payoutCfg?.upiVerified);
  const isDestinationVerified = payoutMethod === 'upi' ? upiVerified : bankVerified;
  const isDestinationBlocked = !isDestinationVerified && !useDemoBalance;

  const [amountText, setAmountText] = useState('');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);

  // ── Derived values ──────────────────────────────────────────────────────────
  const parsedAmount = parseWholeRupees(amountText);
  const numericAmount = parsedAmount ?? 0;
  const invalidFormat = amountText.length > 0 && parsedAmount === null;
  const exceedsBalance = numericAmount > effectiveAvailableBalance;
  const belowMinimum = parsedAmount !== null && numericAmount < MIN_PAYOUT;
  const isValid =
    parsedAmount !== null &&
    numericAmount >= MIN_PAYOUT &&
    !exceedsBalance &&
    !isDestinationBlocked;

  // ── Quick fill helpers ──────────────────────────────────────────────────────
  const fillPct = useCallback((pct: number) => {
    const val = Math.floor(effectiveAvailableBalance * pct);
    setAmountText(String(val));
  }, [effectiveAvailableBalance]);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleRequest = () => {
    if (isDestinationBlocked) {
      Alert.alert(
        payoutMethod === 'upi' ? 'UPI Verification Required' : 'Bank Verification Required',
        payoutMethod === 'upi'
          ? 'Verify your UPI ID via Cashfree before requesting a withdrawal.'
          : bankSandboxVerified
            ? 'Your bank account is Sandbox Verified only. Live Cashfree verification is required before real payouts.'
            : 'Your bank account is still pending verification. Complete Cashfree bank verification before requesting a withdrawal.',
        [
          { text: t('common.cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
          { text: 'Verify Now', onPress: () => navigation.navigate(Routes.BANK_DETAILS) },
        ],
      );
      return;
    }
    if (!isValid || loading) {return;}
    if (payoutMethod === 'bank' && !last4 && !useDemoBalance) {
      Alert.alert(
        t('earnings.bank_required_title', { defaultValue: 'Bank Account Required' }),
        t('earnings.bank_required_msg', { defaultValue: 'Please link a verified bank account before requesting a withdrawal.' }),
        [
          { text: t('common.cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
          { text: t('earnings.add_bank', { defaultValue: 'Link Bank' }), onPress: () => navigation.navigate(Routes.BANK_DETAILS) },
        ],
      );
      return;
    }
    if (payoutMethod === 'upi' && !payoutCfg?.upiPayoutsEnabled && !useDemoBalance) {
      Alert.alert(
        'UPI Payouts Unavailable',
        'UPI payouts require RAZORPAYX_UPI_PAYOUTS_ENABLED=true after RazorpayX account eligibility confirmation.',
      );
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      navigation.navigate(Routes.PAYOUT_REVIEW, {
        amount: numericAmount,
        method: payoutMethod,
        useDemoBalance: availableBalance <= 0 && useDemoBalance,
      });
    }, 300);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('earnings.withdraw_funds')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {payoutCfg?.isTestMode && (
            <View style={{ backgroundColor: 'rgba(245,158,11,0.16)', borderColor: 'rgba(245,158,11,0.45)', borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="science" size={16} color="#F59E0B" />
              <Text style={{ color: '#F59E0B', fontFamily: fontFamily.interBold, fontSize: 11, flex: 1 }}>
                {payoutCfg.testModeLabel || 'TEST MODE – NO REAL TRANSFER'}
                {useDemoBalance && availableBalance <= 0 ? ' · Using isolated dummy balance' : ''}
              </Text>
            </View>
          )}

          {/* ══════════════════════════════════════════
                  BALANCE CARD
               ══════════════════════════════════════════ */}
          <View style={styles.balanceCard}>
            {/* Glow ring */}
            <View style={styles.balanceGlow} />

            <View style={styles.balanceTop}>
              <View style={styles.balanceIconWrap}>
                <Icon name="account-balance-wallet" size={20} color={_tc.gold} />
              </View>
              <Text style={styles.balanceLabel}> {t('earnings.available_for_withdrawal')} </Text>
            </View>
            <Text style={styles.balanceAmount}>{fmtINR(effectiveAvailableBalance)}</Text>

            <View style={styles.balancePendingRow}>
              <Icon name="access-time" size={12} color={_tc.textMuted} />
              <Text style={styles.balancePendingText}>
                 {t('earnings.pending_clearance')} {' '}
                <Text style={styles.balancePendingValue}>{fmtINR(pendingClearance)}</Text>
              </Text>
            </View>
          </View>

          {/* ══════════════════════════════════════════
                  AMOUNT INPUT
               ══════════════════════════════════════════ */}
          <View style={styles.inputSection}>
            <Text style={styles.inputLabel}> {t('earnings.enter_amount_to_withdraw')} </Text>

            {/* ₹ prefix + TextInput */}
            <View style={[styles.inputWrap, focused && styles.inputWrapFocused,
            (invalidFormat || exceedsBalance) && styles.inputWrapError]}>
              <Text style={styles.rupeeSymbol}>{t("content.earnings.PayoutRequestScreen.text")}</Text>
              <TextInput
                style={styles.amountInput}
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={_tc.textMuted}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                selectionColor={_tc.gold}
                accessibilityLabel={t("accessibility.withdrawal_amount")} />
              
              {amountText.length > 0 &&
              <TouchableOpacity accessibilityRole="button" onPress={() => setAmountText('')} style={{ padding: 4 }}>
                  <Icon name="cancel" size={18} color={_tc.textMuted} />
                </TouchableOpacity>
              }
            </View>

            {/* Validation messages */}
            {invalidFormat && (
              <View style={styles.errorBanner}>
                <Icon name="error-outline" size={14} color={_tc.softWarning} />
                <Text accessibilityLiveRegion="polite" style={styles.errorText}>
                  {t('earnings.whole_rupees_only', {defaultValue: 'Enter up to 7 digits in whole rupees. No decimals or minus sign.'})}
                </Text>
              </View>
            )}
            {exceedsBalance &&
            <View style={styles.errorBanner}>
                <Icon name="error-outline" size={14} color={_tc.softWarning} />
                <Text style={styles.errorText}> {t('earnings.amount_exceeds_your_available_balance')} </Text>
              </View>
            }
            {belowMinimum && !exceedsBalance &&
            <View style={styles.warnBanner}>
                <Icon name="info-outline" size={14} color={_tc.gold} />
                <Text style={styles.warnText}> {t('earnings.minimum_payout_is')} {fmtINR(MIN_PAYOUT)}.</Text>
              </View>
            }

            {/* Quick fill buttons */}
            <View style={styles.quickFillRow}>
              {[{ label: '25%', pct: 0.25 }, { label: '50%', pct: 0.5 }, { label: '75%', pct: 0.75 }, { label: t("content.earnings.PayoutRequestScreen.max"), pct: 1 }].map(({ label, pct }) =>
              <TouchableOpacity accessibilityRole="button"
                key={label}
                style={styles.quickFillBtn}
                onPress={() => fillPct(pct)}
                activeOpacity={0.75}>
                  <Text style={styles.quickFillText}>{label}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* ══════════════════════════════════════════
                  PAYOUT METHOD (BANK / UPI)
               ══════════════════════════════════════════ */}
          <View style={styles.card}>
            <Text style={styles.cardSectionTitle}>PAYOUT METHOD</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              {(['bank', 'upi'] as const).map((m) => {
                const active = payoutMethod === m;
                const upiAllowed = m !== 'upi' || Boolean(payoutCfg?.upiPayoutsEnabled || useDemoBalance);
                return (
                  <TouchableOpacity
                    key={m}
                    accessibilityRole="button"
                    onPress={() => upiAllowed && setPayoutMethod(m)}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: active ? _tc.gold : _tc.hairline,
                      backgroundColor: active ? `${_tc.gold}1A` : 'transparent',
                      opacity: upiAllowed ? 1 : 0.45,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Icon name={m === 'bank' ? 'account-balance' : 'qr-code-2'} size={16} color={active ? _tc.gold : _tc.textMuted} />
                    <Text style={{ color: active ? _tc.gold : _tc.textPrimary, fontFamily: fontFamily.interSemiBold, fontSize: 12 }}>
                      {m === 'bank' ? 'Bank (IMPS/NEFT)' : 'UPI (VPA)'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {payoutMethod === 'upi' && (
              <Text style={{ color: _tc.textMuted, fontSize: 11, marginTop: 8 }}>
                {payoutCfg?.maskedUpi
                  ? `UPI: ${payoutCfg.maskedUpi}${payoutCfg.upiVerified ? ' · Verified' : payoutCfg.upiSandboxVerified ? ' · Sandbox Validated' : ' · Unverified'}`
                  : 'Verify your UPI ID via Cashfree Secure ID in KYC settings before live payouts.'}
              </Text>
            )}
          </View>

          {/* ══════════════════════════════════════════
                  DESTINATION BANK
               ══════════════════════════════════════════ */}
          <View style={styles.card}>
            <Text style={styles.cardSectionTitle}> {t('earnings.destination_account')} </Text>
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.8}
              style={styles.bankRow}
              onPress={() => navigation.navigate(Routes.BANK_DETAILS)}>
              <View style={styles.bankIconWrap}>
                <Icon name="account-balance" size={20} color={_tc.gold} />
              </View>
              <View style={styles.bankMid}>
                <Text style={styles.bankName}>{bankName || 'Bank Account'}</Text>
                <Text style={styles.bankAcct}>{last4 ? `Savings **** ${last4}` : 'No account linked'}</Text>
              </View>
              <View style={styles.bankRightCol}>
                {last4 ? (
                  <View
                    style={[
                      styles.verifiedBadge,
                      !bankVerified && {
                        backgroundColor:
                          bankStatus === 'name_mismatch' || bankStatus === 'failed'
                            ? 'rgba(220, 38, 38, 0.14)'
                            : 'rgba(245, 158, 11, 0.14)',
                        borderColor:
                          bankStatus === 'name_mismatch' || bankStatus === 'failed'
                            ? 'rgba(220, 38, 38, 0.35)'
                            : 'rgba(245, 158, 11, 0.35)',
                      },
                    ]}
                  >
                    <Icon
                      name={
                        bankVerified
                          ? 'verified'
                          : bankStatus === 'name_mismatch' || bankStatus === 'failed'
                            ? 'error-outline'
                            : 'schedule'
                      }
                      size={11}
                      color={
                        bankVerified
                          ? _tc.safetyGreen
                          : bankStatus === 'name_mismatch' || bankStatus === 'failed'
                            ? _tc.errorRed
                            : _tc.warningAmber
                      }
                    />
                    <Text
                      style={[
                        styles.verifiedText,
                        !bankVerified && {
                          color:
                            bankStatus === 'name_mismatch' || bankStatus === 'failed'
                              ? _tc.errorRed
                              : _tc.warningAmber,
                        },
                      ]}
                    >
                      {' '}
                      {bankVerified
                        ? t('earnings.verified') || 'Verified'
                        : bankStatus === 'sandbox_verified'
                          ? 'Sandbox Verified'
                          : bankStatus === 'name_mismatch'
                            ? 'Name Mismatch'
                            : bankStatus === 'failed'
                              ? 'Failed'
                              : t('earnings.pending_verification', 'Pending')}{' '}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.editLinkPill}>
                  <Text style={styles.editLink}> {last4 ? (t('earnings.change') || 'Change') : (t('earnings.add_bank') || 'Link Account')} </Text>
                </View>
              </View>
            </TouchableOpacity>
            {isDestinationBlocked && (
              <View style={styles.warnBanner} accessibilityRole="alert">
                <Icon name="lock" size={14} color={_tc.warningAmber} />
                <Text style={[styles.warnText, { flex: 1 }]}>
                  {payoutMethod === 'upi'
                    ? 'Verify your UPI ID before withdrawing funds.'
                    : bankSandboxVerified
                      ? 'Sandbox verified only — complete LIVE bank verification to unlock real withdrawals.'
                      : 'Withdrawals are locked until this bank account is verified via Cashfree.'}
                </Text>
              </View>
            )}
          </View>

          {/* ══════════════════════════════════════════
                  FEES & ETA
               ══════════════════════════════════════════ */}
          <View style={styles.card}>
            <Text style={styles.cardSectionTitle}> {t('earnings.transfer_details')} </Text>
            {[
            { icon: 'receipt', label: t("content.earnings.PayoutRequestScreen.transfer_fee"), value: '₹0 (Free)' },
            { icon: 'schedule', label: t("content.earnings.PayoutRequestScreen.estimated_arrival"), value: '24–48 hours' },
            { icon: 'currency-rupee', label: t("content.earnings.PayoutRequestScreen.amount_you_receive"),
              value: numericAmount > 0 ? fmtINR(numericAmount) : '—', highlight: true }].
            map((row, i, arr) =>
            <View key={row.label} style={[
            styles.feeRow, i < arr.length - 1 && styles.feeRowDivider]
            }>
                <View style={styles.feeLeft}>
                  <Icon name={row.icon as any} size={14} color={_tc.textMuted} />
                  <Text style={styles.feeLabel}>{row.label}</Text>
                </View>
                <Text style={[styles.feeValue, row.highlight && styles.feeValueHighlight]}>
                  {row.value}
                </Text>
              </View>
            )}
          </View>

          {/* Info strip */}
          <View style={styles.infoStrip}>
            <Icon name="lock-outline" size={14} color={_tc.textMuted} />
            <Text style={styles.infoStripText}>
               {t('earnings.payouts_are_secured_by_256_bit_bank_grade_encryption')} </Text>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ══════════════════════════════════════════
              STICKY BOTTOM BAR
           ══════════════════════════════════════════ */}
      <View style={styles.stickyBar}>
        {numericAmount > 0 && isValid &&
        <Text style={styles.stickyHint}>
             {t('earnings.you_will_receive')} {' '}
            <Text style={{ color: _tc.gold, fontFamily: fontFamily.interBold }}>
              {fmtINR(numericAmount)}
            </Text>{' '}
             {t('earnings.in_your_bank_account')} </Text>
        }
        <TouchableOpacity accessibilityRole="button"
          style={[styles.requestBtn, (!isValid || loading) && styles.requestBtnDisabled]}
          onPress={handleRequest}
          disabled={!isValid || loading}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.request_payout")}>
          {loading ?
          <ActivityIndicator size="small" color={_tc.onGold} /> :

          <>
              <Icon name="send" size={18} color={_tc.onGold} style={{ marginRight: 9 }} />
              <Text style={styles.requestBtnText}>
                {numericAmount > 0 ? `Request ${fmtINR(numericAmount)}` : t("content.earnings.PayoutRequestScreen.request_payout")}
              </Text>
            </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default PayoutRequestScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          // Balance card
          balanceCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xxl, padding: spacing.xl,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            marginBottom: spacing.md, overflow: 'hidden', position: 'relative'
          },
          balanceGlow: {
            position: 'absolute', top: -50, right: -50,
            width: 160, height: 160, borderRadius: 80,
            backgroundColor: 'rgba(214,168,79,0.06)'
          },
          balanceTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
          balanceIconWrap: {
            width: 34, height: 34, borderRadius: 17,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
            alignItems: 'center', justifyContent: 'center'
          },
          balanceLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          balanceAmount: {
            fontFamily: fontFamily.playfairBold, fontSize: 48, color: _tc.gold,
            letterSpacing: -1, marginBottom: spacing.xs
          },
          balancePendingRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
          balancePendingText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          balancePendingValue: { fontFamily: fontFamily.interSemiBold, color: _tc.textSecondary },

          // Amount input
          inputSection: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          inputLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary, marginBottom: spacing.md },
          inputWrap: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.secondaryBg,
            borderRadius: radius.md, borderWidth: 2, borderColor: _tc.border,
            paddingHorizontal: spacing.md, marginBottom: spacing.sm
          },
          inputWrapFocused: { borderColor: _tc.gold },
          inputWrapError: { borderColor: _tc.softWarning },
          rupeeSymbol: {
            fontFamily: fontFamily.interBold, fontSize: 28, color: _tc.textMuted, marginRight: 4
          },
          amountInput: {
            flex: 1, fontFamily: fontFamily.playfairBold, fontSize: 34, lineHeight: 44,
            minHeight: 60, includeFontPadding: false, textAlignVertical: 'center',
            color: _tc.textPrimary, paddingVertical: 10
          },

          // Validation banners
          errorBanner: {
            flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: 'rgba(217,108,108,0.10)',
            borderRadius: radius.sm, borderWidth: 1, borderColor: 'rgba(217,108,108,0.25)',
            padding: spacing.sm, marginBottom: spacing.sm
          },
          errorText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.softWarning },
          warnBanner: {
            flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderRadius: radius.sm, borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            padding: spacing.sm, marginBottom: spacing.sm
          },
          warnText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold },

          // Quick fill
          quickFillRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
          quickFillBtn: {
            flex: 1, alignItems: 'center', paddingVertical: 8,
            backgroundColor: _tc.elevatedSurface,
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)'
          },
          quickFillText: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.gold },

          // Card
          card: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          cardSectionTitle: {
            fontFamily: fontFamily.interSemiBold, fontSize: 12,
            color: _tc.textMuted, textTransform: 'uppercase', letterSpacing: 0.8,
            marginBottom: spacing.md
          },

          // Bank row
          bankRow: { flexDirection: 'row', alignItems: 'center' },
          bankIconWrap: {
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)',
            alignItems: 'center', justifyContent: 'center',
            marginRight: spacing.md, flexShrink: 0
          },
          bankMid: { flex: 1, paddingRight: spacing.sm },
          bankName: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
          bankAcct: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },
          bankRightCol: { alignItems: 'flex-end', flexShrink: 0 },
          verifiedBadge: {
            flexDirection: 'row', alignItems: 'center', gap: 3,
            backgroundColor: 'rgba(109,214,165,0.12)',
            borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)',
            paddingHorizontal: 7, paddingVertical: 2
          },
          verifiedText: { fontFamily: fontFamily.interSemiBold, fontSize: 10, color: _tc.safetyGreen },
          editLinkPill: {
            marginTop: 4,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: radius.full,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.28)',
          },
          editLink: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold },

          // Fee rows
          feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
          feeRowDivider: { borderBottomWidth: 1, borderBottomColor: _tc.hairline },
          feeLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
          feeLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary },
          feeValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary },
          feeValueHighlight: { fontFamily: fontFamily.interBold, color: _tc.gold, fontSize: 14 },

          // Info strip
          infoStrip: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            gap: 6, marginBottom: spacing.sm
          },
          infoStripText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },

          // Sticky bar
          stickyBar: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          stickyHint: {
            fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
            textAlign: 'center', marginBottom: spacing.sm
          },
          requestBtn: {
            height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold
          },
          requestBtnDisabled: { opacity: 0.45 },
          requestBtnText: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.onGold }
        });