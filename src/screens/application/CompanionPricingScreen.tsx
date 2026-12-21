import { useTranslation } from 'react-i18next';
/**
 * CPN-033 ₹ Companion Pricing Setup Screen
 * Phase 4B Visual Consistency Polish
 *
 * Visual system: matches CPN-021 to CPN-032
 *   - ScreenTopBar (shared, consistent)
 *   - ApplicationPhaseProgress: "Financial Setup"
 *   - Hero circle: 88×88, cardSurface bg, _tc.border, gold glow, 44px icon
 *   - Headline: textStyles.displayMd (Playfair SemiBold 30px), centered
 *   - Cards: GlassCard component
 *   - Primary CTA: ActionButton variant="primary" in ctaWrap footer
 *   - Secondary: ActionButton variant="ghost" for Save Draft
 *
 * BUSINESS LOGIC PRESERVED (unchanged):
 *   - setPricing(rate, duration) from applicationStore
 *   - validateSessionRate gate
 *   - rate/duration local state
 *   - navigation CPN-033 ? CPN-034
 */

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { ProfileService } from '../../services/api/services/profile.service';
import { validateSessionRate } from '../../utils/validators';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToMissingRequirementReturn, cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';
import { RUPEE } from '../../utils/currency';
import { useAdminConfig, formatCategoryLabel } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.COMPANION_PRICING>;
const DEFAULT_RATE = 749;
export function CompanionPricingScreen({
  navigation
}: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const {
    t
  } = useTranslation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const MIN_RATE = admin.pricing.baseHourlyRateLimit?.min ?? 200;
  const MAX_RATE = admin.pricing.baseHourlyRateLimit?.max ?? 2000;
  const PLATFORM_FEE_PERCENT = admin.commission.platformFeePercentage ?? 20;
  const DURATIONS = admin.sessionDurations;
  const {
    setPricing,
    setCurrentStage,
    setApplicationResumeTarget,
    setDraftSaved,
    profileCorrectionContext,
    completeProfileCorrection,
    missingRequirementFixContext,
    completeMissingRequirementFix,
    clearMissingRequirementFix
  } = useApplicationStore();
  const [rate, setRate] = useState(DEFAULT_RATE);
  const [customInput, setCustomInput] = useState(String(DEFAULT_RATE));
  const [duration, setDuration] = useState<number>(DURATIONS[0] ?? 60);
  const [rateError, setRateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const platformFee = Math.round(rate * (PLATFORM_FEE_PERCENT / 100));
  const estimatedEarning = Math.max(0, rate - platformFee);
  const handleCustomInput = useCallback((val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '').slice(0, 6);
    setCustomInput(cleaned);
    if (!cleaned) {
      setRateError(`Enter a rate between ${RUPEE}${MIN_RATE} and ${RUPEE}${MAX_RATE}.`);
      return;
    }
    const n = parseInt(cleaned, 10) || 0;
    setRate(n);
    if (n < MIN_RATE || n > MAX_RATE) {
      setRateError(`Enter a rate between ${RUPEE}${MIN_RATE} and ${RUPEE}${MAX_RATE}.`);
    } else {
      setRateError(null);
    }
  }, [MIN_RATE, MAX_RATE]);
  const handleSliderStep = useCallback((dir: 'dec' | 'inc') => {
    setRateError(null);
    setRate((r) => {
      const base = Math.min(Math.max(r, MIN_RATE), MAX_RATE);
      const next = dir === 'inc' ? Math.min(base + 50, MAX_RATE) : Math.max(base - 50, MIN_RATE);
      setCustomInput(String(next));
      return next;
    });
  }, [MIN_RATE, MAX_RATE]);
  const handleContinue = useCallback(async () => {
    if (isSaving) return;
    const err = validateSessionRate(rate);
    if (err || rate < MIN_RATE || rate > MAX_RATE) {
      const msg = err || `Enter a rate between ${RUPEE}${MIN_RATE} and ${RUPEE}${MAX_RATE}.`;
      setRateError(msg);
      Alert.alert(t("alerts.rate_error"), msg);
      return;
    }
    setIsSaving(true);
    try {
      await ProfileService.updatePricing({
        hourlyRate: rate,
        sessionDuration: duration,
        sessionDurations: [duration],
      });
      setPricing(rate, duration);
      setCurrentStage('companion_pricing');
      navigateToNextApplicationStep(navigation, Routes.COMPANION_PRICING, {
        correctionSection: 'pricing',
        missingRequirementKey: 'pricing',
      });
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Could not save your pricing. Please retry.';
      setRateError(Array.isArray(msg) ? msg[0] : msg);
      Alert.alert(t("alerts.error"), Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, rate, duration, MIN_RATE, MAX_RATE, setPricing, setCurrentStage, navigation, t]);
  return <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />
      

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* ── Hero ── */}
        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.CompanionPricingContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="payments" size={44} color={_tc.gold} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="verified-user" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* ── Headline ── */}
        <Text style={styles.headline}>{t("application.set_your_companion_pricing")}</Text>
        <Text style={styles.subheadline}>{t("application.choose_a_professional_rate_for_verified")}

        </Text>

        {/* ── Base Pricing Card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("application.base_hourly_price") || "BASE HOURLY PRICE"}</Text>
          <Text style={styles.cardBody}>{t("application.set_your_standard_price_for_a_verified_p")}</Text>

          {/* Price display */}
          <View style={styles.priceDisplay}>
            <Text style={styles.priceValue}>{RUPEE}{rate.toLocaleString('en-IN')}</Text>
            <Text style={styles.priceUnit}>{t("application.per_hour") || "per hour"}</Text>
          </View>

          {/* Stepper row */}
          <View style={styles.sliderRow}>
            <View style={styles.sliderRangeRow}>
              <Text style={styles.rangeText}>{RUPEE}{MIN_RATE}</Text>
              <Text style={styles.rangeText}>{RUPEE}{MAX_RATE.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.stepperRow}>
              <TouchableOpacity accessibilityRole="button" style={styles.stepBtn} onPress={() => handleSliderStep('dec')} accessibilityLabel={t("accessibility.decrease_rate")}>
                <Icon name="remove" size={20} color={_tc.gold} />
              </TouchableOpacity>
              <View style={styles.trackWrap}>
                <View style={styles.track} />
                <View style={[styles.trackFill, {
                width: `${Math.min(100, Math.max(0, (rate - MIN_RATE) / Math.max(1, MAX_RATE - MIN_RATE) * 100))}%`
              }]} />
                
              </View>
              <TouchableOpacity accessibilityRole="button" style={styles.stepBtn} onPress={() => handleSliderStep('inc')} accessibilityLabel={t("accessibility.increase_rate")}>
                <Icon name="add" size={20} color={_tc.gold} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Suggestion note */}
          <View style={styles.suggestionRow}>
            <Icon name="tips-and-updates" size={18} color={_tc.gold} />
            <View style={styles.suggestionContent}>
              <Text style={styles.suggestionPrimary}>{t("application.suggested_range")} {RUPEE}500 – {RUPEE}900</Text>
              <Text style={styles.suggestionSecondary}>{t("application.based_on_similar_verified_companions_in")}

              </Text>
            </View>
          </View>

          {/* Custom input */}
          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>{t("application.custom_hourly_price") || "Custom hourly price"}</Text>
            <View style={styles.inputWrap}>
              <Text style={styles.currencySymbol}>{RUPEE}</Text>
              <TextInput style={styles.input} value={customInput} onChangeText={handleCustomInput} keyboardType="number-pad" maxLength={6} placeholder="0" placeholderTextColor={_tc.textMuted} accessibilityLabel={t("accessibility.custom_session_price")} />
            </View>
            {rateError ? (
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: _tc.softWarning, fontSize: 12, marginTop: 6 }}>
                {rateError}
              </Text>
            ) : null}
          </View>
          
          {/* Category-wise Price Breakdown */}
          <View style={{ marginTop: spacing.md }}>
            <Text style={[styles.cardTitle, { marginBottom: spacing.sm }]}>{t("application.category_rates") || "CATEGORY RATES (PER HOUR)"}</Text>
            {Object.entries(admin.categoryPriceMultipliers).map(([category, multiplier]) => {
              const categoryRate = Math.round(rate * Number(multiplier || 1));
              return (
                <View key={category} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: _tc.borderSurface }}>
                  <Text style={textStyles.bodySm}>
                    {formatCategoryLabel(category)}
                  </Text>
                  <Text style={[textStyles.bodySm, { color: _tc.textPrimary }]}>
                    {RUPEE}{categoryRate.toLocaleString('en-IN')}
                  </Text>
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* ── Session Duration Card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("application.session_duration")}</Text>
          <Text style={styles.cardBody}>{t("application.choose_the_default_session_length_custom")}</Text>
          <View style={styles.durationList}>
            {DURATIONS.map((d, idx) => {
            const sel = duration === d;
            return <TouchableOpacity  key={d} style={[styles.durationRow, idx < DURATIONS.length - 1 && styles.durationRowBorder, sel && styles.durationRowSelected]} onPress={() => setDuration(d)} accessibilityRole="radio" accessibilityState={{
              selected: sel
            }}>
                  {sel && <View style={styles.durationAccent} />}
                  <Text style={[styles.durationLabel, sel && styles.durationLabelSel]}>
                    {d} {t("application.minutes")}
                  </Text>
                  <View style={[styles.radioCircle, sel && styles.radioCircleSel]}>
                    {sel && <View style={styles.radioInner} />}
                  </View>
                </TouchableOpacity>;
          })}
          </View>
        </GlassCard>

        {/* ── Earnings Preview Card ── */}
        <GlassCard style={styles.card}>
          <View style={styles.earningsHeader}>
            <View style={styles.earningsIconWrap}>
              <Icon name="trending-up" size={16} color={_tc.safetyGreen} />
            </View>
            <Text style={styles.cardTitle}>{t("application.estimated_earnings")}</Text>
          </View>

          <View style={styles.earningRow}>
            <Text style={[textStyles.bodyMd, {
            color: _tc.textSecondary
          }]}>{t("content.application_kyc.CompanionPricingContent.EARNINGS_SESSION")}</Text>
            <Text style={[textStyles.bodyMd, {
            color: _tc.textPrimary
          }]}>{RUPEE}{rate.toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.earningDivider} />
          <View style={styles.earningRow}>
            <Text style={[textStyles.bodyMd, {
            color: _tc.textSecondary
          }]}>{t("application.platform_fee")}</Text>
            <Text style={[textStyles.bodyMd, {
            color: _tc.textMuted
          }]}>-{RUPEE}{platformFee}</Text>
          </View>
          <View style={styles.earningDivider} />
          <View style={styles.earningRow}>
            <Text style={[textStyles.labelMd, {
            color: _tc.textPrimary
          }]}>{t("content.application_kyc.CompanionPricingContent.EARNINGS_YOU")}</Text>
            <Text style={[textStyles.metricSm, {
            color: _tc.safetyGreen
          }]}>
              {RUPEE}{estimatedEarning.toLocaleString('en-IN')}
            </Text>
          </View>
        </GlassCard>

        {/* ── Pricing Rules Card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.CompanionPricingContent.PRICING_RULES_TITLE").toUpperCase()}</Text>
          <View style={styles.rulesList}>
            {[{
            icon: 'visibility',
            label: t("content.application.CompanionPricingScreen.transparent_pricing"),
            body: 'Customers see exactly what they pay upfront.'
          }, {
            icon: 'security',
            label: t("content.application.CompanionPricingScreen.platform_payments_only"),
            body: 'All transactions must happen on CoBuddy.'
          }, {
            icon: 'money-off',
            label: t("content.application.CompanionPricingScreen.no_cash_requests"),
            body: 'Off-platform payments are a policy violation.'
          }, {
            icon: 'gavel',
            label: t("content.application.CompanionPricingScreen.reviewed_before_publishing"),
            body: 'Unusual rates require additional verification.'
          }].map((rule) => <View key={rule.label} style={styles.ruleRow}>
                <View style={styles.ruleIconWrap}>
                  <Icon name={rule.icon as any} size={spacing.iconMd} color={_tc.gold} />
                </View>
                <View style={styles.ruleText}>
                  <Text style={[textStyles.labelMd, {
                color: _tc.textPrimary
              }]}>{rule.label}</Text>
                  <Text style={[textStyles.bodySm, {
                color: _tc.textSecondary
              }]}>{rule.body}</Text>
                </View>
              </View>)}
          </View>
        </GlassCard>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* ── CTA Footer ₹ identical to CPN-021 to CPN-032 ── */}
      <View style={styles.ctaWrap}>
        <ActionButton label={t("content.application_kyc.CompanionPricingContent.CTA_PRIMARY")} onPress={handleContinue} variant="primary" rightIcon={t("application.arrow_forward")} accessibilityLabel={t("accessibility.save_pricing_and_continue")} />
        
        <ActionButton label={t("content.application_kyc.CompanionPricingContent.CTA_SAVE_DRAFT")} onPress={() => {
        setApplicationResumeTarget({
          route: Routes.COMPANION_PRICING
        });
        setDraftSaved(new Date().toISOString());
        navigation.navigate(Routes.APPLICATION_SAVED_DRAFT);
      }} variant="ghost" style={styles.draftBtn} accessibilityLabel={t("accessibility.save_draft")} />
        
      </View>
    </SafeAreaView>;
}
const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: {
            flex: 1,
            backgroundColor: _tc.rootBg
          },
          scroll: {
            flex: 1
          },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },
          // Hero ₹ exactly matches CPN-021
          heroWrap: {
            alignSelf: 'center',
            position: 'relative',
            marginBottom: spacing.sm
          },
          heroCircle: {
            width: 88,
            height: 88,
            borderRadius: 44,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: _tc.gold,
            shadowOffset: {
              width: 0,
              height: 0
            },
            shadowOpacity: 0.2,
            shadowRadius: 16,
            elevation: 6
          },
          heroBadge: {
            position: 'absolute',
            bottom: -2,
            right: -2,
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center'
          },
          // Headline ₹ exactly matches CPN-021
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
          card: {
            gap: spacing.md
          },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },
          cardBody: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            lineHeight: 20
          },
          // Price display
          priceDisplay: {
            alignItems: 'center',
            paddingVertical: spacing.md
          },
          priceValue: {
            ...textStyles.metricLg,
            color: _tc.gold,
            fontSize: 44
          },
          priceUnit: {
            ...textStyles.labelSm,
            color: _tc.textMuted,
            marginTop: spacing.xs,
            letterSpacing: 0.5
          },
          // Stepper
          sliderRow: {
            gap: spacing.sm
          },
          sliderRangeRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingHorizontal: 2
          },
          rangeText: {
            ...textStyles.labelSm,
            color: _tc.textMuted
          },
          stepperRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm
          },
          stepBtn: {
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center'
          },
          trackWrap: {
            flex: 1,
            height: 4,
            position: 'relative'
          },
          track: {
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: _tc.elevatedSurface,
            borderRadius: 2
          },
          trackFill: {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            backgroundColor: _tc.gold,
            borderRadius: 2
          },
          // Suggestion
          suggestionRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
            padding: spacing.md,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: radius.md
          },
          suggestionContent: {
            flex: 1
          },
          suggestionPrimary: {
            ...textStyles.labelMd,
            color: _tc.textPrimary,
            marginBottom: 2
          },
          suggestionSecondary: {
            ...textStyles.bodySm,
            color: _tc.textSecondary
          },
          // Custom input
          inputBlock: {
            gap: spacing.xs
          },
          inputLabel: {
            ...textStyles.labelSm,
            color: _tc.textMuted
          },
          inputWrap: {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: radius.md,
            height: spacing.inputHeight
          },
          currencySymbol: {
            paddingLeft: spacing.md,
            ...textStyles.bodyLg,
            color: _tc.textMuted
          },
          input: {
            flex: 1,
            paddingHorizontal: spacing.sm,
            ...textStyles.bodyLg,
            color: _tc.textPrimary
          },
          // Duration list
          durationList: {
            gap: 0
          },
          durationRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.xs,
            position: 'relative'
          },
          durationRowBorder: {
            borderBottomWidth: 1,
            borderBottomColor: _tc.borderSurface
          },
          durationRowSelected: {
            backgroundColor: _tc.goldSubtle
          },
          durationAccent: {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 3,
            backgroundColor: _tc.gold,
            borderRadius: 2
          },
          durationLabel: {
            ...textStyles.bodyMd,
            color: _tc.textPrimary
          },
          durationLabelSel: {
            color: _tc.gold,
            fontFamily: 'Inter-SemiBold'
          },
          radioCircle: {
            width: 20,
            height: 20,
            borderRadius: 10,
            borderWidth: 1.5,
            borderColor: _tc.textMuted,
            alignItems: 'center',
            justifyContent: 'center'
          },
          radioCircleSel: {
            borderColor: _tc.gold
          },
          radioInner: {
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: _tc.gold
          },
          // Earnings
          earningsHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm
          },
          earningsIconWrap: {
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: _tc.safetyGreenSubtle,
            borderWidth: 1,
            borderColor: `${_tc.safetyGreen}30`,
            alignItems: 'center',
            justifyContent: 'center'
          },
          earningRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: spacing.sm
          },
          earningDivider: {
            height: 1,
            backgroundColor: _tc.borderSurface
          },
          // Rules
          rulesList: {
            gap: spacing.md,
            marginTop: spacing.xs
          },
          ruleRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md
          },
          ruleIconWrap: {
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center'
          },
          ruleText: {
            flex: 1,
            gap: 2
          },
          bottomPad: {
            height: spacing.xl
          },
          // CTA footer ₹ exact copy from CPN-021
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            gap: spacing.xs
          },
          draftBtn: {
            marginTop: spacing.xs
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