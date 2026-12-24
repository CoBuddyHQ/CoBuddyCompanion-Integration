/**
 * AppLanguageSettingsScreen (CPN-145)
 * Switches app interface language immediately via uiStore + i18next,
 * persists locally across restart, and attempts backend sync without
 * hiding offline failures. Keeps Spoken Languages as a separate profile setting.
 */
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import i18next from 'i18next';
import { useTranslation } from 'react-i18next';
import { useUIStore, type AppLanguage } from '../../store/slices/uiStore';
import {
  useThemeColors,
  useThemedStyles,
  useTextScale,
  type ThemeColors,
} from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
import { apiPut } from '../../services/api/client';
import { Endpoints } from '../../services/api/endpoints';

interface LanguageOption {
  id: string;
  label: string;
  sub: string;
  supported: boolean;
}

const BUNDLED_DEFAULTS: Array<{ id: AppLanguage; label: string; sub: string }> = [
  { id: 'en', label: 'English', sub: 'English' },
  { id: 'hi', label: 'हिन्दी', sub: 'Hindi' },
];

export function AppLanguageSettingsScreen(): React.JSX.Element {
  const { colors: _tc, isDark: _isDark } = useThemeColors();
  const { scale, maxFontSizeMultiplier } = useTextScale();
  const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  const navigation = useNavigation<any>();
  const language = useUIStore((st) => st.language);
  const setLanguage = useUIStore((st) => st.setLanguage);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);

  const languages: LanguageOption[] = useMemo(() => {
    const map = new Map<string, LanguageOption>();
    // Always include bundled languages so English & Hindi stay selectable offline.
    for (const def of BUNDLED_DEFAULTS) {
      const bundled = i18next.hasResourceBundle(def.id, 'translation');
      map.set(def.id, {
        id: def.id,
        label: def.label,
        sub: bundled ? def.sub : 'Coming soon (English fallback)',
        supported: bundled,
      });
    }
    for (const al of admin.appLanguages) {
      const id = al.code || al.id;
      if (!id) continue;
      const bundled = i18next.hasResourceBundle(id, 'translation');
      if (!map.has(id)) {
        map.set(id, {
          id,
          label: al.name,
          sub: bundled ? al.name : 'Coming soon (English fallback)',
          supported: bundled,
        });
      }
    }
    return Array.from(map.values());
  }, [admin.appLanguages]);

  const handleSelect = (lang: LanguageOption) => {
    if (!lang.supported) return;
    setLanguage(lang.id as AppLanguage);
  };

  const handleSave = async () => {
    if (saving) return;
    const selectedLang = i18next.hasResourceBundle(language, 'translation') ? language : 'en';
    setSaving(true);
    try {
      await apiPut(Endpoints.ACCOUNT.LANGUAGE, { language: selectedLang });
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch {
      Alert.alert(
        t('settings.saved_locally_title', { defaultValue: 'Saved on This Device' }),
        t('settings.language_sync_failed', {
          defaultValue:
            'Your app language is applied and saved on this phone, but we could not sync it to the server right now. Check your connection and try Save again later.',
        }),
        [
          {
            text: t('common.ok', { defaultValue: 'OK' }),
            onPress: () => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              }
            },
          },
        ],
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
          accessibilityLabel={t('common.back', { defaultValue: 'Back' })}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
          style={s.hBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.hTitle, { fontSize: Math.round(17 * scale) }]}
          numberOfLines={1}
        >
          {t('settings.app_language')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('common.save')}
          onPress={() => void handleSave()}
          disabled={saving}
          style={s.hBtn}
        >
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[s.saveText, { fontSize: Math.round(15 * scale) }]}
            >
              {t('common.save')}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[s.subtitle, { fontSize: Math.round(13 * scale), lineHeight: Math.round(19 * scale) }]}
        >
          {t('settings.choose_the_language_for_the_cobuddy_app_interface')}
        </Text>

        <View style={s.card}>
          {languages.map((lang, i) => {
            const active =
              (lang.supported ? language === lang.id : false) ||
              (lang.id === 'en' && !i18next.hasResourceBundle(language, 'translation'));
            return (
              <View key={lang.id}>
                {i > 0 && <View style={s.sep} />}
                <TouchableOpacity
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active, disabled: !lang.supported }}
                  accessibilityLabel={`${lang.label}. ${lang.sub}`}
                  style={[s.row, !lang.supported && { opacity: 0.6 }]}
                  disabled={!lang.supported}
                  onPress={() => handleSelect(lang)}
                  activeOpacity={0.75}
                >
                  <View style={s.rowText}>
                    <Text
                      maxFontSizeMultiplier={maxFontSizeMultiplier}
                      style={[
                        s.rowLabel,
                        { fontSize: Math.round(16 * scale) },
                        active && s.rowLabelActive,
                      ]}
                    >
                      {lang.label}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={maxFontSizeMultiplier}
                      style={[s.rowSub, { fontSize: Math.round(12 * scale) }]}
                    >
                      {lang.sub}
                    </Text>
                  </View>
                  <Icon
                    name={
                      active
                        ? 'check-circle'
                        : lang.supported
                          ? 'radio-button-unchecked'
                          : 'lock-outline'
                    }
                    size={22}
                    color={active ? _tc.gold : _tc.textMuted}
                  />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        <View style={s.banner}>
          <Icon name="info-outline" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[s.bannerText, { fontSize: Math.round(13 * scale), lineHeight: Math.round(19 * scale) }]}
          >
            {t('settings.only_english_bundled', {
              defaultValue:
                'English and Hindi switch immediately across Settings, navigation, and translated screens. Unbundled regional languages fall back safely to English until ready.',
            })}
          </Text>
        </View>

        {/* Keep Spoken Languages separate from App Display Language */}
        <TouchableOpacity
          accessibilityRole="button"
          style={s.spokenCard}
          activeOpacity={0.75}
          onPress={() => navigation.navigate(Routes.EDIT_LANGUAGES)}
        >
          <View style={s.spokenIcon}>
            <Icon name="record-voice-over" size={20} color={_tc.gold} />
          </View>
          <View style={s.rowText}>
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[s.spokenTitle, { fontSize: Math.round(14 * scale) }]}
            >
              {t('settings.spoken_languages_title', { defaultValue: 'Languages I Speak (Profile)' })}
            </Text>
            <Text
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[s.rowSub, { fontSize: Math.round(12 * scale) }]}
            >
              {t('settings.spoken_languages_separate', {
                defaultValue: 'Separate from app display language — shown to customers',
              })}
            </Text>
          </View>
          <Icon name="chevron-right" size={20} color={_tc.textMuted} />
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default AppLanguageSettingsScreen;

