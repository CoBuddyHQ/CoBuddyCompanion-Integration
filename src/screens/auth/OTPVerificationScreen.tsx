import i18next from 'i18next';
/**
 * CPN-003 — OTPVerificationScreen
 * Visual parity: Stitch otp_verification_screen/code.html
 *
 * Stitch layout:
 *  - ScreenTopBar
 *  - Subtle top gold glow
 *  - GlassCard: phone icon + masked number + "Edit number" link
 *  - Section label "Enter OTP" + 6 OTP boxes (48×56, gold border/30, rounded-xl, focus glow)
 *  - Resend row: "Resend code in 00:28" gold timer + "Resend" button (disabled state)
 *  - Security info box: shield + "Secure verification" text
 *  - Sticky-style footer: "Verify & Continue" gold button + "Use another number" ghost + disclaimer
 *
 * P0 FIXES: encoding artifacts removed, +91 masked format, 6-digit boxes, 30s countdown.
 * Content: OTPContent from authOnboardingContent.ts
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  BackHandler,
  Keyboard,
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  NativeSyntheticEvent,
  TextInputKeyPressEventData,
  ScrollView,
  Alert,
  Linking } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { AuthStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { validateOTP } from '../../utils/validators';

import { QA_OTP_DIGITS } from '../../config/devQaPrefill';
import { getOtpVerificationErrorMessage } from '../../utils/otpVerificationError';
import { maskPhone } from '../../utils/masking';
import { useTranslation } from "react-i18next";
import { useAuthStore } from '../../store/slices/authStore';
import { MasterDataService } from '../../services/api/services/masterData.service';

type Props = StackScreenProps<AuthStackParamList, typeof Routes.OTP_VERIFICATION>;

const OTP_LENGTH = 6;

const OTPVerificationScreen: React.FC<Props> = ({ navigation, route }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const phoneNumber = typeof route.params?.phoneNumber === 'string' ? route.params.phoneNumber.trim() : '';
  const maskedDisplay = maskPhone(phoneNumber);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendSecs, setResendSecs] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const inputRefs = useRef<Array<TextInput | null>>(Array(OTP_LENGTH).fill(null));
  const digitsRef = useRef<string[]>(digits);
  const mountedRef = useRef(true);
  const verifyLockRef = useRef(false);
  const isLeavingRef = useRef(false);

  const handleGoBack = useCallback(() => {
    if (isLeavingRef.current) return true;
    isLeavingRef.current = true;
    Keyboard.dismiss();
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace(Routes.PHONE_LOGIN);
    }
    return true;
  }, [navigation]);

  useEffect(() => {
    isLeavingRef.current = false;
    const sub = BackHandler.addEventListener('hardwareBackPress', handleGoBack);
    const unsubFocus =
      typeof (navigation as any)?.addListener === 'function'
        ? (navigation as any).addListener('focus', () => {
            isLeavingRef.current = false;
          })
        : undefined;
    return () => {
      sub.remove();
      if (typeof unsubFocus === 'function') unsubFocus();
    };
  }, [handleGoBack, navigation]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (resendSecs === 0) {setCanResend(true);return;}
    const timer = setTimeout(() => setResendSecs((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSecs]);

  // QA convenience: pre-fill OTP digits for emulator navigation testing.
  // Controlled by DEV_QA_PREFILL in src/config/devQaPrefill.ts.
  // Validation is NOT bypassed — OTP must still pass validateOTP().
  // This block is dead code in production release builds.
  useEffect(() => {
    if (QA_OTP_DIGITS.length === OTP_LENGTH) {
      digitsRef.current = QA_OTP_DIGITS;
      setDigits(QA_OTP_DIGITS);
    }
  }, []);

  const focusNext = (index: number) => {
    if (index < OTP_LENGTH - 1) {inputRefs.current[index + 1]?.focus();}
  };
  const focusPrev = (index: number) => {
    if (index > 0) {inputRefs.current[index - 1]?.focus();}
  };

  const handleDigitChange = (value: string, index: number) => {
    const cleaned = value.replace(/\D/g, '');
    const prev = digitsRef.current;
    if (cleaned.length > 1) {
      const next =
        cleaned.length >= OTP_LENGTH
          ? Array.from({ length: OTP_LENGTH }, (_, i) => cleaned[i] ?? '')
          : (() => {
              const copy = [...prev];
              const slice = cleaned.slice(0, OTP_LENGTH - index);
              for (let i = 0; i < slice.length; i += 1) {
                copy[index + i] = slice[i];
              }
              return copy;
            })();
      digitsRef.current = next;
      setDigits(next);
      if (error) {setError(null);}
      const nextFocus =
        cleaned.length >= OTP_LENGTH
          ? OTP_LENGTH - 1
          : Math.min(index + cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();
      return;
    }
    const digit = cleaned.slice(-1);
    const next = [...prev];
    next[index] = digit;
    digitsRef.current = next;
    setDigits(next);
    if (error) {setError(null);}
    if (digit) {focusNext(index);}
  };

  const handleKeyPress = (
  event: NativeSyntheticEvent<TextInputKeyPressEventData>,
  index: number) =>
  {
    if (event.nativeEvent.key === 'Backspace' && !digits[index]) {
      focusPrev(index);
    }
  };

  const otpValue = digits.join('');

  const handleVerify = useCallback(async () => {
    if (verifyLockRef.current || loading) {return;}
    const validationError = validateOTP(otpValue);
    if (validationError) {
      setError(validationError);
      return;
    }
    verifyLockRef.current = true;
    setLoading(true);
    try {
      const { isNewCompanion, hasPIN } = await useAuthStore.getState().verifyOtp(phoneNumber, otpValue);

      if (isNewCompanion) {
        navigation.replace(Routes.LANGUAGE_SELECTION as any);
      } else if (!hasPIN) {
        navigation.replace(Routes.CREATE_PIN as any);
      }
    } catch (e: any) {
      const { useAccountStatusStore } = require('../../store/slices/accountStatusStore');
      useAccountStatusStore.getState().captureAuthBlockFromError(e, phoneNumber);
      const rawMsg = typeof e?.message === 'string' ? e.message : '';
      if (rawMsg.includes('NAVIGATE') || rawMsg.includes('not handled')) {
        return;
      }
      if (mountedRef.current) {
        setError(getOtpVerificationErrorMessage(e));
      }
    } finally {
      verifyLockRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [loading, otpValue, navigation, phoneNumber, t]);

  const handleOtpHelp = useCallback(() => {
    const email = MasterDataService.getCached()?.supportEmail || 'support@cobuddy.club';
    const phone = MasterDataService.getCached()?.supportPhone || '+91 80000 12345';
    Alert.alert(
      t('auth.otp_help_title', 'Need Help With OTP?'),
      t('auth.otp_help_body', `Check your mobile network, wait 30s to resend, or contact CoBuddy Support at ${email} / ${phone}.`),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('auth.email_support', 'Email Support'),
          onPress: () => {
            Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('CoBuddy Companion OTP Help')}`).catch(() => {});
          },
        },
        {
          text: t('auth.call_helpline', 'Call Support'),
          onPress: () => {
            Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => {});
          },
        },
      ],
    );
  }, [t]);

  const handleResend = async () => {
    if (!canResend || verifyLockRef.current || loading) {return;}
    verifyLockRef.current = true;
    setLoading(true);
    try {
      const result = await useAuthStore.getState().sendOtp(phoneNumber, true);
      if (result?.autoVerified) {
        if (result.isNewCompanion) {
          navigation.replace(Routes.LANGUAGE_SELECTION as any);
        } else if (!result.hasPIN) {
          navigation.replace(Routes.CREATE_PIN as any);
        }
        return;
      }
      digitsRef.current = Array(OTP_LENGTH).fill('');
      setDigits(Array(OTP_LENGTH).fill(''));
      setError(null);
      setResendSecs(30);
      setCanResend(false);
      inputRefs.current[0]?.focus();
    } catch (e: any) {
      if (mountedRef.current) {
        setError('Unable to resend verification code. Please try again later.');
      }
    } finally {
      verifyLockRef.current = false;
      if (mountedRef.current) {setLoading(false);}
    }
  };

  if (!phoneNumber) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.replace(Routes.PHONE_LOGIN)}>
          <Text style={[styles.phoneNumber, { padding: 24 }]}>Return to phone login to request a new code</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const resendTimerLabel = canResend
    ? t('auth.ready_to_resend', { defaultValue: 'Did not receive the code?' })
    : t('content.auth_onboarding.OTPContent.RESEND_TIMER').replace('{seconds}', String(resendSecs).padStart(2, '0'));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenTopBar onBack={handleGoBack} />

      {/* Subtle top glow */}
      <View style={styles.topGlow} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Phone display card */}
        <GlassCard style={styles.phoneCard}>
          <View style={styles.phoneRow}>
            <View style={styles.phoneIconWrap}>
              <Icon name="phone" size={20} color={_tc.gold} />
            </View>
            <View style={styles.phoneInfo}>
              <Text style={styles.phoneSubLabel}>{t("content.auth_onboarding.OTPContent.SUBHEADLINE")}</Text>
              <Text style={styles.phoneNumber}>{maskedDisplay}</Text>
            </View>
            <TouchableOpacity accessibilityRole="button"
              onPress={handleGoBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.editLink}>{t("content.auth_onboarding.OTPContent.CHANGE_NUMBER")}</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* OTP Section */}
        <Text style={styles.headline}>{t("content.auth_onboarding.OTPContent.HEADLINE")}</Text>

        <Text style={styles.otpLabel}>{t("content.auth_onboarding.OTPContent.ENTER_OTP")}</Text>

        {/* 6 OTP Digit Boxes */}
        <View style={styles.digitRow}>
          {Array.from({ length: OTP_LENGTH }).map((_, idx) =>
          <TextInput
            key={idx}
            ref={(el) => {inputRefs.current[idx] = el;}}
            style={[
            styles.digitBox,
            digits[idx] ? styles.digitBoxFilled : null,
            error ? styles.digitBoxError : null]
            }
            value={digits[idx]}
            onChangeText={(v) => handleDigitChange(v, idx)}
            onKeyPress={(e) => handleKeyPress(e, idx)}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH * 2 + 2}
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            textAlign="center"
            selectionColor={_tc.gold}
            accessibilityLabel={t("accessibility.otp_digit", { digit: idx + 1 })}
            autoFocus={idx === 0} />

          )}
        </View>

        {/* Error */}
        {error &&
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorRow}>
            <Icon name="error-outline" size={13} color={_tc.softWarning} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        }

        {/* Resend row */}
        <View style={styles.resendRow}>
          <Icon
            name="timer"
            size={16}
            color={canResend ? _tc.gold : _tc.textMuted} />
          
          <Text style={[styles.resendTimer, canResend && styles.resendTimerActive]}>
            {resendTimerLabel}
          </Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={handleResend}
            disabled={!canResend || loading}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.resendBtn, !canResend && styles.resendBtnDisabled]}>
              {t("content.auth_onboarding.OTPContent.RESEND_LABEL")}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Security info card */}
        <View style={styles.securityCard}>
          <Icon name="shield" size={20} color={_tc.textMuted} />
          <View style={styles.securityContent}>
            <Text style={styles.securityTitle}>{t("content.auth_onboarding.OTPContent.SECURE_VERIFICATION")}</Text>
            <Text style={styles.securityBody}>
               {t('auth.your_otp_is_valid_for_10_minutes_cobuddy_will_never_ask_you_to_share_your_otp_with_anyone')} </Text>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleOtpHelp}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.disclaimer, { textDecorationLine: 'underline' }]}>
            {t('auth.having_trouble_contact_cobuddy_support_for_help_with_otp_verification')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Pinned CTA */}
      <View style={styles.footer}>
        <ActionButton
          label={t("content.auth_onboarding.OTPContent.CTA_PRIMARY")}
          onPress={handleVerify}
          loading={loading}
          disabled={otpValue.length < OTP_LENGTH}
          accessibilityLabel={t("accessibility.verify_otp_and_continue")} />

        <TouchableOpacity accessibilityRole="button"
          style={styles.ghostBtn}
          onPress={handleGoBack}>
          <Text style={styles.ghostBtnText}>{t("content.auth_onboarding.OTPContent.USE_ANOTHER_NUMBER")}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          safe: {
            flex: 1,
            backgroundColor: _tc.rootBg
          },
          topGlow: {
            position: 'absolute',
            top: -40,
            left: 0,
            right: 0,
            height: 200,
            backgroundColor: 'rgba(214, 168, 79, 0.05)',
            borderBottomLeftRadius: 120,
            borderBottomRightRadius: 120,
            zIndex: 0
          },
          scroll: { flex: 1 },
          scrollContent: {
            flexGrow: 1,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xs,
            paddingBottom: spacing.lg
          },
          phoneCard: {
            marginBottom: spacing.md
          },
          phoneRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md
          },
          phoneIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: _tc.cardSurface,
            alignItems: 'center',
            justifyContent: 'center'
          },
          phoneInfo: {
            flex: 1,
            gap: 2
          },
          phoneSubLabel: {
            ...textStyles.labelXs,
            color: _tc.textMuted
          },
          phoneNumber: {
            ...textStyles.labelMd,
            color: _tc.textPrimary
          },
          editLink: {
            ...textStyles.labelSm,
            color: _tc.gold
          },
          headline: {
            ...textStyles.displayMd,
            color: _tc.textPrimary,
            marginBottom: spacing.sm,
            lineHeight: 34
          },
          otpLabel: {
            ...textStyles.capsSm,
            color: _tc.textMuted,
            letterSpacing: 2,
            marginBottom: spacing.sm
          },
          digitRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginBottom: spacing.md
          },
          digitBox: {
            width: 48,
            height: 56,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            borderColor: 'rgba(214, 168, 79, 0.25)',
            backgroundColor: _tc.cardSurface,
            ...textStyles.metricSm,
            color: _tc.textPrimary,
            textAlign: 'center'
          },
          digitBoxFilled: {
            borderColor: _tc.gold,
            backgroundColor: _tc.goldSubtle
          },
          digitBoxError: {
            borderColor: _tc.softWarning
          },
          errorRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            marginBottom: spacing.md
          },
          errorText: {
            ...textStyles.labelXs,
            color: _tc.softWarning,
            flex: 1
          },
          resendRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            marginBottom: spacing.md
          },
          resendTimer: {
            ...textStyles.bodySm,
            color: _tc.textMuted,
            flex: 1
          },
          resendTimerActive: {
            color: _tc.gold,
            fontWeight: '600'
          },
          resendBtn: {
            ...textStyles.labelMd,
            color: _tc.gold
          },
          resendBtnDisabled: {
            color: _tc.textMuted,
            opacity: 0.5
          },
          securityCard: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.borderSurface,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            marginBottom: spacing.xs
          },
          securityContent: {
            flex: 1,
            gap: spacing.xs
          },
          securityTitle: {
            ...textStyles.labelMd,
            color: _tc.textPrimary
          },
          securityBody: {
            ...textStyles.bodyXs,
            color: _tc.textSecondary,
            lineHeight: 18
          },
          footer: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.md,
            borderTopWidth: 1,
            borderTopColor: _tc.hairline,
            backgroundColor: _tc.rootBg,
            gap: spacing.sm
          },
          ghostBtn: {
            alignItems: 'center',
            paddingVertical: spacing.sm,
            borderWidth: 1,
            borderColor: 'rgba(184, 192, 204, 0.20)',
            borderRadius: radius.sm
          },
          ghostBtnText: {
            ...textStyles.labelMd,
            color: _tc.textSecondary
          },
          disclaimer: {
            ...textStyles.labelXs,
            color: _tc.textMuted,
            textAlign: 'center',
            lineHeight: 18
          }
        });

export default OTPVerificationScreen;
