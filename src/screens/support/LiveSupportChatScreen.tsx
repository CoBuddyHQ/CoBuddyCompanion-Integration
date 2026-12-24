/**
 * LiveSupportChatScreen (CPN-170)
 * Guides companions to a ticket-scoped support conversation because the backend
 * authorizes Socket.IO support rooms strictly by real ticket ownership.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { Routes } from '../../navigation/routes';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from 'react-i18next';

export function LiveSupportChatScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('support.live_support')}
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <View style={s.noticeWrap}>
        <View style={s.iconCircle}>
          <Icon name="support-agent" size={34} color={_tc.gold} />
        </View>
        <Text style={s.noticeTitle}>
          {t('support.ticket_chat_required_title', { defaultValue: 'Ticket-based support' })}
        </Text>
        <Text style={s.noticeBody}>
          {t('support.ticket_chat_required_body', {
            defaultValue:
              'Unscoped live chat is currently unavailable. Create a support ticket or open an existing ticket to message CoBuddy Support securely.',
          })}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.primaryBtn}
          onPress={() => navigation.navigate(Routes.CREATE_SUPPORT_TICKET)}
          activeOpacity={0.85}
        >
          <Icon name="add-circle-outline" size={18} color={_tc.onGold} />
          <Text style={s.primaryBtnText}>
            {t('support.create_ticket', { defaultValue: 'Create Support Ticket' })}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.secondaryBtn}
          onPress={() => navigation.navigate(Routes.SUPPORT_CENTER)}
          activeOpacity={0.85}
        >
          <Text style={s.secondaryBtnText}>
            {t('support.view_my_tickets', { defaultValue: 'Open Support Center' })}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
export default LiveSupportChatScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          noticeWrap: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: spacing.xl,
            gap: spacing.md,
          },
          iconCircle: {
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: spacing.xs,
          },
          noticeTitle: {
            fontFamily: fontFamily.interBold,
            fontSize: 19,
            color: _tc.textPrimary,
            textAlign: 'center',
          },
          noticeBody: {
            fontFamily: fontFamily.interRegular,
            fontSize: 14,
            lineHeight: 21,
            color: _tc.textSecondary,
            textAlign: 'center',
            marginBottom: spacing.sm,
          },
          primaryBtn: {
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.xs,
            backgroundColor: _tc.gold,
            borderRadius: radius.xl,
            paddingVertical: 14,
          },
          primaryBtnText: {
            fontFamily: fontFamily.interBold,
            fontSize: 15,
            color: _tc.onGold,
          },
          secondaryBtn: {
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: _tc.hairline,
            borderRadius: radius.xl,
            paddingVertical: 13,
          },
          secondaryBtnText: {
            fontFamily: fontFamily.interSemiBold,
            fontSize: 14,
            color: _tc.textPrimary,
          },
        });
