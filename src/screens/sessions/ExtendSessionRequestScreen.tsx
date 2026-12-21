import i18next from "i18next"; /**
* ExtendSessionRequestScreen (CPN-111)
 * Companion extension requests remain visible but are rejected by the backend
 * until customer approval and verified payment are connected.
*/
import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useSessionStore } from '../../store/slices/sessionStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";

const OPTIONS = [{ label: "content.sessions.ExtendSessionRequestScreen.options.0.label", minutes: "content.sessions.ExtendSessionRequestScreen.options.0.minutes" }, { label: "content.sessions.ExtendSessionRequestScreen.options.1.label", minutes: "content.sessions.ExtendSessionRequestScreen.options.1.minutes" }, { label: "content.sessions.ExtendSessionRequestScreen.options.2.label", minutes: "content.sessions.ExtendSessionRequestScreen.options.2.minutes" }] as any[];





export function ExtendSessionRequestScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const session = useSessionStore((s) =>
  [...s.upcomingSessions, ...(s.activeSession ? [s.activeSession] : []), ...s.sessionHistory].
  find((ses) => ses.sessionId === sessionId) ?? null);

  const fmtTime = (iso?: string, offsetMins = 0): string => {
    if (!iso) {return '—';}
    const d = new Date(iso);
    d.setMinutes(d.getMinutes() + offsetMins);
    return d.toLocaleTimeString(i18next.language || 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  };
  const currentEnd = fmtTime(session?.scheduledEnd);

  const [selected, setSelected] = useState(0); // default first option

  const opt = OPTIONS[selected];
  const optMinutes = Number(t(opt.minutes));

  const requestExtension = useSessionStore((s) => s.requestExtension);
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await requestExtension(sessionId, optMinutes);
      navigation.navigate(Routes.EXTEND_SESSION_CONFIRMATION, { sessionId, extendedMinutes: optMinutes });
    } catch (e: any) {
      Alert.alert(t('alerts.error'), e?.message || 'Failed to request extension');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.extend_session')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Current end time */}
        <View style={s.endTimeCard}>
          <Icon name="schedule" size={20} color={_tc.gold} />
          <View style={s.endTimeMid}>
            <Text style={s.endTimeLabel}> {t('sessions.session_currently_ends_at')} </Text>
            <Text style={s.endTimeValue}>{currentEnd}</Text>
          </View>
        </View>

        {/* Duration pills */}
        <Text style={s.sectionTitle}> {t('sessions.select_extension_duration')} </Text>
        <View style={s.optionsRow}>
          {OPTIONS.map((opt2, idx) =>
          <TouchableOpacity accessibilityRole="button"
            key={t(opt2.minutes)}
            style={[s.optPill, idx === selected && s.optPillActive]}
            onPress={() => setSelected(idx)}
            activeOpacity={0.75}>
              <Text style={[s.optPillLabel, idx === selected && s.optPillLabelActive]}>
                {t(opt2.label)}
              </Text>
              <Text style={[s.optPillPrice, idx === selected && s.optPillPriceActive]}>
                +{Number(t(opt2.minutes))} {t('sessions.minutes', 'min')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Info strip */}
        <View style={s.infoStrip}>
          <Icon name="info" size={14} color={_tc.gold} style={{ flexShrink: 0, marginTop: 1 }} />
          <Text style={s.infoText}>
             {t('sessions.extension_info', 'Extending the session immediately updates the scheduled end time and adds pro-rata earnings for both parties.')} </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky CTA */}
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={[s.btn, loading && { opacity: 0.7 }]}
        onPress={handleRequest}
        disabled={loading}
        activeOpacity={0.85}
        accessibilityLabel={t("accessibility.request_extension")}>
          <Icon name="timer" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
          <Text style={s.btnText}> {loading ? t('common.loading') || 'Processing...' : t('sessions.request_extension')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default ExtendSessionRequestScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          endTimeCard: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.xl,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            padding: spacing.lg, marginBottom: spacing.lg
          },
          endTimeMid: { flex: 1 },
          endTimeLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          endTimeValue: { fontFamily: fontFamily.playfairBold, fontSize: 22, color: _tc.gold, marginTop: 2 },

          sectionTitle: {
            fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md
          },

          optionsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
          optPill: {
            flex: 1, alignItems: 'center', paddingVertical: spacing.md,
            borderRadius: radius.xl, borderWidth: 1.5, borderColor: _tc.border,
            backgroundColor: _tc.cardSurface
          },
          optPillActive: { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.10)' },
          optPillLabel: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textMuted },
          optPillLabelActive: { color: _tc.gold },
          optPillPrice: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginTop: 3 },
          optPillPriceActive: { color: _tc.gold },

          priceCard: {
            backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            padding: spacing.lg, borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
          priceDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.sm },
          priceLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          priceLabelBold: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary },
          priceValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          priceValueGold: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.gold },

          infoStrip: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.07)', borderRadius: radius.md,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.18)', padding: spacing.md
          },
          infoText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 19 },

          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg }
        });
