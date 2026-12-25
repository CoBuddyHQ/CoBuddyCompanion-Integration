import { useTranslation } from 'react-i18next';
/**
* CPN-043 • Bank Account Verification Screen
* Phase 4B Visual Consistency Polish
*
* Visual system: matches CPN-021 to CPN-042 approved pattern
*   - SafeAreaView + ScreenTopBar + ApplicationPhaseProgress
*   - Hero: 88×88, cardSurface bg, warningAmber glow (pending state), 44px hourglass-top icon
*   - Account preview card: icon row with lock badge
*   - Verification steps: timeline with icon per step (check-circle / schedule / cancel)
*   - SLA note: schedule icon (no 🕐 emoji)
*   - Security warning: GlassCard with warning icon (no ⚠️ emoji)
*   - Footer: ctaWrap with single primary ActionButton (no save-later on status screen)
*   - No emoji anywhere
*
* No sensitive data collected here.
* Shows only masked last 4 digits from applicationStore.bankAccountLast4.
*/

import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView } from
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
import {
  clearTransientBankVerification,
  getTransientBankVerification,
} from '../../utils/transientBankVerification';
import { validateBankAccount, validateIFSC } from '../../utils/validators';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Alert } from 'react-native';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToMissingRequirementReturn } from '../../navigation/missingRequirementNavigation';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.BANK_ACCOUNT_VERIFICATION>;

type StepStatus = 'done' | 'pending' | 'failed';

function StepIcon({ status }: {status: StepStatus;}) {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
  if (status === 'done') {
    return <Icon name="check-circle" size={spacing.iconMd} color={_tc.safetyGreen} />;
  }
  if (status === 'failed') {
    return <Icon name="cancel" size={spacing.iconMd} color={_tc.softWarning} />;
  }
  return <Icon name="schedule" size={spacing.iconMd} color={_tc.warningAmber} />;
}

