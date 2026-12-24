import { useTranslation } from 'react-i18next';
import React, { useState, useCallback, useEffect } from 'react';
import {
  Alert,
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { UploadsService } from '../../services/api/services/uploads.service';
import { KycService } from '../../services/api/services/kyc.service';
import { NativeModules } from 'react-native';
import {
  resolveBackendLivenessOutcome,
  type LivenessChallengeId,
} from '../../utils/livenessGuide';
import { LivenessOverlay } from '../../components/kyc/LivenessOverlay';
import {
  LiveSelfieCameraModal,
  type LiveSelfieCaptureAsset,
} from '../../components/kyc/LiveSelfieCameraModal';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.LIVENESS_DETECTION>;

const DEFAULT_CHALLENGES: LivenessChallengeId[] = [
  'look_straight',
  'turn_left',
  'turn_right',
  'look_up',
  'blink',
  'hold_center',
];

export function LivenessDetectionScreen({ navigation }: Props): React.JSX.Element {
  const { colors: _tc } = useThemeColors();
  const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const {
    setSelfieCaptureComplete,
    setLivenessComplete,
    setCurrentStage,
    missingRequirementFixContext,
  } = useApplicationStore();

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [challenges, setChallenges] = useState<LivenessChallengeId[]>(DEFAULT_CHALLENGES);
  const [stepIdx, setStepIdx] = useState(0);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'guiding' | 'submitting' | 'manual_review' | 'verified' | 'retake'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSandbox, setIsSandbox] = useState(false);
  const [ageInfo, setAgeInfo] = useState<string | null>(null);
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const [activeSession, setActiveSession] = useState<{ sessionId: string; nonce: string } | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && status === 'guiding') {
        setStatusMessage('Resumed — follow the guide to complete your single front-camera capture.');
      }
    });
    return () => sub.remove();
  }, [status]);

  const handleStartCheck = useCallback(async () => {
    if (!consentAccepted) return;
    setStatusMessage('');
    setAgeInfo(null);
    setStatus('guiding');

    try {
      // 1. Bind this attempt to a single-use server nonce, expiry & randomized challenge sequence.
      const session = await KycService.startLivenessSession(true);
      setIsSandbox(Boolean(session.isSandbox));
      if (Array.isArray(session.challenges) && session.challenges.length > 0) {
        setChallenges(session.challenges);
        setStepIdx(0);
      }
      setActiveSession({ sessionId: session.sessionId, nonce: session.nonce });
      // 2. Open custom in-app front-facing camera with ML Kit live pose/blink/quality guidance.
      setCameraModalVisible(true);
    } catch (e: any) {
      setSelfieCaptureComplete(false);
      setLivenessComplete(false);
      const msg = e?.message || 'Could not start liveness verification. Please retry.';
      setStatusMessage(msg);
      setStatus('retake');
      Alert.alert(t('alerts.error'), msg);
    }
  }, [consentAccepted, setLivenessComplete, setSelfieCaptureComplete, t]);

  const handleCameraCancel = useCallback(() => {
    setCameraModalVisible(false);
    setActiveSession(null);
    setStatus('idle');
  }, []);

  const handleCameraCaptured = useCallback(
    async (asset: LiveSelfieCaptureAsset) => {
      setCameraModalVisible(false);
      if (!activeSession) {
        setStatusMessage('Liveness session expired. Please retry.');
        setStatus('retake');
        return;
      }
      setPreviewUri(asset.uri);
      setStepIdx(Math.max(challenges.length - 1, 0));
      setStatus('submitting');
      try {
        const uploadRes = await UploadsService.uploadKycSelfie({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.name || `selfie_${Date.now()}.jpg`,
        });
        const fileUrl = uploadRes?.url || uploadRes?.photoUrl;
        if (!fileUrl) {
          throw new Error('Server did not return a stored URL for your selfie capture. Please retry.');
        }

        const verifyRes = await KycService.verifyLivenessSession({
          sessionId: activeSession.sessionId,
          nonce: activeSession.nonce,
          imageUrl: fileUrl,
          consentAccepted: true,
        });

        const outcome = resolveBackendLivenessOutcome(verifyRes);
        setIsSandbox(Boolean(verifyRes.isSandbox));
        if (verifyRes.ageCheck?.source === 'verified_id_dob') {
          setAgeInfo(
            verifyRes.ageCheck.eligible18Plus
              ? 'Age 18+ verified from ID date of birth.'
              : 'Age eligibility check failed (must be 18+ per verified ID DOB).',
          );
        }

        if (outcome === 'verified') {
          setSelfieCaptureComplete(true);
          setLivenessComplete(true);
          setStatusMessage(verifyRes.message || 'Live selfie passed server verification.');
          setStatus('verified');
        } else if (outcome === 'retake_required') {
          setSelfieCaptureComplete(false);
          setLivenessComplete(false);
          setStatusMessage(
            verifyRes.message ||
              'Retake required: ensure one clear face, good lighting, and no screen or printed photo.',
          );
          setStatus('retake');
        } else {
          // Unconfigured or sandbox result MUST NOT mark livenessComplete true.
          setSelfieCaptureComplete(true);
          setLivenessComplete(false);
          setStatusMessage(
            verifyRes.message ||
              'Selfie received and bound to this session. Pending provider/manual liveness review.',
          );
          setStatus('manual_review');
        }
      } catch (e: any) {
        setSelfieCaptureComplete(false);
        setLivenessComplete(false);
        const msg = e?.message || 'Could not complete liveness verification. Please retry.';
        setStatusMessage(msg);
        setStatus('retake');
        Alert.alert(t('alerts.error'), msg);
      } finally {
        setActiveSession(null);
        void NativeModules.CoBuddyLivenessCamera?.deleteTempFile?.(asset.uri).catch(() => {});
      }
    },
    [activeSession, challenges.length, setLivenessComplete, setSelfieCaptureComplete, t],
  );

  const handleContinue = useCallback(() => {
    setCurrentStage('liveness_detection');
    if (status === 'verified') {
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
  }, [missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, navigation, setCurrentStage, status]);

  const handleRetake = useCallback(() => {
    setLivenessComplete(false);
    setSelfieCaptureComplete(false);
    setPreviewUri(null);
    setStatusMessage('');
    setAgeInfo(null);
    setStepIdx(0);
    setStatus('idle');
  }, [setLivenessComplete, setSelfieCaptureComplete]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t('application.cobuddy_companion')}
        onBack={() => {
          handleRetake();
          navigation.navigate(Routes.SELFIE_CAPTURE);
        }}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.phaseBadge}>
          <Icon name="verified-user" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>ACTIVE LIVENESS CHECK</Text>
        </View>

        <Text style={styles.headline}>Guided Liveness Check</Text>
        <Text style={styles.subheadline}>
          Bound to a single-use server nonce & expiry. One clear front-camera selfie — never marks verified from a client flag or sandbox result.
        </Text>

        {isSandbox ? (
          <View style={styles.sandboxBadge}>
            <Text style={styles.sandboxText}>SANDBOX / REVIEW MODE — Not auto-approved</Text>
          </View>
        ) : null}

        <LivenessOverlay
          challenges={challenges}
          currentIndex={stepIdx}
          previewUri={previewUri}
          status={status}
          mirrorPreview
          helperText={
            status === 'verified'
              ? 'Liveness verified by server'
              : status === 'manual_review'
                ? 'Selfie received · Under review'
                : status === 'retake'
                  ? statusMessage || 'Retake required'
                  : undefined
          }
        />

        <TouchableOpacity
          style={[styles.consentBox, consentAccepted && styles.consentBoxActive]}
          onPress={() => setConsentAccepted((prev) => !prev)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consentAccepted }}
        >
          <Icon
            name={consentAccepted ? 'check-box' : 'check-box-outline-blank'}
            size={22}
            color={consentAccepted ? _tc.gold : _tc.textSecondary}
          />
          <Text style={styles.consentText}>
            I consent to a single encrypted front-camera selfie for server-side anti-spoofing and face matching against my verified ID photo. Age 18+ is checked solely from verified ID DOB.
          </Text>
        </TouchableOpacity>

        {statusMessage ? (
          <GlassCard style={styles.msgCard}>
            <Text style={styles.msgText}>{statusMessage}</Text>
            {ageInfo ? <Text style={styles.ageText}>{ageInfo}</Text> : null}
            {status === 'retake' ? (
              <TouchableOpacity onPress={() => Linking.openSettings().catch(() => {})} accessibilityRole="button">
                <Text style={styles.settingsLink}>Open Camera Settings</Text>
              </TouchableOpacity>
            ) : null}
          </GlassCard>
        ) : null}
      </ScrollView>

      <View style={styles.ctaWrap}>
        {status === 'verified' || status === 'manual_review' ? (
          <ActionButton
            label={status === 'verified' ? 'Continue' : 'Continue (Review Pending)'}
            onPress={handleContinue}
            variant="primary"
            rightIcon="arrow-forward"
          />
        ) : (
          <ActionButton
            label={
              status === 'submitting'
                ? 'Verifying with Server...'
                : status === 'retake'
                  ? 'Retry Front-Camera Check'
                  : consentAccepted
                    ? 'Start Liveness Check'
                    : 'Accept Consent to Start'
            }
            onPress={() => void handleStartCheck()}
            disabled={!consentAccepted || status === 'submitting'}
            variant="primary"
            rightIcon={status === 'retake' ? 'refresh' : 'camera-front'}
          />
        )}
        <ActionButton label="Reset / Retake" onPress={handleRetake} variant="ghost" />
      </View>

      <LiveSelfieCameraModal
        visible={cameraModalVisible}
        challenges={challenges}
        isSandbox={isSandbox}
        onCancel={handleCameraCancel}
        onCaptured={(asset) => void handleCameraCaptured(asset)}
      />
    </SafeAreaView>
  );
}

