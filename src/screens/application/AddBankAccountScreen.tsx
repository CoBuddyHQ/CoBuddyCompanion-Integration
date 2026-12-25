import { useTranslation } from 'react-i18next';
/**
* CPN-042 � Add Bank Account Screen
* Phase 4B Visual Consistency Polish
*
* Visual system: matches CPN-021 to CPN-041 approved pattern
*   - SafeAreaView + ScreenTopBar + ApplicationPhaseProgress
*   - Hero: 88×88, cardSurface bg, gold glow, 44px account-balance icon
*   - Account details card: FormInput fields + type chips
*   - Pre-verification checks card: icon-row list (check-circle / schedule)
*   - Account-match indicator: check-circle text (no ✅ emoji)
*   - Confirmation checkbox: Icon check
*   - Security note card: lock icon row
*   - Footer: ctaWrap outside KAV with primary + ghost ActionButton
*   - No emoji anywhere
*
* PRIVACY (SENSITIVE � FINANCIAL � unchanged):
*   - Full bank account number NEVER stored in Zustand.
*   - Only last 4 digits stored after submission.
*   - Confirm account field: local state, discarded after validation.
*   - No console.log. No AsyncStorage.
*/

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import FormInput from '../../components/form/FormInput';
import ActionButton from '../../components/actions/ActionButton';
import { QaFixtureButton } from '../../components/qa/QaFixtureButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';
import type { BankAccountType } from '../../store/slices/applicationStore';

import { validateBankAccount, validateIFSC } from '../../utils/validators';
import { setTransientBankVerification } from '../../utils/transientBankVerification';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.ADD_BANK_ACCOUNT>;

const IFSC_PREFIX_MAP: Record<string, string> = {
  HDFC: 'HDFC Bank', SBIN: 'State Bank of India', ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank', KKBK: 'Kotak Mahindra Bank', PUNB: 'Punjab National Bank',
  BARB: 'Bank of Baroda', CNRB: 'Canara Bank', UBIN: 'Union Bank of India',
  INDB: 'IndusInd Bank', IDFB: 'IDFC FIRST Bank', YESB: 'Yes Bank'
};

function detectBankFromIFSC(ifsc: string): string {
  return IFSC_PREFIX_MAP[ifsc.slice(0, 4).toUpperCase()] ?? '';
}

