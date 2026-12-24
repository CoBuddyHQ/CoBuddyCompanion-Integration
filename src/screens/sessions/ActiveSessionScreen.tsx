/**
 * CPN-109 — Active Session Screen (Premium Redesign)
 * Live session hub with running timer, SOS, and session controls.
 * Back gesture is disabled — companion must use "End Session" to exit.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Modal, View, Text, TouchableOpacity, StyleSheet,
  StatusBar, Animated, Dimensions, ScrollView, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';

import { useSessionStore } from '../../store/slices/sessionStore';
import { formatCategoryLabel } from '../../config/adminValues';
import { copyBookingIdToClipboard, formatPublicBookingId } from '../../utils/bookingRef';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { isLiveSession, sessionEntry } from '../../utils/sessionEntry';
import type { SessionsStackParamList } from '../../types/navigation.types';
import { useTranslation } from "react-i18next";
import { SafetyService, SessionsService } from '../../services/api/services/index';
import { SessionTerminalTransitionGuard } from '../../utils/sessionTerminalTransition';

type Props = StackScreenProps<SessionsStackParamList, typeof Routes.ACTIVE_SESSION>;

const { width: SCREEN_W } = Dimensions.get('window');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTimer(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor(secs % 3600 / 60);
  const s = secs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const categoryLabel = formatCategoryLabel;

// ─── Glassmorphic Action Tile ─────────────────────────────────────────────────

interface TileProps {icon: string;label: string;onPress: () => void;accent?: string;}

const ActionTile: React.FC<TileProps> = ({ icon, label, onPress, accent }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const iconColor = accent ?? _tc.gold;
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.actionTile} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.actionIconWrap, { borderColor: `${iconColor}33` }]}>
        <Icon name={icon as any} size={24} color={iconColor} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>);

};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function ActiveSessionScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const sessionId: string = route.params?.sessionId ?? '';
  const endSession = useSessionStore((s) => s.endSession);
  const storeActiveSession = useSessionStore((s) => s.activeSession);
  const activeExtension = useSessionStore((s) => s.activeExtension);
  const serverOffsetMs = useSessionStore((s) => s.serverOffsetMs);
  const fetchExtensions = useSessionStore((s) => s.fetchExtensions);
  const respondToExtension = useSessionStore((s) => s.respondToExtension);
  const terminalTransitionGuard = useRef(new SessionTerminalTransitionGuard()).current;
  const lastFingerprintRef = useRef<string | null>(null);
  const extActionLockRef = useRef(false);
  const [extResponding, setExtResponding] = useState<'accept' | 'decline' | null>(null);
  const [extCountdownSecs, setExtCountdownSecs] = useState(0);
  // A restored route or a cached check-in is not proof that the customer code was accepted.
  const [confirmed, setConfirmed] = useState<Awaited<ReturnType<typeof SessionsService.getDetail>> | null>(null);
  const rawSession = confirmed?.sessionId === sessionId && isLiveSession(confirmed.status) ? confirmed : null;
  const session =
    rawSession && storeActiveSession && storeActiveSession.sessionId === rawSession.sessionId
      ? {
          ...rawSession,
          endsAt: storeActiveSession.endsAt ?? rawSession.endsAt,
          scheduledEnd: storeActiveSession.scheduledEnd ?? rawSession.scheduledEnd,
          durationMinutes: storeActiveSession.durationMinutes ?? rawSession.durationMinutes,
          extensionMinutes: storeActiveSession.extensionMinutes ?? rawSession.extensionMinutes,
          estimatedTotal: storeActiveSession.estimatedTotal ?? rawSession.estimatedTotal,
          serverTime: storeActiveSession.serverTime ?? rawSession.serverTime,
          version: storeActiveSession.version ?? rawSession.version,
        }
      : rawSession;
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    lastFingerprintRef.current = null;
    setConfirmed(null);
    if (!sessionId) return;
    let mounted = true;
    let checking = false;
    let leaving = false;
    terminalTransitionGuard.reset(sessionId);
    const checkStatus = async () => {
      if (checking || leaving || !mounted) return;
      checking = true;
      try {
        const detail = await SessionsService.getDetail(sessionId);
        if (!mounted) return;
        if (!detail || detail.sessionId !== sessionId) {
          setConfirmed(null);
          setOffline(true);
          return;
        }
        setOffline(false);
        const fingerprint = [
          detail.status,
          detail.checkInTime ?? '',
          detail.endsAt ?? detail.scheduledEnd ?? '',
          detail.durationMinutes ?? '',
          detail.extensionMinutes ?? '',
          detail.version ?? '',
          detail.bookingRef ?? '',
          (detail as any).paymentStatus ?? '',
          (detail as any).updatedAt ?? '',
        ].join('|');
        const changed = lastFingerprintRef.current !== fingerprint;
        if (detail.serverTime) {
          useSessionStore.getState().applyAuthoritativeSessionClock({
            sessionId: detail.sessionId,
            serverTime: detail.serverTime,
            endsAt: detail.endsAt,
            scheduledEnd: detail.scheduledEnd,
            durationMinutes: detail.durationMinutes,
            extensionMinutes: detail.extensionMinutes,
            estimatedTotal: detail.estimatedTotal,
            version: detail.version,
          });
        }
        if (changed) {
          lastFingerprintRef.current = fingerprint;
          useSessionStore.getState().upsertSession(detail);
        }
        if (isLiveSession(detail.status)) {
          if (changed) setConfirmed(detail);
          void fetchExtensions(sessionId);
          return;
        }
        leaving = true;
        lastFingerprintRef.current = null;
        setConfirmed(null);
        if (terminalTransitionGuard.claim(sessionId, detail.status)) {
          navigation.replace(Routes.SESSION_COMPLETE, { sessionId });
        } else if (!['completed', 'ended_early', 'cancelled'].includes(detail.status)) {
          navigation.replace(sessionEntry(detail.status), { sessionId });
        }
      } catch {
        // Keep a previously verified session usable during a brief connection failure.
        if (mounted) setOffline(true);
      } finally {
        checking = false;
      }
    };
    void checkStatus();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void checkStatus();
    });
    const pollId = setInterval(() => {
      if (AppState.currentState === 'active') void checkStatus();
    }, 8000);
    return () => { mounted = false; clearInterval(pollId); sub.remove(); };
  }, [sessionId, navigation, terminalTransitionGuard]);

  // ── Running timer (authoritative server endsAt + offset) ──────────────────
  const [elapsed, setElapsed] = useState(0);
  const [serverRemainingSecs, setServerRemainingSecs] = useState<number | null>(null);

  useEffect(() => {
    const startMs = session?.checkInTime ? new Date(session.checkInTime).getTime() : NaN;
    const endRaw = session?.endsAt;
    const endMs = endRaw ? new Date(endRaw).getTime() : NaN;
    const calc = () => {
      const serverNow = Date.now() + serverOffsetMs;
      if (Number.isFinite(startMs)) {
        setElapsed(Math.max(0, Math.floor((serverNow - startMs) / 1000)));
      } else {
        setElapsed(0);
      }
      if (Number.isFinite(endMs)) {
        setServerRemainingSecs(Math.max(0, Math.floor((endMs - serverNow) / 1000)));
      } else {
        setServerRemainingSecs(null);
      }
    };

    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [session?.checkInTime, session?.endsAt, serverOffsetMs]);

  useEffect(() => {
    if (!activeExtension?.expiresAt) {
      setExtCountdownSecs(0);
      return;
    }
    const tick = () => {
      const expMs = new Date(activeExtension.expiresAt).getTime();
      const serverNow = Date.now() + serverOffsetMs;
      setExtCountdownSecs(
        Number.isFinite(expMs) ? Math.max(0, Math.floor((expMs - serverNow) / 1000)) : 0,
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeExtension?.expiresAt, serverOffsetMs]);

  const handleExtensionDecision = async (action: 'accept' | 'decline') => {
    if (!activeExtension?.id || !sessionId || extActionLockRef.current || extResponding) return;
    extActionLockRef.current = true;
    setExtResponding(action);
    try {
      await respondToExtension(sessionId, activeExtension.id, action);
      if (action === 'accept') {
        Alert.alert(
          'Extension Accepted',
          'Waiting for the customer to complete payment. Both timers update automatically once payment is verified.',
        );
      } else {
        Alert.alert('Extension Declined', 'Original session end time remains unchanged.');
      }
    } catch (e: any) {
      Alert.alert('Unable to respond', e?.message || 'Could not update extension request.');
      void fetchExtensions(sessionId);
    } finally {
      extActionLockRef.current = false;
      setExtResponding(null);
    }
  };

  const sessionExtForScreen =
    activeExtension &&
    (activeExtension.sessionId === sessionId || activeExtension.bookingId === session?.requestId)
      ? activeExtension
      : null;
  const isIncomingExtPending = Boolean(
    sessionExtForScreen && sessionExtForScreen.status === 'PENDING' && extCountdownSecs > 0,
  );

  const timerVisible = Boolean(session);

  // ── LIVE badge breathing animation ─────────────────────────────────────────
  const liveOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!timerVisible) return;
    const loop = Animated.loop(Animated.sequence([
    Animated.timing(liveOpacity, { toValue: 0.25, duration: 800, useNativeDriver: true }),
    Animated.timing(liveOpacity, { toValue: 1, duration: 800, useNativeDriver: true })]
    ));
    loop.start();
    return () => loop.stop();
  }, [liveOpacity, sessionId, timerVisible]);

  // ── SOS breathing pulse ────────────────────────────────────────────────────
  const sosPulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!timerVisible) return;
    const loop = Animated.loop(Animated.sequence([
    Animated.timing(sosPulse, { toValue: 1.025, duration: 1100, useNativeDriver: true }),
    Animated.timing(sosPulse, { toValue: 1, duration: 1100, useNativeDriver: true })]
    ));
    loop.start();
    return () => loop.stop();
  }, [sosPulse, sessionId, timerVisible]);

  // ── Timer glow pulse ───────────────────────────────────────────────────────
  const glowScale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!timerVisible) return;
    const loop = Animated.loop(Animated.sequence([
    Animated.timing(glowScale, { toValue: 1.06, duration: 2000, useNativeDriver: true }),
    Animated.timing(glowScale, { toValue: 1, duration: 2000, useNativeDriver: true })]
    ));
    loop.start();
    return () => loop.stop();
  }, [glowScale, sessionId, timerVisible]);

  // ── Time remaining & Overdue (never double-count extensionMinutes) ─────────
  const hasAuthoritativeEnd = Boolean(session?.endsAt && Number.isFinite(new Date(session.endsAt).getTime()));
  const startMsVal = session?.checkInTime ? new Date(session.checkInTime).getTime() : NaN;
  const endMsVal = session?.endsAt ? new Date(session.endsAt).getTime() : NaN;
  const totalSecs =
    hasAuthoritativeEnd && Number.isFinite(startMsVal) && endMsVal >= startMsVal
      ? Math.max(0, Math.round((endMsVal - startMsVal) / 1000))
      : Math.max(0, Number(session?.durationMinutes ?? 0)) * 60;
  const remaining = serverRemainingSecs !== null ? serverRemainingSecs : Math.max(0, totalSecs - elapsed);
  const remH = Math.floor(remaining / 3600);
  const remM = Math.floor(remaining % 3600 / 60);
  const remLabel = remH > 0 ? `${remH}h ${remM}m remaining` : `${remM}m remaining`;
  const isOverdue = totalSecs > 0 && remaining === 0 && elapsed >= totalSecs;
  const overdueSecs = Math.max(0, elapsed - totalSecs);

  const [isCompleting, setIsCompleting] = useState(false);

  const handleEndSession = () => navigation.navigate(Routes.EARLY_END_SESSION, { sessionId });

  const handleCompleteSession = async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    try {
      await endSession(sessionId);
      if (terminalTransitionGuard.claim(sessionId, 'completed')) {
        navigation.replace(Routes.SESSION_COMPLETE, { sessionId });
      }
    } catch (e: any) {
      const latest = await SessionsService.getDetail(sessionId).catch(() => null);
      if (latest && ['completed', 'ended_early', 'cancelled'].includes(latest.status)) {
        if (terminalTransitionGuard.claim(sessionId, latest.status)) {
          navigation.replace(Routes.SESSION_COMPLETE, { sessionId });
        }
        return;
      }
      Alert.alert(t('alerts.error', 'Error'), e?.message || 'Failed to complete session');
    } finally {
      setIsCompleting(false);
    }
  };

  const [copiedBookingRef, setCopiedBookingRef] = useState(false);
  if (!session) {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: _tc.textSecondary }}>
          {!sessionId ? 'No session selected.' : offline ? 'Unable to confirm the session. Retrying…' : 'Checking session status…'}
        </Text>
        <TouchableOpacity accessibilityRole="button" style={{ padding: 16 }}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.replace(Routes.UPCOMING_SESSIONS)}>
          <Text style={{ color: _tc.gold }}>Back to sessions</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const customer = session.customer;
  const category = session ? categoryLabel(session.category) : '—';
  const publicBookingId = formatPublicBookingId(session?.bookingRef);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Back to dashboard while keeping session active"
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                const parent = navigation.getParent?.();
                if (parent) parent.navigate('DashboardTab');
              }
            }}
            style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: _tc.subtleTint, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="arrow-back" size={20} color={_tc.textPrimary} />
          </TouchableOpacity>
          {/* LIVE badge with breathing dot */}
          <View style={styles.liveBadge}>
            <Animated.View style={[styles.liveDot, { opacity: liveOpacity }]} />
            <Text style={styles.liveBadgeText}> {t('sessions.live_session')} </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {/* Location quick-access */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.headerIconBtn}
            onPress={() => navigation.navigate(Routes.LIVE_LOCATION_SHARING, { sessionId })}
            accessibilityLabel={t("accessibility.live_location_sharing")}>
            <Icon name="my-location" size={18} color={_tc.safetyGreen} />
          </TouchableOpacity>
          {/* SOS pill */}
          <TouchableOpacity accessibilityRole="button"
            style={styles.headerSosBtn}
            onPress={() => navigation.navigate(Routes.SOS)}
            accessibilityLabel={t("accessibility.emergency_sos")}>
            <Icon name="emergency" size={13} color="#fff" />
            <Text style={styles.headerSosBtnText}> {t('sessions.sos')} </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* ── Hero Timer Card ── */}
        <View style={styles.timerCardOuter}>
          {/* Ambient glow behind the card */}
          <Animated.View style={[styles.timerGlow, { transform: [{ scale: glowScale }] }]} />

          <View style={styles.timerCard}>
            <Text style={styles.timerHeaderLabel}>
              {!isOverdue
                ? (totalSecs > 0 ? t('sessions.time_remaining', 'TIME REMAINING') : t('sessions.elapsed_time', 'ELAPSED TIME'))
                : t('sessions.overdue', 'OVERDUE')}
            </Text>

            {/* Countdown clock in sync with customer */}
            <Text style={[styles.timerText, isOverdue && { color: _tc.softWarning }]}>
              {fmtTimer(totalSecs > 0 ? (!isOverdue ? remaining : overdueSecs) : elapsed)}
            </Text>

            {/* Remaining & elapsed details */}
            {!isOverdue ? (
              <Text style={styles.timerSub}>{remLabel} · {fmtTimer(elapsed)} elapsed</Text>
            ) : (
              <Text style={styles.timerOverdue}>
                {t('sessions.session_time_reached')} (+{fmtTimer(overdueSecs)})
              </Text>
            )}

            {/* Progress bar */}
            <View style={styles.progressTrack}>
              <View style={[
                styles.progressFill,
                { width: (totalSecs > 0 ? `${Math.min(100, elapsed / totalSecs * 100).toFixed(1)}%` : '0%') as any },
                isOverdue && { backgroundColor: _tc.softWarning }
              ]} />
            </View>

            {/* Overdue Quick Action Banner */}
            {isOverdue && (
              <View style={styles.overdueBanner}>
                <View style={{ width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 8 }}>
                  <Icon name="alarm" size={16} color={_tc.softWarning} />
                  <Text style={styles.overdueBannerTitle}>
                    {t('sessions.overdue_notice', 'This session has passed its scheduled end time. Complete or extend it now.')}
                  </Text>
                </View>
                <View style={styles.overdueActionsRow}>
                  <TouchableOpacity
                    style={styles.overdueBtnPrimary}
                    onPress={() => navigation.navigate(Routes.EXTEND_SESSION_REQUEST, { sessionId })}
                    accessibilityRole="button"
                    accessibilityLabel="Request Extension"
                  >
                    <Icon name="timer" size={16} color={_tc.onGold} />
                    <Text style={styles.overdueBtnPrimaryText}>{t('sessions.extend', 'Extend')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.overdueBtnSecondary, isCompleting && { opacity: 0.6 }]}
                    onPress={handleCompleteSession}
                    disabled={isCompleting}
                    accessibilityRole="button"
                    accessibilityLabel="Complete Session"
                  >
                    {isCompleting ? (
                      <ActivityIndicator size="small" color={_tc.gold} />
                    ) : (
                      <Icon name="check-circle" size={16} color={_tc.gold} />
                    )}
                    <Text style={styles.overdueBtnSecondaryText}>
                      {isCompleting ? t('sessions.completing', 'Completing...') : t('sessions.complete', 'Complete')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* ── Extension Status Strip (Awaiting Customer Payment) ── */}
        {sessionExtForScreen && ['ACCEPTED', 'PAYMENT_PENDING'].includes(sessionExtForScreen.status) && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate(Routes.EXTEND_SESSION_CONFIRMATION, {
                sessionId,
                extensionId: sessionExtForScreen.id,
                extendedMinutes: sessionExtForScreen.extraMinutes,
                isReceiving: true,
              })
            }
            style={{
              backgroundColor: 'rgba(214,168,79,0.12)',
              borderColor: _tc.gold,
              borderWidth: 1,
              borderRadius: radius.xl,
              padding: spacing.md,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Icon name="hourglass-top" size={20} color={_tc.gold} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.gold }}>
                +{sessionExtForScreen.extraMinutes} min accepted — awaiting payment
              </Text>
              <Text style={{ fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textSecondary }}>
                Timer updates automatically once customer payment is verified ({Math.floor(extCountdownSecs / 60)}:{String(extCountdownSecs % 60).padStart(2, '0')} left)
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* ── Customer Info Row ── */}
        <View style={styles.sessionInfoRow}>
          <View style={styles.sessionAvatar}>
            <Text style={styles.sessionAvatarText}>{customer?.displayInitials ?? '?'}</Text>
          </View>
          <View style={styles.sessionInfoMid}>
            <Text style={styles.sessionCustomer}>{customer?.displayInitials ?? '—'}</Text>
            <Text style={styles.sessionCategory}>{category}</Text>
            {publicBookingId ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Copy Booking ID"
                onPress={async () => {
                  if (await copyBookingIdToClipboard(publicBookingId)) {
                    setCopiedBookingRef(true);
                    setTimeout(() => setCopiedBookingRef(false), 2000);
                  }
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}
              >
                <Text style={{ fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold }} selectable>
                  Booking ID: {publicBookingId}
                </Text>
                <Icon name={copiedBookingRef ? 'check' : 'content-copy'} size={13} color={_tc.gold} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.earningsBadge}>
            <Text style={styles.earningsVal}>{t("content.sessions.ActiveSessionScreen.text")}
              {session?.estimatedTotal?.toLocaleString('en-IN') ?? '—'}
            </Text>
            <Text style={styles.earningsLabel}> {t('sessions.est_earning')} </Text>
          </View>
        </View>

        {/* ── Glassmorphic Action Grid ── */}
        <View style={styles.actionGrid}>
          <ActionTile
            icon="chat"
            label={t('sessions.chat')}
            onPress={() => navigation.navigate(Routes.IN_SESSION_CHAT, { sessionId, customerName: session?.customer?.displayInitials ?? 'Customer' })} />
          
          <ActionTile
            icon="call"
            label={t('sessions.call')}
            onPress={() => navigation.navigate(Routes.IN_SESSION_CALL, { sessionId, customerName: session?.customer?.displayInitials ?? 'Customer' })} />
          
          <ActionTile
            icon="my-location"
            label={t('sessions.location')}
            onPress={() => navigation.navigate(Routes.LIVE_LOCATION_SHARING, { sessionId })}
            accent={_tc.safetyGreen} />
          
          <ActionTile
            icon="timer"
            label={t('sessions.extend')}
            onPress={() => navigation.navigate(Routes.EXTEND_SESSION_REQUEST, { sessionId })} />
          
          <ActionTile
            icon="shield"
            label={t('sessions.safety')}
            onPress={() => navigation.navigate(Routes.COMPANION_SAFETY_HUB)}
            accent={_tc.safetyGreen} />
          
          <ActionTile
            icon="edit-note"
            label={t('sessions.notes')}
            onPress={() => navigation.navigate(Routes.POST_SESSION_NOTES, { sessionId })} />
          
        </View>

        {/* Safety Check In Button */}
        <TouchableOpacity accessibilityRole="button"
          style={styles.checkInBtn}
          onPress={async () => {
            try {
              await SafetyService.checkinTimer();
            } catch (e) {
              console.warn('Check-in failed', e);
            }
          }}
          activeOpacity={0.8}
          accessibilityLabel="Safety Check-in">
          <Icon name="check-circle-outline" size={26} color={_tc.safetyGreen} style={{ marginRight: 14 }} />
          <View>
            <Text style={styles.checkInBtnTitle}>I'm OK</Text>
            <Text style={styles.checkInBtnSub}>Verify your safety status</Text>
          </View>
          <View style={{ flex: 1 }} />
          <Icon name="chevron-right" size={22} color={_tc.textMuted} />
        </TouchableOpacity>

        {/* ── SOS Breathing Button ── */}
        <Animated.View style={[styles.sosWrap, { transform: [{ scale: sosPulse }] }]}>
          <TouchableOpacity accessibilityRole="button"
            style={styles.sosBtn}
            onPress={() => navigation.navigate(Routes.SOS)}
            activeOpacity={0.8}
            accessibilityLabel={t("accessibility.emergency_sos")}>
            <Icon name="emergency" size={26} color={_tc.softWarning} style={{ marginRight: 14 }} />
            <View>
              <Text style={styles.sosBtnTitle}> {t('sessions.sos_emergency')} </Text>
              <Text style={styles.sosBtnSub}> {t('sessions.tap_to_contact_emergency_services')} </Text>
            </View>
            <View style={{ flex: 1 }} />
            <Icon name="chevron-right" size={22} color={_tc.textMuted} />
          </TouchableOpacity>
        </Animated.View>

      </ScrollView>

      {/* ── Incoming Customer Extension Request Modal ── */}
      <Modal visible={isIncomingExtPending} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: _tc.cardSurface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderTopWidth: 1, borderColor: _tc.gold, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="timer" size={26} color={_tc.gold} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontFamily.playfairBold, fontSize: 20, color: _tc.gold }}>
                  Extension Request
                </Text>
                <Text style={{ fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary }}>
                  {sessionExtForScreen?.customerInitials || 'Customer'} wants to extend by +{sessionExtForScreen?.extraMinutes} min
                </Text>
              </View>
              <Text style={{ fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.softWarning }}>
                {Math.floor(extCountdownSecs / 60)}:{String(extCountdownSecs % 60).padStart(2, '0')}
              </Text>
            </View>

            <View style={{ backgroundColor: _tc.rootBg, borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: _tc.border }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: _tc.textMuted, fontSize: 13 }}>New proposed end</Text>
                <Text style={{ color: _tc.gold, fontWeight: '700', fontSize: 13 }}>
                  {sessionExtForScreen?.proposedEndTime
                    ? new Date(sessionExtForScreen.proposedEndTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                    : '—'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: _tc.textMuted, fontSize: 13 }}>Your extra earning</Text>
                <Text style={{ color: '#10B981', fontWeight: '700', fontSize: 14 }}>
                  +₹{Number(sessionExtForScreen?.companionEarning || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            <Text style={{ fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, lineHeight: 17 }}>
              Timer will NOT change until the customer completes payment after you accept.
            </Text>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={Boolean(extResponding)}
                onPress={() => void handleExtensionDecision('decline')}
                style={{ flex: 1, height: 50, borderRadius: 12, borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', opacity: extResponding ? 0.6 : 1 }}
              >
                {extResponding === 'decline' ? (
                  <ActivityIndicator size="small" color={_tc.textPrimary} />
                ) : (
                  <Text style={{ color: _tc.textPrimary, fontFamily: fontFamily.interBold }}>Decline</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={Boolean(extResponding)}
                onPress={() => void handleExtensionDecision('accept')}
                style={{ flex: 1, height: 50, borderRadius: 12, backgroundColor: _tc.gold, alignItems: 'center', justifyContent: 'center', opacity: extResponding ? 0.6 : 1 }}
              >
                {extResponding === 'accept' ? (
                  <ActivityIndicator size="small" color={_tc.onGold} />
                ) : (
                  <Text style={{ color: _tc.onGold, fontFamily: fontFamily.interBold }}>Accept</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Sticky Footer — End / Complete Session ── */}
      <View style={styles.footer}>
        {isOverdue ? (
          <TouchableOpacity accessibilityRole="button"
            style={[styles.btnEnd, { backgroundColor: _tc.gold, borderColor: _tc.gold }, isCompleting && { opacity: 0.6 }]}
            onPress={handleCompleteSession}
            disabled={isCompleting}
            activeOpacity={0.85}
            accessibilityLabel={t("accessibility.complete_session", "Complete Session")}>
            {isCompleting ? (
              <ActivityIndicator size="small" color={_tc.onGold} style={{ marginRight: 8 }} />
            ) : (
              <Icon name="check-circle" size={20} color={_tc.onGold} style={{ marginRight: 8 }} />
            )}
            <Text style={[styles.btnEndText, { color: _tc.onGold, fontFamily: fontFamily.interBold }]}>
              {isCompleting ? t('sessions.completing', 'Completing...') : t('sessions.complete_session', 'Complete Session')}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity accessibilityRole="button"
            style={styles.btnEnd}
            onPress={handleEndSession}
            activeOpacity={0.85}
            accessibilityLabel={t("accessibility.end_session_early")}>
            <Icon name="stop-circle" size={20} color={_tc.softWarning} style={{ marginRight: 8 }} />
            <Text style={styles.btnEndText}> {t('sessions.end_session_early')} </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>);

}

export default ActiveSessionScreen;

// ─── Constants ────────────────────────────────────────────────────────────────

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },

          // ── ScrollView ──────────────────────────────────────────────────────────────
          scrollView: { flex: 1 },
          scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: 140, gap: 12 },

          // ── Header ──────────────────────────────────────────────────────────────────
          header: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: spacing.lg, paddingVertical: 14,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline
          },
          liveBadge: {
            flexDirection: 'row', alignItems: 'center', gap: 7,
            backgroundColor: 'rgba(192,57,43,0.18)',
            borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(192,57,43,0.40)',
            paddingHorizontal: 14, paddingVertical: 6
          },
          liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E74C3C' },
          liveBadgeText: {
            fontFamily: fontFamily.interBold, fontSize: 11,
            color: '#FF6B6B', letterSpacing: 1.5
          },
          headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
          headerIconBtn: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: 'rgba(109,214,165,0.10)',
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)',
            alignItems: 'center', justifyContent: 'center'
          },
          headerSosBtn: {
            flexDirection: 'row', alignItems: 'center', gap: 5,
            paddingHorizontal: 12, paddingVertical: 6,
            borderRadius: radius.full,
            backgroundColor: '#C0392B',
            borderWidth: 1, borderColor: 'rgba(255,100,100,0.50)',
            shadowColor: '#C0392B', shadowOpacity: 0.6, shadowRadius: 8, elevation: 6
          },
          headerSosBtnText: { fontFamily: fontFamily.interBold, fontSize: 12, color: '#fff', letterSpacing: 1 },



          // ── Hero Timer ──────────────────────────────────────────────────────────────
          timerCardOuter: { alignItems: 'center', position: 'relative', overflow: 'hidden', borderRadius: radius.xxl },
          timerGlow: {
            position: 'absolute',
            width: SCREEN_W * 0.7, height: SCREEN_W * 0.7,
            borderRadius: SCREEN_W * 0.35,
            backgroundColor: 'rgba(109,214,165,0.05)',
            top: -SCREEN_W * 0.15,
            alignSelf: 'center'
          },
          timerCard: {
            width: '100%',
            backgroundColor: _tc.subtleTint,
            borderRadius: radius.xxl,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.18)',
            paddingVertical: 24, paddingHorizontal: spacing.lg,
            alignItems: 'center',
          },
          timerHeaderLabel: {
            fontFamily: fontFamily.interBold,
            fontSize: 11,
            letterSpacing: 2,
            color: _tc.textMuted,
            marginBottom: 4,
          },
          timerText: {
            fontFamily: 'Courier New',
            fontSize: 56, fontWeight: '700',
            color: _tc.safetyGreen,
            letterSpacing: 6,
            textShadowColor: 'rgba(109,214,165,0.35)',
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 18
          },
          timerSub: {
            fontFamily: fontFamily.interMedium, fontSize: 13,
            color: _tc.textSecondary, marginTop: 6
          },
          timerOverdue: {
            fontFamily: fontFamily.interBold, fontSize: 13,
            color: _tc.softWarning, marginTop: 6
          },
          progressTrack: {
            width: '80%', height: 3, borderRadius: 2,
            backgroundColor: _tc.subtleTint,
            marginTop: 16, overflow: 'hidden'
          },
          progressFill: {
            height: '100%', borderRadius: 2,
            backgroundColor: '#6DD6A5'
          },

          // ── Session info row ────────────────────────────────────────────────────────
          sessionInfoRow: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.subtleTint,
            borderRadius: radius.xl, padding: spacing.md,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.15)'
          },
          sessionAvatar: {
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1.5, borderColor: 'rgba(214,168,79,0.30)',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          sessionAvatarText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          sessionInfoMid: { flex: 1, marginLeft: spacing.md },
          sessionCustomer: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
          sessionCategory: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, marginTop: 2 },
          earningsBadge: { alignItems: 'flex-end' },
          earningsVal: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.gold },
          earningsLabel: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textMuted, marginTop: 2 },

          // ── Action grid — glassmorphism ─────────────────────────────────────────────
          actionGrid: {
            flexDirection: 'row', flexWrap: 'wrap', gap: 9
          },
          actionTile: {
            width: '31%',
            backgroundColor: _tc.subtleTint,
            borderRadius: radius.xl,
            paddingVertical: 14,
            alignItems: 'center',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.18)',
            // frosted shadow
            shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 }, elevation: 4
          },
          actionIconWrap: {
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: _tc.subtleTint,
            borderWidth: 1,
            alignItems: 'center', justifyContent: 'center', marginBottom: 6
          },
          actionLabel: {
            fontFamily: fontFamily.interSemiBold, fontSize: 12,
            color: _tc.textPrimary, letterSpacing: 0.3
          },

          // Safety Check-In Button
          checkInBtn: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1.5, borderColor: 'rgba(109,214,165,0.45)',
            marginTop: spacing.md, marginBottom: spacing.md,
          },
          checkInBtnTitle: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.safetyGreen },
          checkInBtnSub: {
            fontFamily: fontFamily.interRegular, fontSize: 12,
            color: _tc.textMuted, marginTop: 3
          },

          // ── SOS Button ──────────────────────────────────────────────────────────────
          sosWrap: { width: '100%' },
          sosBtn: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1.5, borderColor: 'rgba(217,108,108,0.55)',
            shadowColor: _tc.softWarning, shadowOpacity: 0.40,
            shadowRadius: 18, shadowOffset: { width: 0, height: 4 }, elevation: 10
          },
          sosBtnTitle: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.softWarning },
          sosBtnSub: {
            fontFamily: fontFamily.interRegular, fontSize: 12,
            color: _tc.textMuted, marginTop: 3
          },

          // ── Footer ──────────────────────────────────────────────────────────────────
          footer: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          btnEnd: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1.5, borderColor: 'rgba(217,108,108,0.45)',
            shadowColor: _tc.softWarning, shadowOpacity: 0.25,
            shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4
          },
          btnEndText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.softWarning },

          // ── Overdue Banner & Actions ────────────────────────────────────────────────
          overdueBanner: {
            width: '100%',
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.35)',
            padding: spacing.md,
            marginTop: spacing.md,
            alignItems: 'center'
          },
          overdueBannerTitle: {
            flex: 1,
            flexShrink: 1,
            fontFamily: fontFamily.interSemiBold, fontSize: 13,
            color: _tc.softWarning, textAlign: 'left',
            lineHeight: 18,
          },
          overdueActionsRow: {
            flexDirection: 'row', gap: 10, width: '100%', marginTop: 10
          },
          overdueBtnPrimary: {
            flex: 1, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.gold, borderRadius: radius.md, gap: 5
          },
          overdueBtnPrimaryText: {
            fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.onGold
          },
          overdueBtnSecondary: {
            flex: 1, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.subtleTint, borderRadius: radius.md,
            borderWidth: 1, borderColor: _tc.gold, gap: 5
          },
          overdueBtnSecondaryText: {
            fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.gold
          }
        });
