/**
 * AccountReactivationRequestScreen (CPN-199)
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, StatusBar, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { useAccountStatusStore } from '../../store/slices/accountStatusStore';

export function AccountReactivationRequestScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const submitLockRef = useRef(false);
  const latestAppeal = useAccountStatusStore((st) => st.latestAppeal);
  const appealEligible = useAccountStatusStore((st) => st.appealEligible);
  const refreshStatus = useAccountStatusStore((st) => st.refreshStatus);
  const submitAppeal = useAccountStatusStore((st) => st.submitAppeal);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const hasPendingAppeal =
    Boolean(latestAppeal) &&
    ['OPEN', 'REVIEWING', 'PENDING'].includes(String(latestAppeal?.status || '').toUpperCase());

  const handleSubmit = async () => {
    if (submitLockRef.current || loading || hasPendingAppeal) return;
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      Alert.alert(t('account.empty_appeal'), 'Please enter at least 5 characters explaining your appeal.');
      return;
    }
    submitLockRef.current = true;
    setLoading(true);
    try {
      const res = await submitAppeal(trimmed);
      Alert.alert(
        t('account.appeal_sent'),
        `Reference ${res.referenceCode || ''} (${res.status}). ${res.message}`,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not submit reactivation appeal. Please check your connection and try again.';
      Alert.alert('Appeal Not Submitted', msg);
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('account.submit_appeal')} showBack={navigation.canGoBack()} onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={s.titleBlock}>
            <Icon name={hasPendingAppeal ? 'hourglass-empty' : 'send'} size={28} color={_tc.gold} />
            <Text style={s.title}>
              {hasPendingAppeal ? 'Appeal Pending Review' : t('account.request_reactivation')}
            </Text>
            <Text style={s.subtitle}>
              {hasPendingAppeal
                ? `Reference ${latestAppeal?.referenceCode || ''} is currently ${latestAppeal?.status || 'OPEN'}. Your account remains restricted until Admin review finishes.`
                : t('account.our_team_reviews_all_appeals_manually_and_responds_within')}
            </Text>
          </View>

          {hasPendingAppeal ? (
            <View style={s.tipsCard}>
              <Text style={s.tipsTitle}>{`Reference: ${latestAppeal?.referenceCode || 'Pending'}`}</Text>
              <Text style={s.tipText}>{`Status: ${latestAppeal?.status}`}</Text>
              {latestAppeal?.reviewNote ? (
                <Text style={[s.tipText, { marginTop: 6, color: _tc.gold }]}>{latestAppeal.reviewNote}</Text>
              ) : null}
            </View>
          ) : (
            <>
              <View style={s.tipsCard}>
                <Text style={s.tipsTitle}> {t('account.tips_for_a_strong_appeal')} </Text>
                {[t('account.acknowledge_the_violation_clearly') as string, t('account.explain_any_misunderstanding') as string, t('account.commit_to_following_community_guidelines') as string].map((tip) =>
                <View key={tip} style={s.tipRow}>
                    <Icon name="check-circle-outline" size={14} color={_tc.safetyGreen} />
                    <Text style={s.tipText}>{tip}</Text>
                  </View>
                )}
              </View>
              <Text style={s.inputLabel}> {t('account.your_message')} </Text>
              <View style={s.inputCard}>
                <TextInput style={s.input} value={message} onChangeText={(txt) => setMessage(txt.slice(0, 800))}
                placeholder={t('account.type_your_appeal_message_here')} placeholderTextColor={_tc.textMuted}
                multiline textAlignVertical="top" selectionColor={_tc.gold} editable={appealEligible && !loading} />
                <Text style={s.charCount}>{message.length}/800</Text>
              </View>
            </>
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
      {!hasPendingAppeal && appealEligible ? (
        <View style={s.footer}>
          <TouchableOpacity accessibilityRole="button" style={[s.submitBtn, (!message.trim() || loading) && s.submitBtnDisabled]}
          onPress={() => void handleSubmit()} disabled={!message.trim() || loading} activeOpacity={0.85}>
            <Icon name="send" size={17} color={_tc.onGold} style={{ marginRight: 8 }} />
            <Text style={s.submitBtnText}>{loading ? t('account.submitting') : t('account.submit_appeal_btn')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>);

}
export default AccountReactivationRequestScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg }, content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          titleBlock: { alignItems: 'center', marginBottom: spacing.xl, gap: spacing.sm },
          title: { fontFamily: fontFamily.playfairBold, fontSize: 22, color: _tc.textPrimary, textAlign: 'center' },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textMuted, textAlign: 'center', lineHeight: 21 },
          bold: { fontFamily: fontFamily.interBold, color: _tc.gold },
          tipsCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl, borderWidth: 1, borderColor: _tc.hairline, padding: spacing.lg, marginBottom: spacing.lg },
          tipsTitle: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textSecondary, marginBottom: spacing.md },
          tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 4 },
          tipText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted, flex: 1, lineHeight: 19 },
          inputLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          inputCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl, borderWidth: 1, borderColor: _tc.hairline, overflow: 'hidden' },
          input: { padding: spacing.lg, minHeight: 140, fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary, lineHeight: 22 },
          charCount: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted, textAlign: 'right', padding: spacing.sm },
          footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: _tc.hairline },
          submitBtn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: _tc.gold, borderRadius: radius.md },
          submitBtnDisabled: { opacity: 0.45 },
          submitBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });