/**
 * ExtendSessionConfirmationScreen (CPN-112)
 * Handles incoming Customer extension requests with Accept / Decline,
 * server-authoritative earnings, proposed new end time, and expiry countdown.
 * Never bumps the session timer until Customer payment is verified (`PAID`).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  StyleSheet,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useSessionStore } from '../../store/slices/sessionStore';
import type { SessionExtension } from '../../services/api/services/sessions.service';

function formatClock(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function ExtendSessionConfirmationScreen(): React.JSX.Element {
  const { colors: _tc, isDark: _isDark } = useThemeColors();
  const s = useThemedStyles(_create_s);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const sessionId: string = route.params?.sessionId ?? '';
  const paramExtId: string = route.params?.extensionId ?? '';
  const activeExtension = useSessionStore((st) => st.activeExtension);
  const serverOffsetMs = useSessionStore((st) => st.serverOffsetMs);
  const fetchExtensions = useSessionStore((st) => st.fetchExtensions);
  const respondToExtension = useSessionStore((st) => st.respondToExtension);

  const [ext, setExt] = useState<SessionExtension | null>(activeExtension);
  const [submitting, setSubmitting] = useState<'accept' | 'decline' | null>(null);
  const [remainingSecs, setRemainingSecs] = useState<number>(0);
  const actionLockRef = useRef(false);

  const syncExtensions = useCallback(async () => {
    if (!sessionId) return;
    const latest = await fetchExtensions(sessionId);
    if (latest) {
      setExt(latest);
    } else if (paramExtId && activeExtension?.id === paramExtId) {
      setExt(activeExtension);
    } else {
      setExt((prev) => (prev && prev.status === 'PENDING' ? { ...prev, status: 'EXPIRED' } : prev));
    }
  }, [sessionId, paramExtId, activeExtension, fetchExtensions]);

  useEffect(() => {
    if (activeExtension && (!sessionId || activeExtension.sessionId === sessionId)) {
      setExt(activeExtension);
    }
  }, [activeExtension, sessionId]);

  useEffect(() => {
    void syncExtensions();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncExtensions();
    });
    const poll = setInterval(() => {
      if (AppState.currentState === 'active') void syncExtensions();
    }, 4000);
    return () => {
      sub.remove();
      clearInterval(poll);
    };
  }, [syncExtensions]);

  useEffect(() => {
    if (!ext?.expiresAt) {
      setRemainingSecs(0);
      return;
    }
    const tick = () => {
      const expMs = new Date(ext.expiresAt).getTime();
      if (!Number.isFinite(expMs)) {
        setRemainingSecs(0);
        return;
      }
      const serverNow = Date.now() + serverOffsetMs;
      setRemainingSecs(Math.max(0, Math.floor((expMs - serverNow) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ext?.expiresAt, serverOffsetMs]);

  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const handleDecision = async (action: 'accept' | 'decline') => {
    if (!ext?.id || !sessionId || actionLockRef.current || submitting) return;
    actionLockRef.current = true;
    setSubmitting(action);
    try {
      const updated = await respondToExtension(sessionId, ext.id, action);
      if (updated) setExt(updated);
      if (action === 'decline') {
        Alert.alert('Request Declined', 'Original session end time remains unchanged.');
        navigation.navigate(Routes.ACTIVE_SESSION, { sessionId });
      }
    } catch (e: any) {
      Alert.alert('Unable to respond', e?.message || 'Could not update extension request.');
      void syncExtensions();
    } finally {
      actionLockRef.current = false;
      setSubmitting(null);
    }
  };

  const status = ext?.status || 'EXPIRED';
  const isPending = status === 'PENDING' && remainingSecs > 0;
  const isAwaitingPayment = status === 'ACCEPTED' || status === 'PAYMENT_PENDING';
  const isPaid = status === 'PAID';
  const isClosed = ['DECLINED', 'CANCELLED', 'EXPIRED', 'FAILED'].includes(status) || (status === 'PENDING' && remainingSecs === 0);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.body}>
        <View style={s.iconCircle}>
          <Icon
            name={isPaid ? 'check-circle' : isAwaitingPayment ? 'payment' : isClosed ? 'schedule' : 'hourglass-top'}
            size={46}
            color={isPaid ? '#10B981' : isClosed ? _tc.textMuted : _tc.gold}
          />
        </View>

        <Text style={s.title}>
          {isPaid
            ? 'Extension Confirmed!'
            : isAwaitingPayment
              ? 'Waiting for Customer Payment'
              : isClosed
                ? 'No Active Extension Request'
                : 'Extension Request Received'}
        </Text>

        {ext ? (
          <>
            <Text style={s.subtitle}>
              {ext.customerInitials || 'Customer'} requested{' '}
              <Text style={s.subtitleBold}>+{ext.extraMinutes} min</Text>
              {isPaid ? '. Both timers are now synced.' : '.'}
            </Text>

            <View style={s.detailCard}>
              <View style={s.detailRow}>
                <Text style={s.detailLabel}>Current End Time</Text>
                <Text style={s.detailVal}>{formatClock(ext.currentEndTime)}</Text>
              </View>
              <View style={s.detailRow}>
                <Text style={s.detailLabel}>Proposed End Time</Text>
                <Text style={[s.detailVal, { color: _tc.gold }]}>{formatClock(ext.proposedEndTime)}</Text>
              </View>
              <View style={s.detailRow}>
                <Text style={s.detailLabel}>Your Extra Earning</Text>
                <Text style={[s.detailVal, { color: '#10B981' }]}>
                  +₹{Number(ext.companionEarning || 0).toLocaleString('en-IN')}
                </Text>
              </View>
              {!isPaid && !isClosed && (
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>{isPending ? 'Respond within' : 'Payment window'}</Text>
                  <Text style={[s.detailVal, { color: _tc.softWarning }]}>
                    {Math.floor(remainingSecs / 60)}:{String(remainingSecs % 60).padStart(2, '0')}
                  </Text>
                </View>
              )}
            </View>
          </>
        ) : (
          <Text style={s.subtitle}>
            Your session end time has not changed. Return to your active session to continue.
          </Text>
        )}

        <View style={s.statusCard}>
          <Animated.View
            style={[
              s.pendingDot,
              { opacity: pulse },
              isPaid && { backgroundColor: '#10B981' },
              isClosed && { backgroundColor: _tc.textMuted },
            ]}
          />
          <View style={s.statusMid}>
            <Text style={[s.statusTitle, isPaid && { color: '#10B981' }]}>
              {isPaid
                ? 'Payment Verified & Applied'
                : isAwaitingPayment
                  ? 'You accepted — waiting for payment'
                  : isPending
                    ? 'Pending your decision'
                    : `Status: ${status}`}
            </Text>
            <Text style={s.statusSub}>
              {isPending
                ? 'Session timer will NOT change until the customer completes payment.'
                : isAwaitingPayment
                  ? 'Both timers will update automatically once payment is verified.'
                  : 'Return to Active Session to continue normally.'}
            </Text>
          </View>
        </View>
      </View>

      <View style={s.bar}>
        {isPending ? (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.btn, { flex: 1, backgroundColor: _tc.cardSurface, borderWidth: 1, borderColor: _tc.border }, submitting && { opacity: 0.6 }]}
              disabled={Boolean(submitting)}
              onPress={() => void handleDecision('decline')}
            >
              {submitting === 'decline' ? (
                <ActivityIndicator size="small" color={_tc.textPrimary} />
              ) : (
                <Text style={[s.btnText, { color: _tc.textPrimary }]}>Decline</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.btn, { flex: 1 }, submitting && { opacity: 0.6 }]}
              disabled={Boolean(submitting)}
              onPress={() => void handleDecision('accept')}
            >
              {submitting === 'accept' ? (
                <ActivityIndicator size="small" color={_tc.rootBg} />
              ) : (
                <Text style={s.btnText}>Accept</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            style={s.btn}
            onPress={() => navigation.navigate(Routes.ACTIVE_SESSION, { sessionId })}
            activeOpacity={0.85}
          >
            <Icon name="arrow-back" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
            <Text style={s.btnText}>Back to Active Session</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

export default ExtendSessionConfirmationScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg },
    body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
    iconCircle: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: 'rgba(214,168,79,0.10)',
      borderWidth: 2,
      borderColor: 'rgba(214,168,79,0.30)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    title: {
      fontFamily: fontFamily.playfairBold,
      fontSize: 23,
      color: _tc.gold,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    subtitle: {
      fontFamily: fontFamily.interRegular,
      fontSize: 15,
      color: _tc.textSecondary,
      textAlign: 'center',
      lineHeight: 22,
      marginBottom: spacing.lg,
    },
    subtitleBold: { fontFamily: fontFamily.interBold, color: _tc.gold },
    detailCard: {
      width: '100%',
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: _tc.border,
      gap: 10,
      marginBottom: spacing.md,
    },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    detailLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
    detailVal: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
    statusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: 'rgba(255,171,64,0.08)',
      borderRadius: radius.xl,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: 'rgba(255,171,64,0.25)',
      width: '100%',
    },
    pendingDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: _tc.softWarning,
      flexShrink: 0,
    },
    statusMid: { flex: 1 },
    statusTitle: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.softWarning },
    statusSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2, lineHeight: 17 },
    bar: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      paddingBottom: spacing.xl,
      backgroundColor: _tc.rootBg,
      borderTopWidth: 1,
      borderTopColor: _tc.hairline,
    },
    btn: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: _tc.gold,
    },
    btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg },
  });
