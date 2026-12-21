/**
* BlockCustomerScreen (CPN-132)
* Block a customer from future bookings.
*/
import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useSafetyStore } from '../../store/slices/safetyStore';
import { useTranslation } from "react-i18next";

import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

const IMPACT_ROWS = [
{ icon: 'person-off', text: 'Customer cannot see your profile' },
{ icon: 'notifications-off', text: 'No future requests from them' },
{ icon: 'verified-user', text: 'Reviewed by CoBuddy team' }];


export function BlockCustomerScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const BLOCK_REASONS = admin.blockReasons;

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const { customerName = 'Customer' } = route.params ?? {};
  const customerId =
    typeof route.params?.customerId === 'string' && route.params.customerId.trim().length > 0
      ? route.params.customerId.trim()
      : null;

  const blockCustomer = useSafetyStore((s) => s.blockCustomer);

  const [reason, setReason] = useState('');
  const [otherText, setOtherText] = useState('');
  const [blocking, setBlocking] = useState(false);

  const initials = customerName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();
  const canBlock =
    Boolean(customerId) &&
    reason.length > 0 &&
    (reason !== 'Other' || otherText.trim().length > 0);

  const handleBlock = () => {
    if (!customerId) {
      Alert.alert(t('alerts.error', 'Error'), 'Customer reference is unavailable. Please reopen this booking.');
      return;
    }
    if (!canBlock || blocking) {return;}
    Alert.alert(
      `Block ${customerName}?`, t("alerts.they_will_no_longer_be_able_to_book_sess"),

      [
      { text: t("alerts.cancel"), style: 'cancel' },
      {
        text: t("alerts.yes_block"), style: 'destructive',
        onPress: async () => {
          setBlocking(true);
          try {
            await blockCustomer(customerId, reason === 'Other' ? otherText.trim() : reason);
            if (navigation.canGoBack()) navigation.goBack();
          } catch (e: any) {
            Alert.alert(t('alerts.error', 'Error'), e?.message || 'Unable to block this customer. Please try again.');
          } finally {
            setBlocking(false);
          }
        }
      }]

    );
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('safety.block_customer')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Customer card */}
        <View style={s.customerCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials || 'C'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.customerName}>{customerName}</Text>
            {!customerId ? (
              <Text style={[s.customerPhone, { color: '#E74C3C' }]}>
                Customer reference unavailable
              </Text>
            ) : null}
          </View>
        </View>

        {/* Warning card */}
        <View style={s.warningCard}>
          <Icon name="block" size={22} color='#E74C3C' style={{ flexShrink: 0 }} />
          <Text style={s.warningText}>
             {t('safety.blocking_this_customer_will_prevent_future_bookings_existing_sessions_will_not_be_affected')} </Text>
        </View>

        {/* Reason pills */}
        <Text style={s.sectionLabel}> {t('safety.reason_for_blocking')} </Text>
        <View style={s.pillsWrap}>
          {BLOCK_REASONS.map((r) =>
          <TouchableOpacity accessibilityRole="button" key={r}
          style={[s.pill, reason === r && s.pillActive]}
          onPress={() => setReason(r)} activeOpacity={0.75}>
              <Text style={[s.pillText, reason === r && s.pillTextActive]}>{r}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Other text input */}
        {reason === 'Other' &&
        <TextInput
          style={s.otherInput}
          value={otherText}
          onChangeText={setOtherText}
          placeholder={t('safety.please_describe_the_reason')}
          placeholderTextColor={_tc.textMuted}
          multiline
          selectionColor={_tc.gold}
          textAlignVertical="top" />

        }

        {/* Impact list */}
        <Text style={[s.sectionLabel, { marginTop: spacing.md }]}> {t('safety.what_happens_when_you_block')} </Text>
        <View style={s.impactCard}>
          {IMPACT_ROWS.map((row, i) =>
          <View key={row.text}>
              <View style={s.impactRow}>
                <Icon name={row.icon as any} size={18} color={_tc.textMuted} />
                <Text style={s.impactText}>{row.text}</Text>
              </View>
              {i < IMPACT_ROWS.length - 1 && <View style={s.impactDivider} />}
            </View>
          )}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Actions */}
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button"
          style={[s.btnBlock, (!canBlock || blocking) && s.btnDisabled]}
          onPress={handleBlock} disabled={!canBlock || blocking} activeOpacity={0.85}>
          <Icon name="block" size={18} color="#fff" style={{ marginRight: 8 }} />
          <Text style={s.btnBlockText}>{blocking ? t("content.safety.BlockCustomerScreen.blocking") : t("content.safety.BlockCustomerScreen.block_customer")}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={s.btnCancel}
        onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
        activeOpacity={0.75}>
          <Text style={s.btnCancelText}>{t('common.cancel')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default BlockCustomerScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          customerCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.cardSurface, borderRadius: radius.xl, padding: spacing.md,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md },
          avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 2, borderColor: _tc.gold, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          avatarText: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.gold },
          customerName: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary, marginBottom: 2 },
          customerPhone: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          warningCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
            backgroundColor: 'rgba(231,76,60,0.07)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(231,76,60,0.22)',
            padding: spacing.md, marginBottom: spacing.lg },
          warningText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: '#E88', flex: 1, lineHeight: 20 },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
          pill: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.full,
            borderWidth: 1.5, borderColor: _tc.border, backgroundColor: _tc.cardSurface },
          pillActive: { borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.10)' },
          pillText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted },
          pillTextActive: { color: _tc.gold },
          otherInput: { backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1.5, borderColor: _tc.hairline,
            padding: spacing.md, minHeight: 90, marginBottom: spacing.md,
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary },
          impactCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.md },
          impactRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
          impactText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary, flex: 1 },
          impactDivider: { height: 1, backgroundColor: _tc.subtleTint },
          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline, gap: spacing.sm },
          btnBlock: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: '#C0392B' },
          btnDisabled: { opacity: 0.45 },
          btnBlockText: { fontFamily: fontFamily.interBold, fontSize: 15, color: '#fff' },
          btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md,
            borderWidth: 1.5, borderColor: _tc.hairline },
          btnCancelText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textSecondary }
        });