/**
 * EditPricingScreen (CPN-140)
 */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useProfileStore } from '../../store/slices/profileStore';
import { useTranslation } from "react-i18next";
import { useAdminConfig, formatCategoryLabel } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
import { RUPEE } from '../../utils/currency';
import { parseWholeRupees } from '../../utils/companionScreenValidation';

export function EditPricingScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const admin = useAdminConfig();

  React.useEffect(() => {
    MasterDataService.fetchMasterData(false).catch(() => {});
  }, []);

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [rateText, setRateText] = useState(
    profile?.hourlyRate ? String(profile.hourlyRate) : '500'
  );
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveInFlightRef = React.useRef(false);

  const parsedRate = parseWholeRupees(rateText);
  const rate = parsedRate ?? 0;
  const feePct = admin.commission.platformFeePercentage ?? 20;
  const fee = Math.round(rate * (feePct / 100));
  const earnings = rate - fee;
  const minSuggested = admin.pricing.newCitySuggestedRateFallback?.min ?? admin.pricing.baseHourlyRateLimit?.min ?? 300;
  const maxSuggested = admin.pricing.newCitySuggestedRateFallback?.max ?? admin.pricing.baseHourlyRateLimit?.max ?? 800;

  const handleSave = async () => {
    if (saving || saveInFlightRef.current) return;
    if (parsedRate === null || parsedRate <= 0) {
      Alert.alert(t('common.error', 'Invalid Rate'), 'Please enter a valid whole-rupee hourly rate.');
      return;
    }
    saveInFlightRef.current = true;
    setSaving(true);
    try {
      await updateProfile({ hourlyRate: parsedRate });
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(t('common.error', 'Error'), e?.message || 'Unable to save hourly rate. Please try again.');
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.hBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.hTitle}> {t('profile.hourly_rate')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.hBtn} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={s.saveText}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[s.rateWrap, focused && s.rateWrapFocused]}>
            <Text style={s.prefix}>{t("content.profile.EditPricingScreen.text")}</Text>
            <TextInput style={s.rateInput} value={rateText}
            onChangeText={(t) => setRateText(t.replace(/[^0-9]/g, '').slice(0, 5))}
            keyboardType="numeric" placeholder="0" placeholderTextColor={_tc.textMuted}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            selectionColor={_tc.gold} maxLength={5} />
            <Text style={s.suffix}> {t('profile.hr')} </Text>
          </View>
          <View style={s.strip}>
            <Icon name="info-outline" size={13} color={_tc.gold} />
            <Text style={s.stripText}> Suggested range: {RUPEE}{minSuggested} – {RUPEE}{maxSuggested}/hr </Text>
          </View>
          <View style={s.quickRow}>
            {[300, 400, 500, 600, 800].map((v) =>
            <TouchableOpacity accessibilityRole="button" key={v} style={[s.qPill, rateText === String(v) && s.qPillActive]}
            onPress={() => setRateText(String(v))} activeOpacity={0.75}>
                <Text style={[s.qText, rateText === String(v) && s.qTextActive]}>{t("content.profile.EditPricingScreen.text")}{v}</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={s.secLabel}> {t('profile.earnings_breakdown')} </Text>
          <View style={s.card}>
            <View style={s.row}><Text style={s.key}> {t('profile.you_charge')} </Text><Text style={s.val}>{RUPEE}{rate.toLocaleString('en-IN')} {t('profile.hr')} </Text></View>
            <View style={s.row}><Text style={s.key}> {t('profile.platform_fee')} ({feePct}%) </Text><Text style={[s.val, { color: '#E74C3C' }]}>-{RUPEE}{fee.toLocaleString('en-IN')}</Text></View>
            <View style={s.divider} />
            <View style={s.row}>
              <Text style={[s.key, { fontFamily: fontFamily.interBold, color: _tc.textPrimary }]}> {t('profile.you_earn')} </Text>
              <Text style={[s.val, { color: _tc.safetyGreen, fontSize: 18 }]}>{RUPEE}{earnings.toLocaleString('en-IN')} {t('profile.hr')} </Text>
            </View>
          </View>

          <Text style={[s.secLabel, { marginTop: spacing.lg }]}> {t('profile.category_rates') || "CATEGORY RATES (PER HOUR)"} </Text>
          <View style={s.card}>
            {Object.entries(admin.categoryPriceMultipliers).map(([category, multiplier], idx, arr) => {
              const categoryRate = Math.round(rate * multiplier);
              return (
                <View key={category}>
                  <View style={s.row}>
                    <Text style={s.key}>{formatCategoryLabel(category)}</Text>
                    <Text style={s.val}>{RUPEE}{categoryRate.toLocaleString('en-IN')}</Text>
                  </View>
                  {idx < arr.length - 1 && <View style={s.divider} />}
                </View>
              );
            })}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>);

}
export default EditPricingScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            borderBottomWidth: 1, borderBottomColor: _tc.hairline },
          hBtn: { minWidth: 48, alignItems: 'center' },
          hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: _tc.textPrimary },
          saveText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
          rateWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            backgroundColor: _tc.secondaryBg, borderRadius: radius.xl,
            borderWidth: 2, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.sm },
          rateWrapFocused: { borderColor: _tc.gold },
          prefix: { fontFamily: fontFamily.playfairBold, fontSize: 36, color: _tc.gold, marginRight: 4 },
          rateInput: { fontFamily: fontFamily.playfairBold, fontSize: 48, color: _tc.textPrimary,
            minWidth: 120, textAlign: 'center', padding: 0 },
          suffix: { fontFamily: fontFamily.interRegular, fontSize: 20, color: _tc.textMuted,
            marginLeft: 6, alignSelf: 'flex-end', paddingBottom: 6 },
          strip: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', marginBottom: spacing.lg },
          stripText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted },
          quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center', marginBottom: spacing.xl },
          qPill: { backgroundColor: _tc.cardSurface, borderRadius: radius.full,
            borderWidth: 1, borderColor: _tc.hairline, paddingHorizontal: 16, paddingVertical: 8 },
          qPillActive: { backgroundColor: 'rgba(214,168,79,0.12)', borderColor: _tc.gold },
          qText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textSecondary },
          qTextActive: { color: _tc.gold },
          secLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          card: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, gap: spacing.sm },
          row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
          key: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary },
          val: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
          divider: { height: 1, backgroundColor: _tc.subtleTint, marginVertical: 4 }
        });