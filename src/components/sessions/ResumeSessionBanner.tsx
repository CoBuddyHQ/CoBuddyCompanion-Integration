import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { sessionEntry } from '../../utils/sessionEntry';
import { isTerminalSessionStatus, selectPrioritizedActiveSession, useSessionStore } from '../../store/slices/sessionStore';
import { formatPublicBookingId } from '../../utils/bookingRef';

const LIVE_SESSION_STATUSES = new Set(['checked_in', 'active', 'extending']);

function fmtClock(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ResumeSessionBanner: React.FC = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const navigation = useNavigation<any>();
  const activeSession = useSessionStore((s) => s.activeSession);
  const upcomingSessions = useSessionStore((s) => s.upcomingSessions);
  const fetchActiveSession = useSessionStore((s) => s.fetchActiveSession);
  const [tickNow, setTickNow] = useState(() => Date.now());

  const candidate =
    selectPrioritizedActiveSession(upcomingSessions) ||
    (activeSession &&
    !isTerminalSessionStatus(activeSession.status) &&
    LIVE_SESSION_STATUSES.has(String(activeSession.status).toLowerCase())
      ? activeSession
      : null);

  useFocusEffect(
    React.useCallback(() => {
      void fetchActiveSession();
    }, [fetchActiveSession]),
  );

  useEffect(() => {
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setTickNow(Date.now());
        void fetchActiveSession();
      }
    });
    return () => appSub.remove();
  }, [fetchActiveSession]);

  useEffect(() => {
    if (!candidate) return;
    const t = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [candidate]);

  if (!candidate) return null;

  const awaitingCode = candidate.status === 'checked_in';
  const nextScreen = sessionEntry(candidate.status);
  const startedAtStr = candidate.checkInTime || candidate.scheduledStart || candidate.createdAt;
  const parsedStart = startedAtStr ? new Date(startedAtStr).getTime() : NaN;
  const elapsedSecs = Number.isFinite(parsedStart) ? Math.max(0, Math.floor((tickNow - parsedStart) / 1000)) : null;
  const totalSecs = ((candidate.durationMinutes ?? 0) + (candidate.extensionMinutes ?? 0)) * 60;
  const remainingSecs = elapsedSecs !== null && totalSecs > 0 ? Math.max(0, totalSecs - elapsedSecs) : null;
  const publicRef = formatPublicBookingId(candidate.bookingRef);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={awaitingCode ? 'Continue session verification' : 'Resume active session'}
      activeOpacity={0.9}
      style={styles.banner}
      onPress={() => {
        const parent = navigation.getParent?.();
        if (parent) {
          parent.navigate('SessionsTab', {
            screen: nextScreen,
            params: { sessionId: candidate.sessionId },
          });
        } else {
          navigation.navigate(nextScreen, { sessionId: candidate.sessionId });
        }
      }}
    >
      <View style={styles.leftRow}>
        <View style={styles.dotWrap}>
          <View style={styles.dot} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {awaitingCode ? 'Verify Arrival' : 'Resume Session'} · {candidate.customer?.displayInitials || 'Customer'}
          </Text>
          <Text style={styles.sub}>
            {awaitingCode ? 'Waiting for the customer’s session code' : elapsedSecs !== null
              ? remainingSecs !== null && remainingSecs > 0
                ? `${fmtClock(remainingSecs)} remaining · ${fmtClock(elapsedSecs)} elapsed`
                : `${fmtClock(elapsedSecs)} elapsed · Overdue/Wrap-up`
              : 'Tap to reopen live session'}
            {publicRef ? ` · ${publicRef}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.cta}>
        <Text style={styles.ctaText}>{awaitingCode ? 'Enter Code' : 'Resume Session'}</Text>
        <Icon name="arrow-forward" size={14} color={_tc.rootBg} />
      </View>
    </TouchableOpacity>
  );
};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          banner: {
            marginBottom: spacing.md,
            padding: spacing.md,
            borderRadius: radius.xl,
            backgroundColor: 'rgba(109,214,165,0.12)',
            borderWidth: 1,
            borderColor: 'rgba(109,214,165,0.45)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          },
          leftRow: {
            flexDirection: 'row',
            alignItems: 'center',
            flex: 1,
            gap: 10,
          },
          dotWrap: {
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: 'rgba(109,214,165,0.2)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          dot: {
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: _tc.safetyGreen,
          },
          title: {
            fontFamily: fontFamily.interBold,
            fontSize: 13,
            color: '#FFFFFF',
          },
          sub: {
            fontFamily: fontFamily.interRegular,
            fontSize: 11,
            color: _tc.textSecondary,
            marginTop: 2,
          },
          cta: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: _tc.gold,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: radius.md,
          },
          ctaText: {
            fontFamily: fontFamily.interBold,
            fontSize: 12,
            color: _tc.rootBg,
          },
        });
