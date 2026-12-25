 /**
* EditCategoriesScreen (CPN-138)
*/
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, StatusBar, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useProfileStore } from '../../store/slices/profileStore';
import { useTranslation } from "react-i18next";
import { categorySelectionLimits, categorySelectionValid, categoryChoicesWithSaved } from '../../config/categorySelection';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

interface Category {id: string;label: string;icon: string;}

export function EditCategoriesScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const admin = useAdminConfig();

  React.useEffect(() => {
    MasterDataService.fetchMasterData(false).catch(() => {});
  }, []);

  const {max: MAX_SELECT} = categorySelectionLimits();

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [selected, setSelected] = useState<string[]>(profile?.categories ?? []);
  const [saving, setSaving] = useState(false);
  const CATEGORIES: Category[] = React.useMemo(
    () => categoryChoicesWithSaved(admin.categoryDetails, selected),
    [admin.categoryDetails, selected],
  );

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      setSelected((s) => s.filter((x) => x !== id));
    } else if (selected.length < MAX_SELECT) {
      setSelected((s) => [...s, id]);
    }
  };

  const handleSave = async () => {
    if (saving || !categorySelectionValid(selected)) return;
    setSaving(true);
    try {
      await updateProfile({ categories: selected });
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(t('common.error', 'Error'), e?.message || 'Unable to save categories. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}> {t('profile.edit_categories')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.headerBtn} disabled={saving || !categorySelectionValid(selected)}>
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={[s.saveText, !categorySelectionValid(selected) && { opacity: 0.4 }]}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.subtitle}> {t('profile.select_up_to')} {MAX_SELECT}  {t('profile.categories_you_specialise_in')} </Text>

        {/* Selection counter */}
        <View style={s.counterRow}>
          <View style={[s.counterBadge, selected.length >= MAX_SELECT && s.counterBadgeFull]}>
            <Text style={[s.counterText, selected.length >= MAX_SELECT && s.counterTextFull]}>
              {selected.length}/{MAX_SELECT}  {t('profile.selected')} </Text>
          </View>
          {selected.length >= MAX_SELECT &&
          <Text style={s.limitNote}> {t('profile.maximum_reached_deselect_one_to_change')} </Text>
          }
        </View>

        {/* Pills grid */}
        <View style={s.grid}>
          {CATEGORIES.map((cat) => {
            const isActive = selected.includes(cat.id);
            const isDisabled = !isActive && selected.length >= MAX_SELECT;
            return (
              <TouchableOpacity accessibilityRole="button" key={cat.id}
              style={[s.pill, isActive && s.pillActive, isDisabled && s.pillDisabled]}
              onPress={() => toggle(cat.id)}
              disabled={saving || isDisabled} accessibilityState={{checked: isActive, disabled: saving || isDisabled}} activeOpacity={0.75}>
                <Icon name={cat.icon as any} size={16}
                color={isActive ? _tc.gold : isDisabled ? _tc.textMuted : _tc.textSecondary} />
                <Text style={[s.pillText, isActive && s.pillTextActive, isDisabled && s.pillTextDisabled]}>
                  {cat.label}
                </Text>
                {isActive && <Icon name="check" size={14} color={_tc.gold} />}
              </TouchableOpacity>);

          })}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default EditCategoriesScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline },
          headerBtn: { minWidth: 48, alignItems: 'center' },
          headerTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
          saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary,
            lineHeight: 20, marginBottom: spacing.md },
          counterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
          counterBadge: { backgroundColor: _tc.cardSurface, borderRadius: radius.full,
            borderWidth: 1, borderColor: _tc.hairline, paddingHorizontal: 12, paddingVertical: 4 },
          counterBadgeFull: { backgroundColor: 'rgba(214,168,79,0.12)', borderColor: 'rgba(214,168,79,0.35)' },
          counterText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted },
          counterTextFull: { color: _tc.gold },
          limitNote: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, flex: 1 },
          grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
          pill: { flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: _tc.cardSurface, borderRadius: radius.full,
            borderWidth: 1.5, borderColor: _tc.hairline,
            paddingHorizontal: spacing.md, paddingVertical: 10 },
          pillActive: { backgroundColor: 'rgba(214,168,79,0.10)', borderColor: _tc.gold },
          pillDisabled: { opacity: 0.40 },
          pillText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary },
          pillTextActive: { color: _tc.gold },
          pillTextDisabled: { color: _tc.textMuted }
        });