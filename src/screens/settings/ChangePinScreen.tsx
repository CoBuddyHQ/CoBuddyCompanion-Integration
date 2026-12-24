/**
 * ChangePinScreen — Change PIN or Password
 */
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Alert, StyleSheet, StatusBar, KeyboardAvoidingView, Platform } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { SettingsService } from '../../services/api/services/settings.service';
import { colors, useThemeColors, useThemedStyles, useTextScale, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

type Mode = 'pin' | 'password';

// ─── Reusable labelled input ─────────────────────────────────────────────────

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
  maxLength?: number;
}

const Field: React.FC<FieldProps> = ({ label, value, onChange, numeric, maxLength }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const { scale, maxFontSizeMultiplier } = useTextScale();
    const f = useThemedStyles(_create_f);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={f.wrap}>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[f.label, { fontSize: Math.round(13 * scale) }]}>{label}</Text>
      <View style={[f.row, focused && f.rowFocused]}>
        <TextInput
          style={[f.input, { fontSize: Math.round(15 * scale) }]}
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          value={value}
          onChangeText={onChange}
          secureTextEntry={!visible}
          keyboardType={numeric ? 'numeric' : 'default'}
          maxLength={maxLength}
          placeholder={numeric ? '••••' : '••••••••'}
          placeholderTextColor={_tc.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={_tc.gold}
          autoCapitalize="none" />
        
        <TouchableOpacity accessibilityRole="button" onPress={() => setVisible((v) => !v)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name={visible ? 'visibility-off' : 'visibility'}
          size={20} color={focused ? _tc.gold : _tc.textMuted} />
        </TouchableOpacity>
      </View>
    </View>);

};

const _create_f = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          wrap: { marginBottom: spacing.md },
          label: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary, marginBottom: 7 },
          row: { flexDirection: 'row', alignItems: 'center',
            backgroundColor: _tc.secondaryBg, borderRadius: radius.md,
            borderWidth: 1.5, borderColor: _tc.hairline,
            paddingHorizontal: spacing.md, paddingVertical: 13 },
          rowFocused: { borderColor: _tc.gold },
          input: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 15,
            color: _tc.textPrimary, padding: 0 }
        });

// ─── Screen ───────────────────────────────────────────────────────────────────

