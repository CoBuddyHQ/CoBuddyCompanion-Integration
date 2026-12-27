/**
 * SOSScreen (CPN-123)
 * Full-screen emergency SOS — no header, no back gesture.
 * Long press 3 seconds to confirm and send SOS.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View, Text, TouchableOpacity, StyleSheet, StatusBar, Animated, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { Routes } from '../../navigation/routes';
import { useSafetyStore } from '../../store/slices/safetyStore';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

const INFO_ROWS = [
{ emoji: '📍', text: 'Latest available GPS attached if permitted' },
{ emoji: '📞', text: 'Manual 112 dialer stays available (auto-dispatch unconfigured)' },
{ emoji: '🛡', text: 'CoBuddy Safety Team alert is logged immediately' }];


export function SOSScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  const HOLD_SECONDS = Math.max(1, Number(admin.safety?.sosHoldToTriggerSeconds ?? 3));
  const navigation = useNavigation<any>();
  const triggerSOS = useSafetyStore((s) => s.triggerSOS);
  const [holding, setHolding] = useState(false);
  const [countdown, setCountdown] = useState(HOLD_SECONDS);
  const [holdProgress, setHoldProgress] = useState(0);
  const [isDispatching, setIsDispatching] = useState(false);
  const isTriggerLockRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);

  useEffect(() => {
    if (!holding) {
      setCountdown(HOLD_SECONDS);
    }
  }, [HOLD_SECONDS, holding]);

  // 3 concentric pulse rings
  const r1 = useRef(new Animated.Value(1)).current;
  const r2 = useRef(new Animated.Value(1)).current;
  const r3 = useRef(new Animated.Value(1)).current;

  const makeRing = (val: Animated.Value, delay: number) =>
  Animated.loop(Animated.sequence([
  Animated.delay(delay),
  Animated.timing(val, { toValue: 1.25, duration: 900, useNativeDriver: true }),
  Animated.timing(val, { toValue: 1, duration: 900, useNativeDriver: true })]
  ));

  useEffect(() => {
    makeRing(r1, 0).start();
    makeRing(r2, 300).start();
    makeRing(r3, 600).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const holdInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStartedAtRef = useRef<number>(0);

  const cancelHold = useCallback(() => {
    if (holdInterval.current) {
      clearInterval(holdInterval.current);
      holdInterval.current = null;
    }
    setHolding(false);
    setHoldProgress(0);
    setCountdown(HOLD_SECONDS);
  }, [HOLD_SECONDS]);

  const dispatchSOS = useCallback(async () => {
    if (isTriggerLockRef.current || isDispatching) return;
    isTriggerLockRef.current = true;
    setIsDispatching(true);
    try {
      await triggerSOS();
      if (isMountedRef.current) {
        navigation.navigate(Routes.SOS_CONFIRMATION);
      }
    } catch (err: any) {
      Alert.alert(
        t('safety.sos_failed', 'SOS Dispatch Failed'),
        err?.message || t('safety.sos_failed_desc', 'Could not record SOS. Please call 112 emergency directly.'),
        [
          { text: t('common.call_112', 'Call 112'), onPress: () => Linking.openURL('tel:112') },
          { text: t('common.ok', 'OK') },
        ],
      );
    } finally {
      isTriggerLockRef.current = false;
      if (isMountedRef.current) {
        setIsDispatching(false);
      }
    }
  }, [isDispatching, navigation, t, triggerSOS]);

  useEffect(() => {
    isMountedRef.current = true;
    const appSub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') cancelHold();
    });
    const blurSub = navigation.addListener?.('blur', cancelHold);
    return () => {
      isMountedRef.current = false;
      cancelHold();
      appSub.remove();
      if (typeof blurSub === 'function') blurSub();
    };
  }, [cancelHold, navigation]);

  const startHold = () => {
    if (isTriggerLockRef.current || isDispatching || holdInterval.current) return;
    setHolding(true);
    setHoldProgress(0);
    setCountdown(HOLD_SECONDS);
    holdStartedAtRef.current = Date.now();
    const durationMs = HOLD_SECONDS * 1000;
    holdInterval.current = setInterval(() => {
      const elapsed = Date.now() - holdStartedAtRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      const rem = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
      setHoldProgress(pct);
      setCountdown(rem);
      if (elapsed >= durationMs) {
        if (holdInterval.current) {
          clearInterval(holdInterval.current);
          holdInterval.current = null;
        }
        setHolding(false);
        setHoldProgress(1);
        void dispatchSOS();
      }
    }, 50);
  };

  const handleAccessibleConfirm = () => {
    if (isTriggerLockRef.current || isDispatching) return;
    Alert.alert(
      t('safety.confirm_sos_title', 'Confirm Emergency SOS'),
      t('safety.confirm_sos_body', 'Accessible confirmation: Are you sure you want to send an Emergency SOS alert now?'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        { text: t('safety.send_sos', 'Send Emergency SOS'), style: 'destructive', onPress: () => { void dispatchSOS(); } },
      ],
    );
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor="#1A0505" />

      <Text style={s.topLabel}> {t('safety.emergency_sos')} </Text>

      {/* SOS button */}
      <View style={s.center}>
        <Animated.View style={[s.ring, s.ring3, { transform: [{ scale: r3 }] }]} />
        <Animated.View style={[s.ring, s.ring2, { transform: [{ scale: r2 }] }]} />
        <Animated.View style={[s.ring, s.ring1, { transform: [{ scale: r1 }] }]} />

        <TouchableOpacity accessibilityRole="button"
          style={s.sosBtn}
          onPressIn={startHold}
          onPressOut={cancelHold}
          disabled={isDispatching}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.hold_to_send_sos", `Press and hold for ${HOLD_SECONDS} seconds to trigger emergency SOS`)}>
          {holding ?
          <Text style={s.sosBtnCount}>{countdown}</Text> :

          <Text style={s.sosBtnText}>{isDispatching ? 'SENDING...' : t('safety.sos')}</Text>
          }
        </TouchableOpacity>
      </View>

      {holding ? (
        <View style={{ width: '70%', height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.16)', overflow: 'hidden', marginBottom: 8 }}>
          <View style={{ width: `${Math.round(holdProgress * 100)}%`, height: '100%', backgroundColor: '#FFFFFF' }} />
        </View>
      ) : null}

      <Text style={s.holdHint}>
        {holding
          ? `Sending in ${countdown}s… release to cancel`
          : HOLD_SECONDS === 3
            ? t("content.safety.SOSScreen.hold_for_3_seconds_to_send_sos")
            : `Hold for ${HOLD_SECONDS} seconds to send SOS`}
      </Text>

      <TouchableOpacity
        accessibilityRole="button"
        onPress={handleAccessibleConfirm}
        disabled={isDispatching}
        style={{ paddingHorizontal: 14, paddingVertical: 8, marginBottom: spacing.md }}
        accessibilityLabel="Accessible confirmation alternative to trigger emergency SOS"
      >
        <Text style={{ fontFamily: fontFamily.interMedium, fontSize: 12, color: _tc.gold, textDecorationLine: 'underline' }}>
          Accessible alternative: Tap to confirm SOS
        </Text>
      </TouchableOpacity>

      {/* Info rows */}
      <View style={s.infoSection}>
        {INFO_ROWS.map((r) =>
        <View key={r.text} style={s.infoRow}>
            <Text style={s.infoEmoji}>{r.emoji}</Text>
            <Text style={s.infoText}>{r.text}</Text>
          </View>
        )}
      </View>

      {/* Safe link */}
      <TouchableOpacity accessibilityRole="button" style={s.safeLink}
      onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
      activeOpacity={0.7} accessibilityLabel={t("accessibility.i_am_safe_go_back")}>
        <Icon name="check-circle-outline" size={16} color={_tc.gold} />
        <Text style={s.safeLinkText}> {t('safety.i_m_safe_go_back')} </Text>
      </TouchableOpacity>
    </SafeAreaView>);

}
export default SOSScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: '#1A0505', alignItems: 'center' },
          topLabel: { fontFamily: fontFamily.interBold, fontSize: 16, color: '#fff',
            letterSpacing: 3, marginTop: 48, textAlign: 'center' },

          center: { flex: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },

          ring: { position: 'absolute', borderRadius: 999,
            borderWidth: 1.5, borderColor: 'rgba(192,57,43,0.50)' },
          ring1: { width: 230, height: 230, backgroundColor: 'rgba(192,57,43,0.06)' },
          ring2: { width: 185, height: 185, backgroundColor: 'rgba(192,57,43,0.10)' },
          ring3: { width: 145, height: 145, backgroundColor: 'rgba(192,57,43,0.15)' },

          sosBtn: { width: 140, height: 140, borderRadius: 70,
            backgroundColor: '#C0392B', alignItems: 'center', justifyContent: 'center', zIndex: 1,
            shadowColor: '#C0392B', shadowOpacity: 0.7, shadowRadius: 30, shadowOffset: { width: 0, height: 0 }, elevation: 16 },
          sosBtnText: { fontFamily: fontFamily.playfairBold, fontSize: 36, color: '#fff' },
          sosBtnCount: { fontFamily: fontFamily.playfairBold, fontSize: 44, color: '#fff' },

          holdHint: { fontFamily: fontFamily.interRegular, fontSize: 13, color: 'rgba(255,255,255,0.45)',
            marginBottom: spacing.xl, textAlign: 'center', paddingHorizontal: spacing.xl },

          infoSection: { width: '100%', paddingHorizontal: spacing.xl, marginBottom: spacing.xl, gap: spacing.sm },
          infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.subtleTint, borderRadius: 10,
            paddingHorizontal: spacing.md, paddingVertical: 11 },
          infoEmoji: { fontSize: 18 },
          infoText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: 'rgba(255,255,255,0.75)' },

          safeLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: spacing.xl },
          safeLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold }
        });