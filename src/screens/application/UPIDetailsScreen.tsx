import { useTranslation } from 'react-i18next';
/**
* CPN-044 — UPI Details Screen
* Phase 4B Visual Consistency Polish
*
* Visual system: matches CPN-021 to CPN-043 approved pattern
*   - SafeAreaView + ScreenTopBar + ApplicationPhaseProgress
*   - Hero: 88×88, cardSurface bg, gold glow, 44px payments icon
*   - P0 MANDATORY disclaimer: GlassCard with info icon (no ℹ️ emoji)
*   - UPI form card: FormInput fields + UPI-match indicator with icon
*   - Security rules card: shield icon rows
*   - Confirmation checkbox: Icon check
*   - Privacy note card: lock icon row
*   - Footer: ctaWrap outside KAV with primary + ghost ActionButton
*   - No emoji anywhere
*
* P0 REWRITE (unchanged): UPI is payout-only — mandatory disclaimer preserved.
*
* PRIVACY (SENSITIVE — FINANCIAL — unchanged):
*   - Full UPI ID NEVER stored in Zustand.
*   - Only masked display string (ra••••@okaxis) stored.
*   - Raw UPI cleared after store update.
*   - No console.log. No AsyncStorage.
*/

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform } from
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

import { validateUPI } from '../../utils/validators';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.UPI_DETAILS>;

function maskUPI(upi: string): string {
  const atIdx = upi.lastIndexOf('@');
  if (atIdx < 1) {return upi;}
  const username = upi.slice(0, atIdx);
  const provider = upi.slice(atIdx);
  if (username.length <= 2) {
    return `${username.slice(0, 1)}••${provider}`;
  }
  const prefix = username.slice(0, 2);
  const dots = '•'.repeat(Math.min(username.length - 2, 8));
  return `${prefix}${dots}${provider}`;
}

const SECURITY_RULE_ICONS = ['security', 'notifications-none', 'lock-outline'] as const;

