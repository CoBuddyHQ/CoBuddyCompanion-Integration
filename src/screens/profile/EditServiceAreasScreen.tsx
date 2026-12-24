 /**
* EditServiceAreasScreen (CPN-181)
*/
import React, { useState, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, StatusBar, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useProfileStore } from '../../store/slices/profileStore';
import { useAdminConfig } from '../../config/adminValues';
import { useTranslation } from "react-i18next";

const ALL_AREAS = ["Bandra", "Andheri", "Colaba", "Juhu", "Powai", "Dadar", "Kurla", "Thane", "Borivali", "Malad", "Goregaon", "Chembur", "Sion", "Worli", "Versova", "Vikhroli", "Mulund", "Kandivali", "Santacruz", "Vile Parle"] as any[];






// Nested component extraction: ItemSeparator was defined inside EditServiceAreasScreen render.
// It uses no parent state/props (only global `s.sep` style). Extracted to module level.
const ItemSeparator = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  return (<View style={s.sep} />);
};

export function EditServiceAreasScreen(): React.JSX.Element {
    const s = useThemedStyles(_create_s);
    const { colors: _tc, isDark: _isDark } = useThemeColors();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const admin = useAdminConfig();

  const [selected, setSelected] = useState<string[]>(() =>
    Array.from(
      new Set((profile?.serviceAreas ?? []).map((a) => String(a || '').trim()).filter(Boolean)),
    ),
  );
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);

  const areaPool = useMemo(() => {
    const cityName = (profile?.city || '').trim().toLowerCase();
    const matchedCity = cityName
      ? admin.cities.find((c) => c.name.trim().toLowerCase() === cityName)
      : undefined;
    const fromCity = matchedCity?.areas?.map((a) => a.name).filter(Boolean) ?? [];
    const fromAdminAreas = matchedCity
      ? admin.areas.filter((a) => a.cityId === matchedCity.id).map((a) => a.name).filter(Boolean)
      : admin.areas.map((a) => a.name).filter(Boolean);
    const merged = Array.from(new Set([...fromCity, ...fromAdminAreas, ...selected]));
    return merged.length > 0 ? merged : ALL_AREAS;
  }, [admin.cities, admin.areas, profile?.city, selected]);

  const filtered = useMemo(() =>
  areaPool.filter((a) => a.toLowerCase().includes(query.toLowerCase())),
  [areaPool, query]
  );

  const toggle = (area: string) => {
    setSelected((s) => {
      if (s.includes(area)) return s.filter((x) => x !== area);
      if (s.length >= 8) {
        Alert.alert(t('validation.maximum_limit_reached') || 'Maximum Limit Reached', t('validation.you_can_select_up_to_8_areas') || 'You can select up to 8 areas.');
        return s;
      }
      return [...s, area];
    });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateProfile({ serviceAreas: selected });
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(t('common.error', 'Error'), e?.message || 'Unable to update service areas. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item }: {item: string;}) => {
    const active = selected.includes(item);
    return (
      <TouchableOpacity accessibilityRole="button" style={s.row} onPress={() => toggle(item)} activeOpacity={0.75}>
        <View style={s.rowLeft}>
          <View style={[s.rowDot, active && s.rowDotActive]} />
          <Text style={[s.rowLabel, active && s.rowLabelActive]}>{item}</Text>
        </View>
        <Icon name={active ? 'check-circle' : 'radio-button-unchecked'}
        size={22} color={active ? _tc.gold : _tc.textMuted} />
      </TouchableOpacity>);

  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.hBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}> {t('profile.service_areas')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.hBtn} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={s.saveText}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={s.subtitle}> {t('profile.which_neighbourhoods_are_you_willing_to_travel_to')} </Text>

      {/* Search */}
      <View style={[s.searchWrap, focused && s.searchFocused]}>
        <Icon name="search" size={20} color={_tc.textMuted} />
        <TextInput style={s.searchInput} value={query} onChangeText={setQuery}
        placeholder={t('profile.search_areas')} placeholderTextColor={_tc.textMuted}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        selectionColor={_tc.gold} />
        {query.length > 0 &&
        <TouchableOpacity accessibilityRole="button" onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="cancel" size={18} color={_tc.textMuted} />
          </TouchableOpacity>
        }
      </View>

      {/* Count */}
      <View style={s.selectedBar}>
        <Icon name="location-on" size={14} color={_tc.gold} />
        <Text style={s.selectedText}>
          {selected.length === 0
            ? 'No areas selected yet (up to 8)'
            : `${selected.length} ${selected.length === 1 ? 'area' : 'areas'} selected (max 8)`}
        </Text>
      </View>

      <FlatList data={filtered} keyExtractor={(i) => i} renderItem={renderItem}
      contentContainerStyle={s.list} ItemSeparatorComponent={ItemSeparator}
      showsVerticalScrollIndicator={false} />

      {/* View on Map CTA */}
      <View style={s.footer}>
        <TouchableOpacity accessibilityRole="button" style={s.mapBtn}
        onPress={() => navigation.navigate(Routes.SERVICE_AREA_MAP)} activeOpacity={0.85}>
          <Icon name="map" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.mapBtnText}> {t('profile.view_on_map')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default EditServiceAreasScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: _tc.hairline },
  hBtn: { minWidth: 48, alignItems: 'center' },
  hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
  saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
  subtitle: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: _tc.borderSurface,
    marginHorizontal: spacing.lg, marginBottom: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: 10 },
  searchFocused: { borderColor: _tc.gold },
  searchInput: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 14,
    color: _tc.textPrimary, padding: 0 },
  selectedBar: { flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    backgroundColor: 'rgba(214,168,79,0.07)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(214,168,79,0.14)' },
  selectedText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: _tc.elevatedSurface },
  rowDotActive: { backgroundColor: _tc.gold },
  rowLabel: { fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textSecondary },
  rowLabelActive: { fontFamily: fontFamily.interSemiBold, color: _tc.textPrimary },
  sep: { height: 1, backgroundColor: _tc.subtleTint },
  footer: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
    borderTopWidth: 1, borderTopColor: _tc.hairline },
  mapBtn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: _tc.gold },
  mapBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
});