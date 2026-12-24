 /**
* EditLanguagesScreen (CPN-139)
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
import { useProfileStore } from '../../store/slices/profileStore';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

const DEFAULT_LANGUAGES = ["English", "Hindi", "Hinglish", "Bengali", "Marathi", "Telugu", "Tamil", "Gujarati", "Urdu", "Kannada", "Odia", "Malayalam", "Punjabi", "French", "Spanish"] as any[];





// Nested component extraction: ItemSeparator was defined inside EditLanguagesScreen render.
// It uses no parent state/props (only global `s.sep` style). Extracted to module level.
const ItemSeparator = () => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  return (<View style={s.sep} />);
};

export function EditLanguagesScreen(): React.JSX.Element {
    const s = useThemedStyles(_create_s);
    const { colors: _tc, isDark: _isDark } = useThemeColors();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(false).catch(() => {});
  }, []);
  const ALL_LANGUAGES = useMemo(
    () =>
      admin.spokenLanguages.length > 0
        ? admin.spokenLanguages.map((l) => l.name)
        : DEFAULT_LANGUAGES,
    [admin.spokenLanguages],
  );

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [selected, setSelected] = useState<string[]>(profile?.languages ?? []);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() =>
  ALL_LANGUAGES.filter((l) => l.toLowerCase().includes(query.toLowerCase())),
  [ALL_LANGUAGES, query]
  );

  const toggle = (lang: string) => {
    setSelected((s) => s.includes(lang) ? s.filter((x) => x !== lang) : [...s, lang]);
  };

  const canSave = selected.length > 0;

  const handleSave = async () => {
    if (!canSave || saving) {return;}
    setSaving(true);
    try {
      await updateProfile({ languages: selected });
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(t('common.error', 'Error'), e?.message || 'Unable to save languages. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item }: {item: string;}) => {
    const isActive = selected.includes(item);
    return (
      <TouchableOpacity accessibilityRole="button" style={s.row} onPress={() => toggle(item)} activeOpacity={0.75}>
        <Text style={[s.rowLabel, isActive && s.rowLabelActive]}>{item}</Text>
        <Icon name={isActive ? 'check-circle' : 'radio-button-unchecked'}
        size={22} color={isActive ? _tc.gold : _tc.textMuted} />
      </TouchableOpacity>);

  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}> {t('profile.edit_languages')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.headerBtn} disabled={!canSave || saving}>
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={[s.saveText, !canSave && s.saveTextDisabled]}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={[s.searchWrap, focused && s.searchWrapFocused]}>
        <Icon name="search" size={20} color={_tc.textMuted} />
        <TextInput style={s.searchInput} value={query} onChangeText={setQuery}
        placeholder={t('profile.search_languages')} placeholderTextColor={_tc.textMuted}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        selectionColor={_tc.gold} />
        {query.length > 0 &&
        <TouchableOpacity accessibilityRole="button" onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="cancel" size={18} color={_tc.textMuted} />
          </TouchableOpacity>
        }
      </View>

      {/* Selected count */}
      {selected.length > 0 &&
      <View style={s.selectedBar}>
          <Icon name="translate" size={14} color={_tc.gold} />
          <Text style={s.selectedText}>
            {selected.length}  {t('profile.language')} {selected.length > 1 ? 's' : ''}  {t('profile.selected_1')} {selected.join(', ')}
          </Text>
        </View>
      }

      <FlatList data={filtered} keyExtractor={(i) => i} renderItem={renderItem}
      contentContainerStyle={s.list} ItemSeparatorComponent={ItemSeparator}
      showsVerticalScrollIndicator={false}
      ListEmptyComponent={
      <View style={s.empty}>
            <Icon name="search-off" size={32} color={_tc.textMuted} />
            <Text style={s.emptyText}> {t('profile.no_languages_found')} </Text>
          </View>
      } />
      
    </SafeAreaView>);

}
export default EditLanguagesScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: _tc.rootBg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: _tc.hairline },
  headerBtn: { minWidth: 48, alignItems: 'center' },
  headerTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
  saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
  saveTextDisabled: { opacity: 0.35 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: _tc.borderSurface,
    marginHorizontal: spacing.lg, marginVertical: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 10 },
  searchWrapFocused: { borderColor: _tc.gold },
  searchInput: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary, padding: 0 },
  selectedBar: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
    backgroundColor: 'rgba(214,168,79,0.07)', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: 'rgba(214,168,79,0.14)' },
  selectedText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.gold, flex: 1, lineHeight: 18 },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.md },
  rowLabel: { fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textSecondary },
  rowLabelActive: { fontFamily: fontFamily.interSemiBold, color: _tc.textPrimary },
  sep: { height: 1, backgroundColor: _tc.subtleTint },
  empty: { alignItems: 'center', paddingTop: 60, gap: spacing.sm },
  emptyText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted }
});