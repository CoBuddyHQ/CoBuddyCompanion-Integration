/**
 * TravelRadiusPreferenceScreen (CPN-185)
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  GestureResponderEvent,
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
import { useProfileStore } from '../../store/slices/profileStore';

const MIN_RADIUS_KM = 1;
const MAX_RADIUS_KM = 25;
const QUICK_PILLS = [
  { label: '5 km', v: 5 },
  { label: '10 km', v: 10 },
  { label: '25 km', v: 25 },
];

export function TravelRadiusPreferenceScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const profile = useProfileStore((s) => s.profile);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const initialKm = Math.min(
    MAX_RADIUS_KM,
    Math.max(MIN_RADIUS_KM, Math.round(Number(profile?.travelRadius) || 10)),
  );
  const [km, setKm] = useState<number>(initialKm);
  const [trackWidth, setTrackWidth] = useState<number>(280);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchProfile(true);
  }, [fetchProfile]);

  useEffect(() => {
    if (typeof profile?.travelRadius === 'number' && Number.isFinite(profile.travelRadius)) {
      setKm(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, Math.round(profile.travelRadius))));
    }
  }, [profile?.travelRadius]);

  const updateFromTouch = (evt: GestureResponderEvent) => {
    if (trackWidth <= 0) return;
    const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / trackWidth));
    const next = Math.round(MIN_RADIUS_KM + ratio * (MAX_RADIUS_KM - MIN_RADIUS_KM));
    setKm(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, next)));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateProfile({ travelRadius: km });
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(
        t('common.error', 'Error'),
        e?.message || 'Unable to save travel radius. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const pct = (km - MIN_RADIUS_KM) / (MAX_RADIUS_KM - MIN_RADIUS_KM);
  const areasCount = Array.isArray(profile?.serviceAreas) ? profile.serviceAreas.length : 0;
  const centerText = profile?.serviceCenter
    ? `${profile.serviceCenter.latitude.toFixed(3)}, ${profile.serviceCenter.longitude.toFixed(3)}`
    : 'Not pinned yet (tap Service Map)';

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          style={s.hBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}>{t('profile.travel_radius', 'Travel Radius')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void handleSave()}
          style={s.hBtn}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={s.saveText}>{t('common.save', 'Save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.banner}>
          <Icon name="info-outline" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={s.bannerText}>
            A larger radius matches you with <Text style={s.bannerBold}>more bookings</Text>, while keeping your travel manageable.
          </Text>
        </View>

        <View style={s.kmWrap}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Decrease travel radius"
            style={s.stepBtn}
            onPress={() => setKm((prev) => Math.max(MIN_RADIUS_KM, prev - 1))}
          >
            <Icon name="remove" size={22} color={_tc.textPrimary} />
          </TouchableOpacity>
          <View style={s.kmCenter}>
            <Text style={s.kmVal}>{km}</Text>
            <Text style={s.kmUnit}>{t('profile.km', 'km')}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Increase travel radius"
            style={s.stepBtn}
            onPress={() => setKm((prev) => Math.min(MAX_RADIUS_KM, prev + 1))}
          >
            <Icon name="add" size={22} color={_tc.textPrimary} />
          </TouchableOpacity>
        </View>
        <Text style={s.kmSub}>{t('profile.from_your_home_location', 'from your service center')}</Text>

        <View
          style={s.sliderContainer}
          onLayout={(e) => {
            if (e.nativeEvent.layout.width > 0) setTrackWidth(e.nativeEvent.layout.width);
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={updateFromTouch}
          onResponderMove={updateFromTouch}
          onResponderRelease={updateFromTouch}
        >
          <View pointerEvents="none" style={s.track}>
            <View style={[s.fill, { width: `${pct * 100}%` }]} />
          </View>
          <View pointerEvents="none" style={[s.thumb, { left: `${pct * 100}%` as any, marginLeft: -14 }]}>
            <View style={s.thumbCore} />
          </View>
          <View pointerEvents="none" style={s.trackLabels}>
            <Text style={s.trackEdge}>1 km</Text>
            <Text style={s.trackEdge}>25 km</Text>
          </View>
        </View>

        <View style={s.pills}>
          {QUICK_PILLS.map((o) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={o.v}
              style={[s.pill, km === o.v && s.pillOn]}
              onPress={() => setKm(o.v)}
              activeOpacity={0.75}
            >
              <Text style={[s.pillTxt, km === o.v && s.pillTxtOn]}>{o.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.card}>
          {[
            {
              icon: 'directions-walk',
              label: 'Estimated travel time',
              value: `~${Math.round(km * 4)} mins`,
            },
            {
              icon: 'place',
              label: 'Service center coordinates',
              value: centerText,
            },
            {
              icon: 'map',
              label: 'Selected service areas',
              value: areasCount > 0 ? `${areasCount} area(s)` : 'City default',
            },
          ].map((r) => (
            <View key={r.label} style={s.cardRow}>
              <View style={s.cardIcon}>
                <Icon name={r.icon as any} size={16} color={_tc.gold} />
              </View>
              <Text style={s.cardLabel}>{r.label}</Text>
              <Text style={s.cardVal}>{r.value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
export default TravelRadiusPreferenceScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: _tc.hairline,
          },
          hBtn: { minWidth: 48, alignItems: 'center' },
          hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
          saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          scroll: { flex: 1 },
          content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxxl },
          banner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.22)',
            padding: spacing.md,
            marginBottom: spacing.xl,
          },
          bannerText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 20 },
          bannerBold: { fontFamily: fontFamily.interBold, color: _tc.gold },
          kmWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, marginBottom: 4 },
          stepBtn: {
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.hairline,
            alignItems: 'center',
            justifyContent: 'center',
          },
          kmCenter: { flexDirection: 'row', alignItems: 'flex-end' },
          kmVal: { fontFamily: fontFamily.playfairBold, fontSize: 72, color: _tc.gold, lineHeight: 80 },
          kmUnit: { fontFamily: fontFamily.interBold, fontSize: 22, color: _tc.textMuted, paddingBottom: 12, marginLeft: 6 },
          kmSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, textAlign: 'center', marginBottom: spacing.xl },
          sliderContainer: { height: 56, justifyContent: 'center', marginBottom: spacing.sm, position: 'relative' },
          track: { height: 6, backgroundColor: _tc.elevatedSurface, borderRadius: 3, overflow: 'hidden' },
          fill: { height: 6, backgroundColor: _tc.gold, borderRadius: 3 },
          thumb: {
            position: 'absolute',
            top: 14,
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: _tc.gold,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: _tc.gold,
            shadowOpacity: 0.5,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 0 },
          },
          thumbCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: _tc.rootBg },
          trackLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
          trackEdge: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },
          pills: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', marginBottom: spacing.xl },
          pill: {
            flex: 1,
            alignItems: 'center',
            paddingVertical: 10,
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl,
            borderWidth: 1.5,
            borderColor: _tc.hairline,
          },
          pillOn: { backgroundColor: 'rgba(214,168,79,0.12)', borderColor: _tc.gold },
          pillTxt: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary, textAlign: 'center' },
          pillTxtOn: { color: _tc.gold },
          card: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: _tc.hairline,
            padding: spacing.md,
            gap: spacing.sm,
          },
          cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
          cardIcon: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: 'rgba(214,168,79,0.10)',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          },
          cardLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1 },
          cardVal: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textPrimary, flexShrink: 1, textAlign: 'right', maxWidth: '52%' },
        });
