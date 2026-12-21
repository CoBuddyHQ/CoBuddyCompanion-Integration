import i18next from "i18next"; /**
* LegalAgreementsScreen (CPN-147)
*/
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Linking, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from "react-i18next";

const DOCS: {icon: string;label: string;sub: string;url: string;}[] = [{ icon: "description", label: "content.settings.LegalAgreementsScreen.docs.0.label", sub: "content.settings.LegalAgreementsScreen.docs.0.sub", url: "https://cobuddy.app/terms" }, { icon: "privacy-tip", label: "content.settings.LegalAgreementsScreen.docs.1.label", sub: "content.settings.LegalAgreementsScreen.docs.1.sub", url: "https://cobuddy.app/privacy" }, { icon: "handshake", label: "content.settings.LegalAgreementsScreen.docs.2.label", sub: "content.settings.LegalAgreementsScreen.docs.2.sub", url: "https://cobuddy.app/companion-agreement" }, { icon: "groups", label: "content.settings.LegalAgreementsScreen.docs.3.label", sub: "content.settings.LegalAgreementsScreen.docs.3.sub", url: "https://cobuddy.app/community" }] as any[];






export function LegalAgreementsScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const openDoc = (label: string, url: string) => {
    const docTitle = t(label);
    Alert.alert(
      docTitle,
      `View the latest published policy inside the app. External web link (${url}) is currently unavailable.`,
      [
        {
          text: 'View In-App Policy',
          onPress: () => navigation.navigate(Routes.POLICY_CENTER),
        },
        {
          text: 'Open Web Link',
          onPress: () => {
            Linking.openURL(url).catch(() =>
              Alert.alert(
                t("alerts.could_not_open", 'Unable to Open Link'),
                `Could not open ${url}. Please check your internet connection or view the policy inside the app.`,
                [
                  { text: 'View In-App Policy', onPress: () => navigation.navigate(Routes.POLICY_CENTER) },
                  { text: 'Retry', onPress: () => openDoc(label, url) },
                  { text: t('alerts.cancel', 'Cancel'), style: 'cancel' },
                ],
              ),
            );
          },
        },
        { text: t('alerts.cancel', 'Cancel'), style: 'cancel' },
      ],
    );
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('settings.legal_agreements')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.noticeCard}>
          <Icon name="menu-book" size={16} color={_tc.gold} style={{ marginTop: 1 }} />
          <Text style={s.noticeText}>
            Tap any document below to view the published policy in-app. External cobuddy.app web pages are currently unreachable.
          </Text>
        </View>

        <View style={s.card}>
          {DOCS.map((doc, i) =>
          <View key={t(doc.label)}>
              {i > 0 && <View style={s.sep} />}
              <TouchableOpacity accessibilityRole="button" style={s.row} onPress={() => openDoc(doc.label, doc.url)} activeOpacity={0.75}>
                <View style={s.iconWrap}>
                  <Icon name={doc.icon as any} size={20} color={_tc.gold} />
                </View>
                <View style={s.rowText}>
                  <Text style={s.rowLabel}>{t(doc.label)}</Text>
                  <Text style={s.rowSub}>{t(doc.sub)}</Text>
                </View>
                <Icon name="chevron-right" size={20} color={_tc.textMuted} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={{ flex: 1, minHeight: 80 }} />

        <Text style={s.version}> {t('settings.version_1_0_4')} </Text>
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default LegalAgreementsScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, flexGrow: 1 },
          card: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline },
          noticeCard: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)', borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            padding: spacing.md, marginBottom: spacing.md,
          },
          noticeText: {
            flex: 1, fontFamily: fontFamily.interRegular, fontSize: 12,
            lineHeight: 18, color: _tc.textSecondary,
          },
          sep: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
          iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(214,168,79,0.10)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          rowText: { flex: 1 },
          rowLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary, marginBottom: 2 },
          rowSub: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          version: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, textAlign: 'center' }
        });