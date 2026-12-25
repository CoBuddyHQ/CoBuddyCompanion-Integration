/**
 * CPN-002 — PhoneLoginScreen
 * Visual parity: Stitch phone_login_screen/code.html
 *
 * Stitch layout:
 *  - ScreenTopBar (back + "CoBuddy Companion")
 *  - Gold glow behind header area
 *  - Badge pill: verified_user icon + "Secure companion login"
 *  - H1: "Sign in to Your Companion Workspace" (Playfair 28px)
 *  - Body text below
 *  - GlassCard for phone input (call icon + "+91" + divider + TextInput)
 *  - Info card: shield icon + "Your account stays protected"
 *  - "Send OTP" gold button (full width, rounded-lg)
 *  - Bottom: terms note
 *
 * P0 FIXES APPLIED: +91 default, "companion workspace" copy, maskPhone().
 * Content: PhoneLoginContent from authOnboardingContent.ts
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Animated,
  Keyboard,
  ScrollView,
  Modal,
  FlatList,
  Alert,
  Linking } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { AuthStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { validatePhone } from '../../utils/validators';
import { useAuthStore } from '../../store/slices/authStore';
import { MasterDataService } from '../../services/api/services/masterData.service';

import { QA_PHONE, AUTHORIZED_TEST_PHONES } from '../../config/devQaPrefill';
import { useTranslation } from "react-i18next";

type Props = StackScreenProps<AuthStackParamList, typeof Routes.PHONE_LOGIN>;

// ─── Country data ───────────────────────────────────────────────────────────────
// Ordered by companion program priority. India is the default.
const COUNTRIES = [
{ code: '+91', name: 'India', flag: '🇮🇳' },
{ code: '+1', name: 'United States', flag: '🇺🇸' },
{ code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
{ code: '+61', name: 'Australia', flag: '🇦🇺' },
{ code: '+971', name: 'UAE', flag: '🇦🇪' },
{ code: '+65', name: 'Singapore', flag: '🇸🇬' },
{ code: '+60', name: 'Malaysia', flag: '🇲🇾' },
{ code: '+66', name: 'Thailand', flag: '🇹🇭' },
{ code: '+64', name: 'New Zealand', flag: '🇳🇿' },
{ code: '+27', name: 'South Africa', flag: '🇿🇦' },
{ code: '+55', name: 'Brazil', flag: '🇧🇷' },
{ code: '+49', name: 'Germany', flag: '🇩🇪' },
{ code: '+33', name: 'France', flag: '🇫🇷' },
{ code: '+81', name: 'Japan', flag: '🇯🇵' }] as
const;
type Country = typeof COUNTRIES[number];

function maskPhone(digits: string, code: string): string {
  return `${code} \u2022\u2022\u2022\u2022\u2022\u2022${digits.slice(-4)}`;
}

const PhoneLoginScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { setMaskedPhone, sendOtp } = useAuthStore();

  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<'validation' | 'server' | null>(null);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [country, setCountry] = useState<Country>(COUNTRIES[0]); // India default
  const [pickerOpen, setPickerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const shakeAnim = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const submitLockRef = useRef(false);

  const shake = useCallback(() => {
    Animated.sequence([
    Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
    Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
    Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
    Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true })]
    ).start();
  }, [shakeAnim]);

  // QA convenience: pre-fill phone number for emulator navigation testing.
  // Controlled by DEV_QA_PREFILL in src/config/devQaPrefill.ts.
  // Validation is NOT bypassed — phone must still pass validatePhone().
  // This block is dead code in production release builds.
  useEffect(() => {
    if (QA_PHONE) {setPhone(QA_PHONE);}
  }, []);

  const handlePhoneChange = (raw: string) => {
    let digits = raw.replace(/\D/g, '');
    const ccDigits = country.code.replace(/\D/g, '');
    if (digits.startsWith('00') && digits.length > 12) {
      digits = digits.slice(2);
    }
    if (digits.length > 10 && ccDigits && digits.startsWith(ccDigits)) {
      digits = digits.slice(ccDigits.length);
    }
    if (digits.length > 10 && digits.startsWith('0')) {
      digits = digits.replace(/^0+/, '');
    }
    setPhone(digits.slice(0, 10));
    if (error) {
      setError(null);
      setErrorKind(null);
    }
  };

  const handleContinue = useCallback(async () => {
    if (submitLockRef.current || loading) return;
    Keyboard.dismiss();
    const validationError = validatePhone(phone);
    if (validationError) {
      setError(validationError);
      setErrorKind('validation');
      shake();
      return;
    }

    submitLockRef.current = true;
    setError(null);
    setErrorKind(null);
    setLoading(true);
    try {
      const fullPhone = `${country.code}${phone}`;
      const result = await sendOtp(fullPhone);
      setMaskedPhone(maskPhone(phone, country.code));
      if (result?.autoVerified) {
        if (result.isNewCompanion) {
          navigation.replace(Routes.LANGUAGE_SELECTION as any);
        } else if (!result.hasPIN) {
          navigation.replace(Routes.CREATE_PIN as any);
        }
        return;
      }
      // Pass full E.164 number to OTP screen without pushing duplicate route instances
      const state = navigation.getState?.();
      const topRoute = state?.routes?.[state.index];
      if (topRoute?.name !== Routes.OTP_VERIFICATION) {
        navigation.navigate(Routes.OTP_VERIFICATION, { phoneNumber: fullPhone });
      }
    } catch (e: any) {
      const errorMessage = e?.message || 'OTP service is temporarily unavailable. Please try again later.';
      setError(errorMessage);
      setErrorKind('server');
      shake();
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  }, [phone, country, loading, navigation, setMaskedPhone, shake, sendOtp]);

  const supportEmail = MasterDataService.getCached()?.supportEmail?.trim() || 'support@cobuddy.club';
  const supportPhone = MasterDataService.getCached()?.supportPhone?.trim() || '';

  const handleOpenSupportEmail = useCallback(() => {
    const subject = encodeURIComponent('CoBuddy Companion Sign-In Help');
    const url = `mailto:${supportEmail}?subject=${subject}`;
    Linking.openURL(url).catch(() => {
      Alert.alert(
        t('auth.sign_in_help_email_title', 'Email Support'),
        t('auth.sign_in_help_email_fallback', {
          defaultValue: `Reach us at ${supportEmail} from your registered email or phone number.`,
          email: supportEmail,
        }),
      );
    });
  }, [supportEmail, t]);

  const handleOpenSupportCall = useCallback(() => {
    const tel = `tel:${supportPhone.replace(/\s+/g, '')}`;
    Linking.openURL(tel).catch(() => {
      Alert.alert(
        t('auth.sign_in_help_call_title', 'Call Support'),
        t('auth.sign_in_help_call_fallback', {
          defaultValue: `Companion Helpline: ${supportPhone}`,
          phone: supportPhone,
        }),
      );
    });
  }, [supportPhone, t]);

  const displayPhone = phone.length > 0 ?
  `${phone.slice(0, 5)}${phone.length > 5 ? ' ' + phone.slice(5) : ''}` :
  '';

  const inputBorderColor =
    errorKind === 'validation' ?
      _tc.softWarning :
      focused ?
        _tc.gold :
        'rgba(214, 168, 79, 0.30)';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Top nav */}
      <ScreenTopBar onBack={() => navigation.goBack()} />

      {/* Gold ambient glow */}
      <View style={styles.topGlow} />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Badge pill */}
        <View style={styles.badgePill}>
          <Icon name="verified-user" size={14} color={_tc.gold} />
          <Text style={styles.badgePillText}>{t("content.auth_onboarding.PhoneLoginContent.SECURE_LOGIN")}</Text>
        </View>

        {/* H1 */}
        <Text style={styles.headline}>{t("content.auth_onboarding.PhoneLoginContent.SUBHEADLINE")}</Text>
        <Text style={styles.subBody}>
           {t('auth.enter_your_registered_mobile_number_to_securely_access_your_availability_bookings_sessions_and_earnings')} </Text>

        {/* Phone input glass card */}
        <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
          <GlassCard
            borderStrength={focused ? 'strong' : errorKind === 'validation' ? 'strong' : 'normal'}
            style={styles.phoneCard}>
            {/* Label */}
            <Text style={styles.inputLabel}>{t("content.auth_onboarding.PhoneLoginContent.PHONE_LABEL")}</Text>

            {/* Input row */}
            <View style={[styles.inputRow, { borderBottomColor: inputBorderColor }]}>
              <Icon name="call" size={20} color={focused ? _tc.gold : _tc.textMuted} />
              {/* Country selector — tappable */}
              <TouchableOpacity accessibilityRole="button"
                style={styles.countryPart}
                onPress={() => {Keyboard.dismiss();setPickerOpen(true);}}
                accessibilityLabel={t("accessibility.country_code", { name: country.name, code: country.code })}
                >
                <Text style={styles.countryFlag}>{country.flag}</Text>
                <Text style={styles.countryCode}>{country.code}</Text>
                <Icon name="arrow-drop-down" size={18} color={_tc.textMuted} />
              </TouchableOpacity>
              <View style={styles.divider} />
              <TextInput
                ref={inputRef}
                style={styles.phoneInput}
                value={displayPhone}
                onChangeText={handlePhoneChange}
                placeholder={t("content.auth_onboarding.PhoneLoginContent.PHONE_PLACEHOLDER")}
                placeholderTextColor={_tc.textMuted}
                keyboardType="phone-pad"
                maxLength={20}
                returnKeyType="done"
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={handleContinue}
                selectionColor={_tc.gold}
                accessibilityLabel={t("accessibility.mobile_number_input")} />
              
            </View>

            {/* Footer note */}
            <Text style={styles.inputFooter}>{t("content.auth_onboarding.PhoneLoginContent.FOOTER_NOTE")}</Text>
          </GlassCard>
        </Animated.View>

        {/* Error */}
        {error &&
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorRow}>
            <Icon name="error-outline" size={13} color={_tc.softWarning} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        }

        {/* Info card */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconWrap}>
            <Icon name="shield" size={22} color={_tc.bronze} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>{t("content.auth_onboarding.PhoneLoginContent.ACCOUNT_PROTECTED")}</Text>
            <Text style={styles.infoBody}>
               {t('auth.cobuddy_uses_phone_verification_to_keep_companion_accounts_secure_and_prevent_unauthorized_access')} </Text>
          </View>
        </View>

        {/* Terms footer */}
        <Text style={styles.termsText}>
           {t('auth.by_continuing_you_agree_to_cobuddy_companion')} {' '}
          <Text style={styles.termsLink}>{t("content.auth_onboarding.PhoneLoginContent.TERMS")}</Text>,{' '}
          <Text style={styles.termsLink}>{t("content.auth_onboarding.PhoneLoginContent.SAFETY_STANDARDS")}</Text> {t('auth.and')} {' '}
          <Text style={styles.termsLink}>{t("content.auth_onboarding.PhoneLoginContent.PRIVACY_POLICY")}</Text>.
        </Text>
      </ScrollView>

      {/* Pinned CTA */}
      <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom + spacing.xs) }]}>
        <ActionButton
          label={t("content.auth_onboarding.PhoneLoginContent.CTA_PRIMARY")}
          onPress={handleContinue}
          loading={loading}
          disabled={phone.length < 10}
          accessibilityLabel={t("accessibility.send_otp_to_verify_mobile_number")} />

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('content.auth_onboarding.PhoneLoginContent.HELP_LINK', 'Need help signing in?')}
          style={styles.helpBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => setHelpOpen(true)}>
          <Text style={styles.helpText}>{t("content.auth_onboarding.PhoneLoginContent.HELP_LINK")}</Text>
        </TouchableOpacity>
      </View>

      {/* Sign-in help modal */}
      <Modal
        visible={helpOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHelpOpen(false)}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setHelpOpen(false)}>
          <View style={[styles.helpSheet, { paddingBottom: Math.max(spacing.xxxl, insets.bottom + spacing.lg) }]} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHandle} />
            <View style={styles.helpHeaderRow}>
              <View style={styles.helpHeaderIcon}>
                <Icon name="support-agent" size={22} color={_tc.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.helpTitle}>{t('auth.sign_in_help_title', 'Trouble Signing In?')}</Text>
                <Text style={styles.helpSubtitle}>{t('auth.sign_in_help_subtitle', 'Quick checks & direct Companion Support')}</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('common.close', 'Close')}
                onPress={() => setHelpOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Icon name="close" size={22} color={_tc.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.helpTipsCard}>
              <View style={styles.helpTipRow}>
                <Icon name="dialpad" size={16} color={_tc.gold} />
                <Text style={styles.helpTipText}>
                  {t('auth.help_tip_number', 'Enter your 10-digit mobile number and verify the country code (+91 for India).')}
                </Text>
              </View>
              <View style={styles.helpTipRow}>
                <Icon name="sms" size={16} color={_tc.gold} />
                <Text style={styles.helpTipText}>
                  {t('auth.help_tip_sms', 'Wait up to 30 seconds for the SMS OTP and ensure spam/DND blocks are off.')}
                </Text>
              </View>
              <View style={styles.helpTipRow}>
                <Icon name="wifi" size={16} color={_tc.gold} />
                <Text style={styles.helpTipText}>
                  {t('auth.help_tip_network', 'Check mobile data or Wi-Fi connectivity if OTP request times out.')}
                </Text>
              </View>
            </View>

            <View style={styles.helpActionsRow}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.helpActionBtn}
                onPress={handleOpenSupportEmail}>
                <Icon name="email" size={18} color={_tc.gold} />
                <Text style={styles.helpActionText}>{t('auth.email_support', 'Email Support')}</Text>
              </TouchableOpacity>
              {supportPhone ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.helpActionBtn}
                  onPress={handleOpenSupportCall}>
                  <Icon name="call" size={18} color={_tc.safetyGreen} />
                  <Text style={[styles.helpActionText, { color: _tc.safetyGreen }]}>{t('auth.call_helpline', 'Call Helpline')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.helpMetaText}>
              {supportPhone ? `${supportEmail} \u2022 ${supportPhone}` : supportEmail}
            </Text>

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.comingSoonBtn}
              onPress={() => setHelpOpen(false)}>
              <Text style={styles.comingSoonBtnText}>{t('common.got_it', 'Got It')}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Country code picker modal */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}>
        <TouchableOpacity accessibilityRole="button"
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerOpen(false)}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(spacing.xxxl, insets.bottom + spacing.lg) }]}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{t("content.auth_onboarding.PhoneLoginContent.SELECT_COUNTRY")}</Text>
            <FlatList
              data={COUNTRIES}
              keyExtractor={(item) => `${item.code}-${item.name}`}
              renderItem={({ item }) =>
              <TouchableOpacity accessibilityRole="button"
                style={[styles.countryRow, country.name === item.name && styles.countryRowSelected]}
                onPress={() => {setCountry(item);setPickerOpen(false);}}
                accessibilityLabel={t("accessibility.country_code", { name: item.name, code: item.code })}>
                  <Text style={styles.countryRowFlag}>{item.flag}</Text>
                  <Text style={styles.countryRowName}>{item.name}</Text>
                  <Text style={styles.countryRowCode}>{item.code}</Text>
                  {country.name === item.name &&
                <Icon name="check" size={16} color={_tc.gold} />
                }
                </TouchableOpacity>
              } />
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          safe: {
            flex: 1,
            backgroundColor: _tc.rootBg
          },
          comingSoonOverlay: {
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: spacing.lg,
          },
          comingSoonCard: {
            width: '100%',
            maxWidth: 360,
            padding: spacing.xl,
            alignItems: 'center',
            borderRadius: radius.lg,
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1,
            borderColor: 'rgba(214, 168, 79, 0.30)',
          },
          comingSoonIconWrap: {
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: 'rgba(214, 168, 79, 0.12)',
            justifyContent: 'center',
            alignItems: 'center',
            marginBottom: spacing.md,
          },
          comingSoonTitle: {
            ...textStyles.headlineSm,
            color: _tc.gold,
            textAlign: 'center',
            marginBottom: spacing.sm,
          },
          comingSoonBody: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            textAlign: 'center',
            lineHeight: 20,
            marginBottom: spacing.lg,
          },
          comingSoonBtn: {
            width: '100%',
            paddingVertical: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.gold,
            alignItems: 'center',
          },
          comingSoonBtnText: {
            ...textStyles.labelMd,
            color: _tc.onGold,
            fontWeight: '700',
          },
          topGlow: {
            position: 'absolute',
            top: -40,
            left: 0,
            right: 0,
            height: 240,
            backgroundColor: 'rgba(214, 168, 79, 0.06)',
            borderBottomLeftRadius: 160,
            borderBottomRightRadius: 160,
            zIndex: 0
          },
          scroll: {
            flex: 1
          },
          scrollContent: {
            flexGrow: 1,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl
          },
          badgePill: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.borderSubtle,
            borderRadius: spacing.huge,
            paddingHorizontal: spacing.md,
            paddingVertical: 5,
            alignSelf: 'flex-start',
            marginBottom: spacing.sm
          },
          badgePillText: {
            ...textStyles.labelSm,
            color: _tc.gold
          },
          headline: {
            ...textStyles.displayMd,
            color: _tc.textPrimary,
            marginBottom: spacing.xs,
            lineHeight: 34
          },
          subBody: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            marginBottom: spacing.sm,
            lineHeight: 20
          },
          phoneCard: {
            marginBottom: spacing.xs
          },
          inputLabel: {
            ...textStyles.labelSm,
            color: _tc.textMuted,
            marginBottom: spacing.sm
          },
          inputRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            borderBottomWidth: 1.5,
            paddingBottom: spacing.sm
          },
          countryPart: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 2,
            paddingVertical: 2
          },
          countryFlag: {
            fontSize: 18,
            marginRight: 2
          },
          countryCode: {
            ...textStyles.bodyMd,
            color: _tc.textPrimary,
            fontWeight: '600'
          },
          divider: {
            width: 1,
            height: 20,
            backgroundColor: 'rgba(184, 192, 204, 0.25)',
            marginHorizontal: spacing.xs
          },
          phoneInput: {
            flex: 1,
            ...textStyles.bodyLg,
            color: _tc.textPrimary,
            paddingVertical: 0,
            letterSpacing: 1
          },
          inputFooter: {
            ...textStyles.labelXs,
            color: 'rgba(126, 136, 150, 0.70)',
            marginTop: spacing.md
          },
          errorRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.xs,
            marginTop: spacing.xs,
            marginBottom: spacing.md,
            paddingHorizontal: spacing.xs
          },
          errorText: {
            ...textStyles.labelXs,
            color: _tc.softWarning,
            flex: 1,
            lineHeight: 18
          },
          infoCard: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.md,
            backgroundColor: _tc.glassBg,
            borderWidth: 1,
            borderColor: 'rgba(184, 192, 204, 0.12)',
            borderRadius: radius.lg,
            padding: spacing.lg,
            marginBottom: spacing.lg
          },
          infoIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: _tc.cardSurface,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          },
          infoContent: {
            flex: 1,
            gap: spacing.xs
          },
          infoTitle: {
            ...textStyles.labelMd,
            color: _tc.textPrimary
          },
          infoBody: {
            ...textStyles.bodySm,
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
            gap: spacing.xs
          },
          helpBtn: {
            alignItems: 'center',
            paddingVertical: spacing.sm
          },
          helpText: {
            ...textStyles.labelMd,
            color: _tc.textMuted
          },
          termsText: {
            ...textStyles.labelXs,
            color: _tc.textSecondary,
            textAlign: 'center',
            lineHeight: 18,
            paddingBottom: spacing.md,
          },
          termsLink: {
            textDecorationLine: 'underline',
            color: _tc.textMuted
          },
          // Country picker modal
          modalOverlay: {
            flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end'
          },
          modalSheet: {
            backgroundColor: _tc.secondaryBg,
            borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
            paddingTop: spacing.sm, paddingBottom: spacing.xxxl,
            borderTopWidth: 1, borderColor: _tc.border,
            maxHeight: '75%'
          },
          modalHandle: {
            width: 36, height: 4, borderRadius: 2,
            backgroundColor: _tc.border, alignSelf: 'center', marginBottom: spacing.md
          },
          modalTitle: {
            ...textStyles.labelLg, color: _tc.textPrimary,
            paddingHorizontal: spacing.lg, marginBottom: spacing.md
          },
          countryRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            borderBottomWidth: 1, borderBottomColor: _tc.borderSubtle
          },
          countryRowSelected: {
            backgroundColor: `${_tc.gold}10`
          },
          countryRowFlag: { fontSize: 22 },
          countryRowName: { flex: 1, ...textStyles.bodyMd, color: _tc.textPrimary },
          countryRowCode: { ...textStyles.labelMd, color: _tc.textMuted, minWidth: 44, textAlign: 'right' },
          helpSheet: {
            backgroundColor: _tc.secondaryBg,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xxxl,
            borderTopWidth: 1,
            borderColor: _tc.border,
          },
          helpHeaderRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            marginBottom: spacing.md,
          },
          helpHeaderIcon: {
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: 'rgba(214, 168, 79, 0.14)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          helpTitle: {
            ...textStyles.headlineSm,
            color: _tc.textPrimary,
          },
          helpSubtitle: {
            ...textStyles.bodySm,
            color: _tc.textMuted,
            marginTop: 2,
          },
          helpTipsCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: _tc.borderSubtle,
            padding: spacing.md,
            gap: spacing.sm,
            marginBottom: spacing.md,
          },
          helpTipRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
          },
          helpTipText: {
            flex: 1,
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            lineHeight: 19,
          },
          helpActionsRow: {
            flexDirection: 'row',
            gap: spacing.sm,
            marginBottom: spacing.sm,
          },
          helpActionBtn: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.xs,
            paddingVertical: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
          },
          helpActionText: {
            ...textStyles.labelMd,
            color: _tc.gold,
          },
          helpMetaText: {
            ...textStyles.labelXs,
            color: _tc.textMuted,
            textAlign: 'center',
            marginBottom: spacing.md,
          },
        });

export default PhoneLoginScreen;