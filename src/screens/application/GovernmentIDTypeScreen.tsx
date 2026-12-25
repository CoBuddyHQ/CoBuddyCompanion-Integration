/**
 * CPN-036 — Government ID Verification Screen (Dropdown Redesign)
 *
 * - Document-type dropdown: Aadhaar, PAN Card, Driving Licence.
 * - Shows ONLY the selected ID's form (no default document photo upload).
 * - Aadhaar: consent -> Aadhaar/VID -> OTP step ONLY when provider returns referenceId.
 * - PAN / Driving Licence: consent -> provider-supported record check (no fake OTP).
 * - Never logs full ID number or OTP. Truthful error/unavailable messaging on 503.
 * - Manual document photo upload stays accessible only as an explicit fallback link.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';
import { useTranslation } from 'react-i18next';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';
import { cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';
import type { ApplicationStackParamList } from '../../types/navigation.types';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.GOVERNMENT_ID_TYPE>;
export type GovtIdOptionCode = 'AADHAAR' | 'PAN' | 'DRIVING_LICENCE';

const ID_OPTIONS: Array<{
  code: GovtIdOptionCode;
  label: string;
  helper: string;
  icon: string;
  inputLabel: string;
  placeholder: string;
}> = [
  {
    code: 'AADHAAR',
    label: 'Aadhaar',
    helper: 'Quick, secure verification through DigiLocker using OTP and consent.',
    icon: 'fingerprint',
    inputLabel: 'DigiLocker Aadhaar Verification',
    placeholder: '12-digit Aadhaar or 16-digit VID',
  },
  {
    code: 'PAN',
    label: 'PAN Card',
    helper: 'Quick, secure verification through DigiLocker using consent.',
    icon: 'credit-card',
    inputLabel: 'PAN Number',
    placeholder: 'ABCDE1234F',
  },
  {
    code: 'DRIVING_LICENCE',
    label: 'Driving Licence',
    helper: 'Quick, secure verification through DigiLocker using consent.',
    icon: 'directions-car',
    inputLabel: 'Driving Licence Number',
    placeholder: 'e.g. MH1220200012345',
  },
];

function validateGovtIdInput(
  docType: GovtIdOptionCode,
  rawId: string,
  dob: string,
): string | null {
  const clean = rawId.trim();
  if (!clean) return 'Please enter your ID number.';
  if (docType === 'AADHAAR') {
    const digits = clean.replace(/[\s-]/g, '');
    if (!/^\d{12}$/.test(digits) && !/^\d{16}$/.test(digits)) {
      return 'Enter a valid 12-digit Aadhaar number or 16-digit VID.';
    }
    return null;
  }
  if (docType === 'PAN') {
    const pan = clean.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) {
      return 'Enter a valid 10-character PAN (e.g. ABCDE1234F).';
    }
    return null;
  }
  const dl = clean.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-Z0-9]{8,20}$/.test(dl)) {
    return 'Enter a valid Driving Licence number (8–20 letters/digits).';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
    return 'Enter your date of birth as YYYY-MM-DD.';
  }
  return null;
}

function maskPreviewId(docType: GovtIdOptionCode, rawId: string): string {
  const clean = rawId.replace(/[\s-]/g, '').toUpperCase();
  if (clean.length < 4) return '';
  if (docType === 'AADHAAR') {
    return clean.length > 12 ? `XXXX XXXX XXXX ${clean.slice(-4)}` : `XXXX XXXX ${clean.slice(-4)}`;
  }
  if (docType === 'PAN' && clean.length >= 6) {
    return `${clean.slice(0, 2)}XXXXXX${clean.slice(-2)}`;
  }
  return `****${clean.slice(-4)}`;
}

export function GovernmentIDTypeScreen({ navigation, route }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const fromProfile = Boolean((route?.params as { fromProfile?: boolean } | undefined)?.fromProfile);
  const { setSelectedIdType, setIdSubmitted, missingRequirementFixContext, clearMissingRequirementFix } = useApplicationStore();

  const [selectedType, setSelectedType] = useState<GovtIdOptionCode>('AADHAAR');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [verifyMode, setVerifyMode] = useState<'digilocker' | 'upload'>('digilocker');
  const [idNumber, setIdNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const hasManualTypeChangeRef = useRef(false);

  // Aadhaar OKYC OTP step — rendered ONLY when provider returns a real referenceId.
  const [otpReferenceId, setOtpReferenceId] = useState<string | null>(null);
  const [otpValue, setOtpValue] = useState('');

  // DigiLocker V2 Aadhaar state (no raw Aadhaar number, no selfie/liveness/face-match here)
  const [dlVerificationId, setDlVerificationId] = useState<string | null>(null);
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [dlStatus, setDlStatus] = useState<string | null>(null);
  const [dlPhotoFetched, setDlPhotoFetched] = useState(false);
  const [dlDocType, setDlDocType] = useState<'AADHAAR' | 'PAN' | 'DRIVING_LICENSE' | null>(null);
  const [dlReferenceId, setDlReferenceId] = useState<string | null>(null);
  const [dlChecking, setDlChecking] = useState(false);
  const dlOpenedRef = useRef(false);

  const activeDlDocType: 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE' =
    selectedType === 'DRIVING_LICENCE' ? 'DRIVING_LICENSE' : selectedType;
  const dlMatchesActive = !dlDocType || dlDocType === activeDlDocType;
  const currentDlStatus = dlMatchesActive ? dlStatus : null;
  const isCurrentDlVerified =
    currentDlStatus === 'VERIFIED' || currentDlStatus === 'VERIFIED_SANDBOX';
  const currentDlRefId = dlMatchesActive ? dlReferenceId : null;
  const currentDlVerificationId = dlMatchesActive ? dlVerificationId : null;
  const currentDlUrl = dlMatchesActive ? dlUrl : null;

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [providerUnavailable, setProviderUnavailable] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sandboxNotice, setSandboxNotice] = useState<string | null>(null);

  const applyDigiLockerResult = useCallback((res: any) => {
    const status = String(res?.status || '').toUpperCase();
    const resDoc = String(res?.documentType || '').toUpperCase();
    if (resDoc === 'AADHAAR' || resDoc === 'PAN' || resDoc === 'DRIVING_LICENSE') {
      setDlDocType(resDoc);
      const mappedType: GovtIdOptionCode =
        resDoc === 'DRIVING_LICENSE' ? 'DRIVING_LICENCE' : resDoc;
      if (!hasManualTypeChangeRef.current) {
        setSelectedType(mappedType);
        setSelectedIdType(mappedType);
      }
    }
    if (res?.verificationId) setDlVerificationId(String(res.verificationId));
    if (res?.referenceId) setDlReferenceId(String(res.referenceId));
    if (status) setDlStatus(status);
    setDlPhotoFetched(Boolean(res?.photoFetched));
    if (res?.isSandbox || res?.environment === 'sandbox') {
      setSandboxNotice('Test Mode — sandbox verification does not approve live KYC.');
    }
    if (res?.message) setStatusMessage(res.message);
    if (status === 'VERIFIED' && res?.verified === true) {
      setIdSubmitted(true);
    }
  }, [setIdSubmitted]);

  const handleCheckDigiLockerStatus = useCallback(async (overrideId?: string) => {
    if (dlChecking) return;
    setDlChecking(true);
    setErrorMessage(null);
    setProviderUnavailable(false);
    try {
      const res = await KycService.getDigiLockerStatus(overrideId ?? dlVerificationId ?? undefined);
      if (res?.status && res.status !== 'NOT_STARTED') {
        applyDigiLockerResult(res);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.message || 'Could not check DigiLocker status. Please retry.';
      setProviderUnavailable(status === 503 || /not configured|unavailable/i.test(msg));
      setErrorMessage(msg);
    } finally {
      setDlChecking(false);
    }
  }, [dlChecking, dlVerificationId, applyDigiLockerResult]);

  useEffect(() => {
    void handleCheckDigiLockerStatus();
    // Load existing DigiLocker state once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        nextState === 'active' &&
        dlOpenedRef.current &&
        dlVerificationId &&
        dlStatus !== 'VERIFIED' &&
        dlStatus !== 'VERIFIED_SANDBOX'
      ) {
        dlOpenedRef.current = false;
        void handleCheckDigiLockerStatus(dlVerificationId);
      }
    });
    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (
        url &&
        /^cobuddy:\/\/kyc/i.test(url) &&
        dlVerificationId &&
        dlStatus !== 'VERIFIED' &&
        dlStatus !== 'VERIFIED_SANDBOX'
      ) {
        dlOpenedRef.current = false;
        void handleCheckDigiLockerStatus(dlVerificationId);
      }
    });
    return () => {
      sub.remove();
      urlSub?.remove?.();
    };
  }, [dlVerificationId, dlStatus, handleCheckDigiLockerStatus]);

  const handleStartDigiLocker = async () => {
    if (submitting) return;
    setErrorMessage(null);
    setProviderUnavailable(false);
    setStatusMessage(null);
    if (!consentAccepted) {
      setErrorMessage('Please give consent before starting DigiLocker verification.');
      return;
    }
    setSubmitting(true);
    setSelectedIdType(selectedType);
    try {
      const res = await KycService.startDigiLockerAadhaar(true, activeDlDocType);
      setDlDocType(activeDlDocType);
      applyDigiLockerResult(res);
      if (res?.url) {
        setDlUrl(res.url);
        dlOpenedRef.current = true;
        await Linking.openURL(res.url);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg =
        err?.message ||
        'DigiLocker provider is currently unavailable. Please try again later.';
      setProviderUnavailable(status === 503 || /not configured|unavailable/i.test(msg));
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const activeOption = useMemo(
    () => ID_OPTIONS.find((o) => o.code === selectedType) || ID_OPTIONS[0],
    [selectedType],
  );
  const maskedHint = useMemo(
    () => maskPreviewId(selectedType, idNumber),
    [selectedType, idNumber],
  );

  const resetFlow = (nextType?: GovtIdOptionCode) => {
    if (nextType && nextType !== selectedType) {
      hasManualTypeChangeRef.current = true;
      setSelectedType(nextType);
      setSelectedIdType(nextType);
      setIdNumber('');
      setDateOfBirth('');
      setConsentAccepted(false);
    }
    setOtpReferenceId(null);
    setOtpValue('');
    setErrorMessage(null);
    setProviderUnavailable(false);
    setStatusMessage(null);
    setSandboxNotice(null);
  };

  const handleInitiate = async () => {
    if (submitting) return;
    setErrorMessage(null);
    setProviderUnavailable(false);
    setStatusMessage(null);

    if (!consentAccepted) {
      setErrorMessage('Please give consent before proceeding with verification.');
      return;
    }
    const validationErr = validateGovtIdInput(selectedType, idNumber, dateOfBirth);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    setSubmitting(true);
    setSelectedIdType(selectedType);
    try {
      const res: any = await KycService.initiateGovtId({
        documentType: selectedType,
        idNumber: idNumber.trim(),
        ...(selectedType === 'DRIVING_LICENCE' ? { dateOfBirth: dateOfBirth.trim() } : {}),
        consentAccepted: true,
      });
      if (res?.isDemo || res?.environment === 'sandbox') {
        setSandboxNotice(
          res?.isDemo
            ? 'DEMO SANDBOX — synthetic verification only. Does not approve production KYC.'
            : 'CASHFREE SANDBOX — test environment only. Does not approve production KYC.',
        );
      }
      if (selectedType === 'AADHAAR' && res?.referenceId) {
        setOtpReferenceId(String(res.referenceId));
        setStatusMessage(res?.message || 'OTP sent to your Aadhaar-registered mobile number.');
        return;
      }
      if (res?.verified === true || res?.alreadyVerified === true) {
        setIdNumber('');
        setOtpValue('');
        setIdSubmitted(true);
        navigation.navigate(Routes.SELFIE_CAPTURE);
        return;
      }
      setStatusMessage(res?.message || 'Verification request submitted. Waiting for provider confirmation.');
    } catch (err: any) {
      const status = err?.response?.status;
      const msg =
        err?.message ||
        'Govt-ID verification provider is currently unavailable. Please try again later.';
      setProviderUnavailable(status === 503 || /not configured|unavailable/i.test(msg));
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAadhaarOtp = async () => {
    if (submitting || selectedType !== 'AADHAAR' || !otpReferenceId) return;
    setErrorMessage(null);
    if (!/^\d{6}$/.test(otpValue.trim())) {
      setErrorMessage('Enter the valid 6-digit OTP sent to your registered mobile.');
      return;
    }
    setSubmitting(true);
    try {
      const res: any = await KycService.verifyGovtIdOtp({
        documentType: 'AADHAAR',
        referenceId: otpReferenceId,
        otp: otpValue.trim(),
      });
      if (res?.isDemo || res?.environment === 'sandbox') {
        setSandboxNotice(
          res?.isDemo
            ? 'DEMO SANDBOX — synthetic verification only. Does not approve production KYC.'
            : 'CASHFREE SANDBOX — test environment only. Does not approve production KYC.',
        );
      }
      if (res?.verified === true || res?.alreadyVerified === true) {
        setIdNumber('');
        setOtpValue('');
        setOtpReferenceId(null);
        setIdSubmitted(true);
        navigation.navigate(Routes.SELFIE_CAPTURE);
        return;
      }
      setErrorMessage(res?.message || 'Verification could not be completed. Please retry.');
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.message || 'OTP verification failed. Please retry or request a new OTP.';
      setProviderUnavailable(status === 503 || /not configured|unavailable/i.test(msg));
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t('application.cobuddy_companion')}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.phaseBadge}>
          <Icon name="verified-user" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>IDENTITY VERIFICATION</Text>
        </View>

        <Text style={styles.headline}>Choose your ID</Text>
        <Text style={styles.subheadline}>
          Select one government ID to verify your identity securely. No document photo upload required.
        </Text>
        {sandboxNotice && dlStatus !== 'VERIFIED' && dlStatus !== 'VERIFIED_SANDBOX' ? (
          <View style={styles.infoBanner}>
            <Icon name="science" size={16} color={_tc.gold} />
            <Text style={styles.infoText}>{sandboxNotice}</Text>
          </View>
        ) : null}

        {/* ── Document-Type Dropdown ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.fieldLabel}>CHOOSE YOUR ID</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Select government ID document type"
            style={styles.dropdownBtn}
            onPress={() => setDropdownOpen(true)}
            activeOpacity={0.8}
          >
            <View style={styles.dropdownLeft}>
              <Icon name={activeOption.icon as any} size={20} color={_tc.gold} />
              <Text style={styles.dropdownText}>{activeOption.label}</Text>
            </View>
            <Icon name="keyboard-arrow-down" size={22} color={_tc.gold} />
          </TouchableOpacity>
          <Text style={styles.helperText}>{activeOption.helper}</Text>
          <View style={styles.modeSwitch} accessibilityRole="tablist">
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: verifyMode === 'digilocker' }}
              style={[styles.modeTab, verifyMode === 'digilocker' && styles.modeTabActive]}
              onPress={() => {
                setVerifyMode('digilocker');
                setErrorMessage(null);
              }}
              activeOpacity={0.85}
            >
              <Icon
                name="verified-user"
                size={16}
                color={verifyMode === 'digilocker' ? _tc.onGold : _tc.textSecondary}
              />
              <Text style={[styles.modeTabText, verifyMode === 'digilocker' && styles.modeTabTextActive]}>
                DigiLocker
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: verifyMode === 'upload' }}
              style={[styles.modeTab, verifyMode === 'upload' && styles.modeTabActive]}
              onPress={() => {
                setVerifyMode('upload');
                setErrorMessage(null);
              }}
              activeOpacity={0.85}
            >
              <Icon
                name="photo-camera"
                size={16}
                color={verifyMode === 'upload' ? _tc.onGold : _tc.textSecondary}
              />
              <Text style={[styles.modeTabText, verifyMode === 'upload' && styles.modeTabTextActive]}>
                Upload Photo
              </Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        {verifyMode === 'upload' ? (
          <GlassCard style={styles.card}>
            <Text style={styles.fieldLabel}>MANUAL ID PHOTO UPLOAD</Text>
            <Text style={styles.statusTitle}>Upload {activeOption.label} Photo</Text>
            <Text style={styles.helperText}>
              {activeOption.code === 'PAN'
                ? 'Take or choose a clear photo of your PAN Card. Submitted directly to CoBuddy Admin for manual review.'
                : `Take or choose clear front and back photos of your ${activeOption.label}. Submitted directly to CoBuddy Admin for manual review.`}
            </Text>
            <View style={styles.infoBanner}>
              <Icon name="lock" size={16} color={_tc.gold} />
              <Text style={styles.infoText}>
                Uploaded ID photos are encrypted and reviewed only by authorized CoBuddy Admin reviewers.
              </Text>
            </View>
          </GlassCard>
        ) : (
        /* ── Dynamic ID-Specific DigiLocker Flow (Aadhaar / PAN / Driving Licence) ── */
        <GlassCard style={styles.card}>
          <Text style={styles.fieldLabel}>DIGILOCKER VERIFICATION</Text>
          {isCurrentDlVerified ? (
            <View style={[styles.statusCard, currentDlStatus === 'VERIFIED' ? styles.statusCardSuccess : styles.statusCardSandbox]}>
              <View style={styles.statusHeader}>
                <View style={[styles.statusIconWrap, currentDlStatus === 'VERIFIED' ? styles.statusIconSuccess : styles.statusIconSandbox]}>
                  <Icon
                    name={currentDlStatus === 'VERIFIED' ? 'verified' : 'verified-user'}
                    size={22}
                    color={currentDlStatus === 'VERIFIED' ? _tc.safetyGreen : _tc.gold}
                  />
                </View>
                <View style={styles.statusHeaderText}>
                  <Text style={styles.statusTitle}>
                    {currentDlStatus === 'VERIFIED'
                      ? `${activeOption.label} Verified`
                      : `${activeOption.label} · Test Mode Only`}
                  </Text>
                  <Text style={[styles.statusBadgeText, { color: currentDlStatus === 'VERIFIED' ? _tc.safetyGreen : _tc.gold }]}>
                    {currentDlStatus === 'VERIFIED' ? 'DIGILOCKER VERIFIED' : 'TEST MODE · SANDBOX'}
                  </Text>
                </View>
              </View>

              <Text style={styles.statusBody}>
                {currentDlStatus === 'VERIFIED'
                  ? `Your ${activeOption.label} has been securely verified via DigiLocker.`
                  : missingRequirementFixContext.isActive
                    ? `Your ${activeOption.label} was verified in DigiLocker test mode. Sandbox testing cannot complete live Government ID submission.`
                    : `Your ${activeOption.label} was verified via DigiLocker in test mode. Test verification does not approve live KYC.`}
              </Text>

              {currentDlRefId ? (
                <View style={styles.metaGrid}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Reference ID</Text>
                    <Text style={styles.metaValue}>{currentDlRefId}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Status</Text>
                    <Text style={[styles.metaValue, { color: currentDlStatus === 'VERIFIED' ? _tc.safetyGreen : _tc.gold }]}>
                      {currentDlStatus === 'VERIFIED' ? 'Verified' : 'Verified (Test)'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : currentDlStatus === 'PHOTO_MISSING' || currentDlStatus === 'DOCUMENT_MISSING' ? (
            <View style={styles.errorBanner}>
              <Icon name="warning-amber" size={16} color={_tc.softWarning} />
              <Text style={styles.errorText}>
                {activeOption.label} could not be verified from DigiLocker. Please try again.
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.helperText}>
                Continue to DigiLocker to verify your {activeOption.label} securely and approve sharing consent.
              </Text>
              <TouchableOpacity
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consentAccepted }}
                style={styles.consentRow}
                onPress={() => {
                  setConsentAccepted((prev) => !prev);
                  setErrorMessage(null);
                }}
                disabled={submitting || dlChecking}
                activeOpacity={0.8}
              >
                <Icon
                  name={consentAccepted ? 'check-box' : 'check-box-outline-blank'}
                  size={22}
                  color={consentAccepted ? _tc.gold : _tc.textMuted}
                />
                <Text style={styles.consentText}>
                  I consent to verify my {activeOption.label} securely through DigiLocker.
                </Text>
              </TouchableOpacity>
              {currentDlRefId ? (
                <View style={styles.metaGrid}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Reference ID</Text>
                    <Text style={styles.metaValue}>{currentDlRefId}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Status</Text>
                    <Text style={styles.metaValue}>
                      {currentDlStatus === 'PENDING' ? 'Waiting for consent' : currentDlStatus || 'Pending'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </>
          )}

          {currentDlUrl && !isCurrentDlVerified ? (
            <TouchableOpacity
              style={styles.reopenLink}
              onPress={() => {
                dlOpenedRef.current = true;
                void Linking.openURL(currentDlUrl);
              }}
              accessibilityRole="button"
            >
              <Icon name="open-in-new" size={15} color={_tc.gold} />
              <Text style={styles.linkText}>Open DigiLocker Again</Text>
            </TouchableOpacity>
          ) : null}

          {statusMessage && dlMatchesActive && !isCurrentDlVerified && currentDlStatus !== 'PHOTO_MISSING' && currentDlStatus !== 'DOCUMENT_MISSING' ? (
            <View style={styles.infoBanner}>
              <Icon name="info-outline" size={16} color={_tc.gold} />
              <Text style={styles.infoText}>
                {currentDlStatus === 'PENDING'
                  ? 'Complete verification and tap Allow in DigiLocker, then return here.'
                  : statusMessage}
              </Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Icon
                name={providerUnavailable ? 'cloud-off' : 'error-outline'}
                size={16}
                color={_tc.softWarning}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}
        </GlassCard>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ── Footer CTAs ── */}
      <View style={styles.ctaWrap}>
        {verifyMode === 'upload' ? (
          <ActionButton
            label={`Upload ${activeOption.label} Photo`}
            onPress={() => {
              setSelectedIdType(activeOption.code);
              (navigation as any).navigate(Routes.GOVERNMENT_ID_UPLOAD, {
                idType: activeOption.code,
                fromProfile,
              });
            }}
            variant="primary"
            rightIcon="arrow-forward"
            accessibilityLabel={`Upload ${activeOption.label} Photo for Admin review`}
          />
        ) : submitting || dlChecking ? (
          <View style={styles.loadingBtn}>
            <ActivityIndicator size="small" color={_tc.onGold} />
            <Text style={styles.loadingBtnText}>
              {dlChecking ? 'Checking DigiLocker status...' : 'Connecting to DigiLocker...'}
            </Text>
          </View>
        ) : isCurrentDlVerified ? (
          <ActionButton
            label={
              currentDlStatus === 'VERIFIED'
                ? 'Continue'
                : missingRequirementFixContext.isActive
                  ? 'Back to Review'
                  : 'Continue (Test Mode)'
            }
            onPress={() => {
              if (currentDlStatus !== 'VERIFIED' && missingRequirementFixContext.isActive) {
                cancelMissingRequirementFixAndReturn(
                  navigation,
                  missingRequirementFixContext.isActive,
                  missingRequirementFixContext.returnRoute,
                  clearMissingRequirementFix,
                );
                return;
              }
              if (fromProfile) {
                navigation.goBack();
                return;
              }
              navigateToNextApplicationStep(navigation, Routes.GOVERNMENT_ID_TYPE, {
                missingRequirementKey: currentDlStatus === 'VERIFIED' ? 'id_submitted' : undefined,
              });
            }}
            variant="primary"
            rightIcon="arrow-forward"
            accessibilityLabel="Continue to next step"
          />
        ) : currentDlVerificationId && currentDlStatus !== 'PHOTO_MISSING' && currentDlStatus !== 'DOCUMENT_MISSING' ? (
          <ActionButton
            label="Check Verification Status"
            onPress={() => void handleCheckDigiLockerStatus(currentDlVerificationId)}
            variant="primary"
            accessibilityLabel="Check DigiLocker verification status"
          />
        ) : (
          <ActionButton
            label={`Verify ${activeOption.label} via DigiLocker`}
            onPress={() => void handleStartDigiLocker()}
            variant="primary"
            accessibilityLabel={`Verify ${activeOption.label} via DigiLocker`}
          />
        )}

        <ActionButton
          label={
            currentDlVerificationId && !isCurrentDlVerified
              ? 'Restart DigiLocker'
              : errorMessage
                ? 'Retry'
                : 'Cancel'
          }
          onPress={() => {
            if (currentDlVerificationId && !isCurrentDlVerified) {
              void handleStartDigiLocker();
            } else if (errorMessage) {
              void handleStartDigiLocker();
            } else if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate(Routes.APPLICATION_SAVED_DRAFT);
            }
          }}
          variant={errorMessage ? 'gold-outline' : 'ghost'}
          style={styles.ghostBtn}
          labelStyle={errorMessage ? undefined : { color: _tc.textSecondary, fontWeight: '600' }}
          accessibilityLabel={errorMessage ? 'Retry verification' : 'Cancel'}
        />
      </View>

      {/* ── Dropdown Picker Modal ── */}
      <Modal
        visible={dropdownOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDropdownOpen(false)}
      >
        <TouchableOpacity
          style={[
            styles.modalBackdrop,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.lg },
          ]}
          activeOpacity={1}
          onPress={() => setDropdownOpen(false)}
        >
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select ID Document</Text>
            {ID_OPTIONS.map((opt) => {
              const selected = opt.code === selectedType;
              return (
                <TouchableOpacity
                  key={opt.code}
                  accessibilityRole="menuitem"
                  style={[styles.modalOption, selected && styles.modalOptionSelected]}
                  onPress={() => {
                    setDropdownOpen(false);
                    resetFlow(opt.code);
                  }}
                >
                  <Icon
                    name={opt.icon as any}
                    size={22}
                    color={selected ? _tc.gold : _tc.textSecondary}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalOptionLabel, selected && { color: _tc.gold }]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.modalOptionSub}>{opt.helper}</Text>
                  </View>
                  {selected ? <Icon name="check" size={20} color={_tc.gold} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

export default GovernmentIDTypeScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
          phaseBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderRadius: radius.full,
            backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.35)',
            marginBottom: spacing.md,
          },
          phaseBadgeText: {
            fontSize: 11,
            fontWeight: '700',
            letterSpacing: 0.8,
            color: _tc.gold,
          },
          headline: { ...textStyles.displayMd, color: _tc.textPrimary, textAlign: 'center' },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center',
            marginTop: spacing.xs,
            marginBottom: spacing.lg,
          },
          card: { marginBottom: spacing.md, padding: spacing.md },
          fieldLabel: {
            fontSize: 11,
            fontWeight: '700',
            letterSpacing: 0.7,
            color: _tc.textMuted,
            marginBottom: spacing.xs,
          },
          dropdownBtn: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.md,
            paddingVertical: 14,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            borderColor: 'rgba(214,168,79,0.45)',
            backgroundColor: _tc.elevatedSurface,
          },
          dropdownLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
          dropdownText: { ...textStyles.bodyMd, color: _tc.textPrimary, fontWeight: '600' },
          helperText: { ...textStyles.bodySm, color: _tc.textSecondary, marginTop: spacing.xs },
          input: {
            borderWidth: 1,
            borderColor: _tc.hairline,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: 12,
            color: _tc.textPrimary,
            backgroundColor: _tc.elevatedSurface,
            fontSize: 15,
          },
          maskedHint: { fontSize: 12, color: _tc.gold, marginTop: 6 },
          dobWrap: { marginTop: spacing.md },
          consentRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
            marginTop: spacing.md,
          },
          consentText: { flex: 1, fontSize: 12, lineHeight: 18, color: _tc.textSecondary },
          otpSection: {
            marginTop: spacing.md,
            paddingTop: spacing.md,
            borderTopWidth: 1,
            borderTopColor: _tc.hairline,
          },
          otpActionRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: spacing.sm,
          },
          linkText: { fontSize: 12, fontWeight: '600', color: _tc.gold },
          reopenLink: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            marginTop: spacing.sm,
          },
          successBanner: {
            backgroundColor: 'rgba(16,185,129,0.12)',
            borderWidth: 1,
            borderColor: 'rgba(16,185,129,0.35)',
          },
          statusCard: {
            width: '100%',
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            marginTop: spacing.xs,
            gap: spacing.sm,
          },
          statusCardSuccess: {
            backgroundColor: 'rgba(16,185,129,0.10)',
            borderColor: 'rgba(16,185,129,0.35)',
          },
          statusCardSandbox: {
            backgroundColor: 'rgba(214,168,79,0.10)',
            borderColor: 'rgba(214,168,79,0.35)',
          },
          statusHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
          },
          statusIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          },
          statusIconSuccess: {
            backgroundColor: 'rgba(16,185,129,0.16)',
          },
          statusIconSandbox: {
            backgroundColor: 'rgba(214,168,79,0.16)',
          },
          statusHeaderText: { flex: 1, flexShrink: 1 },
          statusTitle: {
            fontSize: 16,
            fontWeight: '700',
            color: _tc.textPrimary,
          },
          statusBadgeText: {
            fontSize: 10,
            fontWeight: '700',
            letterSpacing: 0.8,
            marginTop: 2,
          },
          statusBody: {
            fontSize: 13,
            lineHeight: 19,
            color: _tc.textSecondary,
          },
          metaGrid: {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: _tc.hairline,
            paddingTop: spacing.sm,
            marginTop: spacing.xs,
            gap: 6,
          },
          metaRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
          },
          metaLabel: { fontSize: 12, color: _tc.textMuted },
          metaValue: { fontSize: 12, fontWeight: '600', color: _tc.textPrimary },
          infoBanner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 8,
            marginTop: spacing.md,
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: 'rgba(214,168,79,0.10)',
          },
          infoText: { flex: 1, fontSize: 12, color: _tc.gold, lineHeight: 18 },
          errorBanner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 8,
            marginTop: spacing.md,
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: _tc.warningAmberSubtle,
            borderWidth: 1,
            borderColor: _tc.warningAmber,
          },
          errorText: { flex: 1, fontSize: 13, fontWeight: '500', color: _tc.errorRed, lineHeight: 19 },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.md,
            borderTopWidth: 1,
            borderTopColor: _tc.hairline,
            backgroundColor: _tc.rootBg,
          },
          loadingBtn: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 14,
            borderRadius: radius.xl,
            backgroundColor: _tc.gold,
          },
          loadingBtnText: { fontSize: 15, fontWeight: '700', color: _tc.onGold },
          ghostBtn: { marginTop: spacing.xs },
          modalBackdrop: {
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.75)',
            justifyContent: 'flex-end',
            paddingHorizontal: spacing.md,
            paddingTop: spacing.xl,
          },
          modalSheet: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl,
            padding: spacing.lg,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.28)',
            gap: spacing.sm,
          },
          modalTitle: {
            ...textStyles.bodyLg,
            color: _tc.textPrimary,
            fontWeight: '700',
            marginBottom: spacing.xs,
          },
          modalOption: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: _tc.hairline,
            backgroundColor: _tc.elevatedSurface,
          },
          modalOptionSelected: {
            borderColor: _tc.gold,
            backgroundColor: 'rgba(214,168,79,0.10)',
          },
          modalOptionLabel: { fontSize: 15, fontWeight: '700', color: _tc.textPrimary },
          modalOptionSub: { fontSize: 12, color: _tc.textSecondary, marginTop: 2 },
          modeSwitch: {
            flexDirection: 'row',
            backgroundColor: _tc.rootBg,
            borderRadius: radius.lg,
            padding: 4,
            marginTop: spacing.md,
            borderWidth: 1,
            borderColor: _tc.hairline,
            gap: 4,
          },
          modeTab: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 10,
            borderRadius: radius.md,
          },
          modeTabActive: {
            backgroundColor: _tc.gold,
          },
          modeTabText: {
            fontSize: 13,
            fontWeight: '600',
            color: _tc.textSecondary,
          },
          modeTabTextActive: {
            color: _tc.onGold,
            fontWeight: '700',
          },
        });
