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
import { colors } from '../../theme/colors';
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
      <StatusBar barStyle="light-content" backgroundColor={colors.rootBg} />

      <View style={s.header}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          style={s.hBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}>{t('profile.travel_radius', 'Travel Radius')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void handleSave()}
          style={s.hBtn}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.gold} />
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
          <Icon name="info-outline" size={16} color={colors.gold} style={{ flexShrink: 0 }} />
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
            <Icon name="remove" size={22} color={colors.textPrimary} />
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
            <Icon name="add" size={22} color={colors.textPrimary} />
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
                <Icon name={r.icon as any} size={16} color={colors.gold} />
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

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.rootBg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  hBtn: { minWidth: 48, alignItems: 'center' },
  hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: colors.textPrimary },
  saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: colors.gold },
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
  bannerText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: colors.textSecondary, flex: 1, lineHeight: 20 },
  bannerBold: { fontFamily: fontFamily.interBold, color: colors.gold },
  kmWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, marginBottom: 4 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kmCenter: { flexDirection: 'row', alignItems: 'flex-end' },
  kmVal: { fontFamily: fontFamily.playfairBold, fontSize: 72, color: colors.gold, lineHeight: 80 },
  kmUnit: { fontFamily: fontFamily.interBold, fontSize: 22, color: colors.textMuted, paddingBottom: 12, marginLeft: 6 },
  kmSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: colors.textMuted, textAlign: 'center', marginBottom: spacing.xl },
  sliderContainer: { height: 56, justifyContent: 'center', marginBottom: spacing.sm, position: 'relative' },
  track: { height: 6, backgroundColor: colors.elevatedSurface, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.gold, borderRadius: 3 },
  thumb: {
    position: 'absolute',
    top: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.gold,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  thumbCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.rootBg },
  trackLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  trackEdge: { fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.textMuted },
  pills: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', marginBottom: spacing.xl },
  pill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: colors.cardSurface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  pillOn: { backgroundColor: 'rgba(214,168,79,0.12)', borderColor: colors.gold },
  pillTxt: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  pillTxtOn: { color: colors.gold },
  card: {
    backgroundColor: colors.cardSurface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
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
  cardLabel: { fontFamily: fontFamily.interRegular, fontSize: 13, color: colors.textSecondary, flex: 1 },
  cardVal: { fontFamily: fontFamily.interBold, fontSize: 13, color: colors.textPrimary, flexShrink: 1, textAlign: 'right', maxWidth: '52%' },
});
