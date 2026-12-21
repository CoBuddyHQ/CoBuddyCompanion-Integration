/**
 * CPN-009 — Native biometric enrollment is unavailable in this build.
 * Keep PIN onboarding available without registering synthetic credentials.
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  Alert,
  Linking,
} from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import ActionButton from '../../components/actions/ActionButton';
import { AuthStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

import { useAuthStore } from '../../store/slices/authStore';
import { useAppLockStore } from '../../store/slices/appLockStore';
import {
  checkBiometricAvailability,
  type BiometricAvailability,
} from '../../services/security/biometricService';
import { useTranslation } from "react-i18next";

type Props = StackScreenProps<AuthStackParamList, typeof Routes.BIOMETRIC_SETUP>;

const BiometricSetupScreen: React.FC<Props> = ({ navigation: _navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const pulseAnim = useRef(new Animated.Value(0.85)).current;
  const { setAuthStatus } = useAuthStore();
  const enableWithBiometric = useAppLockStore((s) => s.enableWithBiometric);
  const [availability, setAvailability] = useState<BiometricAvailability | null>(null);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    let active = true;
    void checkBiometricAvailability().then((res) => {
      if (active) setAvailability(res);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.12, duration: 1500, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0.85, duration: 1500, useNativeDriver: true })]
      )
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  const handleEnable = async () => {
    if (enabling) return;
    setEnabling(true);
    try {
      const res = await enableWithBiometric();
      if (res.success) {
        setAuthStatus('onboarding');
      } else if (res.notEnrolled) {
        Alert.alert('Set Up Phone Lock First', res.error || 'Add a fingerprint or screen lock first.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings().catch(() => {}) },
        ]);
      } else if (res.error && res.error !== 'Cancelled.') {
        Alert.alert('Biometric Lock', res.error);
      }
    } finally {
      setEnabling(false);
    }
  };

  const handleSkip = () => {
    // Skip biometrics — still go to onboarding, not application
    setAuthStatus('onboarding');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenTopBar onBack={() => _navigation.goBack()} />

      {/* Ambient glow */}
      <View style={styles.ambientGlow} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Hero fingerprint circle with pulsing ring */}
        <View style={styles.heroWrap}>
          {/* Pulsing ring */}
          <Animated.View
            style={[
            styles.pulseRing,
            { transform: [{ scale: pulseAnim }], opacity: pulseAnim.interpolate({
                inputRange: [0.85, 1.12],
                outputRange: [0.25, 0]
              }) }]
            } />
          
          {/* Main circle */}
          <View style={styles.heroCircle}>
            <Icon name="fingerprint" size={60} color={_tc.gold} />
          </View>
        </View>

        {/* Heading */}
        <Text style={styles.headline}>
          {availability === null
            ? 'Checking Device Lock...'
            : availability.available
              ? t('auth.biometric_ready_title', 'Enable Fingerprint Lock')
              : availability.status === 'NONE_ENROLLED'
                ? 'Phone Lock Not Set Up'
                : t('auth.biometric_unavailable_title', 'Biometric sign-in unavailable')}
        </Text>
        <Text style={styles.subheadline}>
          {availability === null
            ? 'Checking fingerprint, face lock, or screen lock availability on this phone.'
            : availability.available
              ? t('auth.biometric_ready_body', 'Lock your Companion workspace with your fingerprint, face, or phone screen lock.')
              : availability.status === 'NONE_ENROLLED'
                ? 'No fingerprint or screen lock is set up on this phone yet. Add one in Phone Settings or continue with PIN.'
                : 'Device biometric prompt is unavailable on this hardware. You can continue with your PIN.'}
        </Text>

        {/* CTA */}
        <View style={styles.ctaArea}>
          {availability?.available && (
            <ActionButton
              label={enabling ? 'Verifying...' : 'Enable Fingerprint Lock'}
              onPress={() => void handleEnable()}
              disabled={enabling}
              style={styles.primaryBtn}
              accessibilityLabel="Enable Fingerprint Lock"
            />
          )}
          <ActionButton
            label={t("content.auth_onboarding.BiometricContent.CTA_SKIP", 'Use PIN Only')}
            onPress={handleSkip}
            style={styles.primaryBtn}
            accessibilityLabel={t('auth.use_pin_only', 'Use PIN Only')} />
        </View>
      </ScrollView>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          safe: {
            flex: 1,
            backgroundColor: _tc.rootBg
          },
          ambientGlow: {
            position: 'absolute',
            top: 80,
            left: '50%',
            marginLeft: -150,
            width: 300,
            height: 300,
            borderRadius: 150,
            backgroundColor: 'rgba(175, 141, 17, 0.08)',
            zIndex: 0
          },
          scroll: { flex: 1, zIndex: 1 },
          scrollContent: {
            flexGrow: 1,
            alignItems: 'center',
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.xxxl
          },
          heroWrap: {
            width: 128,
            height: 128,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: spacing.xxl,
            marginTop: spacing.md
          },
          pulseRing: {
            position: 'absolute',
            width: 148,
            height: 148,
            borderRadius: 74,
            borderWidth: 2,
            borderColor: _tc.gold
          },
          heroCircle: {
            width: 128,
            height: 128,
            borderRadius: 64,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: 'rgba(214, 168, 79, 0.30)',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: _tc.gold,
            shadowOpacity: 0.18,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 0 },
            elevation: 8
          },
          headline: {
            ...textStyles.displayMd,
            color: _tc.textPrimary,
            textAlign: 'center',
            marginBottom: spacing.md,
            lineHeight: 36
          },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center',
            marginBottom: spacing.lg,
            lineHeight: 22,
            maxWidth: 320
          },
          badgePill: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: 'rgba(184, 192, 204, 0.15)',
            borderRadius: spacing.huge,
            paddingHorizontal: spacing.md,
            paddingVertical: 6,
            marginBottom: spacing.xxl
          },
          badgePillText: {
            ...textStyles.labelSm,
            color: _tc.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.8
          },
          featureCard: {
            width: '100%',
            marginBottom: spacing.md
          },
          cardSectionLabel: {
            ...textStyles.capsSm,
            color: _tc.gold,
            letterSpacing: 1.5,
            marginBottom: spacing.lg
          },
          featureList: {
            gap: spacing.lg
          },
          featureRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md
          },
          featureIconCircle: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: _tc.elevatedSurface,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          },
          featureText: {
            ...textStyles.bodyMd,
            color: _tc.textPrimary,
            flex: 1
          },
          privacyCard: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md,
            backgroundColor: 'rgba(16, 27, 45, 0.40)',
            borderWidth: 1,
            borderColor: 'rgba(184, 192, 204, 0.10)',
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.xxxl,
            width: '100%'
          },
          privacyContent: {
            flex: 1,
            gap: spacing.xs
          },
          privacyTitle: {
            ...textStyles.labelMd,
            color: _tc.textPrimary
          },
          privacyBody: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            lineHeight: 18
          },
          ctaArea: {
            width: '100%',
            gap: spacing.md,
            marginBottom: spacing.xl
          },
          primaryBtn: {
            borderRadius: radius.xl
          },
          skipBtn: {
            alignItems: 'center',
            paddingVertical: spacing.md
          },
          skipText: {
            ...textStyles.labelMd,
            color: _tc.textMuted
          },
          footerNote: {
            ...textStyles.labelXs,
            color: 'rgba(126, 136, 150, 0.60)',
            textAlign: 'center'
          }
        });

export default BiometricSetupScreen;
