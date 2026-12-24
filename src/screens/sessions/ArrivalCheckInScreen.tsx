/**
 * CPN-105 — Arrival Check-In Screen
 * Companion verifies their arrival with customer PIN to start the session.
 */
import React, { useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Keyboard,
  StyleSheet, StatusBar, NativeSyntheticEvent, TextInputKeyPressEventData } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';

import AppHeader from '../../components/layout/AppHeader';
import { isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { formatPublicBookingId } from '../../utils/bookingRef';
import { useFocusEffect } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { SessionsStackParamList } from '../../types/navigation.types';
import { useTranslation } from "react-i18next";

type Props = StackScreenProps<SessionsStackParamList, typeof Routes.ARRIVAL_CHECK_IN>;

const PIN_LENGTH = 4;

export function ArrivalCheckInScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const sessionId = route.params?.sessionId ?? '';
  const session = useSessionStore((s) => resolveSessionFromStore(s, sessionId));
  const upsertSession = useSessionStore((s) => s.upsertSession);

  useFocusEffect(
    React.useCallback(() => {
      if (!sessionId) return;
      let active = true;
      SessionsService.getDetail(sessionId)
        .then((fetched) => {
          if (active && fetched) upsertSession(fetched);
        })
        .catch(() => {});
      return () => { active = false; };
    }, [sessionId, upsertSession])
  );

  const [pin, setPin] = useState<string[]>(Array(PIN_LENGTH).fill(''));
  const [pinError, setPinError] = useState('');
  const [starting, setStarting] = useState(false);
  const startSession = useSessionStore((s) => s.startSession);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const startLockRef = useRef(false);
  const didReplaceRef = useRef(false);
  const resolvedSessionId = session?.sessionId || sessionId;
  const isTerminal = isTerminalSessionStatus(session?.status);

  React.useEffect(() => {
    if (!session || didReplaceRef.current) return;
    if (session.status === 'active' || session.status === 'extending') {
      didReplaceRef.current = true;
      navigation.replace(Routes.ACTIVE_SESSION, { sessionId: resolvedSessionId });
    } else if (session.status === 'completed') {
      didReplaceRef.current = true;
      navigation.replace(Routes.SESSION_COMPLETE, { sessionId: resolvedSessionId });
    } else if (isTerminalSessionStatus(session.status)) {
      didReplaceRef.current = true;
      navigation.replace(Routes.SESSION_DETAIL, { sessionId: resolvedSessionId });
    }
  }, [session, resolvedSessionId, navigation]);

  const pinValue = pin.join('');
  const canStart = pinValue.length === PIN_LENGTH && !isTerminal;

  const handleDigit = (index: number, val: string) => {
    const digit = val.replace(/[^0-9]/g, '').slice(-1);
    const next = [...pin];
    next[index] = digit;
    setPin(next);
    setPinError('');
    if (digit && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else if (digit && index === PIN_LENGTH - 1 && next.every(Boolean)) {
      Keyboard.dismiss();
    }
  };

  const handleKeyPress = (index: number, e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    if (e.nativeEvent.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleStart = async () => {
    if (!canStart || starting || startLockRef.current || didReplaceRef.current || isTerminal) {return;}
    startLockRef.current = true;
    setStarting(true);
    setPinError('');
    try {
      await startSession(resolvedSessionId, pinValue);
      if (!didReplaceRef.current) {
        didReplaceRef.current = true;
        navigation.replace(Routes.ACTIVE_SESSION, { sessionId: resolvedSessionId });
      }
    } catch (e: any) {
      const msg = e?.message || t('sessions.invalid_pin', 'Invalid 4-digit PIN. Please verify with customer.');
      setPinError(msg);
    } finally {
      startLockRef.current = false;
      setStarting(false);
    }
  };

  const venueName = session?.venue.name ?? 'the venue';
  const area = session?.venue.area ?? '';
  const city = session?.venue.city ?? '';
  const publicBookingId = formatPublicBookingId(session?.bookingRef);
  const paymentStatus = String((session as any)?.paymentStatus || '').toLowerCase();
  const isPaid = paymentStatus === 'paid' || paymentStatus === 'completed';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.check_in')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* ── Venue arrived banner ── */}
        <View style={styles.arrivedBanner}>
          <Icon name="location-on" size={18} color={_tc.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.arrivedLabel}> {t('sessions.you_have_arrived_at')} </Text>
            <Text style={styles.arrivedVenue}>{venueName}</Text>
            {(area || city) &&
            <Text style={styles.arrivedArea}>{[area, city].filter(Boolean).join(', ')}</Text>
            }
            {publicBookingId ? (
              <Text style={[styles.arrivedArea, { color: _tc.gold, fontFamily: fontFamily.interSemiBold }]}>
                Booking ID: {publicBookingId}
              </Text>
            ) : null}
            {session && !isPaid ? (
              <Text style={[styles.pinError, { marginTop: 4 }]}>
                Customer payment is still pending for this booking. Ask the customer to pay before entering the code.
              </Text>
            ) : null}
          </View>
        </View>

        {/* ── PIN verification ── */}
        <View style={styles.pinSection}>
          <Icon name="pin" size={28} color={_tc.gold} style={{ marginBottom: spacing.sm }} />
          <Text style={styles.pinTitle}> {t('sessions.verify_meeting')} </Text>
          <Text style={styles.pinSubtitle}>
             {t('sessions.ask_the_customer_for_their')} <Text style={styles.pinSubHighlight}> {t('sessions.4_digit_start_pin')} </Text>  {t('sessions.to_officially_begin_the_session')} </Text>

          {/* PIN boxes */}
          <View style={styles.pinRow}>
            {Array.from({ length: PIN_LENGTH }).map((_, i) =>
            <TextInput
              key={i}
              ref={(el) => { inputRefs.current[i] = el; }}
              style={[styles.pinBox, pin[i] ? styles.pinBoxFilled : null,
              pinError ? styles.pinBoxError : null]}
              value={pin[i]}
              onChangeText={(val) => handleDigit(i, val)}
              onKeyPress={(e) => handleKeyPress(i, e)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              accessibilityLabel={t("accessibility.pin_digit", { digit: i + 1 })} />

            )}
          </View>

          {pinError ? <Text style={styles.pinError}>{pinError}</Text> : null}
        </View>

        {/* ── SOS reminder ── */}
        <View style={styles.sosCard}>
          <Icon name="shield" size={16} color={_tc.safetyGreen} />
          <Text style={styles.sosText}>
             {t('sessions.the')} <Text style={{ fontFamily: fontFamily.interBold }}> {t('sessions.sos_button')} </Text>  {t('sessions.is_now_active_for_this_session')} </Text>
        </View>
      </ScrollView>

      {/* ── Footer ── */}
      <View style={styles.footer}>
        <TouchableOpacity accessibilityRole="button"
          style={[styles.btnStart, !canStart && styles.btnDisabled]}
          onPress={handleStart}
          disabled={!canStart}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.start_session")}>
          <Icon name="play-arrow" size={20} color={canStart ? _tc.onGold : _tc.textMuted}
          style={{ marginRight: 8 }} />
          <Text style={[styles.btnStartText, (!canStart || starting) && styles.btnStartTextDisabled]}>
             {starting ? t('alerts.processing', 'Verifying...') : t('sessions.verify_start_session')} </Text>
        </TouchableOpacity>
        <Text style={styles.footerNote}>
           {t('sessions.by_starting_you_confirm_the_customer_is_present_and_you_are_ready_to_begin')} </Text>
      </View>
    </SafeAreaView>);

}

export default ArrivalCheckInScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl },

          arrivedBanner: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
            backgroundColor: 'rgba(214,168,79,0.10)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
            borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md
          },
          arrivedLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          arrivedVenue: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold, marginTop: 2 },
          arrivedArea: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, marginTop: 2 },

          pinSection: { alignItems: 'center', marginBottom: spacing.md },
          pinTitle: { fontFamily: fontFamily.playfairSemiBold, fontSize: 20, color: _tc.textPrimary, marginBottom: spacing.xs },
          pinSubtitle: {
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted,
            textAlign: 'center', lineHeight: 20, paddingHorizontal: spacing.md, marginBottom: spacing.md
          },
          pinSubHighlight: { fontFamily: fontFamily.interBold, color: _tc.gold },

          pinRow: { flexDirection: 'row', gap: spacing.md },
          pinBox: {
            width: 56, height: 64, borderRadius: radius.lg,
            borderWidth: 2, borderColor: _tc.border,
            backgroundColor: _tc.cardSurface,
            textAlign: 'center',
            fontFamily: fontFamily.interBold, fontSize: 26, color: _tc.textPrimary
          },
          pinBoxFilled: { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.08)' },
          pinBoxError: { borderColor: _tc.softWarning },
          pinError: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.softWarning, marginTop: spacing.sm },

          sosCard: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(109,214,165,0.08)',
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(109,214,165,0.20)',
            padding: spacing.md
          },
          sosText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.safetyGreen, lineHeight: 19, flex: 1 },

          footer: {
            paddingHorizontal: spacing.lg, paddingTop: spacing.md,
            paddingBottom: spacing.xl, backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          btnStart: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.safetyGreen, marginBottom: spacing.sm
          },
          btnStartText: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.onGold },
          btnDisabled: { backgroundColor: _tc.elevatedSurface },
          btnStartTextDisabled: { color: _tc.textMuted },
          footerNote: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, textAlign: 'center' }
        });
