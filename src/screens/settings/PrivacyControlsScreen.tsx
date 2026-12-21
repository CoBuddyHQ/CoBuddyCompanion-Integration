/**
 * PrivacyControlsScreen (CPN-144)
 * Privacy settings persist to settingsStore. Includes a sticky Save footer.
 */
import React, {useState, useEffect} from 'react';
import {View, Text, Switch, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useNavigation} from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import {useSettingsStore} from '../../store/slices/settingsStore';
import {colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import {fontFamily} from '../../theme/typography';
import {spacing} from '../../theme/spacing';
import {radius} from '../../theme/radius';
import { useTranslation } from "react-i18next";

interface ToggleDef {key: 'showAge' | 'allowPromo' | 'showInSearch'; label: string; sub: string;}

const TOGGLES: ToggleDef[] = [
  {key: 'showAge',      label: 'Show my exact age',         sub: 'Customers will see your real age on your profile.'},
  {key: 'allowPromo',   label: 'Allow promotional messages', sub: 'Receive deals and offers from CoBuddy.'},
  {key: 'showInSearch', label: 'Show profile in search',     sub: 'Your profile may appear in Google search results.'},
];

export function PrivacyControlsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
    const { t } = useTranslation();
  const navigation          = useNavigation<any>();  
  const storedPrivacy       = useSettingsStore(s => s.privacySettings);
  const fetchSettings         = useSettingsStore(s => s.fetchSettings);
  const updatePrivacySettings = useSettingsStore(s => s.updatePrivacySettings);

  // Local state mirrors store — committed on Save
  const [values, setValues] = useState(storedPrivacy);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useEffect(() => {
    setValues(storedPrivacy);
  }, [storedPrivacy]);

  const toggle = (key: ToggleDef['key']) =>
    setValues(v => ({...v, [key]: !v[key]}));

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updatePrivacySettings(values);
      navigation.canGoBack() ? navigation.goBack() : undefined;
    } catch (e: any) {
      Alert.alert(t('alerts.error') || 'Error', e?.message || 'Unable to save privacy settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('settings.privacy_controls')} showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        <View style={s.card}>
          {TOGGLES.map((toggleItem, i) => (
            <View key={toggleItem.key}>
              {i > 0 && <View style={s.sep} />}
              <View style={s.row}>
                <View style={s.rowText}>
                  <Text style={s.rowLabel}>{toggleItem.label}</Text>
                  <Text style={s.rowSub}>{toggleItem.sub}</Text>
                </View>
                <Switch value={values[toggleItem.key]} onValueChange={() => toggle(toggleItem.key)}
                  trackColor={{false: _tc.elevatedSurface, true: 'rgba(214,168,79,0.45)'}}
                  thumbColor={values[toggleItem.key] ? _tc.gold : _tc.textMuted} />
              </View>
            </View>
          ))}
        </View>

        <View style={s.banner}>
          <Icon name="shield" size={18} color={_tc.gold} style={{flexShrink: 0}} />
          <Text style={s.bannerText}>
             {t('settings.your_phone_number_and_exact_location_are_always_hidden_from_customers')} </Text>
        </View>

        <View style={{height: 100}} />
      </ScrollView>

      {/* Sticky Save Footer */}
      <View style={s.stickyBar}>
        <TouchableOpacity accessibilityRole="button" style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}
          accessibilityLabel={t("accessibility.save_privacy")}>
          <Icon name="check-circle" size={18} color={_tc.onGold} style={{marginRight: 8}} />
          <Text style={s.saveBtnText}> {saving ? (t('common.saving') || 'Saving...') : t('settings.save_changes')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
export default PrivacyControlsScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: {flex: 1, backgroundColor: _tc.rootBg},
          scroll: {flex: 1},
          content: {paddingHorizontal: spacing.lg, paddingTop: spacing.md},
          card: {backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.lg},
          sep: {height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md},
          row: {flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md},
          rowText: {flex: 1},
          rowLabel: {fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary, marginBottom: 2},
          rowSub: {fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, lineHeight: 17},
          banner: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)', padding: spacing.md},
          bannerText: {fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 20},
          stickyBar: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline,
          },
          saveBtn: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold,
          },
          saveBtnText: {fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold},
        });
