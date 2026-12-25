import i18next from "i18next"; /**
* LiveAvailabilityToggleScreen (CPN-077)
* isLive is now sourced from useAvailabilityStore — synced with
* AvailabilityCalendarScreen's status bar.
*/
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, Switch, ScrollView, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useAvailabilityStore } from '../../store/slices/availabilityStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

const RADIUS_OPTIONS = ["5 km", "10 km", "20 km"] as any[];

export function LiveAvailabilityToggleScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const isLive = useAvailabilityStore((s) => s.isAvailable);
  const acceptScheduledBookings = useAvailabilityStore((s) => s.acceptScheduledBookings);
  const setLiveAvailable = useAvailabilityStore((s) => s.setLiveAvailable);
  const setScheduledOptIn = useAvailabilityStore((s) => s.setScheduledOptIn);
  const fetchAvailability = useAvailabilityStore((s) => s.fetchAvailability);

  useEffect(() => {
    void fetchAvailability();
  }, [fetchAvailability]);

  // liveRadius is UI-only preference (no backend yet) — local state acceptable
  const [liveRadius, setLiveRadius] = React.useState('5 km');

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('availability.go_live_now')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Hero toggle block */}
        <View style={[s.heroCard, isLive && s.heroCardLive]}>
          {/* Big status icon */}
          <View style={[s.heroIconCircle, isLive && s.heroIconCircleLive]}>
            <Icon name={isLive ? 'wifi-tethering' : 'wifi-tethering-off'} size={48}
            color={isLive ? _tc.safetyGreen : _tc.textMuted} />
          </View>
          <Text style={[s.heroStatus, isLive && s.heroStatusLive]}>
            {isLive ? 'Accepting Book Now' : 'Book Now Paused'}
          </Text>
          <Text style={s.heroSub}>
            {isLive
              ? 'You appear under Book Now & Schedule Later. Respond within 15 min for Book Now requests.'
              : 'Going offline pauses Book Now only. Existing confirmed bookings stay safe and 7-day Schedule Later requests remain open.'}
          </Text>

          {/* Big switch — writes to store */}
          <Switch
            value={isLive}
            onValueChange={setLiveAvailable}
            trackColor={{ false: _tc.elevatedSurface, true: 'rgba(109,214,165,0.40)' }}
            thumbColor={isLive ? _tc.safetyGreen : _tc.border}
            style={s.bigSwitch} />
          
        </View>

        {/* Info banner */}
        <View style={s.infoBanner}>
          <Icon name="info-outline" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={s.infoText}>
            Offline never cancels confirmed bookings. Book Now accepts within 15m (10m pay hold); Same-day within 2h (15m pay hold); Advance 1–7d within 12h (30m pay hold). Total gap between sessions: 30 min. Area radius:{' '}
            <Text style={s.infoHighlight}>{liveRadius}</Text>.
          </Text>
        </View>

        {/* Separate Schedule Later (7-day advance) opt-in toggle */}
        <View style={s.settingsCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={s.settingTitle}>Accept Schedule Later (next 7 days)</Text>
              <Text style={s.settingSub}>
                Independent from Book Now. Turn off to pause future advance booking requests without cancelling confirmed sessions.
              </Text>
            </View>
            <Switch
              value={acceptScheduledBookings}
              onValueChange={setScheduledOptIn}
              trackColor={{ false: _tc.elevatedSurface, true: 'rgba(214,168,79,0.45)' }}
              thumbColor={acceptScheduledBookings ? _tc.gold : _tc.border}
              accessibilityLabel="Accept Schedule Later bookings for the next 7 days"
            />
          </View>
        </View>

        {/* Settings card */}
        <Text style={s.sectionLabel}> {t('availability.settings')} </Text>
        <View style={[s.settingsCard, !isLive && s.settingsCardDisabled]}>
          <Text style={s.settingTitle}> {t('availability.live_radius')} </Text>
          <Text style={s.settingSub}> {t('availability.how_far_away_customers_can_see_you')} </Text>
          <View style={s.radiusPills}>
            {RADIUS_OPTIONS.map((r) =>
            <TouchableOpacity accessibilityRole="button"
              key={r}
              disabled={!isLive}
              style={[s.radiusPill, liveRadius === r && s.radiusPillActive, !isLive && s.radiusPillDisabled]}
              onPress={() => setLiveRadius(r)}
              activeOpacity={0.75}>
                <Text style={[s.radiusPillText, liveRadius === r && s.radiusPillTextActive, !isLive && s.radiusPillTextDisabled]}>
                  {r}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Stats when live */}
        {isLive &&
        <View style={s.statsRow}>
            {[
          { icon: 'people', label: t("content.availability.LiveAvailabilityToggleScreen.nearby_customers"), value: '—' },
          { icon: 'flash-on', label: t("content.availability.LiveAvailabilityToggleScreen.avg_response"), value: '—' }].
          map((st) =>
          <View key={st.label} style={s.statCard}>
                <Icon name={st.icon as any} size={18} color={_tc.gold} />
                <Text style={s.statValue}>{st.value}</Text>
                <Text style={s.statLabel}>{st.label}</Text>
              </View>
          )}
          </View>
        }

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default LiveAvailabilityToggleScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          heroCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1.5, borderColor: _tc.hairline,
            padding: spacing.xl, alignItems: 'center', marginBottom: spacing.md },
          heroCardLive: { borderColor: 'rgba(109,214,165,0.35)', backgroundColor: 'rgba(109,214,165,0.04)' },
          heroIconCircle: { width: 100, height: 100, borderRadius: 50,
            backgroundColor: _tc.subtleTint, borderWidth: 1.5, borderColor: _tc.hairline,
            alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
          heroIconCircleLive: { backgroundColor: 'rgba(109,214,165,0.10)', borderColor: 'rgba(109,214,165,0.35)' },
          heroStatus: { fontFamily: fontFamily.playfairBold, fontSize: 24, color: _tc.textMuted, marginBottom: spacing.sm },
          heroStatusLive: { color: _tc.safetyGreen },
          heroSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted,
            textAlign: 'center', lineHeight: 19, marginBottom: spacing.lg },
          bigSwitch: { transform: [{ scaleX: 1.6 }, { scaleY: 1.6 }] },
          infoBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            padding: spacing.md, marginBottom: spacing.md },
          infoText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            flex: 1, lineHeight: 19 },
          infoHighlight: { fontFamily: fontFamily.interBold, color: _tc.gold },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          settingsCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline,
            padding: spacing.lg, marginBottom: spacing.md },
          settingsCardDisabled: { opacity: 0.45 },
          settingTitle: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary, marginBottom: 3 },
          settingSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginBottom: spacing.md },
          radiusPills: { flexDirection: 'row', gap: spacing.sm },
          radiusPill: { flex: 1, alignItems: 'center', paddingVertical: 10,
            borderRadius: radius.full, borderWidth: 1.5, borderColor: _tc.hairline,
            backgroundColor: _tc.elevatedSurface },
          radiusPillActive: { borderColor: _tc.safetyGreen, backgroundColor: 'rgba(109,214,165,0.10)' },
          radiusPillDisabled: { opacity: 0.5 },
          radiusPillText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted },
          radiusPillTextActive: { color: _tc.safetyGreen },
          radiusPillTextDisabled: { color: _tc.textMuted },
          statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
          statCard: { flex: 1, alignItems: 'center', gap: 5, backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(109,214,165,0.18)', padding: spacing.md },
          statValue: { fontFamily: fontFamily.playfairBold, fontSize: 20, color: _tc.textPrimary },
          statLabel: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, textAlign: 'center' }
        });