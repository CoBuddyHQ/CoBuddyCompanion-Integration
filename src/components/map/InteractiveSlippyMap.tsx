import React, { useEffect, useMemo, useRef } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { getSafeReactNativeMaps } from '../../utils/googleMapsNative';
import { buildGoogleMapsDirectionsUrl } from '../../utils/mapsDirections';
import {
  isValidLatLng,
  type LatLng,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  radiusKmToRegionDeltas,
} from './mapGeometry';

export interface InteractiveSlippyMapProps {
  center: LatLng | null;
  pin: LatLng | null;
  secondaryPin?: LatLng | null;
  routePoints?: LatLng[];
  hintOverride?: string;
  radiusKm: number;
  zoom: number;
  onCenterChange: (nextCenter: LatLng) => void;
  onPinChange: (nextPin: LatLng) => void;
  onZoomChange: (nextZoom: number) => void;
  onRecenterPress: () => void;
}

/**
 * Unified CoBuddy Companion map powered strictly by Google Maps Platform:
 * - Native `react-native-maps` (`PROVIDER_GOOGLE`) when GOOGLE_MAPS_ANDROID_API_KEY is configured.
 * - Honest address-only / coordinate / Waiting-for-GPS card with external Google Maps handoff otherwise.
 * Zero OpenStreetMap tiles, zero hand-rolled Mercator hacks, zero hardcoded city fallback pins.
 */
