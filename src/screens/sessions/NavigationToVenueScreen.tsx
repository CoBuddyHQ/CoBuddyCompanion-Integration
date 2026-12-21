import i18next from "i18next"; /**
* NavigationToVenueScreen (CPN-103)
* Directions handoff with transport mode, plus arrival check-in.
*/
import React, { useState } from 'react';
import { Linking, Alert, View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { buildGoogleMapsDirectionsUrl } from '../../utils/mapsDirections';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";

type Mode = 'metro' | 'cab' | 'walk';
const MODES: { key: Mode; emoji: string; label: string }[] = [
  { key: 'metro', emoji: '\uD83D\uDE87', label: 'content.sessions.NavigationToVenueScreen.modes.0.label' },
  { key: 'cab', emoji: '\uD83D\uDE97', label: 'content.sessions.NavigationToVenueScreen.modes.1.label' },
  { key: 'walk', emoji: '\uD83D\uDEB6', label: 'content.sessions.NavigationToVenueScreen.modes.2.label' },
];
const TRAVEL_MODES = { metro: 'transit', cab: 'driving', walk: 'walking' } as const;

export function NavigationToVenueScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const session = useSessionStore((s) => resolveSessionFromStore(s, sessionId));
  const upsertSession = useSessionStore((s) => s.upsertSession);
  const isTerminalSession = isTerminalSessionStatus(session?.status);

  useFocusEffect(
    React.useCallback(() => {
      if (!sessionId) return;
      let active = true;
      SessionsService.getDetail(sessionId)
        .then((fetched) => {
          if (active && fetched) upsertSession(fetched);
        })
        .catch(() => {});
      return () => { active = false; };
    }, [sessionId, upsertSession])
  );

  React.useEffect(() => {
    if (isTerminalSession && session) {
      if (session.status === 'completed') {
        navigation.replace(Routes.SESSION_COMPLETE, { sessionId: session.sessionId });
      } else {
        navigation.replace(Routes.SESSION_DETAIL, { sessionId: session.sessionId });
      }
    }
  }, [isTerminalSession, session, navigation]);
  const venueLine = session?.venue?.name ?
  [session.venue.name, session.venue.area, session.venue.city].filter(Boolean).join(', ') : t("content.sessions.NavigationToVenueScreen.venue_address_unavailable");

  const [mode, setMode] = useState<Mode>('cab');

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.navigate_to_venue')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <View style={s.directionsInfo}>
        <Icon name="directions" size={28} color={_tc.gold} />
        <Text style={s.addrText}>{t('sessions.live_directions_in_maps', { defaultValue: 'Open Google Maps to see your route and current travel time.' })}</Text>
      </View>

      {/* Mode pills */}
      <View style={s.pills}>
        {MODES.map((m) =>
        <TouchableOpacity accessibilityRole="button" key={m.key} style={[s.pill, m.key === mode && s.pillActive]}
        onPress={() => setMode(m.key)} accessibilityState={{ selected: m.key === mode }} activeOpacity={0.75}>
            <Text style={{ fontSize: 16 }}>{m.emoji}</Text>
            <Text style={[s.pillLbl, m.key === mode && s.pillLblActive]}>{t(m.label)}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Address + Directions in Google Maps (no API key required) */}
      <View style={s.addrRow}>
        <Icon name="place" size={15} color={_tc.textMuted} />
        <Text style={s.addrText}>{venueLine}</Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Directions in Google Maps"
        onPress={() => {
          const url = buildGoogleMapsDirectionsUrl({
            latitude: (session?.venue as any)?.latitude ?? null,
            longitude: (session?.venue as any)?.longitude ?? null,
            address: session?.venue?.name ? venueLine : null,
            travelMode: TRAVEL_MODES[mode],
          });
          if (!url) {
            Alert.alert('Directions Unavailable', 'Actual venue pin or address is missing for this booking.');
            return;
          }
          Linking.openURL(url).catch(() => {
            Alert.alert('Unable to Open Maps', 'Could not launch Google Maps on this device.');
          });
        }}
        style={{
          marginHorizontal: spacing.lg,
          marginTop: spacing.sm,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingVertical: 11,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: 'rgba(214,168,79,0.45)',
          backgroundColor: 'rgba(214,168,79,0.10)',
        }}
      >
        <Icon name="directions" size={18} color={_tc.gold} />
        <Text style={{ fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold }}>
          Directions in Google Maps
        </Text>
      </TouchableOpacity>

      <View style={{ flex: 1 }} />

      {/* Sticky bar */}
      {!isTerminalSession && (
        <View style={s.bar}>
          <TouchableOpacity accessibilityRole="button" style={s.btn}
          onPress={() => navigation.navigate(Routes.ARRIVAL_CHECK_IN, { sessionId })} activeOpacity={0.85}>
            <Icon name="check-circle" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
            <Text style={s.btnText}> {t('sessions.i_ve_arrived')} </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>);

}
export default NavigationToVenueScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          directionsInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginTop: spacing.lg },
          pills: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          pill: { flex: 1, alignItems: 'center', paddingVertical: 9,
            borderRadius: radius.full, borderWidth: 1.5, borderColor: _tc.border,
            backgroundColor: _tc.cardSurface },
          pillActive: { borderColor: 'rgba(214,168,79,0.45)', backgroundColor: 'rgba(214,168,79,0.10)' },
          pillLbl: { fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.textMuted, marginTop: 2 },
          pillLblActive: { color: _tc.gold },
          addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6,
            paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          addrText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1, lineHeight: 19 },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg }
        });