/**
 * EditBioScreen (CPN-137)
 */
import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useProfileStore } from '../../store/slices/profileStore';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { validateBio } from '../../utils/validators';
import { useTranslation } from "react-i18next";

const MAX_CHARS = 500;
const PLACEHOLDER = 'Tell customers about yourself — your hobbies, interests, what makes you a great companion...';

export function EditBioScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const applicationBio = useApplicationStore((s) => s.professionalBio);

  const [bio, setBio] = useState(profile?.bio || applicationBio || '');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);

  const trimmedLen = bio.trim().length;
  const wordCount = bio.trim() ? bio.trim().split(/\s+/).length : 0;
  const bioErr = validateBio(bio);

  const handleSave = async () => {
    if (saving) return;
    const trimmed = bio.trim();
    const err = validateBio(trimmed);
    if (err) {
      Alert.alert(t('common.validation_error', 'Bio Incomplete'), err);
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ bio: trimmed });
      useApplicationStore.getState().setProfessionalBio(trimmed);
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e: any) {
      Alert.alert(t('common.error', 'Error'), e?.message || 'Unable to update bio. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />

      {/* Custom header */}
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}> {t('profile.edit_bio')} </Text>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} style={s.headerBtn} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={_tc.gold} />
          ) : (
            <Text style={s.saveText}>{t('common.save')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.scroll} contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Info banner */}
          <View style={s.infoBanner}>
            <Icon name="emoji-events" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
            <Text style={s.infoText}> {t('profile.a_great_bio_helps_you_get_3_more_bookings')} </Text>
          </View>

          {/* TextInput */}
          <View style={[s.inputWrap, focused && s.inputWrapFocused]}>
            <TextInput
              style={s.input}
              value={bio}
              onChangeText={(t) => setBio(t.slice(0, MAX_CHARS))}
              placeholder={PLACEHOLDER}
              placeholderTextColor={_tc.textMuted}
              multiline
              textAlignVertical="top"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              selectionColor={_tc.gold} />
            
          </View>

          {/* Character counter */}
          <Text style={[s.counter, { color: bioErr ? "#F59E0B" : "#10B981" }]}>
            {trimmedLen < 50
              ? `Minimum 50 characters required (${trimmedLen}/50 · ${50 - trimmedLen} more · ${wordCount} words)`
              : bioErr
                ? bioErr
                : `${bio.length}/${MAX_CHARS} characters · ${wordCount} words`}
          </Text>

          {/* Tips */}
          <Text style={s.tipsTitle}> {t('profile.writing_tips')} </Text>
          <View style={s.tipsCard}>
            {[t("content.profile.EditBioScreen.mention_2_3_specific_interests_e_g_love"), t("content.profile.EditBioScreen.state_what_kind_of_activities_you_enjoy"), t("content.profile.EditBioScreen.keep_it_warm_and_personal_avoid_generic")].



            map((tip, i) =>
            <View key={i} style={s.tipRow}>
                <Icon name="lightbulb-outline" size={14} color={_tc.gold} style={{ flexShrink: 0, marginTop: 2 }} />
                <Text style={s.tipText}>{tip}</Text>
              </View>
            )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>);

}
export default EditBioScreen;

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
          infoBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)', padding: spacing.md, marginBottom: spacing.md },
          infoText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.gold, flex: 1 },
          inputWrap: { backgroundColor: _tc.secondaryBg, borderRadius: radius.xl,
            borderWidth: 2, borderColor: _tc.hairline, padding: spacing.md, marginBottom: 6 },
          inputWrapFocused: { borderColor: _tc.gold },
          input: { fontFamily: fontFamily.interRegular, fontSize: 15, color: _tc.textPrimary,
            lineHeight: 23, minHeight: 180 },
          counter: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted,
            textAlign: 'right', marginBottom: spacing.lg },
          tipsTitle: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          tipsCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, gap: spacing.sm },
          tipRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
          tipText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1, lineHeight: 19 }
        });