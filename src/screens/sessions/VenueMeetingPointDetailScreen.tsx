/**
 * VenueMeetingPointDetailScreen (CPN-102)
 * Shows venue, map placeholder, meeting instructions, and directions button.
 */
import React, { useState } from 'react';
import {
  Alert, View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, Linking, Share } from
'react-native';
import { buildGoogleMapsDirectionsUrl } from '../../utils/mapsDirections';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { InteractiveSlippyMap } from '../../components/map/InteractiveSlippyMap';
import { isValidLatLng } from '../../components/map/mapGeometry';
import { isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

export function VenueMeetingPointDetailScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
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

  const venueName = session?.venue?.name ?? 'Venue';
  const venueArea = session?.venue?.area ?? '—';
  const venueAddress = [session?.venue?.name, session?.venue?.area, session?.venue?.city].
  filter(Boolean).join(', ');
  const instructions = session?.venue?.meetingPoint ??
  'Meet at the main entrance. Look for the CoBuddy logo on your companion\'s badge.';

  const parseStrictCoord = (v: unknown): number | null => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v.trim());
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };
  const vLat = parseStrictCoord((session?.venue as any)?.latitude ?? (session?.venue as any)?.lat);
  const vLng = parseStrictCoord((session?.venue as any)?.longitude ?? (session?.venue as any)?.lng);
  const venueCoord =
    vLat !== null && vLng !== null && !(vLat === 0 && vLng === 0) && Math.abs(vLat) <= 90 && Math.abs(vLng) <= 180
      ? { latitude: vLat, longitude: vLng }
      : null;

  const [copied, setCopied] = useState(false);
  const [mapCenter, setMapCenter] = useState<{ latitude: number; longitude: number } | null>(venueCoord);

  const handleCopyAddress = () => {
    if (!venueAddress) {
      Alert.alert('Address Unavailable', 'No venue address is attached to this booking.');
      return;
    }
    Share.share({ message: venueAddress })
      .then((res) => {
        if (res.action === Share.sharedAction) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      })
      .catch(() => {
        Alert.alert('Unable to Share', 'Could not share the venue address on this device.');
      });
  };
  const handleDirections = () => {
    const url = buildGoogleMapsDirectionsUrl({
      latitude: venueCoord?.latitude ?? null,
      longitude: venueCoord?.longitude ?? null,
      address: session?.venue?.name ? venueAddress : null,
    });
    if (!url) {
      Alert.alert('Directions Unavailable', 'Actual venue pin or address is missing for this booking.');
      return;
    }
    Linking.openURL(url).catch(() => {
      Alert.alert('Unable to Open Maps', 'Could not launch Google Maps on this device.');
    });
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('sessions.meeting_point')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>

        {/* Venue name card */}
        <View style={styles.venueCard}>
          <View style={styles.venueIconWrap}>
            <Icon name="store" size={22} color={_tc.gold} />
          </View>
          <View style={styles.venueMid}>
            <Text style={styles.venueName}>{venueName}</Text>
            <Text style={styles.venueArea}>{venueArea}</Text>
          </View>
        </View>

        {/* Venue Google Maps Preview (or honest address-only fallback when SDK key is unset) */}
        <View style={styles.mapPreviewWrap}>
          <InteractiveSlippyMap
            center={mapCenter || venueCoord}
            pin={venueCoord}
            radiusKm={1}
            zoom={15}
            hintOverride={venueName}
            onCenterChange={setMapCenter}
            onPinChange={() => {}}
            onZoomChange={() => {}}
            onRecenterPress={() => {
              if (venueCoord) {
                setMapCenter({ ...venueCoord });
              } else {
                Alert.alert('Location Unavailable', 'Venue coordinates are not attached to this booking.');
              }
            }}
          />
        </View>

        {/* Meeting instructions */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="info" size={16} color={_tc.gold} />
            <Text style={styles.cardTitle}> {t('sessions.meeting_instructions')} </Text>
          </View>
          <Text style={styles.instructionsText}>{instructions}</Text>
        </View>

        {/* Address */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="place" size={16} color={_tc.gold} />
            <Text style={styles.cardTitle}> {t('sessions.full_address')} </Text>
            <TouchableOpacity accessibilityRole="button" onPress={handleCopyAddress} style={styles.copyBtn} disabled={copied}>
              <Icon name={copied ? "check" : "content-copy"} size={15} color={_tc.gold} />
              <Text style={styles.copyText}>{copied ? t("content.sessions.VenueMeetingPointDetailScreen.copied") : t("content.sessions.VenueMeetingPointDetailScreen.copy")}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.addressText}>{venueAddress}</Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky get directions (hidden for completed/cancelled sessions) */}
      {!isTerminalSession && (
        <View style={styles.stickyBar}>
          <TouchableOpacity accessibilityRole="button" style={styles.directionsBtn} onPress={handleDirections} activeOpacity={0.85}>
            <Icon name="navigation" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={styles.directionsBtnText}> {t('sessions.get_directions')} </Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>);

}

export default VenueMeetingPointDetailScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          venueCard: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            marginBottom: spacing.md
          },
          venueIconWrap: {
            width: 46, height: 46, borderRadius: 23,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
            alignItems: 'center', justifyContent: 'center'
          },
          venueMid: { flex: 1 },
          venueName: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
          venueArea: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, marginTop: 2 },

          mapPreviewWrap: {
            height: 220, borderRadius: radius.xl, overflow: 'hidden',
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md,
          },
          mapPlaceholder: {
            height: 200, borderRadius: radius.xl, overflow: 'hidden',
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md, position: 'relative',
            alignItems: 'center', justifyContent: 'center'
          },
          gridLineH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: _tc.subtleTint },
          gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: _tc.subtleTint },
          mapCenterContent: { alignItems: 'center', zIndex: 1 },
          mapLabel: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textSecondary, marginTop: 4 },
          mapSub: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginTop: 2 },

          card: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
          cardTitle: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary, flex: 1 },
          copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
          copyText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold },
          instructionsText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, lineHeight: 22 },
          addressText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, lineHeight: 22 },

          stickyBar: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          directionsBtn: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold
          },
          directionsBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });