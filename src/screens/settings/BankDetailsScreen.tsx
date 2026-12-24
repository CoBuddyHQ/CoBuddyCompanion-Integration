/**
 * BankDetailsScreen
 * View current linked bank account and submit a new one for verification.
 * Accessed from: AccountSettingsScreen → "Bank & Payout Details".
 */
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, StatusBar, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useProfileStore } from '../../store/slices/profileStore';
import { useEarningsStore } from '../../store/slices/earningsStore';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';
import { apiGet } from '../../services/api/client';
import { Endpoints } from '../../services/api/endpoints';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { validateBankAccount, validateIFSC, validateLegalName } from '../../utils/validators';

// ─── Labelled input ───────────────────────────────────────────────────────────

interface InputProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address';
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  maxLength?: number;
  secureTextEntry?: boolean;
}

const LabelledInput: React.FC<InputProps> = ({
  label, value, onChangeText, placeholder,
  keyboardType = 'default', autoCapitalize = 'words',
  maxLength, secureTextEntry
}) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const inputStyles = useThemedStyles(_create_inputStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={inputStyles.wrap}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[inputStyles.inputWrap, focused && inputStyles.focused]}>
        <TextInput
          style={inputStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={_tc.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={_tc.gold} />
      </View>
    </View>);
};

const _create_inputStyles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          wrap: { marginBottom: spacing.md },
          label: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textSecondary, marginBottom: 6 },
          inputWrap: {
            backgroundColor: _tc.inputBg,
            borderRadius: radius.md, borderWidth: 1.5, borderColor: _tc.border,
            paddingHorizontal: spacing.md
          },
          focused: { borderColor: _tc.gold },
          input: {
            fontFamily: fontFamily.interRegular, fontSize: 14,
            color: _tc.textPrimary, paddingVertical: 13
          }
        });

// ─── Screen ───────────────────────────────────────────────────────────────────

