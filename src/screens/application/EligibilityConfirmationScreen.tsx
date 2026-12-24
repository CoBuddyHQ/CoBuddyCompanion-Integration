import { useTranslation } from 'react-i18next';
/**
 * CPN-022 — EligibilityConfirmationScreen
 * Stitch ref: eligibility_confirmation_screen/code.html
 *
 * Layout:
 *  - ScreenTopBar + phase badge
 *  - Shield icon + headline
 *  - 5 confirmation checkboxes in GlassCard
 *  - Primary CTA gated on all 5 checked
 *
 * Content: EligibilityContent from applicationKycContent.ts
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

import { useApplicationStore, EligibilityKey } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.ELIGIBILITY_CONFIRMATION>;

const EligibilityConfirmationScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const { eligibilityConfirmed, setEligibilityConfirmed, setCurrentStage, onboardingStatus, hydrateOnboardingStatus } = useApplicationStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-redirect if backend already completed eligibility
  useEffect(() => {
    if (onboardingStatus?.completedModules?.includes('eligibility')) {
      navigateToNextApplicationStep(navigation, Routes.ELIGIBILITY_CONFIRMATION);
    }
  }, [onboardingStatus, navigation]);

  const allConfirmed = ((Array.isArray(t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true })) ? (t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true }) as any[]) : [])).every(
    (c) => eligibilityConfirmed[c.id as EligibilityKey]
  );

  const handleToggle = (id: string) => {
    setEligibilityConfirmed(id as EligibilityKey, !eligibilityConfirmed[id as EligibilityKey]);
  };

  const handleContinue = async () => {
    if (!allConfirmed || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await KycService.saveDeclaration({
        agreedAt: new Date().toISOString(),
        eligibilityConfirmed: true,
      });
      if ((res as any)?.onboardingStatus) {
        hydrateOnboardingStatus((res as any).onboardingStatus);
      }
      setCurrentStage('eligibility');
      navigateToNextApplicationStep(navigation, Routes.ELIGIBILITY_CONFIRMATION);
    } catch (e: any) {
      Alert.alert('Unable to save', e?.message || 'Eligibility confirmation was not saved. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => navigation.goBack()} />
      

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="shield" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.EligibilityContent.BADGE_LABEL")}</Text>
        </View>

        {/* Hero */}
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="fact-check" size={44} color={_tc.gold} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="verified-user" size={16} color={_tc.gold} />
          </View>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.EligibilityContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.EligibilityContent.SUBHEADLINE")}</Text>

        {/* Confirmation list */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.EligibilityContent.SECTION_TITLE")}</Text>
          <Text style={styles.cardBody}>{t("content.application_kyc.EligibilityContent.SECTION_BODY")}</Text>

          <View style={styles.confirmList}>
            {((Array.isArray(t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true })) ? (t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true }) as any[]) : [])).map((item, index) => {
              const checked = eligibilityConfirmed[item.id as EligibilityKey];
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={`ui-opt-${index}-${item.id}`}
                  style={[styles.confirmRow, checked && styles.confirmRowChecked]}
                  onPress={() => handleToggle(item.id)}
                  activeOpacity={0.75}
                  
                  accessibilityState={{ checked }}
                  accessibilityLabel={item.label}>
                  {/* Icon */}
                  <View style={[styles.confirmIcon, checked && styles.confirmIconChecked]}>
                    <Icon
                      name={checked ? 'check-circle' : item.icon}
                      size={20}
                      color={checked ? _tc.onGold : _tc.gold} />
                    
                  </View>
                  {/* Text */}
                  <View style={styles.confirmText}>
                    <Text style={[styles.confirmLabel, checked && styles.confirmLabelChecked]}>
                      {item.label}
                    </Text>
                    {item.note ?
                    <Text style={styles.confirmNote}>{item.note}</Text> :
                    null}
                  </View>
                </TouchableOpacity>);

            })}
          </View>
        </GlassCard>

        {/* Progress hint */}
        <View style={styles.progressHint}>
          <Text style={styles.progressHintText}>
            {((Array.isArray(t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true })) ? (t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true }) as any[]) : [])).filter(
              (c) => eligibilityConfirmed[c.id as EligibilityKey]
            ).length}{' '}
            / {((Array.isArray(t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true })) ? (t("content.application_kyc.EligibilityContent.CONFIRMATIONS", { returnObjects: true }) as any[]) : [])).length}{' '}{t("application.confirmed")}
          </Text>
        </View>

      </ScrollView>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        {!allConfirmed &&
        <Text style={styles.disabledTip}>{t("content.application_kyc.EligibilityContent.CTA_DISABLED_TIP")}</Text>
        }
        <ActionButton
          label={isSubmitting ? 'Saving…' : t("content.application_kyc.EligibilityContent.CTA_PRIMARY")}
          onPress={handleContinue}
          variant="primary"
          disabled={!allConfirmed || isSubmitting}
          rightIcon={isSubmitting ? undefined : t("application.arrow_forward")}
          accessibilityLabel={t("accessibility.confirm_eligibility_and_continue")} />
        
      </View>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },
          phaseBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border
          },
          phaseBadgeText: {
            ...textStyles.labelSm,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1
          },
          heroWrap: {
            alignSelf: 'center',
            position: 'relative'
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
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.18,
            shadowRadius: 14,
            elevation: 5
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
          headline: {
            ...textStyles.displaySm,
            color: _tc.textPrimary,
            textAlign: 'center',
            fontFamily: 'PlayfairDisplay-SemiBold'
          },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center'
          },
          card: { gap: spacing.md },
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
          confirmList: { gap: spacing.sm },
          confirmRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          confirmRowChecked: {
            borderColor: _tc.border,
            backgroundColor: `${_tc.gold}12`
          },
          confirmIcon: {
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          },
          confirmIconChecked: {
            backgroundColor: _tc.gold,
            borderColor: _tc.gold
          },
          confirmText: { flex: 1, gap: 2 },
          confirmLabel: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            lineHeight: 22
          },
          confirmLabelChecked: { color: _tc.textPrimary },
          confirmNote: {
            ...textStyles.bodySm,
            color: _tc.textMuted,
            lineHeight: 18
          },
          progressHint: {
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          progressHintText: {
            ...textStyles.labelSm,
            color: _tc.textMuted
          },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            gap: spacing.xs
          },
          disabledTip: {
            ...textStyles.bodySm,
            color: _tc.textMuted,
            textAlign: 'center'
          }
        });

export default EligibilityConfirmationScreen;
