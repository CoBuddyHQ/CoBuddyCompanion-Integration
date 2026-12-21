/**
 * CustomerArrivalVerificationScreen (CPN-106)
 * OTP/QR code verification before starting a session.
 */
import React, { useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, StatusBar, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSessionStore } from '../../store/slices/sessionStore';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";

const CODE_LEN = 4;

export function CustomerArrivalVerificationScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const startSession = useSessionStore((s) => s.startSession);

  const [code, setCode] = useState<string[]>(Array(CODE_LEN).fill(''));
  const [loading, setLoading] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);

  const handleConfirm = async (overrideCode?: string) => {
    const codeToVerify = overrideCode || fullCode;
    if (codeToVerify.length !== CODE_LEN || loading) {return;}
    setLoading(true);
    try {
      await startSession(sessionId, codeToVerify);
      navigation.replace(Routes.ACTIVE_SESSION, { sessionId });
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e?.message || 'Invalid verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (val: string, idx: number) => {
    const cleanChars = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (cleanChars.length > 1) {
      const next = [...code];
      for (let i = 0; i < CODE_LEN; i++) {
        next[i] = cleanChars[i] || '';
      }
      setCode(next);
      inputs.current[Math.min(cleanChars.length, CODE_LEN - 1)]?.focus();
      const pasted = next.join('');
      if (pasted.length === CODE_LEN) {
        handleConfirm(pasted);
      }
      return;
    }
    const digit = cleanChars.slice(-1);
    const next = [...code];
    next[idx] = digit;
    setCode(next);
    if (digit && idx < CODE_LEN - 1) {
      inputs.current[idx + 1]?.focus();
    } else if (digit && idx === CODE_LEN - 1) {
      const full = next.join('');
      if (full.length === CODE_LEN) {
        handleConfirm(full);
      }
    }
  };

  const handleBackspace = (idx: number) => {
    const next = [...code];
    if (next[idx]) {next[idx] = '';setCode(next);} else
    if (idx > 0) {
      next[idx - 1] = '';setCode(next);
      inputs.current[idx - 1]?.focus();
    }
  };

  const fullCode = code.join('');
  const isValid = fullCode.length === CODE_LEN;



  const handleQR = () => {
    Alert.alert(
      t('sessions.enter_4_digit_code', { defaultValue: 'Enter 4-Digit Check-In Code' }),
      t('sessions.qr_scanner_not_yet_available') || 'Ask the customer for the 4-digit check-in code shown on their active booking screen and enter or paste it above.',
      [{ text: t('common.ok') || 'OK', onPress: () => inputs.current[0]?.focus() }],
    );
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.verify_customer')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Instruction */}
        <View style={s.instrCard}>
          <Icon name="qr-code-scanner" size={26} color={_tc.gold} />
          <Text style={s.instrTitle}> {t('sessions.verify_the_customer')} </Text>
          <Text style={s.instrText}>
             {t('sessions.ask_the_customer_to_show_their_booking_qr_code_or_tell_you_their')} {' '}<Text style={s.instrBold}> {t('sessions.4_digit_verification_code')} </Text>.
          </Text>
        </View>

        {/* OTP boxes */}
        <Text style={s.otpLabel}> {t('sessions.enter_4_digit_code')} </Text>
        <View style={s.otpRow}>
          {code.map((digit, idx) =>
          <TextInput
            key={idx}
            ref={(r) => {inputs.current[idx] = r;}}
            style={[s.otpBox, digit ? s.otpBoxFilled : null]}
            value={digit}
            onChangeText={(v) => handleDigit(v, idx)}
            onKeyPress={({ nativeEvent }) =>
            nativeEvent.key === 'Backspace' && handleBackspace(idx)}
            keyboardType="numeric"
            maxLength={1}
            selectionColor={_tc.gold}
            textAlign="center" />

          )}
        </View>

        {/* QR alternative */}
        <View style={s.dividerRow}>
          <View style={s.divLine} />
          <Text style={s.divText}> {t('sessions.or')} </Text>
          <View style={s.divLine} />
        </View>

        <TouchableOpacity accessibilityRole="button" style={s.qrBtn} onPress={handleQR} activeOpacity={0.75}>
          <Icon name="qr-code" size={20} color={_tc.gold} />
          <Text style={s.qrBtnText}>{t('sessions.scan_customer_qr_code') || 'Scan Customer\'s QR Code'}</Text>
        </TouchableOpacity>

        {/* No-show link */}
        <TouchableOpacity accessibilityRole="button" style={s.noShowLink}
        onPress={() => navigation.navigate(Routes.CUSTOMER_NO_SHOW, { sessionId })} activeOpacity={0.7}>
          <Icon name="person-off" size={14} color={_tc.softWarning} />
          <Text style={s.noShowText}> {t('sessions.customer_hasn_t_arrived')} </Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky confirm */}
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button"
          style={[s.btn, !isValid && s.btnDisabled]}
          onPress={() => { void handleConfirm(); }}
          disabled={!isValid}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.confirm_and_start_session")}>
          <Icon name="play-circle-filled" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
          <Text style={s.btnText}> {t('sessions.confirm_start_session')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default CustomerArrivalVerificationScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          instrCard: {
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderRadius: radius.xl, padding: spacing.xl,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            alignItems: 'center', marginBottom: spacing.lg
          },
          instrTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary,
            marginTop: spacing.sm, marginBottom: spacing.sm },
          instrText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 21 },
          instrBold: { fontFamily: fontFamily.interBold, color: _tc.gold },

          otpLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md },
          otpRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
          otpBox: {
            flex: 1, height: 64, borderRadius: radius.lg,
            borderWidth: 2, borderColor: _tc.border,
            backgroundColor: _tc.cardSurface,
            fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.textPrimary,
            textAlign: 'center'
          },
          otpBoxFilled: { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.08)' },

          dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
          divLine: { flex: 1, height: 1, backgroundColor: _tc.subtleTint },
          divText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted },

          qrBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
            borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.35)',
            borderRadius: radius.md, paddingVertical: 14,
            backgroundColor: 'rgba(214,168,79,0.07)', marginBottom: spacing.lg },
          qrBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold },

          noShowLink: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
          noShowText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.softWarning },

          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnDisabled: { opacity: 0.45 },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg }
        });