export function InteractiveSlippyMap({
  center,
  pin,
  secondaryPin,
  routePoints = [],
  hintOverride,
  radiusKm,
  zoom,
  onCenterChange,
  onPinChange,
  onZoomChange,
  onRecenterPress,
}: InteractiveSlippyMapProps): React.JSX.Element {
  const { colors: _tc } = useThemeColors();
  const s = useThemedStyles(_create_s);
  const safeZoom = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Math.round(zoom)));

  const validCenter = isValidLatLng(center) ? center : null;
  const validPin = isValidLatLng(pin) ? pin : null;
  const validSecondary = isValidLatLng(secondaryPin) ? secondaryPin : null;
  const activeFocus = validCenter || validPin || validSecondary || null;
  const validRoutePts = useMemo(() => routePoints.filter(isValidLatLng), [routePoints]);
  const mapsSdk = getSafeReactNativeMaps();
  const mapRef = useRef<any>(null);
  const lastFocusKeyRef = useRef<string | null>(null);
  const lastZoomRef = useRef<number>(safeZoom);
  const lastRadiusRef = useRef<number>(radiusKm);

  const initialRegion = useMemo(() => {
    if (!activeFocus) return null;
    const deltas = radiusKmToRegionDeltas(radiusKm, activeFocus.latitude);
    return {
      latitude: activeFocus.latitude,
      longitude: activeFocus.longitude,
      ...deltas,
    };
    // Initial camera mount only — updates animate imperatively via mapRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(activeFocus)]);

  const focusLat = validCenter?.latitude ?? validPin?.latitude ?? validSecondary?.latitude ?? null;
  const focusLng = validCenter?.longitude ?? validPin?.longitude ?? validSecondary?.longitude ?? null;
  const focusKey =
    focusLat !== null && focusLng !== null ? `${focusLat.toFixed(5)},${focusLng.toFixed(5)}` : null;

  useEffect(() => {
    if (!mapRef.current || focusLat === null || focusLng === null || !focusKey) return;
    if (lastFocusKeyRef.current === focusKey && lastRadiusRef.current === radiusKm) return;
    const deltas = radiusKmToRegionDeltas(radiusKm, focusLat);
    if (lastFocusKeyRef.current !== null) {
      mapRef.current.animateToRegion?.(
        { latitude: focusLat, longitude: focusLng, ...deltas },
        280,
      );
    }
    lastFocusKeyRef.current = focusKey;
    lastRadiusRef.current = radiusKm;
  }, [focusKey, focusLat, focusLng, radiusKm]);

  useEffect(() => {
    if (!mapRef.current || lastZoomRef.current === safeZoom) return;
    lastZoomRef.current = safeZoom;
    if (focusLat === null || focusLng === null) return;
    const span = Math.max(0.002, Math.min(20, 360 / Math.pow(2, safeZoom)));
    const cosLat = Math.max(0.2, Math.cos((focusLat * Math.PI) / 180));
    mapRef.current.animateToRegion?.(
      {
        latitude: focusLat,
        longitude: focusLng,
        latitudeDelta: span,
        longitudeDelta: span / cosLat,
      },
      220,
    );
  }, [safeZoom, focusLat, focusLng]);

  const externalUrl = activeFocus
    ? buildGoogleMapsDirectionsUrl({
        latitude: (validSecondary || activeFocus).latitude,
        longitude: (validSecondary || activeFocus).longitude,
      })
    : null;

  const MapView = mapsSdk?.default;
  const Marker = mapsSdk?.Marker;
  const Circle = mapsSdk?.Circle;
  const Polyline = mapsSdk?.Polyline;

  return (
    <View style={s.container}>
      {MapView && initialRegion ? (
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          provider={mapsSdk.PROVIDER_GOOGLE}
          initialRegion={initialRegion}
          showsCompass={false}
          toolbarEnabled={false}
          onPress={(e: any) => {
            const coord = e?.nativeEvent?.coordinate;
            if (isValidLatLng(coord)) {
              onPinChange({
                latitude: Number(coord.latitude.toFixed(6)),
                longitude: Number(coord.longitude.toFixed(6)),
              });
            }
          }}
          onRegionChangeComplete={(next: any) => {
            if (isValidLatLng(next)) {
              const nextKey = `${next.latitude.toFixed(5)},${next.longitude.toFixed(5)}`;
              lastFocusKeyRef.current = nextKey;
              onCenterChange({
                latitude: Number(next.latitude.toFixed(6)),
                longitude: Number(next.longitude.toFixed(6)),
              });
            }
          }}
        >
          {validRoutePts.length >= 2 && Polyline && (
            <Polyline coordinates={validRoutePts} strokeColor="#0284C7" strokeWidth={3} />
          )}
          {validPin && Circle && radiusKm > 0 && (
            <Circle
              center={validPin}
              radius={Math.min(Math.max(radiusKm, 0.5), 50) * 1000}
              fillColor="rgba(212,175,55,0.16)"
              strokeColor="rgba(212,175,55,0.85)"
              strokeWidth={2}
            />
          )}
          {validPin && Marker && (
            <Marker coordinate={validPin} title="Pinned Location" pinColor="#D4AF37" />
          )}
          {validSecondary && Marker && (
            <Marker coordinate={validSecondary} title="Meeting Venue" pinColor="#0284C7" />
          )}
        </MapView>
      ) : (
        <View style={s.fallbackCenter}>
          <Icon
            name={activeFocus ? 'map' : 'gps-not-fixed'}
            size={36}
            color={activeFocus ? _tc.gold : _tc.textMuted}
          />
          <Text style={s.fallbackTitle}>
            {activeFocus ? 'Address-only Google Maps preview' : 'Waiting for GPS fix or venue pin'}
          </Text>
          <Text style={s.fallbackSub}>
            {!mapsSdk
              ? 'Native Google Maps SDK key is not enabled in this build. Use Recenter GPS to save coordinates or Open in Google Maps for navigation.'
              : 'Enable location permission or select a venue to center the Google Map.'}
          </Text>
          {activeFocus && (
            <Text style={s.coordReadout}>
              {activeFocus.latitude.toFixed(5)}, {activeFocus.longitude.toFixed(5)}
            </Text>
          )}
          {externalUrl && (
            <TouchableOpacity
              accessibilityRole="button"
              style={s.openBtn}
              onPress={() => Linking.openURL(externalUrl).catch(() => {})}
            >
              <Icon name="directions" size={16} color={_tc.onGold} />
              <Text style={s.openBtnText}>Open in Google Maps</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Controls */}
      <View style={s.controlsCol}>
        {MapView && (
          <>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Zoom in map"
              style={s.ctrlBtn}
              onPress={() => onZoomChange(Math.min(MAX_MAP_ZOOM, safeZoom + 1))}
              disabled={safeZoom >= MAX_MAP_ZOOM}
            >
              <Icon name="add" size={20} color={safeZoom >= MAX_MAP_ZOOM ? _tc.textMuted : _tc.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Zoom out map"
              style={s.ctrlBtn}
              onPress={() => onZoomChange(Math.max(MIN_MAP_ZOOM, safeZoom - 1))}
              disabled={safeZoom <= MIN_MAP_ZOOM}
            >
              <Icon name="remove" size={20} color={safeZoom <= MIN_MAP_ZOOM ? _tc.textMuted : _tc.textPrimary} />
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Recenter map"
          style={[s.ctrlBtn, s.recenterBtn]}
          onPress={() => {
            if (mapRef.current && focusLat !== null && focusLng !== null) {
              const deltas = radiusKmToRegionDeltas(radiusKm, focusLat);
              mapRef.current.animateToRegion?.(
                { latitude: focusLat, longitude: focusLng, ...deltas },
                280,
              );
            }
            onRecenterPress();
          }}
        >
          <Icon name="my-location" size={18} color={_tc.gold} />
        </TouchableOpacity>
      </View>

      {/* Hint pill */}
      <View style={s.hintPill} pointerEvents="none">
        <Text style={s.hintText}>
          {hintOverride ||
            (validPin
              ? `${validPin.latitude.toFixed(4)}, ${validPin.longitude.toFixed(4)} • ${radiusKm} km radius`
              : 'Use GPS or tap Google Map to set service center')}
        </Text>
      </View>
    </View>
  );
}

const _create_s = (_tc: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: _tc.secondaryBg,
      overflow: 'hidden',
      position: 'relative',
    },
    fallbackCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 28,
      gap: 10,
      backgroundColor: _tc.secondaryBg,
    },
    fallbackTitle: {
      fontFamily: fontFamily.interSemiBold,
      fontSize: 15,
      color: _tc.textPrimary,
      textAlign: 'center',
    },
    fallbackSub: {
      fontFamily: fontFamily.interRegular,
      fontSize: 12,
      color: _tc.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    coordReadout: {
      fontFamily: fontFamily.interMedium,
      fontSize: 12,
      color: _tc.gold,
    },
    openBtn: {
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: _tc.gold,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 999,
    },
    openBtnText: {
      fontFamily: fontFamily.interSemiBold,
      fontSize: 12,
      color: _tc.onGold,
    },
    controlsCol: {
      position: 'absolute',
      right: 12,
      top: 112,
      gap: 8,
      zIndex: 20,
    },
    ctrlBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: _tc.glassBg,
      borderWidth: 1,
      borderColor: _tc.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recenterBtn: {
      borderColor: 'rgba(212,175,55,0.45)',
      marginTop: 4,
    },
    hintPill: {
      position: 'absolute',
      bottom: 12,
      left: 16,
      right: 16,
      backgroundColor: _tc.glassBg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: _tc.hairline,
      paddingHorizontal: 12,
      paddingVertical: 8,
      alignItems: 'center',
    },
    hintText: {
      fontFamily: fontFamily.interMedium,
      fontSize: 12,
      color: _tc.textSecondary,
      textAlign: 'center',
    },
  });