export function BankDetailsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const profile = useProfileStore((s) => s.profile);
  const lifetimeEarnings = useEarningsStore((s) => s.lifetimeEarnings);
  const currentBankName = useApplicationStore((s) => s.bankName);
  const currentLast4 = useApplicationStore((s) => s.bankAccountLast4);
  const storeBankVerified = useApplicationStore((s) => s.bankVerified);
  const accountHolder = profile?.displayName ?? 'Account Holder';
  const formattedLifetime = `₹${lifetimeEarnings.toLocaleString('en-IN')}`;

  const [bankData, setBankData] = useState<{
    bankName: string;
    maskedAccount: string;
    holderName: string;
    ifsc: string;
    bankVerified?: boolean;
  } | null>(null);

  React.useEffect(() => {
    let active = true;
    apiGet<any>(Endpoints.SETTINGS.GET_BANK)
      .catch(() => null)
      .then((settingsBank: any) => {
        if (!active || !settingsBank) return;
        const masked = settingsBank?.maskedBankAccount || '';
        const name = settingsBank?.bankName || '';
        const holder = settingsBank?.bankHolderName || profile?.displayName || 'Account Holder';
        const ifsc = settingsBank?.bankIfsc || '';
        const verified = settingsBank?.bankVerified === true;
        if (masked || name) {
          setBankData({
            bankName: name || 'Bank Account',
            maskedAccount: masked || '••••',
            holderName: holder,
            ifsc: ifsc || '—',
            bankVerified: verified,
          });
          useApplicationStore.getState().setBankVerified(verified);
        }
      });
    return () => { active = false; };
  }, [profile]);

  const hasBank = Boolean(bankData?.maskedAccount || currentLast4);
  const isBankVerified = bankData?.bankVerified === true || (bankData === null && storeBankVerified === true);
  const displayBankName = bankData?.bankName || currentBankName || 'No Bank Linked';
  const rawMasked = bankData?.maskedAccount?.trim() || '';
  const formattedMasked = rawMasked
    ? (/^\d{4}$/.test(rawMasked) ? `•••• ${rawMasked}` : rawMasked)
    : '';
  const displayLast4 = formattedMasked
    ? `Savings ${formattedMasked}`
    : (currentLast4 ? `Savings •••• ${currentLast4}` : 'Account Not Added');
  const displayHolder = bankData?.holderName || accountHolder;
  const displayIfsc = bankData?.ifsc || '—';

  // New account form state
  const [holderName, setHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [loading, setLoading] = useState(false);

  const cleanAccount = accountNo.replace(/\s+/g, '');
  const cleanIfscInput = ifscCode.trim().toUpperCase();
  const isFormFilled =
    !validateLegalName(holderName) &&
    bankName.trim().length >= 2 &&
    !validateBankAccount(cleanAccount) &&
    !validateIFSC(cleanIfscInput);

  const handleSave = async () => {
    if (loading) return;
    const nameErr = validateLegalName(holderName);
    if (nameErr) { Alert.alert(t('alerts.error'), nameErr); return; }
    if (bankName.trim().length < 2) { Alert.alert(t('alerts.error'), 'Enter your bank name.'); return; }
    const accErr = validateBankAccount(cleanAccount);
    if (accErr) { Alert.alert(t('alerts.error'), accErr); return; }
    const ifscErr = validateIFSC(cleanIfscInput);
    if (ifscErr) { Alert.alert(t('alerts.error'), ifscErr); return; }
    setLoading(true);
    try {
      const last4Digits = cleanAccount.slice(-4);
      const saved: any = await KycService.saveBank({
        holderName: holderName.trim(),
        bankName: bankName.trim(),
        maskedAccount: last4Digits,
        ifsc: cleanIfscInput,
      });
      const cleanIfsc = cleanIfscInput;
      let isVerified = Boolean(saved?.bankVerified);
      let statusMessage = 'Your payout bank account has been saved and is pending verification.';
      if (!isVerified) {
        try {
          const verifiedRes = await KycService.verifyBank({
            bankId: saved?.bankId || `bank-${last4Digits}`,
            bankAccount: cleanAccount,
            ifsc: cleanIfsc,
            name: holderName.trim(),
          });
          if (verifiedRes?.bankVerified === true && !verifiedRes?.isSandbox) {
            isVerified = true;
            statusMessage = 'Your payout bank account has been verified and is ready for withdrawals.';
          } else if (verifiedRes?.isSandbox && verifiedRes?.sandboxVerified) {
            isVerified = false;
            statusMessage =
              verifiedRes.message ||
              'Validated in Cashfree Sandbox (test only — does not approve live payouts).';
          } else {
            isVerified = false;
            statusMessage =
              verifiedRes?.message ||
              'Bank account details were saved, but verification did not pass.';
          }
        } catch (verifyErr: any) {
          isVerified = false;
          statusMessage =
            verifyErr?.response?.data?.message ||
            verifyErr?.message ||
            'Bank account details were saved and remain pending verification.';
        }
      } else {
        statusMessage = 'Your payout bank account has been verified and is ready for withdrawals.';
      }
      useApplicationStore.getState().setBankAccount(last4Digits, bankName.trim(), cleanIfsc, 'savings');
      useApplicationStore.getState().setBankVerified(isVerified);
      setBankData({
        bankName: bankName.trim(),
        maskedAccount: saved?.maskedAccount || `••••${last4Digits}`,
        holderName: holderName.trim(),
        ifsc: cleanIfsc,
        bankVerified: isVerified,
      });

      Alert.alert(
        isVerified
          ? t('alerts.bank_linked', { defaultValue: 'Bank Account Linked' })
          : 'Bank Account Saved · Pending',
        statusMessage,
        [{ text: t('alerts.ok') || 'OK', onPress: () => navigation.canGoBack() ? navigation.goBack() : undefined }]
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save bank details');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('settings.bank_payout_details')}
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

          {/* ══════════════════════════════════════════
                   CURRENT LINKED ACCOUNT
                ══════════════════════════════════════════ */}
          <Text style={styles.sectionLabel}> {t('settings.current_account')} </Text>
          <View style={styles.currentCard}>
            {/* Glow */}
            <View style={styles.currentGlow} />

            <View style={styles.currentTop}>
              <View style={styles.bankIconWrap}>
                <Icon name="account-balance" size={22} color={_tc.safetyGreen} />
              </View>
              <View style={styles.bankMid}>
                <Text style={styles.bankName}>{displayBankName}</Text>
                <Text style={styles.bankAcct}>{displayLast4}</Text>
                <Text style={styles.bankHolder}>{displayHolder}</Text>
              </View>
              {hasBank && (
                <View
                  style={[
                    styles.verifiedBadge,
                    !isBankVerified && { backgroundColor: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.35)' },
                  ]}
                >
                  <Icon
                    name={isBankVerified ? 'verified' : 'schedule'}
                    size={12}
                    color={isBankVerified ? _tc.safetyGreen : _tc.warningAmber}
                  />
                  <Text style={[styles.verifiedText, !isBankVerified && { color: _tc.warningAmber }]}>
                    {isBankVerified ? ` ${t('settings.verified')} ` : ' Pending Verification '}
                  </Text>
                </View>
              )}
            </View>

            {/* Detail rows */}
            {[
            { label: t("content.settings.BankDetailsScreen.account_type"), value: hasBank ? 'Savings Account' : '—' },
            { label: t("content.settings.BankDetailsScreen.ifsc_code"), value: displayIfsc },
            { label: t("content.settings.BankDetailsScreen.added_on"), value: hasBank ? 'Linked' : 'Not Linked' }].
            map((row) =>
            <View key={row.label} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{row.label}</Text>
                <Text style={styles.detailValue}>{row.value}</Text>
              </View>
            )}

            {hasBank && (
              <Text style={styles.defaultNote}>
                 {t('settings.this_is_your_default_account_for_all_earnings_withdrawals')} </Text>
            )}
          </View>

          {/* ══════════════════════════════════════════
                   PAYOUT STATS
                ══════════════════════════════════════════ */}
          <View style={styles.statsRow}>
            {[
            { icon: 'send', label: t("content.settings.BankDetailsScreen.total_withdrawn"), value: formattedLifetime },
            { icon: 'schedule', label: t("content.settings.BankDetailsScreen.last_payout"), value: lifetimeEarnings > 0 ? 'Recorded' : 'None yet' }].
            map((stat, i) =>
            <View key={stat.label} style={[styles.statCell, i === 0 && styles.statCellRight]}>
                <Icon name={stat.icon as any} size={16} color={_tc.gold} />
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            )}
          </View>

          {/* ══════════════════════════════════════════
                   NEW ACCOUNT FORM
                ══════════════════════════════════════════ */}
          <View style={styles.formCard}>
            <View style={styles.formTitleRow}>
              <Icon name="add-card" size={18} color={_tc.gold} />
              <Text style={styles.formTitle}> {t('settings.link_a_new_bank_account')} </Text>
            </View>
            <Text style={styles.formSubtitle}>
              Your updated payout bank account will be saved as pending until verification is confirmed.
            </Text>

            <LabelledInput
              label={t('settings.account_holder_name')}
              value={holderName}
              onChangeText={setHolderName}
              placeholder={t('settings.full_name_as_on_bank_records')}
              autoCapitalize="words" />
            
            <LabelledInput
              label={t('settings.bank_name')}
              value={bankName}
              onChangeText={setBankName}
              placeholder={t('settings.e_g_hdfc_bank_sbi_icici')}
              autoCapitalize="words" />
            
            <LabelledInput
              label={t('settings.account_number')}
              value={accountNo}
              onChangeText={(t) => setAccountNo(t.replace(/[^A-Za-z0-9]/g, '').slice(0, 40))}
              placeholder={t('settings.enter_your_account_number')}
              keyboardType="default"
              maxLength={40}
              autoCapitalize="characters" />
            
            <LabelledInput
              label={t('settings.ifsc_code')}
              value={ifscCode}
              onChangeText={(t) => setIfscCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
              placeholder={t('settings.e_g_hdfc0001234')}
              autoCapitalize="characters"
              maxLength={11} />
            
          </View>

          {/* ══════════════════════════════════════════
                   SECURITY INFO STRIP
                ══════════════════════════════════════════ */}
          <View style={styles.infoStrip}>
            <Icon name="lock-outline" size={15} color={_tc.gold} style={{ flexShrink: 0, marginTop: 1 }} />
            <Text style={styles.infoStripText}>
              Full account numbers are never stored on CoBuddy. Only the masked last 4 digits and IFSC are kept for payout display.
            </Text>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ══════════════════════════════════════════
               STICKY SAVE BAR
            ══════════════════════════════════════════ */}
      <View style={styles.stickyBar}>
        <TouchableOpacity accessibilityRole="button"
          style={[styles.saveBtn, (!isFormFilled || loading) && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={!isFormFilled || loading}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.verify_and_save_bank_account")}>
          {loading ?
          <ActivityIndicator size="small" color={_tc.rootBg} /> :

          <>
              <Icon name="verified-user" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
              <Text style={styles.saveBtnText}> {t('settings.verify_save_account')} </Text>
            </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default BankDetailsScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          sectionLabel: {
            fontFamily: fontFamily.interSemiBold, fontSize: 11,
            color: _tc.textMuted, textTransform: 'uppercase', letterSpacing: 0.8,
            marginBottom: spacing.sm
          },

          // Current account card
          currentCard: {
            backgroundColor: 'rgba(109,214,165,0.07)',
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.22)',
            marginBottom: spacing.md, overflow: 'hidden', position: 'relative'
          },
          currentGlow: {
            position: 'absolute', top: -40, right: -40,
            width: 120, height: 120, borderRadius: 60,
            backgroundColor: 'rgba(109,214,165,0.08)'
          },
          currentTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.md, gap: spacing.md },
          bankIconWrap: {
            width: 46, height: 46, borderRadius: 23,
            backgroundColor: 'rgba(109,214,165,0.14)',
            borderWidth: 1.5, borderColor: 'rgba(109,214,165,0.28)',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          bankMid: { flex: 1 },
          bankName: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
          bankAcct: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary, marginTop: 3, letterSpacing: 1 },
          bankHolder: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },
          verifiedBadge: {
            flexDirection: 'row', alignItems: 'center', gap: 4,
            backgroundColor: 'rgba(109,214,165,0.14)',
            borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(109,214,165,0.28)',
            paddingHorizontal: 8, paddingVertical: 3
          },
          verifiedText: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.safetyGreen },
          detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          detailLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          detailValue: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textSecondary },
          defaultNote: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted,
            marginTop: spacing.sm, fontStyle: 'italic' },

          // Stats row
          statsRow: { flexDirection: 'row', marginBottom: spacing.md },
          statCell: { flex: 1, backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            padding: spacing.md, alignItems: 'center', gap: 4,
            borderWidth: 1, borderColor: _tc.hairline },
          statCellRight: { marginRight: spacing.sm },
          statValue: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
          statLabel: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },

          // Form card
          formCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          formTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 },
          formTitle: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          formSubtitle: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
            marginBottom: spacing.lg, lineHeight: 18 },

          // Info strip
          infoStrip: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.07)',
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            padding: spacing.md
          },
          infoStripText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
            flex: 1, lineHeight: 18 },
          infoStripBold: { fontFamily: fontFamily.interBold, color: _tc.gold },

          // Sticky bar
          stickyBar: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          saveBtn: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold
          },
          saveBtnDisabled: { opacity: 0.45 },
          saveBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg }
        });