export function ChangePinScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const { scale, maxFontSizeMultiplier } = useTextScale();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [mode] = useState<Mode>('pin');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  const isPin = mode === 'pin';
  const allFilled = current.length === 4 && next.length === 4 && confirm.length === 4;
  const pinsMatch = next === confirm;
  const notSame = current !== next;
  const canSubmit = allFilled && pinsMatch && notSame;
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    if (loading) return;
    if (!allFilled) {
      Alert.alert(t("alerts.incomplete"), t("alerts.please_fill_in_all_fields"));return;
    }
    if (!pinsMatch) {
      Alert.alert(t("alerts.mismatch"), t("alerts.new_v0_and_confirmation_don_t_match", { v0: t("content.settings.ChangePinScreen.pin") }));return;
    }
    if (!notSame) {
      Alert.alert(t("alerts.same_value"), t("alerts.new_v0_must_be_different_from_the_curren", { v0: t("content.settings.ChangePinScreen.pin") }));return;
    }
    
    setLoading(true);
    try {
      await SettingsService.changePin(current, next);
      
      Alert.alert(t("alerts.success"), t("alerts.your_security_details_have_been_updated"), [
      {
        text: t("alerts.ok"),
        onPress: () => {
          navigation.canGoBack() ? navigation.goBack() : undefined;
        }
      }]
      );
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e?.message || t("alerts.failed_to_update"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('settings.change_security_details')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.scroll} contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Header pill */}
          <View style={s.toggleRow}>
            <View style={[s.togglePill, s.togglePillActive]}>
              <Icon name="pin" size={16} color={_tc.gold} />
              <Text style={[s.toggleText, s.toggleTextActive]}>
                {t("content.settings.ChangePinScreen.change_pin")}
              </Text>
            </View>
          </View>

          {/* Info banner */}
          <View style={s.banner}>
            <Icon name="shield" size={15} color={_tc.gold} style={{ flexShrink: 0 }} />
            <Text style={s.bannerText}>
              {isPin ? t("content.settings.ChangePinScreen.your_pin_is_4_digits_and_is_used_to_lock") : t("content.settings.ChangePinScreen.use_a_strong_password_with_at_least_8_ch")

              }
            </Text>
          </View>

          {/* Fields */}
          <View style={s.formCard}>
            <Field label={isPin ? t("content.settings.ChangePinScreen.current_4_digit_pin") : t("content.settings.ChangePinScreen.current_password")}
            value={current} onChange={setCurrent}
            numeric={isPin} maxLength={isPin ? 4 : undefined} />
            <Field label={isPin ? t("content.settings.ChangePinScreen.new_4_digit_pin") : t("content.settings.ChangePinScreen.new_password")}
            value={next} onChange={setNext}
            numeric={isPin} maxLength={isPin ? 4 : undefined} />
            <Field label={isPin ? t("content.settings.ChangePinScreen.confirm_new_pin") : t("content.settings.ChangePinScreen.confirm_new_password")}
            value={confirm} onChange={setConfirm}
            numeric={isPin} maxLength={isPin ? 4 : undefined} />
          </View>

          {/* Validation hints */}
          {allFilled && !pinsMatch &&
          <View style={s.errorRow}>
              <Icon name="error-outline" size={14} color={_tc.errorRed} />
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.errorText, { fontSize: Math.round(12 * scale) }]}> {t('settings.new')} {isPin ? t("content.settings.ChangePinScreen.pin") : 'password'}  {t('settings.and_confirmation_don_t_match')} </Text>
            </View>
          }
          {allFilled && pinsMatch && !notSame &&
          <View style={s.errorRow}>
              <Icon name="error-outline" size={14} color={_tc.errorRed} />
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.errorText, { fontSize: Math.round(12 * scale) }]}> {t('settings.new')} {isPin ? t("content.settings.ChangePinScreen.pin") : 'password'}  {t('settings.must_differ_from_the_current_one')} </Text>
            </View>
          }
          {allFilled && canSubmit &&
          <View style={s.successRow}>
              <Icon name="check-circle" size={14} color={_tc.safetyGreen} />
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.successText, { fontSize: Math.round(12 * scale) }]}> {t('settings.all_good_ready_to_update')} </Text>
            </View>
          }

          {/* CTA */}
          <TouchableOpacity accessibilityRole="button" style={[s.btn, (!canSubmit || loading) && s.btnDisabled]}
          onPress={handleUpdate} disabled={!canSubmit || loading} activeOpacity={0.85}>
            <Icon name="check" size={18} color={canSubmit ? _tc.onGold : _tc.textMuted}
            style={{ marginRight: 8 }} />
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.btnText, { fontSize: Math.round(15 * scale) }, !canSubmit && s.btnTextDisabled]}> {t('settings.update_details')} </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>);

}
export default ChangePinScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          toggleRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
          togglePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            gap: 6, paddingVertical: 11, borderRadius: radius.xl,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1.5, borderColor: _tc.hairline },
          togglePillActive: { backgroundColor: 'rgba(214,168,79,0.10)', borderColor: _tc.gold },
          toggleText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted },
          toggleTextActive: { color: _tc.gold },

          banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
            padding: spacing.md, marginBottom: spacing.md },
          bannerText: { fontFamily: fontFamily.interRegular, fontSize: 13,
            color: _tc.textSecondary, flex: 1 },

          formCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline,
            padding: spacing.md, marginBottom: spacing.sm },

          errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
          errorText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.errorRed },
          successRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
          successText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.safetyGreen },

          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold, marginTop: spacing.sm },
          btnDisabled: { backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.hairline },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
          btnTextDisabled: { color: _tc.textMuted }
        });