export function UPIDetailsScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const { setUPI, setUPIVerified, setCurrentStage } = useApplicationStore();

  const [upiRaw, setUPIRaw] = useState('');
  const [upiConfirm, setUPIConfirm] = useState('');
  const [payoutLabel, setPayoutLabel] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [upiError, setUPIError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<{ tone: 'ok' | 'sandbox' | 'err'; text: string } | null>(null);

  const handleUPIChange = useCallback((text: string) => {
    setUPIRaw(text.toLowerCase());
    setUPIError(null);
    setConfirmError(null);
    setVerifyNotice(null);
  }, []);

  const handleConfirmChange = useCallback((text: string) => {
    setUPIConfirm(text.toLowerCase());
    setConfirmError(null);
  }, []);

  const trimmedUpi = upiRaw.trim().toLowerCase();
  const trimmedConfirm = upiConfirm.trim().toLowerCase();
  const canSubmit =
    !validateUPI(trimmedUpi) &&
    trimmedUpi === trimmedConfirm &&
    confirmed &&
    !upiError;

  const handleVerifyUpi = useCallback(async () => {
    if (!confirmed) {
      Alert.alert(t("alerts.confirmation_required"), 'Please confirm that your UPI ID belongs to you before verifying.');
      return;
    }
    const upiErr = validateUPI(trimmedUpi);
    if (upiErr) { setUPIError(upiErr); return; }
    if (trimmedUpi !== trimmedConfirm) {
      setConfirmError('UPI IDs do not match. Please re-enter.');
      return;
    }
    setIsVerifying(true);
    setVerifyNotice(null);
    try {
      const res = await KycService.verifyUpi({
        upiId: trimmedUpi,
        payoutLabel: payoutLabel.trim() || undefined,
        consentAccepted: true,
      });
      const masked = res.maskedUpi || maskUPI(trimmedUpi);
      setUPI(masked, isPrimary);
      // Strict sandbox isolation: sandbox validation NEVER promotes live upiVerified.
      setUPIVerified(Boolean(res.upiVerified && !res.isSandbox));
      setCurrentStage('upi_details');
      setUPIRaw('');
      setUPIConfirm('');
      if (res.sandboxVerified) {
        setVerifyNotice({
          tone: 'sandbox',
          text: res.message || `SANDBOX ONLY: ${masked} validated (${res.status || 'VALID'}). Does not approve live payouts.`,
        });
      } else if (res.upiVerified) {
        setVerifyNotice({
          tone: 'ok',
          text: res.message || `${masked} verified via Cashfree Secure ID.`,
        });
      } else {
        setVerifyNotice({
          tone: 'err',
          text: res.message || `UPI verification status: ${res.status || 'UNVERIFIED'}.`,
        });
      }
    } catch (e: any) {
      setVerifyNotice({
        tone: 'err',
        text: e?.message || 'UPI verification failed or provider is unavailable.',
      });
    } finally {
      setIsVerifying(false);
    }
  }, [confirmed, trimmedUpi, trimmedConfirm, payoutLabel, isPrimary, setUPI, setUPIVerified, setCurrentStage, t]);

  const handleSubmit = useCallback(async () => {
    if (!confirmed) {
      Alert.alert(t("alerts.confirmation_required"), 'Please confirm that your UPI ID belongs to you.');
      return;
    }
    const upiErr = validateUPI(trimmedUpi);
    if (upiErr) {setUPIError(upiErr);return;}
    if (trimmedUpi !== trimmedConfirm) {
      setConfirmError('UPI IDs do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    try {
      const masked = maskUPI(trimmedUpi);

      await KycService.saveUpi({
        maskedUpi: masked,
        payoutLabel: payoutLabel.trim(),
        isPrimary,
      });

      // PRIVACY: mask before storing — raw UPI cleared after this.
      // NOTE: Saving format-checked UPI does NOT verify the VPA with a payment provider.
      setUPI(masked, isPrimary);
      setUPIVerified(false);
      setCurrentStage('upi_details');

      // Clear sensitive local state
      setUPIRaw('');
      setUPIConfirm('');

      Alert.alert(t("alerts.upi_details_saved"), t("alerts.your_upi_details_have_been_recorded_for"),
      [
      {
        text: t("alerts.continue"),
        onPress: () => navigateToNextApplicationStep(navigation, Routes.UPI_DETAILS)
      }]);
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e.message || 'Failed to save UPI details');
    } finally {
      setIsSubmitting(false);
    }
  }, [confirmed, trimmedUpi, trimmedConfirm, isPrimary, payoutLabel, setUPI, setUPIVerified, setCurrentStage, navigation, t]);

  const upiMatch = upiConfirm.length > 0 && upiRaw === upiConfirm && !upiError;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => navigation.goBack()} />
      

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
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.UPIDetailsContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
            <View style={styles.heroCircle}>
              <Icon name="payments" size={44} color={_tc.gold} />
            </View>
            <View style={styles.heroBadge}>
              <Icon name="lock" size={16} color={_tc.gold} />
            </View>
          </View>

          {/* ── Headline ── */}
          <Text style={styles.headline}>{t("content.application_kyc.UPIDetailsContent.HEADLINE")}</Text>
          <Text style={styles.subheadline}>{t("content.application_kyc.UPIDetailsContent.SUBHEADLINE")}</Text>

          {/* ── P0 MANDATORY: payout-only disclaimer ── */}
          <GlassCard style={styles.disclaimerCard}>
            <View style={styles.disclaimerRow}>
              <View style={styles.disclaimerIconWrap}>
                <Icon name="info" size={spacing.iconMd} color={_tc.gold} />
              </View>
              <Text style={styles.disclaimerText}>{t("content.application_kyc.UPIDetailsContent.DISCLAIMER")}</Text>
            </View>
          </GlassCard>

          <Text style={styles.optionalNote}>{t("content.application_kyc.UPIDetailsContent.OPTIONAL_NOTE")}</Text>

          {/* ── UPI form card ── */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("application.upi_payout_details")}</Text>

            <FormInput
              label={t("content.application_kyc.UPIDetailsContent.FIELD_LABEL")}
              value={upiRaw}
              onChangeText={handleUPIChange}
              placeholder={t("content.application_kyc.UPIDetailsContent.FIELD_PLACEHOLDER")}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={upiError ?? undefined}
              accessibilityLabel={t("accessibility.upi_id_for_payouts")}
              accessibilityHint={t('accessibility.enter_upi_id')} />
            

            <FormInput
              label={t("content.application_kyc.UPIDetailsContent.CONFIRM_LABEL")}
              value={upiConfirm}
              onChangeText={handleConfirmChange}
              placeholder={t("content.application_kyc.UPIDetailsContent.FIELD_PLACEHOLDER")}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={confirmError ?? undefined}
              accessibilityLabel={t("accessibility.confirm_upi_id")} />
            

            {/* UPI match indicator — no emoji */}
            {upiMatch &&
            <View style={styles.matchRow}>
                <Icon name="check-circle" size={16} color={_tc.safetyGreen} />
                <Text style={styles.matchText}>{t("application.upi_ids_match")}</Text>
              </View>
            }

            {/* Name note */}
            <View style={styles.nameHintRow}>
              <Text style={styles.nameHintLabel}>{t("content.application_kyc.UPIDetailsContent.NAME_LABEL")}</Text>
              <Text style={styles.nameHintText}>{t("content.application_kyc.UPIDetailsContent.NAME_HINT")}</Text>
            </View>

            {/* Payout label (optional) */}
            <FormInput
              label={t("content.application_kyc.UPIDetailsContent.PAYOUT_LABEL")}
              value={payoutLabel}
              onChangeText={setPayoutLabel}
              placeholder={t("content.application_kyc.UPIDetailsContent.PAYOUT_LABEL_PLACEHOLDER")}
              autoCapitalize="words"
              accessibilityLabel={t("accessibility.payout_label_optional")} />
            

            {/* Primary toggle */}
            <TouchableOpacity accessibilityRole="button"
              style={styles.primaryToggleRow}
              onPress={() => setIsPrimary(!isPrimary)}
              accessibilityLabel={t("content.application_kyc.UPIDetailsContent.PRIMARY_TOGGLE")}
              accessibilityState={{ checked: isPrimary }}>
              <View style={[styles.checkbox, isPrimary && styles.checkboxChecked]}>
                {isPrimary && <Icon name="check" size={14} color="#fff" />}
              </View>
              <Text style={styles.primaryToggleText}>{t("content.application_kyc.UPIDetailsContent.PRIMARY_TOGGLE")}</Text>
            </TouchableOpacity>
          </GlassCard>

          {/* ── Security rules card ── */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.UPIDetailsContent.SECURITY_RULES_TITLE").toUpperCase()}</Text>
            <View style={styles.ruleList}>
              {((Array.isArray(t("content.application_kyc.UPIDetailsContent.SECURITY_RULES", { returnObjects: true })) ? (t("content.application_kyc.UPIDetailsContent.SECURITY_RULES", { returnObjects: true }) as any[]) : [])).map((rule, i) =>
              <View key={`ui-opt-${i}-${i}`} style={styles.ruleRow}>
                  <View style={styles.ruleIconWrap}>
                    <Icon
                    name={SECURITY_RULE_ICONS[i % SECURITY_RULE_ICONS.length] as any}
                    size={spacing.iconMd}
                    color={_tc.gold} />
                  
                  </View>
                  <Text style={styles.ruleText}>{rule.text}</Text>
                </View>
              )}
            </View>
          </GlassCard>

          {/* ── Confirmation row ── */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.confirmRow}
            onPress={() => setConfirmed(!confirmed)}
            accessibilityLabel={t("accessibility.confirm_upi_details_accuracy")}
            accessibilityState={{ checked: confirmed }}>
            <View style={[styles.checkbox, confirmed && styles.checkboxChecked]}>
              {confirmed && <Icon name="check" size={14} color="#fff" />}
            </View>
            <Text style={styles.confirmLabel}>{t("application.i_confirm_this_upi_id_is_correct_and_wil")}

            </Text>
          </TouchableOpacity>

          {/* ── Privacy note card ── */}
          <GlassCard style={styles.card}>
            <View style={styles.privacyRow}>
              <View style={styles.privacyIconWrap}>
                <Icon name="lock" size={spacing.iconMd} color={_tc.gold} />
              </View>
              <View style={styles.privacyContent}>
                <Text style={styles.privacyTitle}>{t("application.payout_security")}</Text>
                <Text style={styles.privacyBody}>{t("content.application_kyc.UPIDetailsContent.PRIVACY_NOTE")}</Text>
              </View>
            </View>
          </GlassCard>

          <View style={styles.bottomPad} />
        </ScrollView>
      </KeyboardAvoidingView>

          {/* ── CTA Footer ── */}
      <View style={styles.ctaWrap}>
        {verifyNotice && (
          <View
            style={{
              padding: 10,
              borderRadius: 10,
              marginBottom: 8,
              borderWidth: 1,
              borderColor:
                verifyNotice.tone === 'ok'
                  ? `${_tc.safetyGreen}55`
                  : verifyNotice.tone === 'sandbox'
                    ? 'rgba(245,158,11,0.45)'
                    : 'rgba(239,68,68,0.45)',
              backgroundColor:
                verifyNotice.tone === 'ok'
                  ? `${_tc.safetyGreen}18`
                  : verifyNotice.tone === 'sandbox'
                    ? 'rgba(245,158,11,0.14)'
                    : 'rgba(239,68,68,0.14)',
            }}
          >
            <Text style={{ color: _tc.textPrimary, fontSize: 12, lineHeight: 17 }}>
              {verifyNotice.text}
            </Text>
          </View>
        )}
        <ActionButton
          label={isVerifying ? 'Verifying UPI…' : 'Verify UPI (Cashfree Secure ID)'}
          onPress={handleVerifyUpi}
          variant="primary"
          rightIcon={!isVerifying ? 'verified-user' : undefined}
          disabled={!canSubmit || isVerifying || isSubmitting}
          accessibilityLabel="Verify UPI ID with Cashfree Secure ID" />
        <ActionButton
          label={isSubmitting ? t("alerts.processing") : t("content.application_kyc.UPIDetailsContent.CTA_PRIMARY")}
          onPress={handleSubmit}
          variant="ghost"
          rightIcon={!isSubmitting ? "arrow-forward" : undefined}
          disabled={!canSubmit || isSubmitting || isVerifying}
          accessibilityLabel={t("accessibility.submit_upi_for_verification")} />
        
        {/* UPI is optional (product rule: UPIDetailsContent.OPTIONAL_NOTE).
                 Skip navigates to Application Progress without setting upiVerified.
                 Bank account must already be verified for this CTA to be available. */}
        <ActionButton
          label={t("application.skip_for_now")}
          onPress={() => navigateToNextApplicationStep(navigation, Routes.UPI_DETAILS)}
          variant="ghost"
          style={styles.saveBtn}
          accessibilityLabel={t("accessibility.skip_upi_setup_and_continue_to_applicati")} />
        <QaFixtureButton
          endpoint="/companion/qa/simulate/upi"
          onApplied={(res) => {
            const vpa = String(res.fixture?.vpa || 'success@upi');
            setUPIRaw(vpa);
            setUPIConfirm(vpa);
            setConfirmed(true);
            setUPIError(null);
            setConfirmError(null);
            setVerifyNotice({
              tone: 'sandbox',
              text: 'TEST_SIMULATED dummy VPA filled. Real Cashfree verification is still required for live payouts.',
            });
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

          // P0 Disclaimer card
          disclaimerCard: { borderColor: `${_tc.gold}30` },
          disclaimerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          disclaimerIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          disclaimerText: { flex: 1, ...textStyles.labelMd, color: _tc.gold, lineHeight: 20 },

          optionalNote: {
            ...textStyles.labelSm, color: _tc.textMuted,
            textAlign: 'center', fontStyle: 'italic'
          },

          // Cards
          card: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },

          // UPI match
          matchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
          matchText: { ...textStyles.labelSm, color: _tc.safetyGreen },

          // Name hint
          nameHintRow: { gap: 2 },
          nameHintLabel: { ...textStyles.labelSm, color: _tc.textSecondary },
          nameHintText: { ...textStyles.bodySm, color: _tc.textMuted, lineHeight: 16 },

          // Primary toggle
          primaryToggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          primaryToggleText: { flex: 1, ...textStyles.labelMd, color: _tc.textPrimary },

          // Security rules
          ruleList: { gap: spacing.md },
          ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          ruleIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          ruleText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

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

          // Privacy
          privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          privacyIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          privacyContent: { flex: 1 },
          privacyTitle: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          privacyBody: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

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
          } });