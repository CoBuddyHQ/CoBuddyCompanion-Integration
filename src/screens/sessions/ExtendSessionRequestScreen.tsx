/**
 * ExtendSessionRequestScreen (CPN-111)
 * Redirects immediately to incoming request review when a Customer extension request
 * is active. Otherwise honestly explains that extensions must be initiated by the
 * Customer and verified by payment before either timer changes.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useSessionStore } from '../../store/slices/sessionStore';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';

export function ExtendSessionRequestScreen(): React.JSX.Element {
  const { colors: _tc, isDark: _isDark } = useThemeColors();
  const s = useThemedStyles(_create_s);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const fetchExtensions = useSessionStore((st) => st.fetchExtensions);
  const activeSession = useSessionStore((st) => st.activeSession);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!sessionId) {
        if (mounted) setChecking(false);
        return;
      }
      const ext = await fetchExtensions(sessionId);
      if (!mounted) return;
      if (ext && ['PENDING', 'ACCEPTED', 'PAYMENT_PENDING'].includes(ext.status)) {
        navigation.replace(Routes.EXTEND_SESSION_CONFIRMATION, {
          sessionId,
          extensionId: ext.id,
          extendedMinutes: ext.extraMinutes,
          isReceiving: true,
        });
        return;
      }
      setChecking(false);
    })();
    return () => {
      mounted = false;
    };
  }, [sessionId, fetchExtensions, navigation]);

  const endIso = activeSession?.endsAt || activeSession?.scheduledEnd;
  const endText = endIso
    ? new Date(endIso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : '—';

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title="Session Extensions"
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <View style={s.content}>
        {checking ? (
          <ActivityIndicator color={_tc.gold} />
        ) : (
          <>
            <View style={s.endTimeCard}>
              <Icon name="schedule" size={22} color={_tc.gold} />
              <View style={{ flex: 1 }}>
                <Text style={s.endTimeLabel}>Confirmed end time</Text>
                <Text style={s.endTimeValue}>{endText}</Text>
              </View>
            </View>

            <View style={s.infoCard}>
              <Icon name="verified-user" size={22} color={_tc.gold} />
              <Text style={s.infoTitle}>Customer-Initiated Approval Flow</Text>
              <Text style={s.infoText}>
                To keep both timers and payments accurate, customers send extension requests from their
                Active Session screen. You will get a live prompt to Accept or Decline. Both timers update
                together only after payment is verified.
              </Text>
            </View>
          </>
        )}
      </View>

      <View style={s.bar}>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.btn}
          onPress={() => navigation.navigate(Routes.ACTIVE_SESSION, { sessionId })}
          activeOpacity={0.85}
        >
          <Icon name="arrow-back" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.btnText}>Back to Active Session</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default ExtendSessionRequestScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg },
    content: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
    endTimeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: 'rgba(214,168,79,0.08)',
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: 'rgba(214,168,79,0.22)',
      padding: spacing.lg,
    },
    endTimeLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
    endTimeValue: { fontFamily: fontFamily.playfairBold, fontSize: 22, color: _tc.gold, marginTop: 2 },
    infoCard: {
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: _tc.border,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    infoTitle: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
    infoText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, lineHeight: 21 },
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
    btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
  });
