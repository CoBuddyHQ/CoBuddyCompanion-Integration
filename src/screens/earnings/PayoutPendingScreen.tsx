/**
 * PayoutPendingScreen (CPN-108)
 */
import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { usePayout } from '../../hooks/useEarningsRecord';
import { useTranslation } from "react-i18next";

// Routes not needed — popToTop() is used to return to EarningsDashboard

export function PayoutPendingScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { payout, loading } = usePayout(route.params?.payoutId);
  const amountStr = payout ? '₹' + payout.amount.toLocaleString('en-IN') : '';
  const pulse = useRef(new Animated.Value(1)).current;
  const opac = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opac, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
      Animated.timing(pulse, { toValue: 1.08, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true })]
      )
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, opac]);

  if (!payout || !['requested', 'processing'].includes(payout.status)) {
    return (
      <SafeAreaView style={[s.root, s.body]}>
        <Text style={s.subtitle}>{loading ? 'Checking payout…' : payout ? 'Payout status: ' + payout.status : 'Payout details unavailable.'}</Text>
        <TouchableOpacity accessibilityRole="button" style={{ padding: 16 }} onPress={() => navigation.popToTop()}>
          <Text style={{ color: _tc.gold }}>Return to dashboard</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <Animated.View style={[s.body, { opacity: opac }]}>
        <Animated.View style={[s.iconWrap, { transform: [{ scale: pulse }] }]}>
          <Icon name="access-time" size={64} color={_tc.softWarning} />
        </Animated.View>
        <Text style={s.title}> {t('earnings.payout_processing')} </Text>
        <Text style={s.subtitle}>{amountStr} · {payout.status}. Check your payout history for updates.</Text>
      </Animated.View>
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={s.btn}
        onPress={() => navigation.popToTop()} activeOpacity={0.85}>
          <Icon name="account-balance-wallet" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.btnText}> {t('earnings.return_to_dashboard')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default PayoutPendingScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
          iconWrap: { width: 140, height: 140, borderRadius: 70,
            backgroundColor: 'rgba(255,171,64,0.10)', borderWidth: 2, borderColor: 'rgba(255,171,64,0.25)',
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.gold,
            textAlign: 'center', marginBottom: spacing.md },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 23, marginBottom: spacing.xl },
          stepsCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline, gap: spacing.md, alignSelf: 'stretch' },
          stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          stepDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: _tc.elevatedSurface, flexShrink: 0 },
          stepDotDone: { backgroundColor: _tc.safetyGreen },
          stepDotActive: { backgroundColor: _tc.softWarning },
          stepText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          stepTextActive: { color: _tc.textSecondary },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });