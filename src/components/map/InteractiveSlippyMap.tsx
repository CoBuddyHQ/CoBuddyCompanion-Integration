import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
  LayoutChangeEvent,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import {
  computeVisibleTiles,
  LatLng,
  latLngToWorldPixel,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  radiusKmToPixels,
  TILE_SIZE,
  worldPixelToLatLng,
} from './mapGeometry';

export interface InteractiveSlippyMapProps {
  center: LatLng;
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
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const [size, setSize] = useState({ width: 360, height: 420 });
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});
  const panStartPxRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  const safeZoom = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Math.round(zoom)));

  const tiles = useMemo(
    () =>
      computeVisibleTiles(
        center.latitude,
        center.longitude,
        safeZoom,
        size.width,
        size.height,
      ),
    [center.latitude, center.longitude, safeZoom, size.width, size.height],
  );

  const pinScreenPos = useMemo(() => {
    const target = pin || center;
    const centerPx = latLngToWorldPixel(center.latitude, center.longitude, safeZoom);
    const targetPx = latLngToWorldPixel(target.latitude, target.longitude, safeZoom);
    return {
      left: size.width / 2 + (targetPx.x - centerPx.x),
      top: size.height / 2 + (targetPx.y - centerPx.y),
    };
  }, [pin, center, safeZoom, size.width, size.height]);

  const secondaryPinPos = useMemo(() => {
    if (!secondaryPin) return null;
    const centerPx = latLngToWorldPixel(center.latitude, center.longitude, safeZoom);
    const targetPx = latLngToWorldPixel(secondaryPin.latitude, secondaryPin.longitude, safeZoom);
    return {
      left: size.width / 2 + (targetPx.x - centerPx.x),
      top: size.height / 2 + (targetPx.y - centerPx.y),
    };
  }, [secondaryPin, center, safeZoom, size.width, size.height]);

  const routeSegments = useMemo(() => {
    const pts = routePoints.length >= 2 ? routePoints : pin && secondaryPin ? [pin, secondaryPin] : [];
    if (pts.length < 2) return [];
    const centerPx = latLngToWorldPixel(center.latitude, center.longitude, safeZoom);
    const toLocal = (pt: LatLng) => {
      const px = latLngToWorldPixel(pt.latitude, pt.longitude, safeZoom);
      return { x: size.width / 2 + (px.x - centerPx.x), y: size.height / 2 + (px.y - centerPx.y) };
    };
    const step = Math.max(1, Math.floor(pts.length / 40));
    const segs: Array<{ key: string; left: number; top: number; width: number; angleDeg: number }> = [];
    for (let i = 0; i < pts.length - step; i += step) {
      const a = toLocal(pts[i]);
      const b = toLocal(pts[Math.min(i + step, pts.length - 1)]);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1) continue;
      segs.push({
        key: `rseg-${i}`,
        left: (a.x + b.x) / 2 - len / 2,
        top: (a.y + b.y) / 2 - 1.5,
        width: len,
        angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
      });
    }
    return segs;
  }, [routePoints, pin, secondaryPin, center, safeZoom, size.width, size.height]);

  const radiusPx = useMemo(
    () => radiusKmToPixels(radiusKm, (pin || center).latitude, safeZoom),
    [radiusKm, pin, center, safeZoom],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
        onPanResponderGrant: () => {
          panStartPxRef.current = latLngToWorldPixel(
            center.latitude,
            center.longitude,
            safeZoom,
          );
          movedRef.current = false;
        },
        onPanResponderMove: (_, gs) => {
          if (Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4) {
            movedRef.current = true;
          }
          if (!panStartPxRef.current) return;
          const next = worldPixelToLatLng(
            panStartPxRef.current.x - gs.dx,
            panStartPxRef.current.y - gs.dy,
            safeZoom,
          );
          onCenterChange(next);
        },
        onPanResponderRelease: (evt) => {
          if (!movedRef.current) {
            const { locationX, locationY } = evt.nativeEvent;
            if (typeof locationX === 'number' && typeof locationY === 'number') {
              const centerPx = latLngToWorldPixel(
                center.latitude,
                center.longitude,
                safeZoom,
              );
              const clicked = worldPixelToLatLng(
                centerPx.x + (locationX - size.width / 2),
                centerPx.y + (locationY - size.height / 2),
                safeZoom,
              );
              onPinChange(clicked);
            }
          }
          panStartPxRef.current = null;
        },
      }),
    [center.latitude, center.longitude, safeZoom, size.width, size.height, onCenterChange, onPinChange],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setSize({ width, height });
    }
  };

  const circleDiameter = Math.max(24, radiusPx * 2);

  return (
    <View style={s.container} onLayout={handleLayout}>
      {/* Offline fallback grid underneath tiles */}
      <View style={s.gridUnderlay} pointerEvents="none">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <View key={`h${i}`} style={[s.gridH, { top: `${i * 15 + 5}%` as any }]} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <View key={`v${i}`} style={[s.gridV, { left: `${i * 15 + 5}%` as any }]} />
        ))}
      </View>

      {/* Slippy tiles */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles.map((tile) =>
          failedTiles[tile.key] ? null : (
            <Image
              key={tile.key}
              source={{
                uri: tile.url,
                headers: { 'User-Agent': 'CoBuddyCompanionApp/1.0 (+https://github.com/CoBuddyHQ)' },
              }}
              onError={() =>
                setFailedTiles((prev) =>
                  prev[tile.key] ? prev : { ...prev, [tile.key]: true },
                )
              }
              style={{
                position: 'absolute',
                left: tile.left,
                top: tile.top,
                width: TILE_SIZE + 1,
                height: TILE_SIZE + 1,
              }}
              resizeMode="cover"
            />
          ),
        )}
      </View>

      {/* Interactive gesture canvas + coverage circle + pin */}
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
        {pin && (
          <View
            pointerEvents="none"
            style={[
              s.coverageCircle,
              {
                width: circleDiameter,
                height: circleDiameter,
                borderRadius: circleDiameter / 2,
                left: pinScreenPos.left - circleDiameter / 2,
                top: pinScreenPos.top - circleDiameter / 2,
              },
            ]}
          />
        )}

        <View
          pointerEvents="none"
          style={[
            s.pinWrap,
            {
              left: pinScreenPos.left - 18,
              top: pinScreenPos.top - 36,
            },
          ]}
        >
          <Icon
            name={pin ? 'location-on' : 'add-location-alt'}
            size={36}
            color={pin ? _tc.gold : _tc.textMuted}
          />
        </View>
      </View>

      {/* Zoom & recenter controls */}
      <View style={s.controlsCol}>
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
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Recenter map"
          style={[s.ctrlBtn, s.recenterBtn]}
          onPress={onRecenterPress}
        >
          <Icon name="my-location" size={18} color={_tc.gold} />
        </TouchableOpacity>
      </View>

      {/* Route polyline & optional secondary venue pin */}
      {routeSegments.map((seg) => (
        <View
          key={seg.key}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: seg.left,
            top: seg.top,
            width: seg.width,
            height: 3,
            backgroundColor: '#38BDF8',
            opacity: 0.9,
            transform: [{ rotate: `${seg.angleDeg}deg` }],
          }}
        />
      ))}
      {secondaryPinPos && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: secondaryPinPos.left - 14, top: secondaryPinPos.top - 28 }}
        >
          <Icon name="place" size={28} color="#38BDF8" />
        </View>
      )}

      {/* Attribution / interaction hint */}
      <View style={s.hintPill} pointerEvents="none">
        <Text style={s.hintText}>
          {hintOverride ||
            (pin
              ? `${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)} • ${radiusKm} km radius`
              : 'Drag to pan • Tap map to set service center')}
        </Text>
      </View>
    </View>
  );
}

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          container: {
            flex: 1,
            backgroundColor: _tc.secondaryBg,
            overflow: 'hidden',
            position: 'relative',
          },
          gridUnderlay: {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          },
          gridH: {
            position: 'absolute',
            left: 0,
            right: 0,
            height: 1,
            backgroundColor: 'rgba(212,175,55,0.06)',
          },
          gridV: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: 1,
            backgroundColor: 'rgba(212,175,55,0.06)',
          },
          coverageCircle: {
            position: 'absolute',
            backgroundColor: 'rgba(212,175,55,0.16)',
            borderWidth: 2,
            borderColor: 'rgba(212,175,55,0.85)',
          },
          pinWrap: {
            position: 'absolute',
            width: 36,
            height: 36,
            alignItems: 'center',
            justifyContent: 'flex-end',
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