const _create_s = (_tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: _tc.rootBg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: _tc.hairline,
      minHeight: 56,
    },
    hBtn: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    hTitle: { fontFamily: fontFamily.interBold, color: _tc.textPrimary, flex: 1, textAlign: 'center' },
    saveText: { fontFamily: fontFamily.interBold, color: _tc.gold },
    scroll: { flex: 1 },
    content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
    subtitle: { fontFamily: fontFamily.interRegular, color: _tc.textSecondary, marginBottom: spacing.md },
    card: {
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: _tc.borderSurface,
      marginBottom: spacing.md,
      overflow: 'hidden',
    },
    sep: { height: 1, backgroundColor: _tc.hairline, marginHorizontal: spacing.md },
    row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md, minHeight: 58 },
    rowText: { flex: 1 },
    rowLabel: { fontFamily: fontFamily.interSemiBold, color: _tc.textSecondary, marginBottom: 2 },
    rowLabelActive: { color: _tc.textPrimary },
    rowSub: { fontFamily: fontFamily.interRegular, color: _tc.textMuted },
    banner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      backgroundColor: _tc.goldSubtle,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: _tc.border,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    bannerText: { fontFamily: fontFamily.interRegular, color: _tc.gold, flex: 1 },
    spokenCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: _tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: _tc.borderSurface,
      padding: spacing.md,
      minHeight: 62,
    },
    spokenIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: _tc.goldSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spokenTitle: { fontFamily: fontFamily.interSemiBold, color: _tc.textPrimary, marginBottom: 2 },
  });
