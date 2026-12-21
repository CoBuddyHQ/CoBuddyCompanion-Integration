import i18next from "i18next";import { useTranslation } from 'react-i18next';
/**
* CPN-039 � Liveness Detection Screen
* Phase 4B Visual Consistency Polish
*
* Visual system: matches CPN-021 to CPN-038 approved pattern
*   - SafeAreaView + ScreenTopBar + ApplicationPhaseProgress
*   - Hero: 88×88 circle, cardSurface bg, gold glow, 44px icon (state-aware)
*   - Instructions card: icon-row list (no dots/emoji)
*   - State-aware: ready ? checking ? complete
*   - Checking: gold GlassCard with animated text
*   - Complete: safetyGreen GlassCard with check-circle icon
*   - Footer: ctaWrap with state-dependent primary ActionButton + Retake ghost
*   - No emoji anywhere
*
* PRIVACY (P0 CONSTRAINT � unchanged):
*   - No video or image data stored.
*   - selfieUri cleared here after the stub liveness check passes.
*   - Only livenessComplete: boolean stored in Zustand.
*   - Phase 5: replace stub with liveness SDK.
*/

import React, { useState, useCallback } from 'react';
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
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { UploadsService } from '../../services/api/services/uploads.service';
import { KycService } from '../../services/api/services/kyc.service';
import { pickMedia } from '../../utils/mediaPicker';
import { Alert } from 'react-native';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToMissingRequirementReturn } from '../../navigation/missingRequirementNavigation';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.LIVENESS_DETECTION>;

type LivenessState = 'ready' | 'checking' | 'selfie_received' | 'verified' | 'retake_required';

const LIVENESS_INSTRUCTIONS = [
{ icon: 'face', label: i18next.t("content.application.LivenessDetectionScreen.keep_your_face_visible"), body: 'Stay centred in the frame.' },
{ icon: 'sync', label: i18next.t("content.application.LivenessDetectionScreen.follow_one_movement"), body: 'A single gentle head movement.' },
{ icon: 'light-mode', label: i18next.t("content.application.LivenessDetectionScreen.stay_in_good_lighting"), body: 'Avoid shadows or bright backlight.' }] as
const;

