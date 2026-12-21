import i18next from "i18next"; /**
* AppLanguageSettingsScreen (CPN-145)
* Language preference persists to uiStore (single source of truth for UI prefs).
*/
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useUIStore, AppLanguage } from '../../store/slices/uiStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

const DEFAULT_LANGUAGES: {id: any; label: string; sub: string;}[] = [{ id: "en", label: "English", sub: "English" }];

import { apiPut } from '../../services/api/client';
import { Endpoints } from '../../services/api/endpoints';

export function AppLanguageSettingsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  const navigation = useNavigation<any>();
  const language = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);

  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);

  const LANGUAGES = admin.appLanguages.length > 0
    ? admin.appLanguages.map((al) => {
        const id = al.code || al.id;
        const bundled = i18next.hasResourceBundle(id, 'translation');
        return {
          id,
          label: al.name,
          sub: bundled ? al.name : 'Coming soon (English active)',
          supported: bundled,
        };
      })
    : DEFAULT_LANGUAGES.map((l) => ({ ...l, supported: true }));

  const handleSave = async () => {
    const selectedLang = i18next.hasResourceBundle(language, 'translation') ? language : 'en';
    try {
      await apiPut(Endpoints.ACCOUNT.LANGUAGE, { language: selectedLang });
    } catch (e) {
      // Gracefully silent if offline
    }
    navigation.canGoBack() ? navigation.goBack() : undefined;
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.hBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}> {t('settings.app_language')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.hBtn}>
          <Text style={s.saveText}>{t('common.save')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.subtitle}> {t('settings.choose_the_language_for_the_cobuddy_app_interface')} </Text>

        <View style={s.card}>
          {LANGUAGES.map((lang, i) => {
            const active = (lang.supported ? language === lang.id : false) || (lang.id === 'en' && !i18next.hasResourceBundle(language, 'translation'));
            return (
              <View key={lang.id}>
                {i > 0 && <View style={s.sep} />}
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[s.row, !lang.supported && { opacity: 0.55 }]}
                  disabled={!lang.supported}
                  onPress={() => { if (lang.supported) setLanguage(lang.id); }}
                  activeOpacity={0.75}>
                  <View style={s.rowText}>
                    <Text style={[s.rowLabel, active && s.rowLabelActive]}>{lang.label}</Text>
                    <Text style={s.rowSub}>{lang.sub}</Text>
                  </View>
                  <Icon name={active ? 'check-circle' : lang.supported ? 'radio-button-unchecked' : 'lock-outline'}
                  size={22} color={active ? _tc.gold : _tc.textMuted} />
                </TouchableOpacity>
              </View>);

          })}
        </View>

        <View style={s.banner}>
          <Icon name="info-outline" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={s.bannerText}>
            {t('settings.only_english_bundled', { defaultValue: 'English is currently active. Additional app interface translations are coming soon.' })}
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default AppLanguageSettingsScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline },
          hBtn: { minWidth: 48, alignItems: 'center' },
          hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
          saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            marginBottom: spacing.md, lineHeight: 19 },
          card: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md },
          sep: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
          rowText: { flex: 1 },
          rowLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 16, color: _tc.textSecondary, marginBottom: 2 },
          rowLabelActive: { color: _tc.textPrimary },
          rowSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)', padding: spacing.md },
          bannerText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.gold, flex: 1 }
        });