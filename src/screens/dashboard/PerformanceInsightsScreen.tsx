import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";
import { apiGet } from '../../services/api/client';

type Period = 'week' | 'month';

export function PerformanceInsightsScreen(): React.JSX.Element {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [period, setPeriod] = useState<Period>('week');
  const [liveMetrics, setLiveMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const handleRetry = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setLiveMetrics(null);
    apiGet(`/companion/dashboard/performance?period=${period}`)
      .then((res: any) => {
        if (active) {
          setLiveMetrics(res ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setLiveMetrics(null);
          setLoadError('Unable to load performance metrics right now.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, refreshTick]);

  const views = typeof liveMetrics?.views === 'number' ? liveMetrics.views : null;
  const delta = typeof liveMetrics?.delta === 'number' ? liveMetrics.delta : null;
  const conversionRate = liveMetrics?.conversionRate ?? '—';
  const avgResponseTime = liveMetrics?.avgResponseTime ?? '—';
  const profileClickThrough = liveMetrics?.profileClickThrough ?? '—';

  const rows = [
    { label: t("content.dashboard.PerformanceInsightsScreen.booking_conversion_rate"), value: String(conversionRate), icon: 'trending-up' },
    { label: t("content.dashboard.PerformanceInsightsScreen.avg_response_time"), value: String(avgResponseTime), icon: 'timer' },
    { label: t("content.dashboard.PerformanceInsightsScreen.profile_click_through"), value: String(profileClickThrough), icon: 'ads-click' },
  ];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.rootBg} />
      <AppHeader title={t('dashboard.performance_insights')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Toggle */}
        <View style={s.toggleRow}>
          {(['week', 'month'] as Period[]).map((p) =>
          <TouchableOpacity accessibilityRole="button" key={p} style={[s.togglePill, period === p && s.togglePillActive]}
          onPress={() => setPeriod(p)} activeOpacity={0.75}>
              <Text style={[s.toggleText, period === p && s.toggleTextActive]}>
                {p === 'week' ? t("content.dashboard.PerformanceInsightsScreen.this_week") : t("content.dashboard.PerformanceInsightsScreen.this_month")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={[s.metricCard, { justifyContent: 'center', paddingVertical: spacing.xl }]}>
            <ActivityIndicator size="small" color={colors.gold} />
            <Text style={s.metricLabel}>Loading insights...</Text>
          </View>
        ) : loadError ? (
          <View style={[s.metricCard, { flexDirection: 'column', alignItems: 'center', gap: spacing.sm }]}>
            <Icon name="error-outline" size={24} color={colors.warningAmber} />
            <Text style={[s.metricLabel, { textAlign: 'center', color: colors.textSecondary }]}>{loadError}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={handleRetry} style={s.deltaBadge}>
              <Icon name="refresh" size={14} color={colors.gold} />
              <Text style={[s.deltaText, { color: colors.gold }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Big metric */}
            <View style={s.metricCard}>
              <View style={s.metricIconWrap}>
                <Icon name="visibility" size={22} color={colors.gold} />
              </View>
              <View style={s.metricCenter}>
                <Text style={s.metricLabel}> {t('dashboard.profile_views')} </Text>
                <Text style={s.metricValue}>{views !== null ? views.toLocaleString() : '—'}</Text>
              </View>
              {delta !== null ? (
                <View style={s.deltaBadge}>
                  <Icon name={delta >= 0 ? 'arrow-upward' : 'arrow-downward'} size={12} color={delta >= 0 ? colors.safetyGreen : colors.errorRed} />
                  <Text style={[s.deltaText, delta < 0 && { color: colors.errorRed }]}>{delta >= 0 ? `+${delta}` : delta}%</Text>
                </View>
              ) : null}
            </View>

            {/* Info rows */}
            <Text style={s.sectionLabel}> {t('dashboard.key_metrics')} </Text>
            <View style={s.card}>
              {rows.map((row, i) =>
              <View key={row.label}>
                  {i > 0 && <View style={s.sep} />}
                  <View style={s.infoRow}>
                    <View style={s.infoIconWrap}>
                      <Icon name={row.icon as any} size={16} color={colors.gold} />
                    </View>
                    <Text style={s.infoLabel}>{row.label}</Text>
                    <Text style={s.infoValue}>{row.value}</Text>
                  </View>
                </View>
              )}
            </View>
          </>
        )}

        {/* Footer note */}
        <View style={s.footerNote}>
          <Icon name="info-outline" size={13} color={colors.textMuted} style={{ flexShrink: 0 }} />
          <Text style={s.footerText}>
             {t('dashboard.high_conversion_rates_lead_to_more_featured_placements')} </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>);

}
export default PerformanceInsightsScreen;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.rootBg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  toggleRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  togglePill: { flex: 1, alignItems: 'center', paddingVertical: 10,
    borderRadius: radius.xl, backgroundColor: colors.cardSurface,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.08)' },
  togglePillActive: { backgroundColor: 'rgba(214,168,79,0.10)', borderColor: colors.gold },
  toggleText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: colors.textMuted },
  toggleTextActive: { color: colors.gold },
  metricCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: '#1A2D45', borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
    padding: spacing.lg, marginBottom: spacing.lg },
  metricIconWrap: { width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(214,168,79,0.12)', borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  metricCenter: { flex: 1 },
  metricLabel: { fontFamily: fontFamily.interRegular, fontSize: 12, color: colors.textMuted, marginBottom: 3 },
  metricValue: { fontFamily: fontFamily.playfairBold, fontSize: 36, color: colors.gold, lineHeight: 40 },
  deltaBadge: { flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(109,214,165,0.10)', borderRadius: radius.full,
    borderWidth: 1, borderColor: 'rgba(109,214,165,0.28)',
    paddingHorizontal: 8, paddingVertical: 4 },
  deltaText: { fontFamily: fontFamily.interBold, fontSize: 12, color: colors.safetyGreen },
  sectionLabel: { fontFamily: fontFamily.interBold, fontSize: 11, color: colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
  card: { backgroundColor: colors.cardSurface, borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', marginBottom: spacing.md },
  sep: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginHorizontal: spacing.md },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  infoIconWrap: { width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(214,168,79,0.10)', borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  infoLabel: { flex: 1, fontFamily: fontFamily.interRegular, fontSize: 13, color: colors.textSecondary },
  infoValue: { fontFamily: fontFamily.interBold, fontSize: 14, color: colors.textPrimary },
  footerNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: 'rgba(214,168,79,0.06)', borderRadius: radius.lg,
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.15)', padding: spacing.md },
  footerText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: colors.textMuted,
    flex: 1, lineHeight: 18 }
});