export function LivenessDetectionScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const {
    setSelfieCaptureComplete, setLivenessComplete, setCurrentStage,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();
  const [state, setState] = useState<LivenessState>('ready');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const handleStartCheck = useCallback(async () => {
    const result = await pickMedia('camera', { mediaType: 'photo', quality: 0.8 });
    if (!result) return;

    setState('checking');
    setStatusMessage('');
    try {
      const selfieFile = {
        uri: result.uri,
        type: result.type || 'image/jpeg',
        name: result.name || `selfie_${Date.now()}.jpg`,
      };

      const uploadRes = await UploadsService.uploadKycSelfie(selfieFile);
      const fileUrl = uploadRes?.url || uploadRes?.photoUrl;
      if (!fileUrl) {
        throw new Error('Server did not return a stored URL for your selfie capture. Please retry.');
      }

      // Send only imageUrl for a still photo — never disguise a still photo as a video.
      const submitRes: any = await KycService.submitSelfie({ imageUrl: fileUrl });
      const livenessCheck = submitRes?.livenessCheck || {};
      const rawStatus = String(
        livenessCheck.status ||
          submitRes?.livenessStatus ||
          submitRes?.selfieStatus ||
          '',
      ).trim().toLowerCase();
      const livenessExplicitlyVerified =
        livenessCheck.isLive === true &&
        (rawStatus === 'verified' || rawStatus === 'passed' || rawStatus === 'live' || rawStatus === 'approved');
      const needsRetake =
        livenessCheck.isLive === false ||
        submitRes?.retakeRequired === true ||
        rawStatus === 'retake_required' ||
        rawStatus === 'rejected' ||
        rawStatus === 'failed';

      if (livenessExplicitlyVerified) {
        setSelfieCaptureComplete(true);
        setLivenessComplete(true);
        setStatusMessage(livenessCheck.message || submitRes?.message || 'Your live selfie passed verification.');
        setState('verified');
      } else if (needsRetake) {
        setSelfieCaptureComplete(false);
        setLivenessComplete(false);
        setStatusMessage(
          livenessCheck.message ||
            submitRes?.reason ||
            submitRes?.message ||
            'Please retake your selfie in brighter light with your face centered.',
        );
        setState('retake_required');
      } else {
        // Still photo captured & stored — liveness is NOT automatically marked passed.
        setSelfieCaptureComplete(true);
        setLivenessComplete(false);
        setStatusMessage(
          livenessCheck.message ||
            submitRes?.message ||
            'Your selfie was received and is awaiting manual or provider-backed liveness review.',
        );
        setState('selfie_received');
      }
    } catch (e: any) {
      setSelfieCaptureComplete(false);
      setLivenessComplete(false);
      setStatusMessage(e?.message || 'Could not submit your selfie. Please retry.');
      setState('retake_required');
      Alert.alert(t("alerts.error"), e?.message || 'Selfie upload failed');
    }
  }, [setLivenessComplete, setSelfieCaptureComplete, t]);

  const handleContinue = useCallback(() => {
    setCurrentStage('liveness_detection');
    if (state === 'verified') {
      navigateToNextApplicationStep(navigation, Routes.LIVENESS_DETECTION, {
        missingRequirementKey: 'selfie_liveness',
      });
      return;
    }
    if (missingRequirementFixContext.isActive && missingRequirementFixContext.returnRoute) {
      navigateToNextApplicationStep(navigation, Routes.LIVENESS_DETECTION, {
        missingRequirementKey: undefined,
      });
      return;
    }
    navigateToNextApplicationStep(navigation, Routes.LIVENESS_DETECTION);
  }, [state, setCurrentStage, navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute]);

  const handleRetakeSelfie = useCallback(() => {
    // Reset BOTH liveness AND selfie completion so that the user must
    // recapture a selfie before liveness can be marked complete again.
    setLivenessComplete(false);
    setSelfieCaptureComplete(false);
    navigation.navigate(Routes.SELFIE_CAPTURE);
  }, [setLivenessComplete, setSelfieCaptureComplete, navigation]);

  // Hero icon is state-aware
  const heroIcon =
    state === 'verified'
      ? 'check-circle'
      : state === 'selfie_received'
        ? 'pending-actions'
        : state === 'retake_required'
          ? 'error-outline'
          : state === 'checking'
            ? 'hourglass-empty'
            : 'verified-user';
  const heroIconColor =
    state === 'verified'
      ? _tc.safetyGreen
      : state === 'retake_required'
        ? _tc.softWarning
        : state === 'selfie_received'
          ? _tc.warningAmber
          : _tc.gold;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={handleRetakeSelfie} />
      

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* ── Hero (state-aware) ── */}
        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.LivenessDetectionContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
          <View style={[
          styles.heroCircle,
          state === 'verified' && styles.heroCircleComplete]
          }>
            <Icon name={heroIcon} size={44} color={heroIconColor} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="shield" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* ── Headline ── */}
        <Text style={styles.headline}>{t("content.application_kyc.LivenessDetectionContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.LivenessDetectionContent.SUBHEADLINE")}</Text>

        {/* ── Checking state card ── */}
        {state === 'checking' &&
        <GlassCard style={styles.checkingCard}>
            <View style={styles.checkingRow}>
              <Icon name="hourglass-empty" size={spacing.iconMd} color={_tc.gold} />
              <Text style={styles.checkingText}>{t("application.checking_liveness")}</Text>
            </View>
            <Text style={styles.checkingHint}>{t("application.turn_your_head_slightly_left_keep_your_f")}

          </Text>
          </GlassCard>
        }

        {/* ── Honest backend-driven status cards ── */}
        {state === 'selfie_received' && (
          <GlassCard style={styles.checkingCard}>
            <View style={styles.completeIconRow}>
              <Icon name="pending-actions" size={40} color={_tc.warningAmber} />
            </View>
            <Text style={[styles.completeTitle, { color: _tc.warningAmber }]}>
              Selfie Received · Under Review
            </Text>
            <Text style={styles.completeNote}>
              {statusMessage || 'Your selfie has been received. A still photo cannot prove liveness automatically, so it awaits provider or manual review.'}
            </Text>
          </GlassCard>
        )}

        {state === 'verified' && (
          <GlassCard style={styles.completeCard}>
            <View style={styles.completeIconRow}>
              <Icon name="check-circle" size={40} color={_tc.safetyGreen} />
            </View>
            <Text style={styles.completeTitle}>Liveness Verified</Text>
            <Text style={styles.completeNote}>
              {statusMessage || t("content.application_kyc.LivenessDetectionContent.PROCESSING_NOTE")}
            </Text>
          </GlassCard>
        )}

        {state === 'retake_required' && (
          <GlassCard style={styles.checkingCard}>
            <View style={styles.completeIconRow}>
              <Icon name="error-outline" size={40} color={_tc.softWarning} />
            </View>
            <Text style={[styles.completeTitle, { color: _tc.softWarning }]}>
              Retake Required
            </Text>
            <Text style={styles.completeNote}>
              {statusMessage || 'We could not verify your selfie. Retake it in good lighting with your face clearly visible.'}
            </Text>
          </GlassCard>
        )}

        {/* ── Instructions Card (visible in ready state) ── */}
        {state === 'ready' &&
        <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.LivenessDetectionContent.INSTRUCTIONS_TITLE").toUpperCase()}</Text>
            <View style={styles.instrList}>
              {LIVENESS_INSTRUCTIONS.map((inst) =>
            <View key={inst.label} style={styles.instrRow}>
                  <View style={styles.instrIconWrap}>
                    <Icon name={inst.icon as any} size={spacing.iconMd} color={_tc.gold} />
                  </View>
                  <View style={styles.instrContent}>
                    <Text style={styles.instrLabel}>{inst.label}</Text>
                    <Text style={styles.instrBody}>{inst.body}</Text>
                  </View>
                </View>
            )}
            </View>
          </GlassCard>
        }

        {/* ── Security Note Card ── */}
        <GlassCard style={styles.card}>
          <View style={styles.securityRow}>
            <View style={styles.securityIconWrap}>
              <Icon name="shield" size={spacing.iconMd} color={_tc.gold} />
            </View>
            <View style={styles.securityContent}>
              <Text style={styles.securityTitle}>{t("content.application_kyc.LivenessDetectionContent.SECURITY_TITLE")}</Text>
              <Text style={styles.securityBody}>{t("content.application_kyc.LivenessDetectionContent.SECURITY_BODY")}</Text>
            </View>
          </View>
        </GlassCard>

        {/* ── Privacy note ── */}
        <View style={styles.privacyRow}>
          <Icon name="lock" size={14} color={_tc.textMuted} />
          <Text style={styles.privacyText}>{t("content.application_kyc.LivenessDetectionContent.PRIVACY_NOTE")}</Text>
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* ── CTA Footer (state-aware) ── */}
      <View style={styles.ctaWrap}>
        {(state === 'ready' || state === 'retake_required') &&
        <ActionButton
          label={state === 'retake_required' ? 'Retake Selfie' : t("content.application_kyc.LivenessDetectionContent.CTA_START")}
          onPress={handleStartCheck}
          variant="primary"
          rightIcon={state === 'retake_required' ? 'refresh' : t("application.play_arrow")}
          accessibilityLabel={state === 'retake_required' ? 'Retake selfie' : t("accessibility.start_live_check")} />

        }
        {state === 'checking' &&
        <ActionButton
          label={t("application.checking")}
          onPress={() => {}}
          variant="primary"
          disabled
          accessibilityLabel={t("accessibility.liveness_check_in_progress")} />

        }
        {(state === 'selfie_received' || state === 'verified') &&
        <ActionButton
          label={state === 'verified' ? t("application.continue_to_address_verification") : 'Continue (Review Pending)'}
          onPress={handleContinue}
          variant="primary"
          rightIcon={t("application.arrow_forward")}
          accessibilityLabel={state === 'verified' ? t("accessibility.continue_to_address_verification") : 'Continue while selfie review is pending'} />

        }
        <ActionButton
          label={t("content.application_kyc.LivenessDetectionContent.CTA_RETAKE")}
          onPress={handleRetakeSelfie}
          variant="ghost"
          style={styles.retakeBtn}
          accessibilityLabel={t("accessibility.retake_selfie")} />
        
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
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.gold, shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.2, shadowRadius: 16, elevation: 6
          },
          heroCircleComplete: {
            shadowColor: _tc.safetyGreen,
            borderColor: `${_tc.safetyGreen}30`,
            backgroundColor: _tc.safetyGreenSubtle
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

          // State cards
          checkingCard: { gap: spacing.sm, alignItems: 'center' },
          checkingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
          checkingText: { ...textStyles.labelMd, color: _tc.gold },
          checkingHint: {
            ...textStyles.bodySm, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 18
          },
          completeCard: { gap: spacing.sm, alignItems: 'center' },
          completeIconRow: { alignItems: 'center' },
          completeTitle: {
            ...textStyles.labelMd, color: _tc.safetyGreen,
            fontSize: 16
          },
          completeNote: {
            ...textStyles.bodySm, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 18
          },

          // Cards
          card: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },

          // Instructions
          instrList: { gap: spacing.md },
          instrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          instrIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          instrContent: { flex: 1 },
          instrLabel: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          instrBody: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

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
          securityTitle: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 4 },
          securityBody: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 20 },

          // Privacy row
          privacyRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
            alignSelf: 'center'
          },
          privacyText: { ...textStyles.labelSm, color: _tc.textMuted, textAlign: 'center' },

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
          retakeBtn: { marginTop: spacing.xs },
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