export function AddBankAccountScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const {
    setBankAccount, setCurrentStage, setApplicationResumeTarget, setDraftSaved,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();

  const [holderName, setHolderName] = useState('');
  const [accountNum, setAccountNum] = useState(''); // SENSITIVE - local only
  const [confirmNum, setConfirmNum] = useState(''); // SENSITIVE - local only
  const [ifsc, setIFSC] = useState('');
  const [detectedBank, setDetectedBank] = useState('');
  const [accountType, setAccountType] = useState<BankAccountType>('savings');
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleIFSCChange = useCallback((text: string) => {
    const upper = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
    setIFSC(upper);
    if (upper.length >= 4) {setDetectedBank(detectBankFromIFSC(upper));} else
    {setDetectedBank('');}
    if (errors.ifsc) {setErrors((prev) => ({ ...prev, ifsc: '' }));}
  }, [errors.ifsc]);

  const canSubmit =
  holderName.trim().length >= 2 &&
  accountNum.length >= 6 &&
  accountNum === confirmNum &&
  ifsc.length === 11 &&
  confirmed;

  const handleSubmit = useCallback(async () => {
    const newErrors: Record<string, string> = {};
    if (holderName.trim().length < 2) {newErrors.holderName = 'Account holder name must be at least 2 characters.';}
    const accErr = validateBankAccount(accountNum);
    if (accErr) {newErrors.accountNum = accErr;}
    if (accountNum !== confirmNum) {newErrors.confirmNum = 'Account numbers do not match.';}
    const ifscErr = validateIFSC(ifsc);
    if (ifscErr) {newErrors.ifsc = ifscErr;}
    if (!confirmed) {
      Alert.alert(t("alerts.confirmation_required"), 'Please confirm that these bank details belong to you.');
      return;
    }
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {return;}

    setIsSubmitting(true);
    try {
      const last4 = accountNum.slice(-4);
      
      await KycService.saveBank({
        holderName: holderName.trim(),
        maskedAccount: last4,
        ifsc: ifsc,
        bankName: detectedBank || 'Unknown Bank',
        accountType,
      });

      // PRIVACY: extract last 4 only — full account NOT stored in Zustand or AsyncStorage.
      // Hold transiently in JS memory only for immediate Verify Bank check on next screen.
      setTransientBankVerification({
        bankAccount: accountNum,
        ifsc,
        name: holderName.trim(),
      });
      setBankAccount(last4, detectedBank || 'Unknown Bank', ifsc, accountType);
      setCurrentStage('bank_account');

      // Clear sensitive local state
      setAccountNum('');
      setConfirmNum('');

      // If this was opened as a missing-requirement fix, navigate to verification
      // which will complete the fix after verifying the account.
      navigation.navigate(Routes.BANK_ACCOUNT_VERIFICATION);
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e.message || 'Failed to save bank details');
    } finally {
      setIsSubmitting(false);
    }
  }, [
  holderName, accountNum, confirmNum, ifsc, detectedBank, accountType, confirmed,
  setBankAccount, setCurrentStage,
  missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix, navigation, t]
  );

  const accountsMatch = confirmNum.length > 0 && accountNum === confirmNum;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />
      

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* ── Hero ── */}
          {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.AddBankAccountContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
            <View style={styles.heroCircle}>
              <Icon name="account-balance" size={44} color={_tc.gold} />
            </View>
            <View style={styles.heroBadge}>
              <Icon name="lock" size={16} color={_tc.gold} />
            </View>
          </View>

          {/* ── Headline ── */}
          <Text style={styles.headline}>{t("content.application_kyc.AddBankAccountContent.HEADLINE")}</Text>
          <Text style={styles.subheadline}>{t("content.application_kyc.AddBankAccountContent.SUBHEADLINE")}</Text>

          {/* ── Account Details Card ── */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.AddBankAccountContent.ACCOUNT_TITLE").toUpperCase()}</Text>

            <FormInput
              label={t("content.application_kyc.AddBankAccountContent.HOLDER_LABEL")}
              value={holderName}
              onChangeText={setHolderName}
              placeholder={t("content.application_kyc.AddBankAccountContent.HOLDER_PLACEHOLDER")}
              autoCapitalize="words"
              error={errors.holderName}
              accessibilityLabel={t("accessibility.account_holder_name")} />
            

            <FormInput
              label={t("content.application_kyc.AddBankAccountContent.ACCOUNT_LABEL")}
              value={accountNum}
              onChangeText={(t) => {
                setAccountNum(t.replace(/[^A-Za-z0-9]/g, '').slice(0, 40));
                if (errors.accountNum) {setErrors((prev) => ({ ...prev, accountNum: '' }));}
              }}
              placeholder={t("content.application_kyc.AddBankAccountContent.ACCOUNT_PLACEHOLDER")}
              keyboardType="default"
              autoCapitalize="characters"
              secureTextEntry
              maxLength={40}
              error={errors.accountNum}
              accessibilityLabel={t("accessibility.bank_account_number")}
              accessibilityHint={t("accessibility.field_masked")} />
            

            <FormInput
              label={t("content.application_kyc.AddBankAccountContent.CONFIRM_LABEL")}
              value={confirmNum}
              onChangeText={(t) => {
                setConfirmNum(t.replace(/[^A-Za-z0-9]/g, '').slice(0, 40));
                if (errors.confirmNum) {setErrors((prev) => ({ ...prev, confirmNum: '' }));}
              }}
              placeholder={t("content.application_kyc.AddBankAccountContent.CONFIRM_PLACEHOLDER")}
              keyboardType="default"
              autoCapitalize="characters"
              secureTextEntry
              maxLength={40}
              error={errors.confirmNum}
              accessibilityLabel={t("accessibility.confirm_bank_account_number")} />
            

            {/* Account-match indicator � no emoji */}
            {accountsMatch &&
            <View style={styles.matchRow}>
                <Icon name="check-circle" size={16} color={_tc.safetyGreen} />
                <Text style={styles.matchText}>{t("application.account_numbers_match")}</Text>
              </View>
            }

            <FormInput
              label={t("content.application_kyc.AddBankAccountContent.IFSC_LABEL")}
              value={ifsc}
              onChangeText={handleIFSCChange}
              placeholder={t("content.application_kyc.AddBankAccountContent.IFSC_PLACEHOLDER")}
              autoCapitalize="characters"
              maxLength={11}
              error={errors.ifsc}
              accessibilityLabel={t("accessibility.ifsc_code")} />
            

            {/* Auto-detected bank name */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("content.application_kyc.AddBankAccountContent.BANK_NAME_LABEL")}</Text>
              <View style={styles.bankNameValue}>
                {detectedBank ?
                <>
                    <Icon name="check-circle" size={16} color={_tc.safetyGreen} />
                    <Text style={styles.bankNameText}>{detectedBank}</Text>
                  </> :

                <>
                    <Icon name="info-outline" size={16} color={_tc.textMuted} />
                    <Text style={styles.bankNamePlaceholder}>{t("content.application_kyc.AddBankAccountContent.BANK_NAME_PLACEHOLDER")}</Text>
                  </>
                }
              </View>
            </View>

            {/* Account type chips */}
            <Text style={styles.fieldLabel}>{t("content.application_kyc.AddBankAccountContent.TYPE_LABEL")}</Text>
            <View style={styles.typeRow}>
              {((Array.isArray(t("content.application_kyc.AddBankAccountContent.TYPE_OPTIONS", { returnObjects: true })) ? (t("content.application_kyc.AddBankAccountContent.TYPE_OPTIONS", { returnObjects: true }) as any[]) : [])).map((opt, index) =>
              <TouchableOpacity accessibilityRole="button"
                key={`ui-opt-${index}-${opt.value}`}
                style={[styles.typeChip, accountType === opt.value && styles.typeChipSelected]}
                onPress={() => setAccountType(opt.value as BankAccountType)}
                accessibilityLabel={opt.label}
                accessibilityState={{ selected: accountType === opt.value }}>
                  <Text
                    style={[styles.typeChipText, accountType === opt.value && styles.typeChipTextSelected]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </GlassCard>

          {/* ── Pre-verification checks card ── */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.AddBankAccountContent.PRECHECK_TITLE").toUpperCase()}</Text>
            <View style={styles.precheckRow}>
              <View style={styles.precheckIconWrap}>
                <Icon
                  name={holderName.trim().length > 2 ? 'check-circle' : 'schedule'}
                  size={spacing.iconMd}
                  color={holderName.trim().length > 2 ? _tc.safetyGreen : _tc.textMuted} />
                
              </View>
              <View style={styles.precheckContent}>
                <Text style={styles.precheckLabel}>{t("content.application_kyc.AddBankAccountContent.PRECHECK_NAME")}</Text>
                <Text style={styles.precheckHint}>{t("content.application_kyc.AddBankAccountContent.PRECHECK_NAME_HINT")}</Text>
              </View>
            </View>
            <View style={styles.precheckDivider} />
            <View style={styles.precheckRow}>
              <View style={styles.precheckIconWrap}>
                <Icon
                  name={detectedBank ? 'check-circle' : 'schedule'}
                  size={spacing.iconMd}
                  color={detectedBank ? _tc.safetyGreen : _tc.textMuted} />
                
              </View>
              <View style={styles.precheckContent}>
                <Text style={styles.precheckLabel}>{t("content.application_kyc.AddBankAccountContent.PRECHECK_IFSC")}</Text>
                <Text style={styles.precheckHint}>
                  {detectedBank ? `${detectedBank} (prefix matched — full branch checked during live verification)` : t("content.application_kyc.AddBankAccountContent.PRECHECK_IFSC_HINT")}
                </Text>
              </View>
            </View>
          </GlassCard>

          {/* ── Confirmation row ── */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.confirmRow}
            onPress={() => setConfirmed(!confirmed)}
            accessibilityLabel={t("content.application_kyc.AddBankAccountContent.CONFIRMATION_LABEL")}
            accessibilityState={{ checked: confirmed }}>
            <View style={[styles.checkbox, confirmed && styles.checkboxChecked]}>
              {confirmed && <Icon name="check" size={14} color="#fff" />}
            </View>
            <Text style={styles.confirmLabel}>{t("content.application_kyc.AddBankAccountContent.CONFIRMATION_LABEL")}</Text>
          </TouchableOpacity>

          {/* ── Security note card ── */}
          <GlassCard style={styles.card}>
            <View style={styles.securityRow}>
              <View style={styles.securityIconWrap}>
                <Icon name="lock" size={spacing.iconMd} color={_tc.gold} />
              </View>
              <View style={styles.securityContent}>
                <Text style={styles.securityTitle}>{t("application.bank_level_security")}</Text>
                <Text style={styles.securityBody}>{t("content.application_kyc.AddBankAccountContent.SECURITY_NOTE")}</Text>
              </View>
            </View>
          </GlassCard>

          <View style={styles.bottomPad} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Sticky Bottom CTA ── */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={isSubmitting ? t("alerts.processing") : t("application.continue_to_verification")}
          onPress={handleSubmit}
          variant="primary"
          disabled={!canSubmit || isSubmitting}
          rightIcon={!isSubmitting ? "arrow-forward" : undefined}
          accessibilityLabel={t("accessibility.save_and_verify_bank_account")} />
        
        <ActionButton
          label={t("application.save_draft")}
          onPress={() => {
            setApplicationResumeTarget({ route: Routes.ADD_BANK_ACCOUNT });
            setDraftSaved(new Date().toISOString());
            navigation.navigate(Routes.APPLICATION_SAVED_DRAFT);
          }}
          variant="ghost"
          style={styles.saveBtn}
          accessibilityLabel={t("accessibility.save_draft_and_continue_later")} />
        <QaFixtureButton
          endpoint="/companion/qa/simulate/bank"
          onApplied={(res) => {
            const f = res.fixture;
            if (!f) return;
            setHolderName(String(f.holderName || 'John Doe'));
            setAccountNum(String(f.accountNumber || '026291800001191'));
            setConfirmNum(String(f.accountNumber || '026291800001191'));
            handleIFSCChange(String(f.ifsc || 'YESB0000262'));
            setConfirmed(true);
            setErrors({});
          }}
        />
      </View>
    </SafeAreaView>);

}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          flex: { flex: 1 },
          scroll: { flex: 1 },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },

          // Hero
          heroWrap: { alignSelf: 'center', position: 'relative', marginBottom: spacing.sm },
          heroCircle: {
            width: 88, height: 88, borderRadius: 44,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.gold, shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.2, shadowRadius: 16, elevation: 6
          },
          heroBadge: {
            position: 'absolute', bottom: -2, right: -2,
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },

          // Headline
          headline: {
            ...textStyles.displayMd,
            color: _tc.textPrimary,
            textAlign: 'center',
            fontFamily: 'PlayfairDisplay-SemiBold'
          },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center'
          },

          // Cards
          card: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },

          // Account match row
          matchRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
            marginBottom: spacing.xs
          },
          matchText: { ...textStyles.labelSm, color: _tc.safetyGreen },

          // Bank name
          fieldBlock: { gap: spacing.xs },
          fieldLabel: { ...textStyles.labelSm, color: _tc.textSecondary },
          bankNameValue: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            borderWidth: 1.5, borderColor: _tc.border, borderRadius: radius.md,
            paddingHorizontal: spacing.md, paddingVertical: 12,
            backgroundColor: _tc.cardSurface
          },
          bankNameText: { ...textStyles.labelMd, color: _tc.textPrimary },
          bankNamePlaceholder: { ...textStyles.bodyMd, color: _tc.textMuted, fontStyle: 'italic' },

          // Type chips
          typeRow: { flexDirection: 'row', gap: spacing.sm },
          typeChip: {
            flex: 1, borderWidth: 1.5, borderColor: _tc.border, borderRadius: radius.md,
            paddingHorizontal: spacing.xs, paddingVertical: spacing.sm,
            alignItems: 'center', justifyContent: 'center', backgroundColor: _tc.cardSurface
          },
          typeChipSelected: { borderColor: _tc.gold, backgroundColor: _tc.goldSubtle },
          typeChipText: { ...textStyles.labelSm, color: _tc.textSecondary, textAlign: 'center' },
          typeChipTextSelected: { color: _tc.gold, fontFamily: 'Inter-SemiBold' },

          // Pre-check rows
          precheckRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          precheckIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          precheckContent: { flex: 1 },
          precheckLabel: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          precheckHint: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 16 },
          precheckDivider: { height: 1, backgroundColor: _tc.borderSurface },

          // Confirmation
          confirmRow: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
            backgroundColor: _tc.cardSurface, borderWidth: 1.5, borderColor: _tc.border,
            borderRadius: radius.md, padding: spacing.md
          },
          checkbox: {
            width: 22, height: 22, borderRadius: 6,
            borderWidth: 2, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            marginTop: 2, backgroundColor: _tc.cardSurface
          },
          checkboxChecked: { borderColor: _tc.gold, backgroundColor: _tc.gold },
          confirmLabel: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 20 },

          // Security
          securityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          securityIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          securityContent: { flex: 1 },
          securityTitle: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          securityBody: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          bottomPad: { height: spacing.xl },

          // CTA footer
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            gap: spacing.xs
          },
          saveBtn: { marginTop: spacing.xs },
          phaseBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: spacing.huge,
            paddingHorizontal: spacing.md,
            paddingVertical: 5,
            marginBottom: spacing.xl
          },
          phaseBadgeText: {
            ...textStyles.capsSm,
            color: _tc.gold,
            letterSpacing: 1
          }
        });