import { useTranslation } from 'react-i18next';
/**
 * CPN-057 — Profile Review Pending Screen
 * Phase 4C — Profile submitted for CoBuddy review by Trust & Safety team.
 */
import React, { useCallback, useRef, useState } from 'react';
import { AppState, View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { useAuthStore } from '../../store/slices/authStore';
import { KycService } from '../../services/api/services/kyc.service';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { VerificationStackParamList } from '../../types/navigation.types';
import { verificationEntryRoute } from '../../navigation/applicationFlowResolver';
import { Routes } from '../../navigation/routes';

type Props = StackScreenProps<VerificationStackParamList, typeof Routes.PROFILE_REVIEW_PENDING>;

const STATUS_ICONS = {
  completed: 'check-circle',
  active: 'radio-button-checked',
  pending: 'radio-button-unchecked'
};

const normalizeReviewStepStatus = (raw: unknown): keyof typeof STATUS_ICONS => {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'completed' || s === 'done') return 'completed';
  if (s === 'active' || s === 'in progress' || s === 'in_progress') return 'active';
  return 'pending';
};

export function ProfileReviewPendingScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const { profileReviewStatus, setProfileReviewStatus, setVerificationStatus } = useApplicationStore();
  const { setAuthStatus } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingStepDetail, setPendingStepDetail] = useState<string | null>(null);
  const [idVerified, setIdVerified] = useState<boolean | null>(null);
  const [kycApproved, setKycApproved] = useState<boolean>(false);
  const [kycStatusLabel, setKycStatusLabel] = useState<string | null>(null);
  const fetchLockRef = useRef(false);

  const syncReviewStatusFromServer = useCallback(
    async (force = true) => {
      if (fetchLockRef.current) return;
      fetchLockRef.current = true;
      setRefreshing(true);
      try {
        const res: any = await KycService.getKycStatus(force);
        const statusObj = res?.onboardingStatus || res || {};
        const vStatus = String(statusObj.verificationStatus || '').toLowerCase();
        const appStatus = String(statusObj.applicationStatus || statusObj.draftStatus || '').toLowerCase();
        const approved =
          statusObj.kycApproved === true ||
          vStatus === 'approved' ||
          appStatus === 'published' ||
          appStatus === 'approved';
        const rejected = vStatus === 'rejected' || appStatus === 'rejected';

        setStatusError(null);
        setIdVerified(typeof statusObj.idVerified === 'boolean' ? statusObj.idVerified : null);
        setKycApproved(approved);
        setKycStatusLabel(
          typeof statusObj.kycStatusLabel === 'string' && statusObj.kycStatusLabel.trim()
            ? statusObj.kycStatusLabel.trim()
            : null,
        );
        setPendingStepDetail(
          typeof statusObj.pendingReviewReason === 'string' ? statusObj.pendingReviewReason : null,
        );

        if (rejected) {
          if (vStatus === 'rejected') setVerificationStatus('rejected');
          if (appStatus === 'rejected') setProfileReviewStatus('rejected');
          navigation.replace(verificationEntryRoute(useApplicationStore.getState()));
        } else if (approved) {
          setProfileReviewStatus('approved');
          setVerificationStatus('approved');
          // Transition straight to MainApp (Home Dashboard & Profile).
          setAuthStatus('active');
          return;
        } else {
          setProfileReviewStatus('pending');
        }
      } catch {
        setStatusError('Unable to refresh verification status. Please pull down to retry.');
      } finally {
        fetchLockRef.current = false;
        setRefreshing(false);
      }
    },
    [navigation, setAuthStatus, setProfileReviewStatus, setVerificationStatus],
  );

  useFocusEffect(
    useCallback(() => {
      void syncReviewStatusFromServer(true);
      // Bounded foreground polling so Admin approval automatically opens Home Dashboard.
      const intervalId = setInterval(() => {
        void syncReviewStatusFromServer(true);
      }, 15000);
      const appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          void syncReviewStatusFromServer(true);
        }
      });
      return () => {
        clearInterval(intervalId);
        appStateSub.remove();
      };
    }, [syncReviewStatusFromServer]),
  );

  const handleCheckStatus = () => {
    if (profileReviewStatus === 'approved' || kycApproved) {
      setAuthStatus('active');
    } else if (profileReviewStatus === 'rejected') {
      navigation.replace(verificationEntryRoute(useApplicationStore.getState()));
    } else {
      void syncReviewStatusFromServer(true);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void syncReviewStatusFromServer(true)}
            tintColor={_tc.gold}
          />
        }
      >

        {/* ── Hero ── */}
        <View style={styles.stepBadge}>
          <Icon name="adjust" size={14} color={_tc.gold} />
          <Text style={styles.stepBadgeText}>{t("content.application_kyc.ProfileReviewPendingContent.STEP_LABEL")}</Text>
        </View>
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="hourglass-top" size={44} color={_tc.warningAmber} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="admin-panel-settings" size={16} color={_tc.gold} />
          </View>
        </View>

        {/* ── Step badge ── */}

        {/* ── Status badge ── */}
        <View style={styles.statusBadge}>
          <Icon name="schedule" size={14} color={_tc.warningAmber} />
          <Text style={styles.statusBadgeText}>
            {kycStatusLabel || t("content.application_kyc.ProfileReviewPendingContent.STATUS_BADGE")}
          </Text>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.ProfileReviewPendingContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.ProfileReviewPendingContent.SUBHEADLINE")}</Text>

        {statusError ? (
          <GlassCard style={styles.noteCard}>
            <Text style={[styles.noteText, { color: _tc.softWarning }]}>{statusError}</Text>
          </GlassCard>
        ) : pendingStepDetail || idVerified !== null ? (
          <GlassCard style={styles.noteCard}>
            <Text style={styles.noteText}>
              {kycApproved
                ? 'KYC Approved — your profile is verified and ready.'
                : `ID Verification: ${idVerified ? 'Submitted' : 'Pending'} · KYC Approval: Pending${pendingStepDetail ? `\nNext step: ${pendingStepDetail}` : ''}`}
            </Text>
          </GlassCard>
        ) : null}

        {/* ── Status card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.ProfileReviewPendingContent.STATUS_TITLE").toUpperCase()}</Text>
          <View style={styles.statusLabelRow}>
            <View style={styles.statusLabelIconWrap}>
              <Icon name="admin-panel-settings" size={20} color={_tc.gold} />
            </View>
            <View style={styles.statusLabelContent}>
              <Text style={styles.statusLabel}>{t("content.application_kyc.ProfileReviewPendingContent.STATUS_LABEL")}</Text>
              <Text style={styles.statusDesc}>{t("content.application_kyc.ProfileReviewPendingContent.STATUS_DESC")}</Text>
            </View>
          </View>
          <View style={styles.statusItemList}>
            {((Array.isArray(t("content.application_kyc.ProfileReviewPendingContent.STATUS_ITEMS", { returnObjects: true })) ? (t("content.application_kyc.ProfileReviewPendingContent.STATUS_ITEMS", { returnObjects: true }) as any[]) : [])).map((item, index) => {
              const s = normalizeReviewStepStatus(item?.status);
              const labelColor =
                s === 'completed'
                  ? _tc.safetyGreen
                  : s === 'active'
                    ? _tc.gold
                    : _tc.textSecondary;
              return (
                <View key={`ui-opt-${index}-${item.label}`} style={styles.statusItemRow}>
                  <Icon name={STATUS_ICONS[s] as any} size={18} color={labelColor} style={styles.statusItemIcon} />
                  <View style={styles.statusItemContent}>
                    <Text style={[styles.statusItemLabel, { color: labelColor }]}>{item.label}</Text>
                    {'detail' in item && item.detail ? (
                      <Text style={styles.statusItemDetail}>{item.detail}</Text>
                    ) : null}
                  </View>
                </View>);

            })}
          </View>
        </GlassCard>

        {/* ── What CoBuddy reviews card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.ProfileReviewPendingContent.REVIEW_TITLE").toUpperCase()}</Text>
          <View style={styles.itemList}>
            {((Array.isArray(t("content.application_kyc.ProfileReviewPendingContent.REVIEW_ITEMS", { returnObjects: true })) ? (t("content.application_kyc.ProfileReviewPendingContent.REVIEW_ITEMS", { returnObjects: true }) as any[]) : [])).map((item, index) =>
            <View key={`ui-opt-${index}-${item.label}`} style={styles.itemRow}>
                <View style={styles.itemIconWrap}>
                  <Icon name={item.icon as any} size={22} color={_tc.gold} />
                </View>
                <View style={styles.itemContent}>
                  <Text style={styles.itemLabel}>{item.label}</Text>
                  <Text style={styles.itemDesc}>{item.description}</Text>
                </View>
              </View>
            )}
          </View>
        </GlassCard>

        {/* ── Timeline card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.CommonKycContent.REVIEW_TIMELINE")}</Text>
          <View style={styles.timelineRow}>
            {((Array.isArray(t("content.application_kyc.ProfileReviewPendingContent.TIMELINE_STEPS", { returnObjects: true })) ? (t("content.application_kyc.ProfileReviewPendingContent.TIMELINE_STEPS", { returnObjects: true }) as any[]) : [])).map((step, i) =>
            <React.Fragment key={`ui-opt-${i}-${step}`}>
                <View style={styles.timelineStep}>
                  <View style={[styles.timelineDot, i === 0 && styles.timelineDotDone, i === 1 && styles.timelineDotActive]}>
                    <Icon name={i === 0 ? 'task-alt' : i === 1 ? 'manage-search' : 'workspace-premium'} size={14} color={i === 0 ? '#fff' : i === 1 ? _tc.gold : _tc.textMuted} />
                  </View>
                  <Text style={[styles.timelineLabel, i === 1 && styles.timelineLabelActive]}>{step}</Text>
                </View>
                {i < ((Array.isArray(t("content.application_kyc.ProfileReviewPendingContent.TIMELINE_STEPS", { returnObjects: true })) ? (t("content.application_kyc.ProfileReviewPendingContent.TIMELINE_STEPS", { returnObjects: true }) as any[]) : [])).length - 1 && <View style={styles.timelineConnector} />}
              </React.Fragment>
            )}
          </View>
        </GlassCard>

        {/* ── Editing limited note ── */}
        <GlassCard style={styles.noteCard}>
          <View style={styles.noteRow}>
            <View style={styles.noteIconWrap}>
              <Icon name="lock" size={spacing.iconMd} color={_tc.gold} />
            </View>
            <Text style={styles.noteText}>{t("content.application_kyc.ProfileReviewPendingContent.EDITING_NOTE")}</Text>
          </View>
        </GlassCard>

        {/* ── Not public note ── */}
        <Text style={styles.notPublicNote}>{t("content.application_kyc.ProfileReviewPendingContent.NOT_PUBLIC_NOTE")}</Text>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* ── CTA Footer ── */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={
            profileReviewStatus === 'approved'
              ? t("content.application.ProfileReviewPendingScreen.view_approval")
              : profileReviewStatus === 'rejected'
                ? t("content.application.ProfileReviewPendingScreen.view_feedback")
                : t("content.application_kyc.ProfileReviewPendingContent.CTA_CHECK_STATUS")
          }
          onPress={handleCheckStatus}
          disabled={refreshing}
          variant="primary"
          leftIcon={
            profileReviewStatus === 'approved'
              ? 'verified'
              : profileReviewStatus === 'rejected'
                ? 'edit-note'
                : 'refresh'
          }
          accessibilityLabel={t("accessibility.check_review_status")} />
        
        <ActionButton
          label={t("content.application_kyc.ProfileReviewPendingContent.CTA_SUPPORT")}
          onPress={() => (navigation as any).navigate(Routes.CREATE_SUPPORT_TICKET)}
          variant="ghost"
          style={styles.supportBtn}
          accessibilityLabel={t("accessibility.contact_support")} />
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

          stepBadge: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'center',
            backgroundColor: _tc.elevatedSurface, borderRadius: radius.full,
            borderWidth: 1, borderColor: _tc.border, paddingHorizontal: spacing.md, paddingVertical: 6
          },
          stepBadgeText: { ...textStyles.labelSm, color: _tc.gold },
          statusBadge: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'center',
            backgroundColor: _tc.warningAmberSubtle, borderRadius: radius.full,
            borderWidth: 1, borderColor: `${_tc.warningAmber}30`, paddingHorizontal: spacing.md, paddingVertical: 6
          },
          statusBadgeText: { ...textStyles.labelMd, color: _tc.warningAmber },

          headline: { ...textStyles.displayMd, color: _tc.textPrimary, textAlign: 'center', fontFamily: 'PlayfairDisplay-SemiBold' },
          subheadline: { ...textStyles.bodyMd, color: _tc.textSecondary, textAlign: 'center' },

          card: { gap: spacing.md },
          cardTitle: { ...textStyles.labelMd, color: _tc.gold, textTransform: 'uppercase', letterSpacing: 1.2 },

          statusLabelRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          statusLabelIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          statusLabelContent: { flex: 1, minWidth: 0 },
          statusLabel: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          statusDesc: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 16 },

          statusItemList: { gap: spacing.md, marginTop: spacing.xs },
          statusItemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
          statusItemIcon: { marginTop: 2, flexShrink: 0 },
          statusItemContent: { flex: 1, minWidth: 0, gap: 2 },
          statusItemLabel: { ...textStyles.labelMd },
          statusItemDetail: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 17 },

          itemList: { gap: spacing.md },
          itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          itemIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          itemContent: { flex: 1 },
          itemLabel: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          itemDesc: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 16 },

          timelineRow: { flexDirection: 'row', alignItems: 'center' },
          timelineStep: { alignItems: 'center', gap: spacing.xs, flex: 1 },
          timelineDot: {
            width: 30, height: 30, borderRadius: 15, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center'
          },
          timelineDotDone: { backgroundColor: _tc.safetyGreen, borderColor: _tc.safetyGreen },
          timelineDotActive: { borderColor: _tc.gold },
          timelineLabel: { ...textStyles.labelSm, color: _tc.textSecondary, textAlign: 'center' },
          timelineLabelActive: { color: _tc.gold },
          timelineConnector: { height: 1, flex: 0.3, backgroundColor: _tc.border },

          noteCard: { gap: 0 },
          noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          noteIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          noteText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          notPublicNote: { ...textStyles.labelSm, color: _tc.textMuted, textAlign: 'center', fontStyle: 'italic' },
          bottomPad: { height: spacing.xl },

          ctaWrap: {
            paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.border, gap: spacing.xs
          },
          supportBtn: { marginTop: spacing.xs },
        });
