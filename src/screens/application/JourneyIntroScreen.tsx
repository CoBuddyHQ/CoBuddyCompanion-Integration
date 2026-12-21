import { useTranslation } from 'react-i18next';
/**
* CPN-021 — JourneyIntroScreen
* Stitch ref: companion_journey_intro_screen/code.html
*
* Layout:
*  - ScreenTopBar (back disabled on first screen)
*  - Gold circle icon (rocket_launch) with glow + badge
*  - Playfair headline + subtitle
*  - 5 phase steps (vertical list with icons, labels, descriptions)
*  - Save note pill
*  - Privacy note (GlassCard)
*  - "Begin Application" primary CTA
*
* Content: JourneyIntroContent from applicationKycContent.ts
*/

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';
import type { OnboardingStatus } from '../../store/types/store.types';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.JOURNEY_INTRO>;

const APPLICATION_PHASES = [
  { id: 'phase1', icon: 'person' },
  { id: 'phase2', icon: 'badge' },
  { id: 'phase3', icon: 'account-balance' },
  { id: 'phase4', icon: 'task-alt' }
];

// ─── Button config for each application state ────────────────────────────────
type ButtonMode = 'loading' | 'begin' | 'continue' | 'review' | 'submitted';

const JourneyIntroScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const { setCurrentStage, hydrateOnboardingStatus } = useApplicationStore();
  const [buttonMode, setButtonMode] = useState<ButtonMode>('loading');
  const [resumeRoute, setResumeRoute] = useState<string | null>(null);

  // ─── Live backend fetch on every mount (no stale cache) ──────────────────
  const fetchProgress = useCallback(async () => {
    setButtonMode('loading');
    try {
      const res = await KycService.getKycStatus();
      if (!res?.onboardingStatus) {
        setButtonMode('begin');
        return;
      }
      const status: OnboardingStatus = res.onboardingStatus;

      // Hydrate Zustand so all other screens stay in sync
      hydrateOnboardingStatus(status);

      const appStatus = (status.applicationStatus || '').toLowerCase();
      const allModules = 19; // total modules in MODULES array

      if (appStatus === 'submitted' || appStatus === 'under_review' || appStatus === 'pending_review') {
        setButtonMode('submitted');
      } else if (status.completedModules.length >= allModules) {
        setButtonMode('review');
      } else if (status.hasStarted) {
        // User has progress — resume from backend route
        setResumeRoute(status.resumeRoute || null);
        setButtonMode('continue');
      } else {
        setButtonMode('begin');
      }
    } catch {
      setButtonMode('begin'); // network error → allow fresh start
    }
  }, [hydrateOnboardingStatus]);

  useEffect(() => {
    setCurrentStage('journey_intro');
    fetchProgress();
  }, [setCurrentStage, fetchProgress]);

  // ─── Button press handlers ────────────────────────────────────────────────
  const handleBegin = () => navigation.navigate(Routes.ELIGIBILITY_CONFIRMATION);

  const handleContinue = () => {
    if (!resumeRoute) {
      navigation.navigate(Routes.ELIGIBILITY_CONFIRMATION);
      return;
    }
    // Navigate directly to the backend's first incomplete step,
    // keeping JourneyIntro at index 0 so Back navigation works cleanly.
    navigation.reset({
      index: 1,
      routes: [
        { name: Routes.JOURNEY_INTRO },
        { name: resumeRoute as any },
      ],
    });
  };

  const handleReview = () => navigation.navigate(Routes.PROFILE_COMPLETION_CHECKLIST as any);
  const handleSubmitted = () => navigation.navigate(Routes.VERIFICATION_HUB as any);

  // ─── Derive button props from mode ───────────────────────────────────────
  const buttonConfig = {
    loading:   { label: 'Loading…',               onPress: () => {}, disabled: true },
    begin:     { label: 'Begin Application →',     onPress: handleBegin,     disabled: false },
    continue:  { label: 'Continue Application →',  onPress: handleContinue,  disabled: false },
    review:    { label: 'Review Application →',    onPress: handleReview,    disabled: false },
    submitted: { label: 'View Application Status', onPress: handleSubmitted, disabled: false },
  }[buttonMode];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Hero icon */}
        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.JourneyIntroContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="flight-takeoff" size={44} color={_tc.gold} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="verified-user" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* Headline */}
        <Text style={styles.headline}>{t("content.application_kyc.JourneyIntroContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.JourneyIntroContent.SUBHEADLINE")}</Text>

        {/* Phase overview card */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.JourneyIntroContent.SECTION_TITLE")}</Text>
          <Text style={styles.cardBody}>{t("content.application_kyc.JourneyIntroContent.SECTION_BODY")}</Text>

          <View style={styles.phaseList}>
            {APPLICATION_PHASES.map((phase, idx) => {
              const phaseLabel = ((Array.isArray(t("content.application_kyc.JourneyIntroContent.PHASE_LABELS", { returnObjects: true })) ? (t("content.application_kyc.JourneyIntroContent.PHASE_LABELS", { returnObjects: true }) as any[]) : []))[idx];
              return (
                <View key={`ui-opt-${idx}-${phase.id}`} style={styles.phaseRow}>
                  <View style={styles.phaseIconWrap}>
                    <Icon name={phase.icon} size={20} color={_tc.gold} />
                  </View>
                  <View style={styles.phaseTextWrap}>
                    <View style={styles.phaseLabelRow}>
                      <Text style={styles.phaseStep}>{`${idx + 1}.`}</Text>
                      <Text style={styles.phaseLabel}>{phaseLabel?.phase}</Text>
                    </View>
                    <Text style={styles.phaseDesc}>{phaseLabel?.desc}</Text>
                  </View>
                </View>);

            })}
          </View>
        </GlassCard>

        {/* Save note */}
        <View style={styles.savePill}>
          <Icon name="save" size={14} color={_tc.safetyGreen} />
          <Text style={styles.savePillText}>{t("content.application_kyc.JourneyIntroContent.SAVE_NOTE")}</Text>
        </View>

        {/* Privacy card */}
        <GlassCard style={styles.privacyCard}>
          <View style={styles.privacyRow}>
            <Icon name="lock" size={18} color={_tc.gold} />
            <Text style={styles.privacyText}>{t("content.application_kyc.JourneyIntroContent.PRIVACY_NOTE")}</Text>
          </View>
        </GlassCard>

      </ScrollView>

      {/* CTA — backend-driven label */}
      <View style={styles.ctaWrap}>
        {buttonMode === 'loading' ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={_tc.gold} />
            <Text style={styles.loadingText}>Checking your progress…</Text>
          </View>
        ) : (
          <ActionButton
            label={buttonConfig.label}
            onPress={buttonConfig.onPress}
            variant="primary"
            disabled={buttonConfig.disabled}
            accessibilityLabel={buttonConfig.label} />
        )}
      </View>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },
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
            shadowOffset: { width: 0, height: 0 },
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
          phaseList: { gap: spacing.md, marginTop: spacing.sm },
          phaseRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md
          },
          phaseIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: _tc.elevatedSurface,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: _tc.border
          },
          phaseTextWrap: { flex: 1, gap: 2 },
          phaseLabelRow: { flexDirection: 'row', gap: spacing.xs },
          phaseStep: {
            ...textStyles.labelMd,
            color: _tc.gold
          },
          phaseLabel: {
            ...textStyles.labelMd,
            color: _tc.textPrimary
          },
          phaseDesc: {
            ...textStyles.bodySm,
            color: _tc.textSecondary
          },
          savePill: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: `${_tc.safetyGreen}18`,
            borderWidth: 1,
            borderColor: `${_tc.safetyGreen}30`
          },
          savePillText: {
            ...textStyles.labelSm,
            color: _tc.safetyGreen
          },
          privacyCard: {},
          privacyRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm
          },
          privacyText: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            flex: 1,
            lineHeight: 20
          },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border
          },
          loadingWrap: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
            paddingVertical: spacing.md,
          },
          loadingText: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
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
          } });

export default JourneyIntroScreen;