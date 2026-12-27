/**
 * ServiceAreaMapScreen (CPN-186)
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useProfileStore } from '../../store/slices/profileStore';
import { InteractiveSlippyMap } from '../../components/map/InteractiveSlippyMap';
import {
  LatLng,
  resolveCityViewportCenter,
} from '../../components/map/mapGeometry';
import { requestLocationAccess } from '../../services/devicePermissions';
import { getCurrentDeviceLocation } from '../../services/deviceLocation';

export function ServiceAreaMapScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const profile = useProfileStore((s) => s.profile);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const savedCenter: LatLng | null =
    profile?.serviceCenter &&
    typeof profile.serviceCenter.latitude === 'number' &&
    typeof profile.serviceCenter.longitude === 'number'
      ? {
          latitude: profile.serviceCenter.latitude,
          longitude: profile.serviceCenter.longitude,
        }
      : null;

  const [pin, setPin] = useState<LatLng | null>(savedCenter);
  const [center, setCenter] = useState<LatLng | null>(
    savedCenter || resolveCityViewportCenter(profile?.city),
  );
  const [zoom, setZoom] = useState<number>(12);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const userMovedPinRef = React.useRef(false);

  useEffect(() => {
    void fetchProfile(true);
  }, [fetchProfile]);

  useEffect(() => {
    if (
      profile?.serviceCenter &&
      typeof profile.serviceCenter.latitude === 'number' &&
      typeof profile.serviceCenter.longitude === 'number'
    ) {
      const next = {
        latitude: profile.serviceCenter.latitude,
        longitude: profile.serviceCenter.longitude,
      };
      setPin((prev) => (userMovedPinRef.current && prev ? prev : prev || next));
      setCenter((prev) => (userMovedPinRef.current && prev ? prev : prev ?? next));
    }
  }, [profile?.serviceCenter?.latitude, profile?.serviceCenter?.longitude]);

  const radiusKm = Math.max(1, Number(profile?.travelRadius) || 10);
  const areas = Array.isArray(profile?.serviceAreas) ? profile.serviceAreas : [];
  const hasUnsavedCenterChanges =
    Boolean(pin) &&
    (!savedCenter ||
      Math.abs(pin!.latitude - savedCenter.latitude) > 0.0001 ||
      Math.abs(pin!.longitude - savedCenter.longitude) > 0.0001);

  const handleRecenter = async () => {
    if (locating) return;
    setLocating(true);
    setStatusMessage(null);
    try {
      const perm = await requestLocationAccess();
      if (perm === 'granted' || perm === 'limited') {
        const coords = await getCurrentDeviceLocation(10_000);
        const gpsPoint = {
          latitude: Number(coords.latitude.toFixed(6)),
          longitude: Number(coords.longitude.toFixed(6)),
        };
        setCenter(gpsPoint);
        setPin(gpsPoint);
        setZoom(13);
        setStatusMessage('Centered on current GPS. Tap Save Coverage to publish.');
        return;
      }
      if (perm === 'blocked') {
        Alert.alert(
          'Location Permission Needed',
          'Enable foreground location permission in Settings to center on your current position, or tap the map directly.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
          ],
        );
      } else {
        setStatusMessage('Location permission declined. Tap directly on the map to place your pin.');
      }
      if (pin || savedCenter) {
        setCenter(pin || savedCenter!);
      }
    } catch (e: any) {
      if (pin || savedCenter) {
        setCenter(pin || savedCenter!);
      }
      setStatusMessage(e?.message || 'Unable to fetch GPS. Tap the map to place your service center.');
    } finally {
      setLocating(false);
    }
  };

  const handleSaveCoverage = async () => {
    if (saving || !pin) {
      if (!pin) {
        Alert.alert('Select Service Center', 'Tap anywhere on the map or use Recenter GPS to place your service center pin first.');
      }
      return;
    }
    setSaving(true);
    setStatusMessage(null);
    try {
      await updateProfile({
        serviceCenter: {
          latitude: pin.latitude,
          longitude: pin.longitude,
          label: profile?.city || areas[0] || 'Service Center',
        },
        travelRadius: radiusKm,
      });
      setStatusMessage('Service area center saved to server.');
    } catch (e: any) {
      Alert.alert(
        t('common.error', 'Error'),
        e?.message || 'Unable to save service map center. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          style={s.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}>{t('profile.service_map', 'Service Map')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Use current GPS"
          style={s.gpsChip}
          onPress={handleRecenter}
          disabled={locating}
        >
          {locating ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Icon name="gps-fixed" size={18} color={_tc.gold} />
          )}
        </TouchableOpacity>
      </View>

      <View style={s.mapArea}>
        <InteractiveSlippyMap
          center={center}
          pin={pin}
          radiusKm={radiusKm}
          zoom={zoom}
          onCenterChange={setCenter}
          onPinChange={(nextPin) => {
            userMovedPinRef.current = true;
            setPin(nextPin);
            setStatusMessage('Service center moved. Tap Save Coverage to confirm.');
          }}
          onZoomChange={setZoom}
          onRecenterPress={() => void handleRecenter()}
        />
      </View>

      <View style={s.bottomCard}>
        {statusMessage ? (
          <View style={s.statusBanner}>
            <Icon name="info-outline" size={15} color={_tc.gold} />
            <Text style={s.statusBannerText}>{statusMessage}</Text>
          </View>
        ) : null}

        <View style={s.radiusRow}>
          <View style={s.radiusIconWrap}>
            <Icon name="radio-button-checked" size={20} color={_tc.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.radiusLabel}>
              {t('profile.current_coverage_radius', 'Current coverage radius')}
            </Text>
            <Text style={s.radiusValue}>{radiusKm} km</Text>
            <Text style={s.coordSub}>
              {pin
                ? `Center: ${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}`
                : 'Service center not set yet — tap map to choose'}
            </Text>
          </View>
          <View style={s.areasBadge}>
            <Text style={s.areasBadgeText}>
              {areas.length} {areas.length === 1 ? 'area' : 'areas'}
            </Text>
          </View>
        </View>

        {areas.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.areaChipsRow}
          >
            {areas.map((a) => (
              <View key={a} style={s.areaChip}>
                <Text style={s.areaChipText}>{a}</Text>
              </View>
            ))}
          </ScrollView>
        ) : null}

        <View style={s.actionsRow}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[s.secondaryBtn, !hasUnsavedCenterChanges && !pin && s.btnDisabled]}
            onPress={() => void handleSaveCoverage()}
            disabled={saving || !pin}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color={_tc.gold} />
            ) : (
              <>
                <Icon name="save" size={17} color={_tc.gold} style={{ marginRight: 6 }} />
                <Text style={s.secondaryBtnText}>
                  {hasUnsavedCenterChanges ? 'Save Coverage' : 'Saved on Server'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={s.adjustBtn}
            onPress={() => navigation.navigate(Routes.TRAVEL_RADIUS_PREFERENCE)}
            activeOpacity={0.85}
          >
            <Icon name="tune" size={17} color={_tc.onGold} style={{ marginRight: 6 }} />
            <Text style={s.adjustBtnText}>
              {t('profile.adjust_radius', 'Adjust Radius')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
export default ServiceAreaMapScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            backgroundColor: _tc.glassBg,
            borderBottomWidth: 1,
            borderBottomColor: _tc.hairline,
            zIndex: 20,
          },
          backBtn: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: _tc.subtleTint,
            alignItems: 'center',
            justifyContent: 'center',
          },
          hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
          gpsChip: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          mapArea: { flex: 1, overflow: 'hidden' },
          bottomCard: {
            backgroundColor: _tc.rootBg,
            borderTopLeftRadius: radius.xxl,
            borderTopRightRadius: radius.xxl,
            padding: spacing.lg,
            paddingBottom: spacing.xl,
            borderTopWidth: 1,
            borderTopColor: _tc.hairline,
          },
          statusBanner: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: 'rgba(214,168,79,0.1)',
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: 8,
            marginBottom: spacing.md,
          },
          statusBannerText: {
            flex: 1,
            fontFamily: fontFamily.interMedium,
            fontSize: 12,
            color: _tc.gold,
          },
          radiusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
          radiusIconWrap: {
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: 'rgba(214,168,79,0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          radiusLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          radiusValue: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary },
          coordSub: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textSecondary, marginTop: 2 },
          areasBadge: {
            backgroundColor: 'rgba(214,168,79,0.12)',
            borderRadius: radius.full,
            paddingHorizontal: spacing.md,
            paddingVertical: 6,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.25)',
          },
          areasBadgeText: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.gold },
          areaChipsRow: { gap: 8, paddingBottom: spacing.md },
          areaChip: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.full,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderWidth: 1,
            borderColor: _tc.hairline,
          },
          areaChipText: { fontFamily: fontFamily.interMedium, fontSize: 11, color: _tc.textSecondary },
          actionsRow: { flexDirection: 'row', gap: spacing.sm },
          secondaryBtn: {
            flex: 1,
            height: 50,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: _tc.gold,
            backgroundColor: 'rgba(214,168,79,0.08)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          },
          secondaryBtnText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.gold },
          btnDisabled: { opacity: 0.5 },
          adjustBtn: {
            flex: 1,
            height: 50,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: _tc.gold,
            borderRadius: radius.md,
          },
          adjustBtnText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.onGold },
        });