export function BankAccountVerificationScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const {
    bankAccountLast4,
    bankName,
    ifscCode,
    accountType,
    setBankVerified,
    setCurrentStage,
    missingRequirementFixContext,
    completeMissingRequirementFix
  } = useApplicationStore();

  const initialTransient = React.useMemo(() => getTransientBankVerification(), []);
  const [hasTransientAccount, setHasTransientAccount] = React.useState(
    Boolean(initialTransient?.bankAccount),
  );
  const [reenteredAccount, setReenteredAccount] = React.useState('');
  const [reenteredIfsc, setReenteredIfsc] = React.useState(
    initialTransient?.ifsc || ifscCode || '',
  );
  const [inputError, setInputError] = React.useState('');
  const [verifyState, setVerifyState] = React.useState<
    'pending' | 'verified' | 'sandbox_verified' | 'invalid' | 'unavailable'
  >('pending');
  const [verifyMeta, setVerifyMeta] = React.useState<{
    message?: string;
    accountStatus?: string;
    referenceId?: string | null;
    nameAtBank?: string | null;
    bankName?: string | null;
    nameMatchResult?: string | null;
    nameMatchScore?: string | null;
    isSandbox?: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const submitLockRef = React.useRef(false);
  const scrollRef = React.useRef<ScrollView>(null);

  React.useEffect(() => {
    return () => {
      clearTransientBankVerification();
    };
  }, []);

  const handleProceed = useCallback(
    (isProdVerified: boolean) => {
      setBankVerified(isProdVerified);
      setCurrentStage('bank_verification');
      navigateToNextApplicationStep(navigation, Routes.BANK_ACCOUNT_VERIFICATION, {
        missingRequirementKey: isProdVerified ? 'bank' : undefined,
      });
    },
    [navigation, setBankVerified, setCurrentStage],
  );

  const handleVerifyBank = useCallback(async () => {
    if (submitLockRef.current || isSubmitting) return;
    setInputError('');

    const transient = getTransientBankVerification();
    const accountToVerify = (transient?.bankAccount || reenteredAccount).replace(/\s+/g, '');
    const ifscToVerify = (transient?.ifsc || reenteredIfsc || ifscCode || '').trim().toUpperCase();

    if (!accountToVerify) {
      setHasTransientAccount(false);
      setInputError('Enter your bank account number to verify it live.');
      scrollRef.current?.scrollTo({ y: 240, animated: true });
      return;
    }
    const accErr = validateBankAccount(accountToVerify);
    if (accErr) {
      setInputError(accErr);
      scrollRef.current?.scrollTo({ y: 240, animated: true });
      return;
    }
    const ifscErr = validateIFSC(ifscToVerify);
    if (ifscErr) {
      setInputError(ifscErr);
      scrollRef.current?.scrollTo({ y: 240, animated: true });
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const res = await KycService.verifyBank({
        bankId: `bank-${bankAccountLast4 || accountToVerify.slice(-4)}`,
        bankAccount: accountToVerify,
        ifsc: ifscToVerify,
        name: transient?.name || undefined,
      });
      // Always discard full account number immediately after server call.
      clearTransientBankVerification();
      setHasTransientAccount(false);
      setReenteredAccount('');

      const isProdVerified = res?.bankVerified === true && !res?.isSandbox;
      const isSandboxVerified = res?.isSandbox === true && res?.sandboxVerified === true;

      setVerifyMeta({
        message: res?.message,
        accountStatus: res?.accountStatus,
        referenceId: res?.referenceId ?? null,
        nameAtBank: res?.nameAtBank ?? null,
        bankName: res?.bankName ?? null,
        nameMatchResult: res?.nameMatchResult ?? null,
        nameMatchScore: res?.nameMatchScore ?? null,
        isSandbox: res?.isSandbox,
      });

      if (isProdVerified) {
        setBankVerified(true);
        setVerifyState('verified');
      } else if (isSandboxVerified) {
        // Strict sandbox isolation: never mark production bankVerified = true.
        setBankVerified(false);
        setVerifyState('sandbox_verified');
      } else {
        setBankVerified(false);
        setVerifyState('invalid');
      }
    } catch (e: any) {
      const status = e?.response?.status ?? e?.statusCode;
      const errCode = e?.code;
      const serverMsg = String(
        e?.response?.data?.message || e?.message || '',
      );
      const providerUnavailable =
        status === 503 ||
        /not configured|provider is not|ip whitelist|pending verification|unavailable/i.test(serverMsg);
      if (status === 400 || errCode === 'VALIDATION_ERROR') {
        setBankVerified(false);
        setInputError(serverMsg || 'Check your bank account number and IFSC code.');
      } else if (providerUnavailable) {
        clearTransientBankVerification();
        setHasTransientAccount(false);
        setReenteredAccount('');
        setBankVerified(false);
        setVerifyState('unavailable');
        setVerifyMeta({
          message:
            serverMsg ||
            'Automated bank verification is not enabled yet. Your account stays pending verification.',
        });
        setCurrentStage('bank_verification');
        Alert.alert(
          'Bank Details Saved · Pending',
          serverMsg ||
            'Automated bank verification is not enabled yet. Your account stays pending manual verification, and you can continue submitting your application for Admin review.',
          [
            {
              text: t('alerts.continue', 'Continue'),
              onPress: () => handleProceed(false),
            },
          ],
        );
      } else {
        Alert.alert(
          t('alerts.error'),
          serverMsg || 'Bank verification failed. Please try again.',
        );
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    reenteredAccount,
    reenteredIfsc,
    ifscCode,
    bankAccountLast4,
    setBankVerified,
    setCurrentStage,
    handleProceed,
    t,
  ]);

  const maskedAccount = bankAccountLast4 ?
  `•••• •••• ${bankAccountLast4}` :
  '•••• ••••';

  const checkStepStatus: StepStatus =
    verifyState === 'verified' || verifyState === 'sandbox_verified'
      ? 'done'
      : verifyState === 'invalid'
        ? 'failed'
        : 'pending';

  // We map the steps array dynamically for i18n
  const steps = [
  { key: 'submitted', label: t('application.bank_verification_step_submitted'), status: 'done' },
  { key: 'checking', label: t('application.bank_verification_step_checking'), status: checkStepStatus },
  { key: 'kyc', label: t('application.bank_verification_step_kyc'), status: 'pending' },
  { key: 'activation', label: t('application.bank_verification_step_activation'), status: 'pending' }];


  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate(Routes.ADD_BANK_ACCOUNT)} />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* •• Hero (pending state) •• */}
        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t('application.bank_verification_section_badge')}</Text>
        </View>

        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="hourglass-top" size={44} color={_tc.warningAmber} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="account-balance" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* •• Headline •• */}
        <Text style={styles.headline}>{t('application.bank_verification_headline')}</Text>
        <Text style={styles.subheadline}>{t('application.bank_verification_subheadline')}</Text>

        {/* •• Account preview (masked) •• */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t('application.bank_verification_account_preview').toUpperCase()}</Text>
          <View style={styles.accountPreviewRow}>
            <View style={styles.accountIconWrap}>
              <Icon name="account-balance" size={spacing.iconMd} color={_tc.gold} />
            </View>
            <View style={styles.accountDetails}>
              <View style={styles.accountHeaderRow}>
                <Text style={styles.accountBank}>{verifyMeta?.bankName || bankName || 'Bank'}</Text>
                <View style={styles.pendingBadge}>
                  <Icon
                    name={
                      verifyState === 'verified'
                        ? 'check-circle'
                        : verifyState === 'sandbox_verified'
                          ? 'science'
                          : verifyState === 'invalid'
                            ? 'cancel'
                            : 'schedule'
                    }
                    size={12}
                    color={
                      verifyState === 'verified'
                        ? _tc.safetyGreen
                        : verifyState === 'invalid'
                          ? _tc.softWarning
                          : _tc.warningAmber
                    }
                  />
                  <Text
                    style={[
                      styles.pendingBadgeText,
                      verifyState === 'verified' && { color: _tc.safetyGreen },
                      verifyState === 'invalid' && { color: _tc.softWarning },
                    ]}>
                    {verifyState === 'verified'
                      ? 'Verified'
                      : verifyState === 'sandbox_verified'
                        ? 'Sandbox Validated (Test)'
                        : verifyState === 'invalid'
                          ? verifyMeta?.accountStatus || 'Invalid'
                          : t('application.bank_verification_pending_status')}
                  </Text>
                </View>
              </View>
              <Text style={styles.accountNumber} numberOfLines={1} adjustsFontSizeToFit>
                {maskedAccount}
              </Text>
              <Text style={styles.accountTypeText}>
                {accountType.charAt(0).toUpperCase() + accountType.slice(1)} {t('application.account')}
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* •• Cashfree Verification Result / Re-entry Card •• */}
        {verifyMeta && (
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>
              {verifyState === 'sandbox_verified'
                ? 'CASHFREE SANDBOX RESULT (TEST ONLY)'
                : verifyState === 'verified'
                  ? 'BANK VERIFICATION RESULT'
                  : 'VERIFICATION STATUS'}
            </Text>
            {verifyMeta.message ? (
              <Text style={styles.resultBody}>{verifyMeta.message}</Text>
            ) : null}
            {verifyMeta.accountStatus ? (
              <Text style={styles.stepLabel}>
                Status: {verifyMeta.accountStatus}
                {verifyMeta.referenceId ? ` · Ref: ${verifyMeta.referenceId}` : ''}
              </Text>
            ) : null}
            {verifyMeta.nameAtBank ? (
              <Text style={styles.stepLabel}>Name at bank: {verifyMeta.nameAtBank}</Text>
            ) : null}
            {verifyMeta.nameMatchResult ? (
              <Text style={styles.stepLabel}>
                Name match: {verifyMeta.nameMatchResult}
                {verifyMeta.nameMatchScore ? ` (${verifyMeta.nameMatchScore}%)` : ''}
              </Text>
            ) : null}
          </GlassCard>
        )}

        {!hasTransientAccount && verifyState !== 'verified' && verifyState !== 'sandbox_verified' && (
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>VERIFY BANK ACCOUNT</Text>
            <Text style={styles.resultBody}>
              Full account numbers are never stored on CoBuddy. Re-enter your account number to run a live bank check.
            </Text>
            <FormInput
              label="Account Number"
              value={reenteredAccount}
              onChangeText={(txt) => {
                setReenteredAccount(txt.replace(/[^A-Za-z0-9]/g, '').slice(0, 40));
                if (inputError) setInputError('');
              }}
              placeholder="Re-enter account number"
              keyboardType="default"
              autoCapitalize="characters"
              secureTextEntry
              maxLength={40}
              error={inputError && !/ifsc/i.test(inputError) ? inputError : undefined}
              accessibilityLabel={t('accessibility.bank_account_number')}
            />
            <FormInput
              label="IFSC Code"
              value={reenteredIfsc}
              onChangeText={(txt) => {
                setReenteredIfsc(txt.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11));
                if (inputError) setInputError('');
              }}
              placeholder="e.g. YESB0000262"
              autoCapitalize="characters"
              maxLength={11}
              error={inputError && /ifsc/i.test(inputError) ? inputError : undefined}
              accessibilityLabel={t('accessibility.ifsc_code')}
            />
          </GlassCard>
        )}

        {/* •• Verification steps card •• */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("application.verification_steps")}</Text>
          {steps.map((step, i) =>
          <View key={step.key}>
              <View style={styles.stepRow}>
                <View style={styles.stepIconWrap}>
                  <StepIcon status={step.status as StepStatus} />
                </View>
                <View style={styles.stepContent}>
                  <Text style={[
                styles.stepLabel,
                step.status === 'done' && styles.stepLabelDone]
                }>
                    {step.label}
                  </Text>
                </View>
              </View>
              {i < steps.length - 1 && <View style={styles.stepConnector} />}
            </View>
          )}
        </GlassCard>

        {/* •• SLA note •• */}
        <View style={styles.slaRow}>
          <Icon name="schedule" size={14} color={_tc.textSecondary} />
          <Text style={styles.slaNote}>{t('application.bank_verification_sla_note')}</Text>
        </View>

        {/* •• Security warning card •• */}
        <GlassCard style={styles.warningCard}>
          <View style={styles.warningRow}>
            <View style={styles.warningIconWrap}>
              <Icon name="warning" size={spacing.iconMd} color={_tc.warningAmber} />
            </View>
            <Text style={styles.warningText}>{t('application.bank_verification_security_warning')}</Text>
          </View>
        </GlassCard>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* •• CTA Footer •• */}
      <View style={styles.ctaWrap}>
        {Boolean(inputError) && verifyState !== 'verified' && verifyState !== 'sandbox_verified' && (
          <View
            style={{
              marginBottom: spacing.xs,
              paddingHorizontal: spacing.sm,
              paddingVertical: 6,
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.45)',
              backgroundColor: 'rgba(239,68,68,0.12)',
            }}
          >
            <Text style={{ color: _tc.textPrimary, fontSize: 12, textAlign: 'center' }}>
              {inputError}
            </Text>
          </View>
        )}
        {verifyState === 'verified' || verifyState === 'sandbox_verified' ? (
          <ActionButton
            label={t('application.bank_verification_cta_primary')}
            onPress={() => handleProceed(verifyState === 'verified')}
            variant="primary"
            rightIcon="arrow-forward"
            accessibilityLabel={t('accessibility.continue_to_next_step')}
          />
        ) : (
          <ActionButton
            label={isSubmitting ? t('alerts.processing') : 'Verify Bank'}
            onPress={handleVerifyBank}
            variant="primary"
            disabled={isSubmitting}
            rightIcon={!isSubmitting ? 'verified-user' : undefined}
            accessibilityLabel="Verify Bank Account"
          />
        )}
        {verifyState !== 'verified' && verifyState !== 'sandbox_verified' && (
          <ActionButton
            label="Skip for now & Continue"
            onPress={() => handleProceed(false)}
            variant="ghost"
            disabled={isSubmitting}
            accessibilityLabel={t('accessibility.continue_to_next_step')}
          />
        )}
        <QaFixtureButton endpoint="/companion/qa/simulate/bank" />
      </View>
    </SafeAreaView>);

}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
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
            borderWidth: 1, borderColor: `${_tc.warningAmber}40`,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.warningAmber, shadowOffset: { width: 0, height: 0 },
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

          // Account preview
          accountPreviewRow: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md
          },
          accountIconWrap: {
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          accountDetails: { flex: 1, minWidth: 0, gap: 4 },
          accountHeaderRow: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: spacing.xs
          },
          accountBank: { ...textStyles.labelMd, color: _tc.textPrimary, flexShrink: 1 },
          accountNumber: {
            fontSize: 18, color: _tc.textPrimary,
            fontFamily: 'Inter-Bold', letterSpacing: 2
          },
          accountTypeText: { ...textStyles.bodySm, color: _tc.textSecondary },
          pendingBadge: {
            flexDirection: 'row', alignItems: 'center', gap: 4,
            backgroundColor: _tc.warningAmberSubtle,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.sm, paddingVertical: 4,
            alignSelf: 'flex-start'
          },
          pendingBadgeText: { ...textStyles.labelSm, color: _tc.warningAmber },

          // Steps
          stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          stepIconWrap: { flexShrink: 0 },
          stepContent: { flex: 1 },
          stepLabel: { ...textStyles.bodyMd, color: _tc.textSecondary },
          stepLabelDone: { color: _tc.safetyGreen, fontFamily: 'Inter-SemiBold' },
          stepConnector: {
            width: 2, height: 12,
            backgroundColor: _tc.border,
            marginLeft: 17,
            marginVertical: 2
          },

          // SLA
          slaRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
            alignSelf: 'center'
          },
          slaNote: {
            ...textStyles.labelSm, color: _tc.textSecondary,
            textAlign: 'center', fontStyle: 'italic'
          },

          // Warning card
          warningCard: {
            borderColor: `${_tc.warningAmber}30`,
            gap: 0
          },
          warningRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          warningIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.warningAmberSubtle,
            borderWidth: 1, borderColor: `${_tc.warningAmber}30`,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          warningText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },
          resultBody: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          bottomPad: { height: spacing.xl },

          // CTA footer
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border
          },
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