import i18next from "i18next"; /**
* DeleteAccountScreen (CPN-149)
*/
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, StyleSheet, StatusBar, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { useAuthStore } from '../../store/slices/authStore';
import { useProfileStore } from '../../store/slices/profileStore';
import { SettingsService } from '../../services/api/services/settings.service';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

const CONSEQUENCES = ["Your profile will be permanently deleted", "All upcoming sessions will be cancelled", "Pending earnings will be forfeited", "Your reviews and ratings will be removed"] as any[];






export function DeleteAccountScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const logout = useAuthStore((s) => s.logout);
  const clearProfile = useProfileStore((s) => s.clearProfile);
  const [input, setInput] = useState('');
  const canDelete = input.trim() === 'DELETE';
  const [deleting, setDeleting] = React.useState(false);


  const handleDelete = () => {
    if (!canDelete || deleting) {return;}
    // Step 1: Ask confirmation (don't claim account is deleted yet)
    Alert.alert(
      t('settings.delete_account'),
      t('alerts.are_you_sure_delete_account') || 'This will permanently delete your account and all associated data. This action cannot be undone.',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('settings.delete_my_account') || 'Delete My Account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              // Step 2: Call backend FIRST — only clear local state if it succeeds
              await SettingsService.deleteAccount();
              // Step 3: Backend confirmed deletion — now clear local state
              clearProfile();
              await logout();
            } catch (e: any) {
              setDeleting(false);
              // 401 = session expired (not deleted). Show real error.
              const status = e?.status || e?.response?.status;
              if (status === 401) {
                Alert.alert(
                  t('alerts.session_expired') || 'Session Expired',
                  t('alerts.please_log_in_again_to_delete_account') || 'Your session has expired. Please log in again and try deleting your account.',
                  [{ text: t('common.ok') || 'OK' }],
                );
              } else {
                Alert.alert(
                  t('alerts.error') || 'Error',
                  e?.message || t('alerts.delete_account_failed') || 'Failed to delete account. Please try again or contact support.',
                  [{ text: t('common.ok') || 'OK' }],
                );
              }
            }
          },
        },
      ],
    );
  };



  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('settings.delete_account')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.scroll} contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Warning banner */}
          <View style={s.warningBanner}>
            <Icon name="warning" size={20} color={_tc.errorRed} style={{ flexShrink: 0 }} />
            <Text style={s.warningText}>
               {t('settings.this_action_is_permanent_and_cannot_be_undone')} </Text>
          </View>

          {/* Consequences */}
          <Text style={s.sectionLabel}> {t('settings.what_will_happen')} </Text>
          <View style={s.card}>
            {CONSEQUENCES.map((c, i) =>
            <View key={i}>
                {i > 0 && <View style={s.sep} />}
                <View style={s.consequenceRow}>
                  <View style={s.xIconWrap}>
                    <Icon name="close" size={14} color={_tc.errorRed} />
                  </View>
                  <Text style={s.consequenceText}>{c}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Confirm input */}
          <Text style={s.sectionLabel}> {t('settings.confirm_deletion')} </Text>
          <Text style={s.inputHint}> {t('settings.type')} <Text style={s.inputHintBold}> {t('settings.delete')} </Text>  {t('settings.in_the_box_below_to_confirm')} </Text>
          <View style={[s.inputWrap, canDelete && s.inputWrapReady]}>
            <TextInput style={s.input} value={input} onChangeText={setInput}
            placeholder={t('settings.type_delete_here')} placeholderTextColor={_tc.textMuted}
            autoCapitalize="characters" selectionColor={_tc.errorRed} />
          </View>

          {/* Delete button */}
          <TouchableOpacity accessibilityRole="button"
            style={[s.deleteBtn, (!canDelete || deleting) && s.deleteBtnDisabled]}
            onPress={handleDelete} disabled={!canDelete || deleting} activeOpacity={0.85}>
            <Icon name="delete-forever" size={20} color={(canDelete && !deleting) ? '#fff' : _tc.textMuted}
            style={{ marginRight: 8 }} />
            <Text style={[s.deleteBtnText, !canDelete && s.deleteBtnTextDisabled]}>
               {t('settings.delete_my_account')} </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>);

}
export default DeleteAccountScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          warningBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(231,76,60,0.10)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.30)', padding: spacing.md, marginBottom: spacing.lg },
          warningText: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.errorRed, flex: 1, lineHeight: 20 },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          card: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.lg },
          sep: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          consequenceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
          xIconWrap: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(231,76,60,0.12)',
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.28)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          consequenceText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary, flex: 1 },
          inputHint: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            marginBottom: spacing.sm, lineHeight: 19 },
          inputHintBold: { fontFamily: fontFamily.interBold, color: _tc.errorRed },
          inputWrap: { backgroundColor: _tc.secondaryBg, borderRadius: radius.md,
            borderWidth: 2, borderColor: 'rgba(231,76,60,0.30)', marginBottom: spacing.lg },
          inputWrapReady: { borderColor: _tc.errorRed },
          input: { fontFamily: fontFamily.interSemiBold, fontSize: 16, color: _tc.errorRed,
            paddingHorizontal: spacing.md, paddingVertical: 14, letterSpacing: 3 },
          deleteBtn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.errorRed },
          deleteBtnDisabled: { backgroundColor: _tc.cardSurface, borderWidth: 1, borderColor: _tc.hairline },
          deleteBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: '#fff' },
          deleteBtnTextDisabled: { color: _tc.textMuted }
        });