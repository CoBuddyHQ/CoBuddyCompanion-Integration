/**
 * DataDownloadScreen (CPN-148)
 */
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, StyleSheet, StatusBar, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

import { apiPost } from '../../services/api/client';
import { Endpoints } from '../../services/api/endpoints';
import { useAuthStore } from '../../store/slices/authStore';

const getExportHistoryKey = (companionId?: string | null) =>
  companionId ? `@cobuddy_companion_data_exports_${companionId}` : null;

type ExportRecord = { id: string; date: string; status: string; archiveText?: string };

export function DataDownloadScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const companionId = useAuthStore((s) => s.companionId);
  const [requests, setRequests] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const key = getExportHistoryKey(companionId);
    if (!key) {
      setRequests([]);
      return;
    }
    setRequests([]);
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setRequests(parsed);
        }
      })
      .catch(() => {});
  }, [companionId]);

  const handleRequest = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res: any = await apiPost(Endpoints.ACCOUNT.DATA_EXPORT, {});
      const now = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const archiveText = res?.archive
        ? JSON.stringify(res.archive, null, 2)
        : (res?.downloadLink || res?.message || `Exported at ${now}`);
      const newEntry: ExportRecord = {
        id: String(Date.now()),
        date: now,
        status: 'Ready',
        archiveText,
      };
      const scopedKey = getExportHistoryKey(companionId);
      setRequests((prev) => {
        const next = [newEntry, ...prev].slice(0, 10);
        if (scopedKey) {
          AsyncStorage.setItem(scopedKey, JSON.stringify(next)).catch(() => {});
        }
        return next;
      });
      
      Alert.alert(
        t("alerts.request_submitted") || 'Export Ready',
        res?.message || 'Your CoBuddy Companion data archive has been compiled.',
        [
          { text: t("alerts.ok") || 'Close', style: 'cancel' },
          {
            text: 'Share Summary',
            onPress: () => {
              Share.share({
                title: 'CoBuddy Companion Data Export',
                message: `CoBuddy Companion Data Export\n\n${archiveText}`,
              }).catch(() => {});
            },
          },
        ]
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to submit data download request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('settings.download_my_data')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Info card */}
        <View style={s.infoCard}>
          <View style={s.infoIconWrap}>
            <Icon name="cloud-download" size={28} color={_tc.gold} />
          </View>
          <Text style={s.infoTitle}> {t('settings.your_data_archive')} </Text>
          <Text style={s.infoBody}>
             {t('settings.request_a_copy_of_all_your_cobuddy_data_including_chat_logs_earnings_history_and_profile_information_we_will_prepare_a_secure_download_link_and_email_it_to_you')} </Text>
        </View>

        {/* What's included */}
        <Text style={s.sectionLabel}> {t('settings.what_s_included')} </Text>
        <View style={s.card}>
          {[
          { icon: 'chat', label: t("content.settings.DataDownloadScreen.chat_logs_session_notes") },
          { icon: 'account-balance-wallet', label: t("content.settings.DataDownloadScreen.earnings_transaction_history") },
          { icon: 'person', label: t("content.settings.DataDownloadScreen.profile_data_preferences") },
          { icon: 'star', label: t("content.settings.DataDownloadScreen.reviews_and_ratings_received") }].
          map((item, i) =>
          <View key={item.label}>
              {i > 0 && <View style={s.sep} />}
              <View style={s.row}>
                <Icon name={item.icon as any} size={18} color={_tc.gold} />
                <Text style={s.rowLabel}>{item.label}</Text>
              </View>
            </View>
          )}
        </View>

        {/* CTA */}
        <TouchableOpacity accessibilityRole="button" style={s.btn} onPress={handleRequest} activeOpacity={0.85}>
          <Icon name="cloud-download" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={s.btnText}> {t('settings.request_data_archive')} </Text>
        </TouchableOpacity>

        {/* Recent requests */}
        <Text style={s.sectionLabel}> {t('settings.recent_requests')} </Text>
        {requests.length === 0 ? (
          <View style={s.emptyCard}>
            <Icon name="inbox" size={28} color={_tc.textMuted} />
            <Text style={s.emptyText}> {t('settings.no_recent_requests')} </Text>
          </View>
        ) : (
          <View style={s.card}>
            {requests.map((req, i) => (
              <View key={req.id}>
                {i > 0 && <View style={s.sep} />}
                <TouchableOpacity
                  accessibilityRole="button"
                  style={s.row}
                  onPress={() => {
                    if (req.archiveText) {
                      Share.share({
                        title: `CoBuddy Export (${req.date})`,
                        message: `CoBuddy Companion Data Export (${req.date})\n\n${req.archiveText}`,
                      }).catch(() => {});
                    }
                  }}
                  activeOpacity={req.archiveText ? 0.75 : 1}>
                  <Icon name="cloud-done" size={20} color={_tc.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowLabel}>Data Archive ({req.date})</Text>
                    <Text style={{ fontSize: 12, color: _tc.safetyGreen }}>{req.status}{req.archiveText ? ' • Tap to Share' : ''}</Text>
                  </View>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default DataDownloadScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          infoCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.lg,
            alignItems: 'center', marginBottom: spacing.lg, gap: spacing.sm },
          infoIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)', alignItems: 'center', justifyContent: 'center' },
          infoTitle: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.textPrimary },
          infoBody: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            textAlign: 'center', lineHeight: 20 },
          sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
          card: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, marginBottom: spacing.md },
          sep: { height: 1, backgroundColor: _tc.subtleTint, marginHorizontal: spacing.md },
          row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
          rowLabel: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textSecondary },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold, marginBottom: spacing.lg },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold },
          emptyCard: { backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1, borderColor: _tc.hairline, padding: spacing.xl,
            alignItems: 'center', gap: spacing.sm },
          emptyText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted }
        });