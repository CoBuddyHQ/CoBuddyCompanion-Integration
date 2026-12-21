import { useTranslation } from 'react-i18next';
/**
 * CPN-056 — Resubmit Verification Screen
 * Phase 4C — Allows companion to upload corrected ID images and confirm before resubmitting.
 * Privacy: no raw document data stored in Zustand. Only local URIs handled in memory.
 */
import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Image, ActivityIndicator } from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { pickMedia } from '../../utils/mediaPicker';
import { UploadsService } from '../../services/api/services/uploads.service';
import { KycService } from '../../services/api/services/kyc.service';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { VerificationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';

type Props = StackScreenProps<VerificationStackParamList, typeof Routes.RESUBMIT_VERIFICATION>;

export function ResubmitVerificationScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const { setVerificationResubmitted, setVerificationStatus, setProfileReviewStatus, basicDetails } = useApplicationStore();

  // Local state — no raw documents in Zustand. NEVER log these.
  const [frontPreviewUri, setFrontPreviewUri] = useState<string | null>(null);
  const [backPreviewUri, setBackPreviewUri] = useState<string | null>(null);
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [uploadingSide, setUploadingSide] = useState<'front' | 'back' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const submitLockRef = useRef(false);

  const frontUploaded = Boolean(frontUrl);
  const backUploaded = Boolean(backUrl);
  const canResubmit = frontUploaded && confirmed && !isSubmitting && !uploadingSide;

  const handlePickAndUpload = useCallback((side: 'front' | 'back') => {
    if (uploadingSide || isSubmitting) return;
    Alert.alert(
      side === 'front' ? 'Upload Front of ID' : 'Upload Back of ID',
      'Choose a clear photo of your ID document.',
      [
        {
          text: t('alerts.camera', 'Camera'),
          onPress: async () => {
            const picked = await pickMedia('camera', { mediaType: 'photo', quality: 0.8 });
            if (!picked) return;
            setUploadingSide(side);
            try {
              const res = await UploadsService.uploadKycIdentity({
                uri: picked.uri,
                type: picked.type || 'image/jpeg',
                name: picked.name || `resubmit_${side}_${Date.now()}.jpg`,
              });
              const storedUrl = res?.url || res?.photoUrl;
              if (!storedUrl) {
                throw new Error('Server did not return a stored document URL. Please retry.');
              }
              if (side === 'front') {
                setFrontPreviewUri(picked.uri);
                setFrontUrl(storedUrl);
              } else {
                setBackPreviewUri(picked.uri);
                setBackUrl(storedUrl);
              }
            } catch {
              Alert.alert(t('alerts.error', 'Error'), 'Could not upload document image. Please try again.');
            } finally {
              setUploadingSide(null);
            }
          },
        },
        {
          text: t('alerts.gallery', 'Gallery'),
          onPress: async () => {
            const picked = await pickMedia('gallery', { mediaType: 'photo', quality: 0.8 });
            if (!picked) return;
            setUploadingSide(side);
            try {
              const res = await UploadsService.uploadKycIdentity({
                uri: picked.uri,
                type: picked.type || 'image/jpeg',
                name: picked.name || `resubmit_${side}_${Date.now()}.jpg`,
              });
              const storedUrl = res?.url || res?.photoUrl;
              if (!storedUrl) {
                throw new Error('Server did not return a stored document URL. Please retry.');
              }
              if (side === 'front') {
                setFrontPreviewUri(picked.uri);
                setFrontUrl(storedUrl);
              } else {
                setBackPreviewUri(picked.uri);
                setBackUrl(storedUrl);
              }
            } catch {
              Alert.alert(t('alerts.error', 'Error'), 'Could not upload document image. Please try again.');
            } finally {
              setUploadingSide(null);
            }
          },
        },
        { text: t('alerts.cancel', 'Cancel'), style: 'cancel' },
      ],
    );
  }, [isSubmitting, t, uploadingSide]);

  const handleResubmit = useCallback(async () => {
    if (!frontUrl || !confirmed || submitLockRef.current || isSubmitting || uploadingSide) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const updatedDocuments = [frontUrl, backUrl].filter((u): u is string => Boolean(u));
      const result = await KycService.resubmit({ updatedDocuments });
      if (!result?.success) throw new Error('Resubmission was not confirmed.');
      // Clear local preview URIs after successful submission
      setFrontPreviewUri(null);
      setBackPreviewUri(null);
      setVerificationResubmitted(true);
      setVerificationStatus('pending');
      setProfileReviewStatus('pending');
      navigation.reset({ index: 0, routes: [{ name: Routes.PROFILE_REVIEW_PENDING }] });
    } catch {
      Alert.alert(t('alerts.error', 'Error'), 'Unable to resubmit verification right now. Please try again.');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [backUrl, confirmed, frontUrl, isSubmitting, navigation, setVerificationResubmitted, setVerificationStatus, setProfileReviewStatus, t, uploadingSide]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => navigation.goBack()} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Hero ── */}
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="edit-document" size={44} color={_tc.warningAmber} />
          </View>
          <View style={styles.heroBadge}>
            <Icon name="priority-high" size={16} color={_tc.warningAmber} />
          </View>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.ResubmitVerificationContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.ResubmitVerificationContent.SUBHEADLINE")}</Text>

        {/* ── Action required card ── */}
        <GlassCard style={StyleSheet.flatten([styles.card, styles.warningCard])}>
          <View style={styles.actionHeader}>
            <View style={styles.actionIconWrap}>
              <Icon name="error-outline" size={22} color={_tc.warningAmber} />
            </View>
            <View>
              <Text style={styles.actionBadgeLabel}>{t("content.application_kyc.ResubmitVerificationContent.ACTION_BADGE")}</Text>
              <Text style={styles.reasonTitle}>{t("content.application_kyc.ResubmitVerificationContent.REASON_TITLE")}</Text>
            </View>
          </View>
          <Text style={styles.reasonDesc}>{t("content.application_kyc.ResubmitVerificationContent.REASON_DEFAULT")}</Text>
        </GlassCard>

        {/* ── Required items card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.ResubmitVerificationContent.REQUIRED_TITLE").toUpperCase()}</Text>
          <View style={styles.reqList}>
            {((Array.isArray(t("content.application_kyc.ResubmitVerificationContent.REQUIRED_ITEMS", { returnObjects: true })) ? (t("content.application_kyc.ResubmitVerificationContent.REQUIRED_ITEMS", { returnObjects: true }) as any[]) : [])).map((item, index) =>
            <View key={`ui-opt-${index}-${item.label}`} style={styles.reqRow}>
                <View style={styles.reqIconWrap}>
                  <Icon name={item.icon as any} size={20} color={_tc.gold} />
                </View>
                <Text style={styles.reqLabel}>{item.label}</Text>
                {item.required &&
              <View style={styles.reqBadge}>
                    <Text style={styles.reqBadgeText}>{t("content.application_kyc.CommonKycContent.REQUIRED")}</Text>
                  </View>
              }
              </View>
            )}
          </View>
        </GlassCard>

        {/* ── Upload images card ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("application.update_id_images")}</Text>
          {/* Front */}
          <TouchableOpacity accessibilityRole="button"
            style={[styles.uploadArea, frontUploaded && styles.uploadAreaDone]}
            disabled={Boolean(uploadingSide) || isSubmitting}
            onPress={() => handlePickAndUpload('front')}
            accessibilityLabel={t("accessibility.upload_updated_id_front")}>
            <View style={styles.uploadIconWrap}>
              {uploadingSide === 'front' ? (
                <ActivityIndicator size="small" color={_tc.gold} />
              ) : frontPreviewUri ? (
                <Image source={{ uri: frontPreviewUri }} style={{ width: 44, height: 44, borderRadius: 6 }} />
              ) : (
                <Icon name={frontUploaded ? 'check-circle' : 'upload-file'} size={28} color={frontUploaded ? _tc.safetyGreen : _tc.gold} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.uploadLabel}>{t("content.application_kyc.ResubmitVerificationContent.UPLOAD_FRONT")}</Text>
              <Text style={styles.uploadHint}>
                {uploadingSide === 'front' ? 'Uploading...' : frontUploaded ? t("content.application.ResubmitVerificationScreen.image_selected", 'Uploaded') : t("content.application_kyc.ResubmitVerificationContent.UPLOAD_FRONT_HINT")}
              </Text>
            </View>
          </TouchableOpacity>
          {/* Back */}
          <TouchableOpacity accessibilityRole="button"
            style={[styles.uploadArea, backUploaded && styles.uploadAreaDone]}
            disabled={Boolean(uploadingSide) || isSubmitting}
            onPress={() => handlePickAndUpload('back')}
            accessibilityLabel={t("accessibility.upload_updated_id_back")}>
            <View style={styles.uploadIconWrap}>
              {uploadingSide === 'back' ? (
                <ActivityIndicator size="small" color={_tc.gold} />
              ) : backPreviewUri ? (
                <Image source={{ uri: backPreviewUri }} style={{ width: 44, height: 44, borderRadius: 6 }} />
              ) : (
                <Icon name={backUploaded ? 'check-circle' : 'upload-file'} size={28} color={backUploaded ? _tc.safetyGreen : _tc.gold} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.uploadLabel}>{t("content.application_kyc.ResubmitVerificationContent.UPLOAD_BACK")}</Text>
              <Text style={styles.uploadHint}>
                {uploadingSide === 'back' ? 'Uploading...' : backUploaded ? t("content.application.ResubmitVerificationScreen.image_selected", 'Uploaded') : t("content.application_kyc.ResubmitVerificationContent.UPLOAD_BACK_HINT")}
              </Text>
            </View>
          </TouchableOpacity>
        </GlassCard>

        {/* ── Name field (read-only display from store) ── */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.ResubmitVerificationContent.NAME_LABEL").toUpperCase()}</Text>
          <View style={styles.nameRow}>
            <View style={styles.nameIconWrap}>
              <Icon name="badge" size={20} color={_tc.gold} />
            </View>
            <Text style={styles.nameValue}>{basicDetails.legalName || '—'}</Text>
          </View>
        </GlassCard>

        {/* ── Support note card ── */}
        <GlassCard style={styles.noteCard}>
          <View style={styles.noteRow}>
            <View style={styles.noteIconWrap}>
              <Icon name="support-agent" size={spacing.iconMd} color={_tc.gold} />
            </View>
            <Text style={styles.noteText}>{t("content.application_kyc.ResubmitVerificationContent.SUPPORT_NOTE")}</Text>
          </View>
        </GlassCard>

        {/* ── Confirmation checkbox ── */}
        <TouchableOpacity accessibilityRole="button"
          style={styles.confirmRow}
          onPress={() => setConfirmed(!confirmed)}
          accessibilityLabel={t("accessibility.confirm_updated_details")}
          accessibilityState={{ checked: confirmed }}>
          <View style={[styles.checkbox, confirmed && styles.checkboxChecked]}>
            {confirmed && <Icon name="check" size={14} color="#fff" />}
          </View>
          <Text style={styles.confirmLabel}>{t("content.application_kyc.ResubmitVerificationContent.CONFIRM_LABEL")}</Text>
        </TouchableOpacity>

        {/* ── Warning ── */}
        <Text style={styles.warningNote}>{t("content.application_kyc.ResubmitVerificationContent.WARNING")}</Text>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* ── CTA Footer ── */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={t("content.application_kyc.ResubmitVerificationContent.CTA_RESUBMIT")}
          onPress={handleResubmit}
          variant="primary"
          rightIcon={t("application.send")}
          loading={isSubmitting}
          disabled={!canResubmit}
          accessibilityLabel={t("accessibility.resubmit_for_review")} />
        
        <ActionButton
          label={t("content.application_kyc.ResubmitVerificationContent.CTA_SUPPORT")}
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
            backgroundColor: _tc.secondaryBg, borderWidth: 1, borderColor: `${_tc.warningAmber}30`,
            alignItems: 'center', justifyContent: 'center'
          },

          headline: { ...textStyles.displayMd, color: _tc.textPrimary, textAlign: 'center', fontFamily: 'PlayfairDisplay-SemiBold' },
          subheadline: { ...textStyles.bodyMd, color: _tc.textSecondary, textAlign: 'center' },

          card: { gap: spacing.md },
          warningCard: { borderColor: `${_tc.warningAmber}30` },
          cardTitle: { ...textStyles.labelMd, color: _tc.gold, textTransform: 'uppercase', letterSpacing: 1.2 },

          actionHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          actionIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.warningAmberSubtle,
            borderWidth: 1, borderColor: `${_tc.warningAmber}30`, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          actionBadgeLabel: { ...textStyles.labelSm, color: _tc.warningAmber, marginBottom: 2 },
          reasonTitle: { ...textStyles.labelMd, color: _tc.textPrimary },
          reasonDesc: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          reqList: { gap: spacing.sm },
          reqRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          reqIconWrap: {
            width: 32, height: 32, borderRadius: 16, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          reqLabel: { flex: 1, ...textStyles.labelMd, color: _tc.textPrimary },
          reqBadge: {
            backgroundColor: `${_tc.errorRed}18`, borderRadius: radius.xs,
            paddingHorizontal: 6, paddingVertical: 3
          },
          reqBadgeText: { ...textStyles.labelSm, color: _tc.errorRed },

          uploadArea: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.elevatedSurface, borderRadius: radius.md,
            borderWidth: 1.5, borderColor: _tc.border, borderStyle: 'dashed',
            padding: spacing.md
          },
          uploadAreaDone: { borderColor: `${_tc.safetyGreen}50`, borderStyle: 'solid', backgroundColor: `${_tc.safetyGreen}08` },
          uploadIconWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
          uploadLabel: { ...textStyles.labelMd, color: _tc.textPrimary, marginBottom: 2 },
          uploadHint: { ...textStyles.bodySm, color: _tc.textSecondary },

          nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
          nameIconWrap: {
            width: 32, height: 32, borderRadius: 16, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center'
          },
          nameValue: { ...textStyles.labelMd, color: _tc.textPrimary },

          noteCard: { gap: 0 },
          noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          noteIconWrap: {
            width: 36, height: 36, borderRadius: 18, backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          noteText: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          confirmRow: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
            backgroundColor: _tc.cardSurface, borderWidth: 1.5, borderColor: _tc.border,
            borderRadius: radius.md, padding: spacing.md
          },
          checkbox: {
            width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center', marginTop: 2
          },
          checkboxChecked: { borderColor: _tc.gold, backgroundColor: _tc.gold },
          confirmLabel: { flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 20 },

          warningNote: { ...textStyles.labelSm, color: _tc.textMuted, textAlign: 'center', fontStyle: 'italic' },
          bottomPad: { height: spacing.xl },

          ctaWrap: {
            paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.border, gap: spacing.xs
          },
          supportBtn: { marginTop: spacing.xs }
        });