/**
 * NetworkErrorScreen (CPN-204)
 * Full-screen takeover — shown when the device loses connectivity.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Alert, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { ENV } from '../../config/env';
import { useTranslation } from "react-i18next";

export function NetworkErrorScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const [retrying, setRetrying] = useState(false);
  const spinValue = useRef(new Animated.Value(0)).current;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      spinValue.stopAnimation();
    };
  }, [spinValue]);

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    const loop = Animated.loop(
      Animated.timing(spinValue, { toValue: 1, duration: 900, useNativeDriver: true })
    );
    loop.start();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const healthUrl = `${String(ENV.API_BASE_URL || '').replace(/\/api\/v1\/?$/, '')}/health`;
      const res = await fetch(healthUrl, { method: 'GET', signal: controller.signal });
      if (res.ok && mountedRef.current) {
        if (navigation.canGoBack()) {
          navigation.goBack();
        }
        return;
      }
      if (mountedRef.current) {
        Alert.alert(t("alerts.still_offline"), t("alerts.could_not_reach_cobuddy_servers_please_c"), [{ text: t("alerts.ok") }]);
      }
    } catch {
      if (mountedRef.current) {
        Alert.alert(t("alerts.still_offline"), t("alerts.could_not_reach_cobuddy_servers_please_c"), [{ text: t("alerts.ok") }]);
      }
    } finally {
      clearTimeout(timeoutId);
      loop.stop();
      spinValue.setValue(0);
      if (mountedRef.current) {
        setRetrying(false);
      }
    }
  };

  const rotate = spinValue.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <View style={s.body}>

        {/* Hero */}
        <View style={s.heroCircle}>
          <Icon name="wifi-off" size={64} color={_tc.softWarning} />
        </View>
        <Text style={s.title}> {t('system.connection_lost')} </Text>
        <Text style={s.message}>
           {t('system.please_check_your_internet_connection_and_try_again_cobuddy_needs_an_active_connection_to_function')} </Text>

        {/* Status chips */}
        <View style={s.chipsRow}>
          {[
          { icon: 'cloud-off', label: t("content.system.NetworkErrorScreen.server_unreachable") },
          { icon: 'signal-wifi-off', label: t("content.system.NetworkErrorScreen.no_internet") }].
          map((chip) =>
          <View key={chip.label} style={s.chip}>
              <Icon name={chip.icon as any} size={14} color={_tc.softWarning} />
              <Text style={s.chipText}>{chip.label}</Text>
            </View>
          )}
        </View>

        {/* Tip */}
        <View style={s.tipCard}>
          <Icon name="tips-and-updates" size={14} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={s.tipText}>
             {t('system.try_toggling_airplane_mode_switching_between_wi_fi_and_mobile_data_or_restarting_the_app')} </Text>
        </View>

        {/* CTA */}
        <TouchableOpacity accessibilityRole="button" style={[s.retryBtn, retrying && s.retryBtnLoading]}
        onPress={handleRetry} disabled={retrying} activeOpacity={0.85}>
          {retrying ?
          <Animated.View style={{ transform: [{ rotate }], marginRight: 8 }}>
              <Icon name="refresh" size={18} color={_tc.onGold} />
            </Animated.View> :

          <Icon name="refresh" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          }
          <Text style={s.retryBtnText}>{retrying ? t("content.system.NetworkErrorScreen.checking") : t("content.system.NetworkErrorScreen.retry_connection")}</Text>
        </TouchableOpacity>

        <Text style={s.footerNote}> {t('system.if_the_problem_persists_contact_support_cobuddy_in')} </Text>
      </View>
    </SafeAreaView>);

}
export default NetworkErrorScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
          heroCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(245,166,35,0.10)', borderWidth: 1.5, borderColor: 'rgba(245,166,35,0.30)', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 28, color: _tc.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
          message: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: spacing.xl },
          chipsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
          chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(245,166,35,0.08)', borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(245,166,35,0.22)', paddingHorizontal: 12, paddingVertical: 6 },
          chipText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.softWarning },
          tipCard: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, backgroundColor: 'rgba(214,168,79,0.07)', borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.md, marginBottom: spacing.xl },
          tipText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 19 },
          retryBtn: { width: '100%', height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: _tc.gold, borderRadius: radius.md, marginBottom: spacing.md },
          retryBtnLoading: { opacity: 0.75 },
          retryBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
          footerNote: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, textAlign: 'center' }
        });