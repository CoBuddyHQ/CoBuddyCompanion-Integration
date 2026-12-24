/**
 * IdentityVerificationStatusScreen (CPN-195)
 * Read-only Companion Identity & KYC Status screen opened from Profile > More > Identity / KYC.
 * Fetches real backend status on open, focus, AppState resume, and pull-to-refresh.
 * Never auto-restarts KYC when verified, never shows false verification on network failure,
 * and keeps payout verification (Bank / UPI) clearly separated from identity verification.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AppHeader from '../../components/layout/AppHeader';
import { KycService } from '../../services/api/services/kyc.service';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';

export interface KycStatusPayload {
  overallStatus: 'verified' | 'pending_review' | 'rejected' | 'incomplete' | 'not_started';
  isSandbox: boolean;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  payoutReady: boolean;
  remainingSteps: string[];
  steps: {
    identity: { status: string; documentType: string | null; maskedValue: string | null; label: string };
    selfie: { status: string; hasLiveness: boolean; label: string };
    pan: { status: string; maskedValue: string | null; label: string };
    bank: { status: string; bankName: string | null; maskedValue: string | null; label: string };
    upi: { status: string; maskedValue: string | null; label: string };
  };
}

export function deriveKycSummaryFromResponse(raw: any): KycStatusPayload | null {
  const ob = raw?.onboardingStatus ?? raw?.data?.onboardingStatus ?? raw;
  if (!ob || typeof ob !== 'object') return null;
  if (ob.kycSummary && typeof ob.kycSummary === 'object') {
    return ob.kycSummary as KycStatusPayload;
  }
  const vStatus = String(ob.verificationStatus || 'not_started').toLowerCase();
  const kycApproved = Boolean(ob.kycApproved || vStatus === 'approved');
  const aadhaarDone = Boolean(ob.aadhaarKycDone || ob.idVerified);
  const selfieDone = Boolean(ob.liveSelfieSaved || ob.selfieSubmitted);
  const bankVerified = Boolean(ob.bankVerified);
  const overallStatus: KycStatusPayload['overallStatus'] = kycApproved
    ? 'verified'
    : vStatus === 'rejected'
      ? 'rejected'
      : vStatus === 'pending_review'
        ? 'pending_review'
        : aadhaarDone || selfieDone
          ? 'incomplete'
          : 'not_started';
  return {
    overallStatus,
    isSandbox: false,
    rejectionReason: vStatus === 'rejected' ? ob.pendingReviewReason || 'Verification rejected. Please resubmit.' : null,
    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    payoutReady: bankVerified,
    remainingSteps: [
      ...(!aadhaarDone ? ['Government ID (Aadhaar / PAN / Driving Licence)'] : []),
      ...(!selfieDone ? ['Live Selfie & Liveness Check'] : []),
    ],
    steps: {
      identity: {
        status: kycApproved && aadhaarDone ? 'verified' : vStatus === 'rejected' ? 'rejected' : aadhaarDone ? 'submitted' : 'not_started',
        documentType: null,
        maskedValue: aadhaarDone ? 'Submitted (masked)' : null,
        label: kycApproved && aadhaarDone ? 'Verified' : vStatus === 'rejected' ? 'Action required' : aadhaarDone ? 'Submitted' : 'Not started',
      },
      selfie: {
        status: kycApproved && selfieDone ? 'verified' : selfieDone ? 'submitted' : 'not_started',
        hasLiveness: Boolean(ob.livenessSubmitted),
        label: kycApproved && selfieDone ? 'Verified' : selfieDone ? 'Selfie received' : 'Not started',
      },
      pan: { status: 'not_started', maskedValue: null, label: 'Not provided' },
      bank: { status: bankVerified ? 'verified' : 'not_started', bankName: null, maskedValue: null, label: bankVerified ? 'Verified for payouts' : 'Not linked' },
      upi: { status: 'not_started', maskedValue: null, label: 'Not linked (optional)' },
    },
  };
}

function fmtDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function IdentityVerificationStatusScreen(): React.JSX.Element {
  const { colors: tc, isDark } = useThemeColors();
  const s = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<KycStatusPayload | null>(null);

  const loadStatus = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await KycService.getKycStatus();
      const derived = deriveKycSummaryFromResponse(res);
      if (!derived) {
        throw new Error('Could not parse verification status from server.');
      }
      setSummary(derived);
    } catch (e: any) {
      // Never show false verification on network failure.
      setSummary(null);
      setError(e?.message || 'Unable to load your verification status. Check your connection and retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadStatus(false);
    }, [loadStatus]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadStatus(true);
    });
    return () => sub.remove();
  }, [loadStatus]);

  const badgeTone = (status: string) => {
    if (status === 'verified') return { color: tc.safetyGreen, bg: tc.safetyGreenSubtle, icon: 'verified' };
    if (status === 'rejected') return { color: tc.errorRed, bg: tc.errorRedSubtle, icon: 'error-outline' };
    if (status === 'submitted' || status === 'pending' || status === 'pending_review') {
      return { color: tc.warningAmber, bg: tc.warningAmberSubtle, icon: 'schedule' };
    }
    return { color: tc.textMuted, bg: tc.subtleTint, icon: 'radio-button-unchecked' };
  };

  const renderStepRow = (
    title: string,
    icon: string,
    status: string,
    label: string,
    detail?: string | null,
    last?: boolean,
  ) => {
    const tone = badgeTone(status);
    return (
      <View key={title} style={[s.stepRow, last && { borderBottomWidth: 0 }]}>
        <View style={[s.stepIconWrap, { backgroundColor: tone.bg }]}>
          <Icon name={icon as any} size={18} color={tone.color} />
        </View>
        <View style={s.stepMid}>
          <Text style={s.stepTitle}>{title}</Text>
          {detail ? <Text style={s.stepDetail}>{detail}</Text> : null}
        </View>
        <View style={[s.chip, { backgroundColor: tone.bg, borderColor: tone.color }]}>
          <Text style={[s.chipText, { color: tone.color }]}>{label}</Text>
        </View>
      </View>
    );
  };

  const heroMeta = summary
    ? summary.overallStatus === 'verified'
      ? {
          icon: 'verified-user',
          color: tc.safetyGreen,
          bg: tc.safetyGreenSubtle,
          title: 'Identity Verified',
          desc: 'Your identity has been verified. You can view your masked status below without modifying or resubmitting details.',
        }
      : summary.overallStatus === 'pending_review'
        ? {
            icon: 'hourglass-top',
            color: tc.warningAmber,
            bg: tc.warningAmberSubtle,
            title: 'Pending / Under Review',
            desc: 'Your submitted verification details are awaiting Admin review. We will notify you as soon as a decision is ready.',
          }
        : summary.overallStatus === 'rejected'
          ? {
              icon: 'cancel',
              color: tc.errorRed,
              bg: tc.errorRedSubtle,
              title: 'Verification Rejected',
              desc: summary.rejectionReason || 'Your submission could not be approved. Please review the reason and resubmit.',
            }
          : {
              icon: 'assignment',
              color: tc.gold,
              bg: tc.goldSubtle,
              title: summary.overallStatus === 'incomplete' ? 'Verification Incomplete' : 'Verification Not Started',
              desc: 'Complete the remaining steps below to submit your profile for identity review.',
            }
    : null;

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={tc.rootBg} />
      <AppHeader
        title="Identity & KYC Status"
        showBack
        onBackPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      />

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadStatus(true)}
            tintColor={tc.gold}
            colors={[tc.gold]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading && !summary ? (
          <View style={s.stateBox}>
            <ActivityIndicator size="large" color={tc.gold} />
            <Text style={s.stateText}>Checking real-time verification status…</Text>
          </View>
        ) : error ? (
          <View style={s.errorCard}>
            <Icon name="wifi-off" size={38} color={tc.errorRed} />
            <Text style={s.errorTitle}>Status Unavailable</Text>
            <Text style={s.errorDesc}>{error}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={s.primaryBtn}
              onPress={() => void loadStatus(false)}
            >
              <Text style={s.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : summary && heroMeta ? (
          <>
            {summary.isSandbox && (
              <View style={s.sandboxBanner}>
                <Icon name="science" size={18} color={tc.warningAmber} />
                <Text style={s.sandboxText}>
                  DEMO / SANDBOX VERIFICATION — Not Production Verified
                </Text>
              </View>
            )}

            <View style={[s.heroCard, { borderColor: heroMeta.color }]}>
              <View style={[s.heroIconWrap, { backgroundColor: heroMeta.bg }]}>
                <Icon name={heroMeta.icon as any} size={36} color={heroMeta.color} />
              </View>
              <Text style={[s.heroTitle, { color: heroMeta.color }]}>{heroMeta.title}</Text>
              <Text style={s.heroDesc}>{heroMeta.desc}</Text>
              {(summary.approvedAt || summary.submittedAt) && (
                <Text style={s.heroMetaDate}>
                  {summary.approvedAt
                    ? `Approved on ${fmtDate(summary.approvedAt)}`
                    : `Submitted on ${fmtDate(summary.submittedAt)}`}
                </Text>
              )}
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>IDENTITY VERIFICATION STEPS</Text>
              <View style={s.card}>
                {renderStepRow(
                  'Aadhaar / Government ID',
                  'badge',
                  summary.steps.identity.status,
                  summary.steps.identity.label,
                  summary.steps.identity.maskedValue,
                )}
                {renderStepRow(
                  'Selfie & Liveness',
                  'face',
                  summary.steps.selfie.status,
                  summary.steps.selfie.label,
                  summary.steps.selfie.hasLiveness ? 'Active liveness recorded' : null,
                )}
                {renderStepRow(
                  'PAN Tax Details',
                  'credit-card',
                  summary.steps.pan.status,
                  summary.steps.pan.label,
                  summary.steps.pan.maskedValue,
                  true,
                )}
              </View>
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>PAYOUT VERIFICATION (SEPARATE)</Text>
              <View style={s.card}>
                {renderStepRow(
                  'Bank Account',
                  'account-balance',
                  summary.steps.bank.status,
                  summary.steps.bank.label,
                  [summary.steps.bank.bankName, summary.steps.bank.maskedValue].filter(Boolean).join(' · ') || null,
                )}
                {renderStepRow(
                  'UPI Payout ID',
                  'account-balance-wallet',
                  summary.steps.upi.status,
                  summary.steps.upi.label,
                  summary.steps.upi.maskedValue,
                  true,
                )}
              </View>
              <Text style={s.helperNote}>
                Identity verification confirms who you are. Bank / UPI verification is checked separately before earnings withdrawals are enabled.
              </Text>
            </View>

            {summary.overallStatus !== 'verified' &&
              summary.overallStatus !== 'pending_review' &&
              summary.remainingSteps.length > 0 && (
                <View style={s.section}>
                  <Text style={s.sectionTitle}>REMAINING STEPS</Text>
                  <View style={s.card}>
                    {summary.remainingSteps.map((step, idx) => (
                      <View
                        key={step}
                        style={[
                          s.stepRow,
                          idx === summary.remainingSteps.length - 1 && { borderBottomWidth: 0 },
                        ]}
                      >
                        <Icon name="radio-button-unchecked" size={18} color={tc.gold} />
                        <Text style={[s.stepTitle, { marginLeft: 10, flex: 1 }]}>{step}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

            {summary.overallStatus === 'rejected' && (
              <TouchableOpacity
                accessibilityRole="button"
                style={s.primaryBtn}
                onPress={() => navigation.navigate(Routes.GOVERNMENT_ID_TYPE, { fromProfile: true })}
              >
                <Text style={s.primaryBtnText}>Resubmit Verification</Text>
              </TouchableOpacity>
            )}

            {(summary.overallStatus === 'not_started' || summary.overallStatus === 'incomplete') && (
              <TouchableOpacity
                accessibilityRole="button"
                style={s.primaryBtn}
                onPress={() => navigation.navigate(Routes.GOVERNMENT_ID_TYPE, { fromProfile: true })}
              >
                <Text style={s.primaryBtnText}>Continue Verification</Text>
              </TouchableOpacity>
            )}

            <View style={s.readOnlyNote}>
              <Icon name="lock-outline" size={14} color={tc.textMuted} />
              <Text style={s.readOnlyText}>
                Only masked details are displayed for your privacy. Pull down to refresh status.
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export default IdentityVerificationStatusScreen;

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.lg },
    stateBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 12 },
    stateText: { fontFamily: fontFamily.interMedium, fontSize: 14, color: tc.textSecondary },
    errorCard: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.errorRed,
      padding: spacing.xl,
      alignItems: 'center',
      gap: 10,
    },
    errorTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: tc.errorRed },
    errorDesc: { fontFamily: fontFamily.interRegular, fontSize: 13, color: tc.textSecondary, textAlign: 'center', lineHeight: 19 },
    sandboxBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: tc.warningAmberSubtle,
      borderWidth: 1,
      borderColor: tc.warningAmber,
      borderRadius: radius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    sandboxText: { fontFamily: fontFamily.interBold, fontSize: 12, color: tc.warningAmber, flex: 1 },
    heroCard: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1.5,
      padding: spacing.xl,
      alignItems: 'center',
      gap: 8,
    },
    heroIconWrap: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    heroTitle: { fontFamily: fontFamily.playfairBold, fontSize: 22, textAlign: 'center' },
    heroDesc: { fontFamily: fontFamily.interRegular, fontSize: 13, color: tc.textSecondary, textAlign: 'center', lineHeight: 19 },
    heroMetaDate: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: tc.textMuted, marginTop: 4 },
    section: { gap: spacing.sm },
    sectionTitle: {
      fontFamily: fontFamily.interBold,
      fontSize: 11,
      color: tc.textMuted,
      letterSpacing: 1,
      paddingLeft: 4,
    },
    card: {
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      overflow: 'hidden',
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: tc.hairline,
      gap: 12,
    },
    stepIconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    stepMid: { flex: 1 },
    stepTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: tc.textPrimary },
    stepDetail: { fontFamily: fontFamily.interRegular, fontSize: 12, color: tc.textSecondary, marginTop: 2 },
    chip: { borderRadius: radius.full, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4 },
    chipText: { fontFamily: fontFamily.interSemiBold, fontSize: 11 },
    helperNote: { fontFamily: fontFamily.interRegular, fontSize: 12, color: tc.textMuted, lineHeight: 17, paddingHorizontal: 4 },
    primaryBtn: {
      height: 50,
      borderRadius: radius.md,
      backgroundColor: tc.gold,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      marginTop: 4,
    },
    primaryBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: tc.onGold },
    readOnlyNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 },
    readOnlyText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: tc.textMuted, textAlign: 'center', flexShrink: 1 },
  });
