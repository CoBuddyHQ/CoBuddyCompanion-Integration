/**
 * InSessionCallScreen (CPN-109) — Redesigned Voice + Video Calling UI
 * Clean dark/light theme support, centered avatar rings, clear audio/connection status,
 * distinct control styling, video PiP, and audio-to-video upgrade consent.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  StatusBar, Animated, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from 'react-i18next';
import { companionCallManager, type ActiveCallState } from '../../services/api/services/callManager';

function getRTCView(): any | null {
  try {
    return require('react-native-webrtc')?.RTCView || null;
  } catch {
    return null;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

export function InSessionCallScreen(): React.JSX.Element {
  const { colors: _tc, isDark: _isDark } = useThemeColors();
  const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const sessionId: string = route.params?.sessionId ?? '';
  const customerName: string = route.params?.customerName ?? 'Customer';
  const isIncoming: boolean = Boolean(route.params?.isIncoming);
  const initialCallType: 'audio' | 'video' = route.params?.callType === 'video' ? 'video' : 'audio';
  const initials = customerName
    .split(/\s+/)
    .filter(Boolean)
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'C';

  const [callState, setCallState] = useState<ActiveCallState>(() => companionCallManager.getState());
  const [elapsed, setElapsed] = useState(0);

  const ring1 = useRef(new Animated.Value(0.35)).current;
  const ring2 = useRef(new Animated.Value(0.55)).current;
  const closedByRemoteRef = useRef(false);
  const endingRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sawActiveInMountRef = useRef(isIncoming && companionCallManager.getState().status !== 'ended');
  const RTCViewComp = getRTCView();

  useEffect(() => {
    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(ring1, { toValue: 0.08, duration: 1100, useNativeDriver: true }),
        Animated.timing(ring1, { toValue: 0.35, duration: 1100, useNativeDriver: true }),
      ]),
    );
    const loop2 = Animated.loop(
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(ring2, { toValue: 0.14, duration: 1100, useNativeDriver: true }),
        Animated.timing(ring2, { toValue: 0.55, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop1.start();
    loop2.start();

    const unsub = companionCallManager.subscribe((next) => {
      setCallState(next);
      if (next.status !== 'ended' && next.status !== 'idle') {
        sawActiveInMountRef.current = true;
      }
      if (next.status === 'ended' && sawActiveInMountRef.current && !closedByRemoteRef.current) {
        closedByRemoteRef.current = true;
        closeTimerRef.current = setTimeout(() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate('MainApp');
        }, 650);
      }
    });

    const current = companionCallManager.getState();
    const alreadyInThisCall = Boolean(
      current.callId && ['ringing_out', 'connecting', 'connected'].includes(current.status),
    );
    if (sessionId && !isIncoming && !alreadyInThisCall) {
      companionCallManager.startOutgoingCall(sessionId, customerName, initialCallType).catch(() => {});
    }
    return () => {
      loop1.stop();
      loop2.stop();
      unsub();
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (callState.status !== 'connected' || !callState.startedAtMs) return;
    const updateTick = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - (callState.startedAtMs || Date.now())) / 1000)));
    };
    updateTick();
    const id = setInterval(updateTick, 1000);
    return () => clearInterval(id);
  }, [callState.status, callState.startedAtMs]);

  const handleEndCall = () => {
    if (endingRef.current) return;
    endingRef.current = true;
    closedByRemoteRef.current = true;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    void companionCallManager.endCall('Call ended');
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainApp');
  };

  const isVideoActive = Boolean(
    RTCViewComp && callState.remoteStreamURL && callState.isRemoteCameraEnabled,
  );
  const showLocalPip = Boolean(
    RTCViewComp && callState.localStreamURL && callState.isCameraEnabled,
  );

  const muted = callState.isMuted;
  const speaker = callState.isSpeaker;
  const isReconnecting = callState.status === 'connected' && callState.iceState === 'disconnected';
  const dotColor =
    callState.status === 'ended'
      ? _tc.softWarning
      : isReconnecting || callState.status === 'connecting' || callState.status === 'ringing_out'
        ? _tc.gold
        : _tc.safetyGreen;

  const primaryStatus =
    callState.status === 'connected'
      ? isReconnecting
        ? 'Reconnecting...'
        : fmt(elapsed)
      : callState.status === 'ringing_out'
        ? callState.isPeerRinging
          ? 'Ringing...'
          : 'Calling customer...'
        : callState.status === 'ringing_in'
          ? 'Incoming call...'
          : callState.status === 'connecting'
            ? 'Connecting...'
            : callState.status === 'ended'
              ? callState.endReason || 'Call ended'
              : 'Connecting...';

  return (
    <SafeAreaView style={[s.root, isVideoActive && { backgroundColor: '#000' }]} edges={['top', 'bottom']}>
      <StatusBar
        barStyle={isVideoActive || _isDark ? 'light-content' : 'dark-content'}
        backgroundColor={isVideoActive ? '#000' : _tc.rootBg}
      />

      {isVideoActive ? (
        <RTCViewComp
          streamURL={callState.remoteStreamURL}
          objectFit="cover"
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {showLocalPip ? (
        <View style={s.localPipWrap}>
          <RTCViewComp
            streamURL={callState.localStreamURL}
            objectFit="cover"
            mirror={callState.isFrontCamera}
            zOrder={1}
            style={s.localPipVideo}
          />
          <TouchableOpacity
            style={s.flipBtn}
            onPress={() => companionCallManager.switchCamera()}
            accessibilityLabel="Switch camera"
          >
            <Icon name="flip-camera-android" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Top badge */}
      <View style={s.topRow}>
        <View style={[s.securedPill, isVideoActive && { backgroundColor: 'rgba(0,0,0,0.48)', borderColor: 'rgba(214,168,79,0.55)' }]}>
          <Icon name="lock" size={12} color={_tc.gold} />
          <Text style={[s.securedText, isVideoActive && { color: '#FFFFFF' }]}>
            {callState.callType === 'video' ? 'Secured Video Call' : t('sessions.cobuddy_secured_call', 'Secured Voice Call')}
          </Text>
        </View>
      </View>

      {/* Center block */}
      <View style={[s.center, isVideoActive && s.centerVideo]}>
        {!isVideoActive ? (
          <View style={s.avatarStage}>
            <Animated.View style={[s.ringOuter, { opacity: ring1 }]} />
            <Animated.View style={[s.ringMid, { opacity: ring2 }]} />
            <View style={s.avatarRing}>
              <Text style={s.avatarText}>{initials}</Text>
            </View>
          </View>
        ) : null}

        <Text style={[s.customerName, isVideoActive && { color: '#FFFFFF' }]} numberOfLines={1}>
          {customerName}
        </Text>

        <View style={s.timerRow}>
          <View style={[s.statusDot, { backgroundColor: dotColor }]} />
          <Text style={[s.timerText, { color: isVideoActive ? '#FFFFFF' : dotColor }]}>
            {primaryStatus}
          </Text>
        </View>
      </View>

      {/* Bottom control dock */}
      <View style={[s.bottomDock, isVideoActive && { backgroundColor: 'rgba(7,17,31,0.58)', borderRadius: 24, marginHorizontal: 16, paddingBottom: 20 }]}>
        <View style={s.controls}>
          <View style={s.ctrlCol}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.ctrlBtn, muted && s.ctrlBtnSelected]}
              onPress={() => companionCallManager.toggleMute()}
              accessibilityLabel={t('accessibility.toggle_mute', 'Toggle mute')}
            >
              <Icon
                name={muted ? 'mic-off' : 'mic'}
                size={24}
                color={muted ? _tc.rootBg : _tc.textPrimary}
              />
            </TouchableOpacity>
            <Text style={[s.ctrlLabel, isVideoActive && { color: 'rgba(255,255,255,0.85)' }]}>
              {muted ? t('content.sessions.InSessionCallScreen.unmute', 'Unmute') : t('content.sessions.InSessionCallScreen.mute', 'Mute')}
            </Text>
          </View>

          <View style={s.ctrlCol}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.ctrlBtn, callState.isCameraEnabled && s.ctrlBtnGold]}
              onPress={() => void companionCallManager.toggleCamera()}
              accessibilityLabel="Toggle video camera"
            >
              <Icon
                name={callState.isCameraEnabled ? 'videocam' : 'videocam-off'}
                size={24}
                color={callState.isCameraEnabled ? _tc.onGold : _tc.textPrimary}
              />
            </TouchableOpacity>
            <Text style={[s.ctrlLabel, isVideoActive && { color: 'rgba(255,255,255,0.85)' }]}>
              {callState.isCameraEnabled ? 'Video On' : 'Video'}
            </Text>
          </View>

          <View style={s.ctrlCol}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.ctrlBtn, speaker && s.ctrlBtnGold]}
              onPress={() => companionCallManager.toggleSpeaker()}
              accessibilityLabel={t('accessibility.toggle_speaker', 'Toggle speaker')}
            >
              <Icon
                name={speaker ? 'volume-up' : 'hearing'}
                size={24}
                color={speaker ? _tc.onGold : _tc.textPrimary}
              />
            </TouchableOpacity>
            <Text style={[s.ctrlLabel, isVideoActive && { color: 'rgba(255,255,255,0.85)' }]}>
              {speaker ? t('content.sessions.InSessionCallScreen.speaker', 'Speaker') : t('content.sessions.InSessionCallScreen.earpiece', 'Earpiece')}
            </Text>
          </View>
        </View>

        <View style={s.bottomActions}>
          <TouchableOpacity
            accessibilityRole="button"
            style={s.chatLink}
            onPress={() => navigation.navigate(Routes.IN_SESSION_CHAT, { sessionId, customerName })}
            accessibilityLabel={t('accessibility.switch_to_chat', 'Switch to chat')}
          >
            <Icon name="chat" size={18} color={_tc.gold} />
            <Text style={s.chatLinkText}>{t('sessions.chat_instead', 'Message')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={s.endBtn}
            onPress={handleEndCall}
            activeOpacity={0.85}
            accessibilityLabel={t('accessibility.end_call', 'End call')}
          >
            <Icon name="call-end" size={30} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={s.chatLinkPlaceholder} />
        </View>
      </View>

      <Modal visible={callState.pendingVideoUpgradeFromPeer} transparent animationType="fade">
        <View style={s.upgradeOverlay}>
          <View style={s.upgradeCard}>
            <Icon name="videocam" size={32} color={_tc.gold} />
            <Text style={s.upgradeTitle}>Switch to Video Call?</Text>
            <Text style={s.upgradeSub}>{customerName} invited you to turn on video.</Text>
            <View style={s.upgradeActions}>
              <TouchableOpacity
                style={[s.upgradeBtn, { backgroundColor: _tc.inputBg, borderWidth: 1, borderColor: _tc.borderSurface }]}
                onPress={() => void companionCallManager.respondVideoUpgrade(false)}
              >
                <Text style={{ color: _tc.textPrimary, fontFamily: fontFamily.interSemiBold }}>Keep Audio</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.upgradeBtn, { backgroundColor: _tc.gold }]}
                onPress={() => void companionCallManager.respondVideoUpgrade(true)}
              >
                <Text style={{ color: _tc.onGold, fontFamily: fontFamily.interBold }}>Turn On Video</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default InSessionCallScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg, justifyContent: 'space-between' },
    topRow: { paddingTop: spacing.md, paddingBottom: spacing.sm, alignItems: 'center', zIndex: 2 },
    securedPill: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: _tc.goldSubtle, borderRadius: radius.full,
      borderWidth: 1, borderColor: _tc.glassBorderNormal,
      paddingHorizontal: 14, paddingVertical: 6,
    },
    securedText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.gold },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, zIndex: 2 },
    centerVideo: { justifyContent: 'flex-start', paddingTop: spacing.md },
    avatarStage: {
      width: 220, height: 220, alignItems: 'center', justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    ringOuter: {
      position: 'absolute', width: 220, height: 220, borderRadius: 110,
      borderWidth: 1.5, borderColor: _tc.gold,
      backgroundColor: _tc.goldSubtle,
    },
    ringMid: {
      position: 'absolute', width: 164, height: 164, borderRadius: 82,
      borderWidth: 1.5, borderColor: _tc.gold,
      backgroundColor: _tc.goldSubtle,
    },
    avatarRing: {
      width: 112, height: 112, borderRadius: 56,
      borderWidth: 3, borderColor: _tc.gold,
      backgroundColor: _tc.cardSurface,
      alignItems: 'center', justifyContent: 'center',
      zIndex: 2,
    },
    avatarText: { fontFamily: fontFamily.interBold, fontSize: 38, color: _tc.gold },
    customerName: {
      fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.textPrimary,
      marginBottom: spacing.sm, textAlign: 'center',
    },
    timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    timerText: { fontFamily: fontFamily.interSemiBold, fontSize: 17, fontVariant: ['tabular-nums'] },
    localPipWrap: {
      position: 'absolute', top: 68, right: 16, width: 110, height: 152,
      borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: _tc.gold,
      zIndex: 10, backgroundColor: '#111',
    },
    localPipVideo: { width: '100%', height: '100%' },
    flipBtn: {
      position: 'absolute', bottom: 6, right: 6, width: 32, height: 32, borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.58)', alignItems: 'center', justifyContent: 'center',
    },
    bottomDock: { width: '100%', paddingTop: spacing.md, paddingBottom: spacing.xl, zIndex: 2 },
    controls: {
      flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-start',
      width: '100%', paddingHorizontal: spacing.lg, marginBottom: spacing.xl,
    },
    ctrlCol: { alignItems: 'center', gap: 8, minWidth: 72 },
    ctrlBtn: {
      width: 60, height: 60, borderRadius: 30,
      backgroundColor: _tc.cardSurface, borderWidth: 1, borderColor: _tc.borderSurface,
      alignItems: 'center', justifyContent: 'center',
    },
    ctrlBtnSelected: { backgroundColor: _tc.textPrimary, borderColor: _tc.textPrimary },
    ctrlBtnGold: { backgroundColor: _tc.gold, borderColor: _tc.gold },
    ctrlLabel: { fontFamily: fontFamily.interMedium, fontSize: 12, color: _tc.textSecondary },
    bottomActions: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: spacing.xl,
    },
    chatLink: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      minHeight: 44, minWidth: 96, paddingHorizontal: 10,
    },
    chatLinkPlaceholder: { width: 96 },
    chatLinkText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold },
    endBtn: {
      width: 72, height: 72, borderRadius: 36,
      backgroundColor: '#C0392B', alignItems: 'center', justifyContent: 'center',
      shadowColor: '#C0392B', shadowOpacity: 0.45,
      shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8,
    },
    upgradeOverlay: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24,
    },
    upgradeCard: {
      width: '100%', maxWidth: 340, backgroundColor: _tc.cardSurface, borderRadius: 20,
      padding: 24, alignItems: 'center', borderWidth: 1, borderColor: _tc.borderSurface,
    },
    upgradeTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary, marginTop: 12 },
    upgradeSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 20 },
    upgradeActions: { flexDirection: 'row', gap: 12, width: '100%' },
    upgradeBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  });
