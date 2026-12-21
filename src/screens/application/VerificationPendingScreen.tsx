import { useTranslation } from 'react-i18next';
/**
 * CPN-052 — Verification Pending Screen
 * Phase 4C — All 6 steps submitted; waiting for manual CoBuddy review.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { VerificationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';

type Props = StackScreenProps<VerificationStackParamList, typeof Routes.VERIFICATION_PENDING>;

export function VerificationPendingScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const { verificationStatus, setVerificationStatus } = useApplicationStore();
  const [refreshing, setRefreshing] = useState(false);
  const [kycStatusLabel, setKycStatusLabel] = useState<string | null>(null);
  const [pendingStepDetail, setPendingStepDetail] = useState<string | null>(null);

  const syncFromServer = useCallback(async () => {
    setRefreshing(true);
    try {
      const res: any = await KycService.getKycStatus(true);
      const statusObj = res?.onboardingStatus || res || {};
      const vStatus = String(statusObj.verificationStatus || '').toLowerCase();
      const appStatus = String(statusObj.applicationStatus || statusObj.draftStatus || '').toLowerCase();
      setKycStatusLabel(
        typeof statusObj.kycStatusLabel === 'string' && statusObj.kycStatusLabel.trim()
          ? statusObj.kycStatusLabel.trim()
          : null,
      );
      setPendingStepDetail(
        typeof statusObj.pendingReviewReason === 'string' ? statusObj.pendingReviewReason : null,
      );
      if (statusObj.kycApproved === true || vStatus === 'approved' || appStatus === 'published' || appStatus === 'approved') {
        setVerificationStatus('approved');
      } else if (vStatus === 'rejected' || appStatus === 'rejected') {
        setVerificationStatus('rejected');
      }
    } catch {
      // Keep last known state when offline
    } finally {
      setRefreshing(false);
    }
  }, [setVerificationStatus]);

  useFocusEffect(
    useCallback(() => {
      void syncFromServer();
    }, [syncFromServer]),
  );

  // Branch immediately when the store reflects a changed verification outcome.
  // Use replace() so the back button cannot return to this stale status screen.
  useEffect(() => {
    if (verificationStatus === 'approved') {
      navigation.replace(Routes.VERIFICATION_APPROVED);
    } else if (verificationStatus === 'rejected') {
      navigation.replace(Routes.VERIFICATION_REJECTED);
    } else if (verificationStatus === 'processing') {
      navigation.replace(Routes.VERIFICATION_PROCESSING);
    }
    // 'pending' state remains on this screen — awaiting manual review.
  }, [verificationStatus, navigation]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void syncFromServer()} tintColor={_tc.gold} />}
      >

        {/* ── Hero (pending = warningAmber) ── */}
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="pending-actions" size={44} color={_tc.warningAmber} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="verified-user" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* ── Status badge ── */}
        <View style={styles.statusBadge}>
          <Icon name="schedule" size={14} color={_tc.warningAmber} />
          <Text style={styles.statusBadgeText}>
            {kycStatusLabel || t("content.application_kyc.VerificationPendingContent.STATUS_BADGE")}
          </Text>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.VerificationPendingContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>
          {pendingStepDetail || t("content.application_kyc.VerificationPendingContent.SUBHEADLINE")}
        </Text>

        {/* ── Explicit Pending Reason & Next Action ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>Pending Step &amp; Next Action</Text>
          <View style={styles.noteRow}>
            <View style={styles.warningIconWrap}>
              <Icon name="hourglass-top" size={spacing.iconMd} color={_tc.warningAmber} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.stepLabel}>
                {kycStatusLabel || 'Manual review awaiting admin decision'}
              </Text>
              <Text style={styles.noteText}>
                {pendingStepDetail || 'Our verification team reviews submitted identity and selfie evidence before approval.'}
              </Text>
              <Text style={[styles.noteText, { color: _tc.gold }]}>
                Next action: Pull down to refresh status, or check Verification Hub if a step requests re-upload.
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* ── Submitted steps card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.VerificationPendingContent.SUBMITTED_TITLE").toUpperCase()}</Text>
          <View style={styles.progressHeader}>
            <Text style={styles.progressSub}>{((Array.isArray(t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true })) ? (t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true }) as any[]) : [])).length}{' '}{t("application.of")}{' '}{((Array.isArray(t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true })) ? (t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true }) as any[]) : [])).length}{' '}{t("application.steps_completed")}</Text>
          </View>
          <View style={styles.stepList}>
            {((Array.isArray(t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true })) ? (t("content.application_kyc.VerificationPendingContent.SUBMITTED_STEPS", { returnObjects: true }) as any[]) : [])).map((step, index) =>
            <View key={`ui-opt-${index}-${step}`} style={styles.stepRow}>
                <Icon name="check-circle" size={18} color={_tc.safetyGreen} />
                <Text style={styles.stepLabel}>{step}</Text>
                <View style={styles.submittedBadge}>
                  <Text style={styles.submittedBadgeText}>{t("content.application_kyc.CommonKycContent.SUBMITTED")}</Text>
                </View>
              </View>
            )}
          </View>
        </GlassCard>

        {/* ── What happens next card ── */}
        <GlassCard style={styles.noteCard}>
          <View style={styles.noteRow}>
            <View style={styles.noteIconWrap}>
              <Icon name="info" size={spacing.iconMd} color={_tc.gold} />
            </View>
            <Text style={styles.noteText}>{t("content.application_kyc.VerificationPendingContent.NEXT_STEPS_NOTE")}</Text>
          </View>
        </GlassCard>

        {/* ── Do not resubmit warning ── */}
        <GlassCard style={styles.warningCard}>
          <View style={styles.noteRow}>
            <View style={styles.warningIconWrap}>
              <Icon name="warning" size={spacing.iconMd} color={_tc.warningAmber} />
            </View>
            <Text style={styles.noteText}>{t("content.application_kyc.VerificationPendingContent.DO_NOT_RESUBMIT")}</Text>
          </View>
        </GlassCard>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* ── CTA Footer ── */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={t("application.return_to_verification_hub")}
          onPress={() => navigation.navigate(Routes.VERIFICATION_HUB)}
          variant="primary"
          rightIcon={t("application.home")}
          accessibilityLabel={t("accessibility.return_to_verification_hub")} />
        
        <ActionButton
          label={t("content.application_kyc.VerificationPendingContent.CTA_VIEW_DETAILS")}
          onPress={() => navigation.navigate(Routes.VERIFICATION_HUB)}
          variant="ghost"
          style={styles.viewBtn}
          accessibilityLabel={t("accessibility.view_submitted_details")} />
        
      </View>
    </SafeAreaView>);

}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },

          heroWrap: { alignSelf: 'center', position: 'relative', marginBottom: spacing.sm },
          heroCircle: {
            width: 88, height: 88, borderRadius: 44, backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: `${_tc.warningAmber}40`, alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.warningAmber, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.2, shadowRadius: 16, elevation: 6
          },
          heroBadge: {
            position: 'absolute', bottom: -2, right: -2, width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.secondaryBg, borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },

          statusBadge: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'center',
            backgroundColor: _tc.warningAmberSubtle, borderRadius: radius.full,
            borderWidth: 1, borderColor: `${_tc.warningAmber}30`,
            paddingHorizontal: spacing.md, paddingVertical: 6
          },
          statusBadgeText: { ...textStyles.labelMd, color: _tc.warningAmber },

          headline: { ...textStyles.displayMd, color: _tc.textPrimary, textAlign: 'center', fontFamily: 'PlayfairDisplay-SemiBold' },
          subheadline: { ...textStyles.bodyMd, color: _tc.textSecondary, textAlign: 'center' },

          card: { gap: spacing.md },
          cardTitle: { ...textStyles.labelMd, color: _tc.gold, textTransform: 'uppercase', letterSpacing: 1.2 },
          progressHeader: { alignItems: 'flex-start' },
          progressSub: { ...textStyles.bodySm, color: _tc.textSecondary },

          stepList: { gap: spacing.sm },
          stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
          stepLabel: { flex: 1, ...textStyles.labelMd, color: _tc.textPrimary },
          submittedBadge: {
            backgroundColor: `${_tc.safetyGreen}18`, borderRadius: radius.sm,
            borderWidth: 1, borderColor: `${_tc.safetyGreen}30`,
            paddingHorizontal: spacing.sm, paddingVertical: 3
          },
          submittedBadgeText: { ...textStyles.labelSm, color: _tc.safetyGreen },

          noteCard: { gap: 0 },
          noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          noteIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          noteText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          warningCard: { borderColor: `${_tc.warningAmber}30` },
          warningIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.warningAmberSubtle,
            borderWidth: 1, borderColor: `${_tc.warningAmber}30`, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },

          bottomPad: { height: spacing.xl },
          ctaWrap: {
            paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.border, gap: spacing.xs
          },
          viewBtn: { marginTop: spacing.xs }
        });