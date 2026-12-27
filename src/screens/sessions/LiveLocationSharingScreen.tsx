/**
 * LiveLocationSharingScreen (CPN-110)
 * Shows real-time location sharing status with the CoBuddy safety team.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Switch,
  Alert,
  Animated,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { InteractiveSlippyMap } from '../../components/map/InteractiveSlippyMap';
import { MapsService } from '../../services/api/services/maps.service';
import { socketService } from '../../services/api/services/socket.service';
import { buildGoogleMapsDirectionsUrl } from '../../utils/mapsDirections';
import { isTerminalSessionStatus, useSessionStore } from '../../store/slices/sessionStore';
import { requestLocationAccess } from '../../services/devicePermissions';
import { DeviceCoordinates, startDeviceLocationWatch } from '../../services/deviceLocation';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

export function LiveLocationSharingScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const session = useSessionStore((s) =>
  [...s.upcomingSessions, ...(s.activeSession ? [s.activeSession] : []), ...s.sessionHistory].
  find((ses) => ses.sessionId === sessionId) ?? null);
  const isSessionEnded = isTerminalSessionStatus(session?.status);

  const remainingLabel = (() => {
    if (!session?.scheduledEnd) {return '—';}
    const diffMs = new Date(session.scheduledEnd).getTime() - Date.now();
    if (diffMs <= 0) {return 'Session ended';}
    const totalMins = Math.floor(diffMs / 60000);
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  })();

  const [shareContacts, setShareContacts] = useState(false);

  const handleToggleEmergencyContacts = () => {
    setShareContacts(false);
    Alert.alert(
      'Emergency Contact Sharing Unavailable',
      'Automatic live GPS sharing to emergency contacts is not connected yet. Your live GPS is only streamed to the CoBuddy safety team during this active session. Use SOS inside the session for urgent help.',
      [{ text: 'OK' }],
    );
  };
  const [consentActive, setConsentActive] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<'starting' | 'live' | 'stale' | 'stopped' | 'unavailable'>('starting');
  const [statusNote, setStatusNote] = useState<string>('Acquiring live device GPS...');
  const [lastCoords, setLastCoords] = useState<DeviceCoordinates | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);
  const [mapZoom, setMapZoom] = useState(14);
  const [routePts, setRoutePts] = useState<Array<{ latitude: number; longitude: number }>>([]);
  const [routeMeta, setRouteMeta] = useState<{ distance?: string | null; duration?: string | null; quotaExhausted?: boolean }>({});
  const lastRouteOriginRef = React.useRef<{ lat: number; lng: number } | null>(null);
  const [, setClockTick] = useState(0);
  const stopWatchRef = useRef<(() => void) | null>(null);
  const stoppedLocally = useRef(false);
  const stopRequestPending = useRef(false);
  const pendingUpdates = useRef(new Set<Promise<unknown>>());
  const [stopSync, setStopSync] = useState<'idle' | 'pending' | 'failed' | 'confirmed'>('idle');
  const updateLocation = useSessionStore((s) => s.updateLocation);
  const stopLocationSharing = useSessionStore((s) => s.stopLocationSharing);

  const haltSharing = useCallback(
    async (notifyServer = true) => {
      stoppedLocally.current = true;
      stopWatchRef.current?.();
      stopWatchRef.current = null;
      setConsentActive(false);
      setGpsStatus('stopped');
      if (!notifyServer) return true;
      if (!sessionId || stopRequestPending.current) return false;

      stopRequestPending.current = true;
      setStopSync('pending');
      setStatusNote('GPS stopped on this device. Confirming with the safety server…');
      try {
        await Promise.allSettled([...pendingUpdates.current]);
        await stopLocationSharing(sessionId);
        setStopSync('confirmed');
        setStatusNote('Location sharing stopped.');
        return true;
      } catch {
        setStopSync('failed');
        setStatusNote('GPS stopped on this device. The safety server did not confirm yet. Retry to clear the last shared location.');
        return false;
      } finally {
        stopRequestPending.current = false;
      }
    },
    [sessionId, stopLocationSharing],
  );

  // Pulsing gold dot animation & live GPS watch
  const dotOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(dotOpacity, { toValue: 0.15, duration: 800, useNativeDriver: true }),
      Animated.timing(dotOpacity, { toValue: 1, duration: 800, useNativeDriver: true }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [dotOpacity]);

  useEffect(() => {
    const ticker = setInterval(() => {
      setClockTick((n) => n + 1);
      setGpsStatus((cur) => {
        if (cur === 'live' && lastUpdatedMs && Date.now() - lastUpdatedMs > 45_000) {
          return 'stale';
        }
        return cur;
      });
    }, 5000);
    return () => clearInterval(ticker);
  }, [lastUpdatedMs]);

  useEffect(() => {
    if (!sessionId || !consentActive || isSessionEnded) {
      if (isSessionEnded) {
        void haltSharing(false);
        setStatusNote('Session ended — location sharing stopped automatically.');
      }
      return;
    }

    let cancelled = false;
    setGpsStatus('starting');
    setStatusNote('Checking foreground location permission...');

    (async () => {
      const outcome = await requestLocationAccess();
      if (cancelled) return;
      if (outcome !== 'granted' && outcome !== 'limited') {
        setGpsStatus('unavailable');
        setConsentActive(false);
        setStatusNote(
          outcome === 'blocked'
            ? 'Location permission is blocked in Android Settings.'
            : 'Location permission denied or unavailable.',
        );
        return;
      }

      stoppedLocally.current = false;
      setStatusNote('Waiting for device GPS fix...');
      try { socketService.connectSession?.(sessionId); } catch {}
      stopWatchRef.current?.();
      stopWatchRef.current = startDeviceLocationWatch(
        async (coords) => {
          if (cancelled || stoppedLocally.current) return;
          setLastCoords(coords);
          setLastUpdatedMs(Date.now());
          try { socketService.updateLocation?.(sessionId, coords.latitude, coords.longitude, undefined, true); } catch {}
          const parseCoord = (v: unknown): number | null => {
            if (typeof v === 'number') return Number.isFinite(v) ? v : null;
            if (typeof v === 'string' && v.trim() !== '') {
              const n = Number(v.trim());
              return Number.isFinite(n) ? n : null;
            }
            return null;
          };
          const vLat = parseCoord((session?.venue as any)?.latitude ?? (session?.venue as any)?.lat);
          const vLng = parseCoord((session?.venue as any)?.longitude ?? (session?.venue as any)?.lng);
          const hasVenue =
            vLat !== null && vLng !== null && !(vLat === 0 && vLng === 0) && Math.abs(vLat) <= 90 && Math.abs(vLng) <= 180;
          if (hasVenue) {
            const prevO = lastRouteOriginRef.current;
            const moved = !prevO || Math.hypot(coords.latitude - prevO.lat, coords.longitude - prevO.lng) > 0.0025;
            if (moved) {
              lastRouteOriginRef.current = { lat: coords.latitude, lng: coords.longitude };
              MapsService.computeRoute({ originLat: coords.latitude, originLng: coords.longitude, destLat: vLat!, destLng: vLng!, travelMode: 'DRIVE' })
                .then((rt) => { if (rt?.found) { setRoutePts(rt.points || []); setRouteMeta({ distance: rt.distanceText, duration: rt.durationText }); } })
                .catch((e: any) => { if (e?.response?.status === 429 || e?.quotaExhausted) setRouteMeta({ quotaExhausted: true }); });
            }
          }
          const update = updateLocation(sessionId, coords.latitude, coords.longitude, coords.accuracy, {
            timestamp: coords.timestamp,
            consentGranted: true,
            provider: coords.provider,
          });
          pendingUpdates.current.add(update);
          try {
            const locRes: any = await update;
            if (!cancelled && !stoppedLocally.current) {
              setGpsStatus('live');
              if (locRes && locRes.customerDelivered === false && locRes.adminReceived === true) {
                setStatusNote('Safety team connected — customer live pin pending.');
              } else {
                setStatusNote('Real device GPS streaming to Customer and CoBuddy safety team.');
              }
            }
          } catch (err: any) {
            if (!cancelled && !stoppedLocally.current) {
              setGpsStatus('unavailable');
              setStatusNote(err?.message || 'Unable to sync GPS update with server.');
            }
          } finally {
            pendingUpdates.current.delete(update);
          }
        },
        (err) => {
          if (cancelled) return;
          setGpsStatus('unavailable');
          setStatusNote(err.message || 'Location unavailable on this device.');
        },
        { minTimeMs: 5000, minDistanceMeters: 5 },
      );
    })();

    return () => {
      cancelled = true;
      stopWatchRef.current?.();
      stopWatchRef.current = null;
    };
  }, [sessionId, consentActive, isSessionEnded, session?.venue, updateLocation, haltSharing]);

  const handleStopSharing = () => {
    Alert.alert(t("alerts.stop_location_sharing"), t("alerts.your_location_will_no_longer_be_visible"),
      [
        { text: t("alerts.cancel"), style: 'cancel' },
        {
          text: t("alerts.stop_sharing"),
          style: 'destructive',
          onPress: async () => {
            if (await haltSharing(true) && navigation.canGoBack()) navigation.goBack();
          },
        },
      ],
    );
  };

  const ageLabel = lastUpdatedMs
    ? `${Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000))}s ago`
    : 'No fix yet';

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.live_location')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}>

        {/* Status banner */}
        <View style={s.statusBanner}>
          <Text style={s.statusEmoji}>{t("content.sessions.LiveLocationSharingScreen.text")}</Text>
          <Text style={s.statusText}>
            {statusNote}
          </Text>
        </View>

        {/* Interactive Map + Route Polyline (foreground-only disclosure; no fake city default) */}
        {(() => {
          const parseVenueCoord = (v: unknown): number | null => {
            if (typeof v === 'number') return Number.isFinite(v) ? v : null;
            if (typeof v === 'string' && v.trim() !== '') {
              const n = Number(v.trim());
              return Number.isFinite(n) ? n : null;
            }
            return null;
          };
          const vLat = parseVenueCoord((session?.venue as any)?.latitude ?? (session?.venue as any)?.lat);
          const vLng = parseVenueCoord((session?.venue as any)?.longitude ?? (session?.venue as any)?.lng);
          const hasVenueCoords =
            vLat !== null &&
            vLng !== null &&
            !(vLat === 0 && vLng === 0) &&
            Math.abs(vLat) <= 90 &&
            Math.abs(vLng) <= 180;
          const mapCenter = lastCoords
            ? { latitude: lastCoords.latitude, longitude: lastCoords.longitude }
            : hasVenueCoords
              ? { latitude: vLat!, longitude: vLng! }
              : null;
          if (!mapCenter) {
            return (
              <View
                style={{
                  height: 180,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(212,175,55,0.28)',
                  backgroundColor: _tc.elevatedSurface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 20,
                  gap: 6,
                }}
              >
                <Icon name="map-marker-question-outline" size={28} color={_tc.gold} />
                <Text style={{ color: _tc.textPrimary, fontFamily: fontFamily.interBold, fontSize: 13, textAlign: 'center' }}>
                  Waiting for GPS fix or venue pin
                </Text>
                <Text style={{ color: _tc.textMuted, fontFamily: fontFamily.interRegular, fontSize: 11, textAlign: 'center' }}>
                  {session?.venue?.name ? `Meeting venue: ${session.venue.name}. Map centers once real coordinates arrive.` : 'Map centers once real GPS or venue coordinates arrive.'}
                </Text>
              </View>
            );
          }
          return (
            <View style={{ height: 240, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(212,175,55,0.28)' }}>
              <InteractiveSlippyMap
                center={mapCenter}
                pin={lastCoords ? { latitude: lastCoords.latitude, longitude: lastCoords.longitude } : null}
                secondaryPin={hasVenueCoords ? { latitude: vLat, longitude: vLng } : null}
                routePoints={routePts}
                radiusKm={0.2}
                zoom={mapZoom}
                hintOverride={`${gpsStatus.toUpperCase()} • ${routeMeta.distance ? `${routeMeta.distance} • ETA ${routeMeta.duration || '—'}` : `Updated ${ageLabel}`}${lastCoords?.accuracy !== undefined ? ` • ±${Math.round(lastCoords.accuracy)}m` : ''}`}
                onCenterChange={() => {}}
                onPinChange={() => {}}
                onZoomChange={setMapZoom}
                onRecenterPress={() => setMapZoom(15)}
              />
            </View>
          );
        })()}
        <Text style={{ fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, textAlign: 'center', marginTop: 6 }}>
          Foreground GPS only: shared strictly while this authorized booking/session is active. Auto-stops on completion, cancellation, or logout.
          {routeMeta.quotaExhausted ? ' Demo route quota reached — external Google Maps remains available.' : ''}
        </Text>
        {Number.isFinite(Number((session?.venue as any)?.latitude ?? (session?.venue as any)?.lat)) && Number.isFinite(Number((session?.venue as any)?.longitude ?? (session?.venue as any)?.lng)) && (
          <TouchableOpacity accessibilityRole="button" onPress={() => { const u = buildGoogleMapsDirectionsUrl({ latitude: Number((session?.venue as any)?.latitude ?? (session?.venue as any)?.lat), longitude: Number((session?.venue as any)?.longitude ?? (session?.venue as any)?.lng), address: session?.venue?.name }); if (u) Linking.openURL(u).catch(() => {}); }} style={{ marginTop: 8, alignSelf: 'center', backgroundColor: _tc.gold, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="directions" size={16} color={_tc.onGold} />
            <Text style={{ color: _tc.onGold, fontFamily: fontFamily.interBold, fontSize: 12 }}>Navigate in Google Maps</Text>
          </TouchableOpacity>
        )}

        {gpsStatus === 'unavailable' && !isSessionEnded ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              if (statusNote.includes('Settings')) {
                Linking.openSettings().catch(() => {});
              } else {
                setConsentActive(true);
              }
            }}
            style={[s.stopBtn, { marginBottom: spacing.md }]}>
            <Icon name="refresh" size={16} color={_tc.gold} />
            <Text style={[s.stopBtnText, { color: _tc.gold }]}>
              {statusNote.includes('Settings') ? 'Open Android Settings' : 'Retry Live GPS'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Info cards */}
        <View style={s.infoCard}>
          <View style={s.infoRow}>
            <View style={s.infoIconWrap}>
              <Icon name="shield" size={16} color={_tc.safetyGreen} />
            </View>
            <View style={s.infoMid}>
              <Text style={s.infoLabel}> {t('sessions.shared_with')} </Text>
              <Text style={s.infoValue}> {t('sessions.cobuddy_support_team')} </Text>
            </View>
          </View>

          <View style={s.rowDivider} />

          <View style={s.infoRow}>
            <View style={[s.infoIconWrap, { backgroundColor: 'rgba(214,168,79,0.10)' }]}>
              <Icon name="schedule" size={16} color={_tc.gold} />
            </View>
            <View style={s.infoMid}>
              <Text style={s.infoLabel}> {t('sessions.session_ends_in')} </Text>
              <Text style={s.infoValue}>{remainingLabel}</Text>
            </View>
          </View>

          <View style={s.rowDivider} />

          <View style={s.infoRow}>
            <View style={[s.infoIconWrap, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
              <Icon name="stop-circle" size={16} color={_tc.textMuted} />
            </View>
            <View style={s.infoMid}>
              <Text style={s.infoLabel}> {t('sessions.auto_stops_when_session_ends')} </Text>
              <Text style={s.infoValueMuted}> {t('sessions.no_action_needed_from_you')} </Text>
            </View>
          </View>
        </View>

        {/* Emergency contacts toggle — disabled while unconfigured so UI never implies active dispatch */}
        <View style={s.toggleCard}>
          <View style={s.toggleLeft}>
            <Icon name="contacts" size={18} color={_tc.textMuted} />
            <View style={s.toggleMid}>
              <Text style={s.toggleLabel}> {t('sessions.share_with_emergency_contacts')} </Text>
              <Text style={s.toggleSub}>Unavailable — automated SMS/GPS sharing to trusted contacts is not configured. Live GPS reaches CoBuddy safety team only.</Text>
            </View>
          </View>
          <Switch
            value={false}
            disabled
            onValueChange={handleToggleEmergencyContacts}
            accessibilityState={{ disabled: true, checked: false }}
            accessibilityLabel="Automated emergency contact GPS sharing unavailable"
            trackColor={{ false: _tc.elevatedSurface, true: 'rgba(109,214,165,0.30)' }}
            thumbColor={_tc.border} />
          
        </View>

        {/* Stop sharing */}
        {!isSessionEnded && stopSync !== 'confirmed' && (
          <TouchableOpacity accessibilityRole="button" style={s.stopBtn} disabled={stopSync === 'pending'}
            onPress={stopSync === 'failed' ? () => { void haltSharing(true); } : handleStopSharing} activeOpacity={0.7}>
            <Icon name="location-off" size={15} color={_tc.softWarning} />
            <Text style={s.stopBtnText}>
              {stopSync === 'failed' ? 'Retry stop confirmation'
                : stopSync === 'pending' ? 'Confirming stop…' : t('sessions.stop_sharing_early')}
            </Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default LiveLocationSharingScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          statusBanner: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(109,214,165,0.08)',
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.22)',
            borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md
          },
          statusEmoji: { fontSize: 18 },
          statusText: { fontFamily: fontFamily.interRegular, fontSize: 13,
            color: _tc.textSecondary, flex: 1, lineHeight: 19 },
          statusBold: { fontFamily: fontFamily.interBold, color: _tc.safetyGreen },

          mapCard: {
            height: 300, borderRadius: radius.xl, overflow: 'hidden',
            backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md, position: 'relative',
            alignItems: 'center', justifyContent: 'center'
          },
          gridH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: _tc.subtleTint },
          gridV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: _tc.subtleTint },

          dotOuter: { alignItems: 'center', justifyContent: 'center', width: 60, height: 60 },
          dotPulse: {
            position: 'absolute', width: 56, height: 56, borderRadius: 28,
            backgroundColor: 'rgba(214,168,79,0.20)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.35)'
          },
          dotInner: { width: 18, height: 18, borderRadius: 9, backgroundColor: _tc.gold,
            borderWidth: 3, borderColor: '#fff' },

          liveBadge: {
            position: 'absolute', top: 12, left: 12,
            flexDirection: 'row', alignItems: 'center', gap: 5,
            backgroundColor: 'rgba(200,40,40,0.80)',
            borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4
          },
          liveRedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
          liveBadgeText: { fontFamily: fontFamily.interBold, fontSize: 10, color: '#fff', letterSpacing: 1 },

          accuracyBadge: {
            position: 'absolute', bottom: 12, right: 12,
            flexDirection: 'row', alignItems: 'center', gap: 4,
            backgroundColor: 'rgba(109,214,165,0.12)',
            borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 4,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)'
          },
          accuracyText: { fontFamily: fontFamily.interSemiBold, fontSize: 10, color: _tc.safetyGreen },

          infoCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 4 },
          infoIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: 'rgba(109,214,165,0.10)',
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          infoMid: { flex: 1 },
          infoLabel: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },
          infoValue: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary, marginTop: 2 },
          infoValueMuted: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },
          rowDivider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: spacing.sm },

          toggleCard: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.lg
          },
          toggleLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          toggleMid: { flex: 1 },
          toggleLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },
          toggleSub: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, marginTop: 2 },

          stopBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
          stopBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.softWarning }
        });