const _create_styles = (_tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg },
    scroll: { flex: 1 },
    content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
    phaseBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: _tc.goldSubtle, borderWidth: 1, borderColor: _tc.border, borderRadius: spacing.huge, paddingHorizontal: spacing.md, paddingVertical: 5 },
    phaseBadgeText: { ...textStyles.capsSm, color: _tc.gold, letterSpacing: 1 },
    headline: { ...textStyles.displayMd, color: _tc.textPrimary, textAlign: 'center', fontFamily: 'PlayfairDisplay-SemiBold' },
    subheadline: { ...textStyles.bodyMd, color: _tc.textSecondary, textAlign: 'center' },
    sandboxBadge: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: _tc.warningAmberSubtle, borderWidth: 1, borderColor: _tc.warningAmber },
    sandboxText: { fontSize: 11, fontWeight: '700', color: _tc.warningAmber },
    consentBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: _tc.border, backgroundColor: _tc.cardSurface },
    consentBoxActive: { borderColor: _tc.gold, backgroundColor: _tc.goldSubtle },
    consentText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },
    msgCard: { gap: 6 },
    msgText: { ...textStyles.bodySm, color: _tc.textPrimary, lineHeight: 18 },
    ageText: { ...textStyles.labelSm, color: _tc.gold },
    settingsLink: { ...textStyles.labelMd, color: _tc.gold, marginTop: 4 },
    ctaWrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: _tc.border, backgroundColor: _tc.rootBg, gap: spacing.xs },
  });
