/**
 * PayoutSuccessScreen (CPN-107)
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

export function PayoutSuccessScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { payout, loading } = usePayout(route.params?.payoutId);
  const payoutId = payout?.payoutId;
  const amountStr = payout ? '₹' + payout.amount.toLocaleString('en-IN') : '';

  const scale = useRef(new Animated.Value(0.4)).current;
  const opac = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
    Animated.spring(scale, { toValue: 1, tension: 55, friction: 7, useNativeDriver: true }),
    Animated.timing(opac, { toValue: 1, duration: 500, useNativeDriver: true })]
    ).start();
  }, [scale, opac]);

  if (payout?.status !== 'completed') {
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
        <Animated.View style={[s.iconWrap, { transform: [{ scale }] }]}>
          <Icon name="check-circle" size={72} color={_tc.safetyGreen} />
        </Animated.View>

        <Text style={s.title}> {t('earnings.payout_successful')} </Text>
        <Text style={s.subtitle}>{amountStr} · Completed in payout history </Text>

        <View style={s.refCard}>
          <Text style={s.refLabel}> {t('earnings.reference_id')} </Text>
          <Text style={s.refId}>{payoutId}</Text>
        </View>

        <View style={s.dotsRow}>
          {['#6DD6A5', '#D6A84F', '#6DD6A5', '#D6A84F', '#6DD6A5'].map((c, i) =>
          <View key={i} style={[s.dot, { backgroundColor: c }]} />
          )}
        </View>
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
export default PayoutSuccessScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
          iconWrap: { width: 140, height: 140, borderRadius: 70,
            backgroundColor: 'rgba(109,214,165,0.10)', borderWidth: 2, borderColor: 'rgba(109,214,165,0.25)',
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.gold,
            textAlign: 'center', marginBottom: spacing.md },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 22, marginBottom: spacing.lg },
          refCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.lg, padding: spacing.md,
            borderWidth: 1, borderColor: _tc.hairline, alignItems: 'center',
            marginBottom: spacing.lg, minWidth: 200 },
          refLabel: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginBottom: 4 },
          refId: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary, letterSpacing: 0.5 },
          dotsRow: { flexDirection: 'row', gap: spacing.sm },
          dot: { width: 10, height: 10, borderRadius: 5 },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });