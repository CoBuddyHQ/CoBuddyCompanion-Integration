import { useTranslation } from 'react-i18next';
import React, { useState, useCallback, useEffect } from 'react';
import {
  AppState,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { NativeModules } from 'react-native';
import { type PickedMedia } from '../../utils/mediaPicker';
import {
  LiveSelfieCameraModal,
  type LiveSelfieCaptureAsset,
} from '../../components/kyc/LiveSelfieCameraModal';
import type { LivenessChallengeId } from '../../utils/livenessGuide';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.SELFIE_CAPTURE>;

export function SelfieCaptureScreen({ navigation }: Props): React.JSX.Element {
  const { colors: _tc } = useThemeColors();
  const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const {
    setSelfieCaptureComplete,
    setCurrentStage,
    missingRequirementFixContext,
    clearMissingRequirementFix,
  } = useApplicationStore();

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [capturedFile, setCapturedFile] = useState<PickedMedia | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const selfieChallenges: LivenessChallengeId[] = React.useMemo(() => {
    const pool: LivenessChallengeId[] = ['turn_left', 'turn_right', 'look_up', 'blink'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return ['look_straight', pool[0], pool[1], 'hold_center'];
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setCameraError(null);
    });
    return () => sub.remove();
  }, []);

  const handleCapture = useCallback(() => {
    if (!consentAccepted) return;
    setCameraError(null);
    setCameraModalVisible(true);
  }, [consentAccepted]);

  const handleCameraCaptured = useCallback(
    (asset: LiveSelfieCaptureAsset) => {
      setCameraModalVisible(false);
      setCapturedFile({
        uri: asset.uri,
        type: asset.type,
        name: asset.name,
        fileSize: asset.fileSize,
      });
      setSelfieCaptureComplete(true);
    },
    [setSelfieCaptureComplete],
  );

  const handleRetake = useCallback(() => {
    if (capturedFile?.uri) {
      void NativeModules.CoBuddyLivenessCamera?.deleteTempFile?.(capturedFile.uri).catch(() => {});
    }
    setCapturedFile(null);
    setCameraError(null);
    setSelfieCaptureComplete(false);
  }, [capturedFile?.uri, setSelfieCaptureComplete]);

  const handleContinue = useCallback(() => {
    if (!capturedFile) return;
    setCurrentStage('selfie_capture');
    navigation.navigate(Routes.LIVENESS_DETECTION);
  }, [capturedFile, setCurrentStage, navigation]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t('application.cobuddy_companion')}
        onBack={() =>
          cancelMissingRequirementFixAndReturn(
            navigation,
            missingRequirementFixContext.isActive,
            missingRequirementFixContext.returnRoute,
            clearMissingRequirementFix,
          )
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.phaseBadge}>
          <Icon name="camera-front" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>FRONT CAMERA SELFIE</Text>
        </View>

        <Text style={styles.headline}>Front-Camera Selfie</Text>
        <Text style={styles.subheadline}>
          Always opens your front camera only. One clear photo is needed before guided liveness verification.
        </Text>

        <View style={styles.cameraFrameWrap}>
          <View style={[styles.ovalGuide, capturedFile && styles.ovalGuideCaptured]}>
            {capturedFile?.uri ? (
              <Image
                source={{ uri: capturedFile.uri }}
                style={[styles.previewImg, { transform: [{ scaleX: -1 }] }]}
                resizeMode="cover"
                accessibilityLabel="Captured front-camera selfie preview"
              />
            ) : (
              <View style={styles.ovalContent}>
                <Icon name="face" size={56} color={`${_tc.gold}80`} />
                <Text style={styles.alignHint}>Center one face inside the oval</Text>
                <Text style={styles.alignSubhint}>Good light · No sunglasses · Front camera only</Text>
              </View>
            )}
          </View>
        </View>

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
            I consent to capturing a front-camera selfie solely for Companion KYC verification. Photos are transferred encrypted and never saved to my gallery or logged.
          </Text>
        </TouchableOpacity>

        {cameraError ? (
          <GlassCard style={styles.errorCard}>
            <Text style={styles.errorText}>{cameraError}</Text>
            <TouchableOpacity onPress={() => Linking.openSettings().catch(() => {})} accessibilityRole="button">
              <Text style={styles.settingsLink}>Open Camera Settings</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : null}

        <GlassCard style={styles.card}>
          <View style={styles.privacyRow}>
            <Icon name="lock" size={20} color={_tc.gold} />
            <Text style={styles.privacyBody}>
              Gallery uploads and rear-camera fallback are disabled for KYC selfies. Only proceed if your face is clearly lit and centered.
            </Text>
          </View>
        </GlassCard>
      </ScrollView>

      <View style={styles.ctaWrap}>
        {capturedFile ? (
          <>
            <ActionButton
              label="Continue to Active Liveness"
              onPress={handleContinue}
              variant="primary"
              rightIcon="arrow-forward"
            />
            <ActionButton label="Retake Selfie" onPress={handleRetake} variant="ghost" />
          </>
        ) : (
          <ActionButton
            label={consentAccepted ? 'Open Front Camera' : 'Accept Consent to Start'}
            onPress={() => void handleCapture()}
            variant="primary"
            disabled={!consentAccepted}
            rightIcon="camera-front"
          />
        )}
      </View>

      <LiveSelfieCameraModal
        visible={cameraModalVisible}
        challenges={selfieChallenges}
        onCancel={() => setCameraModalVisible(false)}
        onCaptured={handleCameraCaptured}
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
    cameraFrameWrap: { alignItems: 'center' },
    ovalGuide: { width: 210, height: 270, borderRadius: 105, borderWidth: 2.5, borderColor: _tc.gold, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: _tc.cardSurface, overflow: 'hidden' },
    ovalGuideCaptured: { borderStyle: 'solid', borderColor: _tc.safetyGreen },
    previewImg: { width: '100%', height: '100%' },
    ovalContent: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
    alignHint: { ...textStyles.labelMd, color: _tc.textPrimary, textAlign: 'center' },
    alignSubhint: { ...textStyles.bodySm, color: _tc.textSecondary, textAlign: 'center' },
    consentBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: _tc.border, backgroundColor: _tc.cardSurface },
    consentBoxActive: { borderColor: _tc.gold, backgroundColor: _tc.goldSubtle },
    consentText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },
    errorCard: { gap: 6, borderColor: _tc.softWarning },
    errorText: { ...textStyles.bodySm, color: _tc.softWarning },
    settingsLink: { ...textStyles.labelMd, color: _tc.gold },
    card: { gap: spacing.sm },
    privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    privacyBody: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },
    ctaWrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: _tc.border, backgroundColor: _tc.rootBg, gap: spacing.xs },
  });
