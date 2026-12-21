import { useTranslation } from 'react-i18next';
/**
* CPN-040 � Address Verification Screen
* Phase 4B Visual Consistency Polish
*
* Visual system: matches CPN-021 to CPN-039 approved pattern
*   - SafeAreaView + ScreenTopBar + ApplicationPhaseProgress
*   - Hero: 88×88 circle, cardSurface bg, gold glow, 44px home icon
*   - P0 mandatory privacy badge: GlassCard with lock icon (not emoji)
*   - Address form: GlassCard with FormInput fields + State selector + type chips
*   - Address proof: GlassCard with dashed upload zone + icon
*   - Footer: ctaWrap outside scroll, primary ActionButton + ghost ActionButton
*   - No emoji anywhere
*
* PRIVACY (P0 CONSTRAINT � unchanged):
*   - Address = HIGHLY SENSITIVE PII.
*   - Stored ONLY in Zustand in-memory (never AsyncStorage, never logged).
*   - NEVER shown to customers � only used for city/area service matching.
*   - No GPS auto-population � manual entry only.
*/

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import FormInput from '../../components/form/FormInput';
import ActionButton from '../../components/actions/ActionButton';
import { useApplicationStore } from '../../store/slices/applicationStore';
import { UploadsService } from '../../services/api/services/uploads.service';
import { KycService } from '../../services/api/services/kyc.service';
import { pickMedia } from '../../utils/mediaPicker';
import type { AddressType } from '../../store/slices/applicationStore';

import { validateAddressLine, validatePINCode } from '../../utils/validators';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import type { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToMissingRequirementReturn, cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.ADDRESS_VERIFICATION>;

export function AddressVerificationScreen({ navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const {
    setAddress, setAddressDetailsComplete, setAddressProofSubmitted, setCurrentStage,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix,
    setDraftSaved, setApplicationResumeTarget,
    address: addressStore, addressProofSubmitted: proofSubmittedStore
  } = useApplicationStore();


  const [line1, setLine1] = useState(addressStore?.line1 || '');
  const [line2, setLine2] = useState(addressStore?.line2 || '');
  const [city, setCity] = useState(addressStore?.city || '');
  const [state, setStateVal] = useState(addressStore?.state || '');
  const [pinCode, setPinCode] = useState(addressStore?.pinCode || '');
  const [addressType, setAddressType] = useState<AddressType>(addressStore?.addressType || 'current_residence');
  const [idMatch, setIdMatch] = useState(false);
  const [proofAdded, setProofAdded] = useState(proofSubmittedStore);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showStateList, setShowStateList] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateAll = useCallback(() => {
    const newErrors: Record<string, string> = {};
    const l1Err = validateAddressLine(line1, 'Address Line 1');
    if (l1Err) {newErrors.line1 = l1Err;}
    const cityErr = validateAddressLine(city, 'City');
    if (cityErr) {newErrors.city = cityErr;}
    if (!state) {newErrors.state = 'State is required.';}
    const pinErr = validatePINCode(pinCode);
    if (pinErr) {newErrors.pinCode = pinErr;}
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [line1, city, state, pinCode]);

  const canContinue =
    line1.trim().length >= 3 &&
    city.trim().length >= 2 &&
    state.length > 0 &&
    /^[1-9][0-9]{5}$/.test(pinCode.trim());

  const handleContinue = useCallback(async () => {
    if (!validateAll()) {return;}
    setIsSubmitting(true);
    const cleanLine1 = line1.trim();
    const cleanLine2 = line2.trim();
    const cleanCity = city.trim();
    const cleanPin = pinCode.trim();

    try {
      await KycService.saveAddress({
        line1: cleanLine1,
        line2: cleanLine2,
        city: cleanCity,
        state,
        pinCode: cleanPin,
        addressType,
        idMatch,
        documentType: proofAdded ? 'Utility bill' : undefined,
        proofUrl: proofUrl || undefined,
      });

      setAddress({ line1: cleanLine1, line2: cleanLine2, city: cleanCity, state, pinCode: cleanPin, addressType });
      setAddressDetailsComplete(true);
      if (proofAdded) {setAddressProofSubmitted(true);}
      setCurrentStage('address_verification');
      navigateToNextApplicationStep(navigation, Routes.ADDRESS_VERIFICATION, {
        missingRequirementKey: 'address_details',
      });
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e.message || 'Failed to save address details');
    } finally {
      setIsSubmitting(false);
    }
  }, [
  validateAll, setAddress, setAddressDetailsComplete, setAddressProofSubmitted,
  setCurrentStage, missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix,
  navigation, line1, line2, city, state, pinCode, addressType, proofAdded, proofUrl, idMatch, t]
  );

  const handleProofUpload = useCallback(() => {
    Alert.alert(
      t("alerts.upload_address_proof"),
      t("alerts.choose_a_document_to_upload"),
      [
        {
          text: t("alerts.camera"),
          onPress: async () => {
            const result = await pickMedia('camera', { mediaType: 'photo' });
            if (!result) return;
            try {
              setIsSubmitting(true);
              const file = {
                uri: result.uri,
                type: result.type || 'image/jpeg',
                name: result.name || `address_proof_${Date.now()}.jpg`,
              };
              const uploadRes = await UploadsService.uploadKycAddress(file);
              const uploadedUrl = uploadRes?.url || uploadRes?.photoUrl;
              if (!uploadedUrl) {
                throw new Error('Server did not return a stored URL for your address proof. Please retry.');
              }
              setProofUrl(uploadedUrl);
              setProofAdded(true);
            } catch (e: any) {
              Alert.alert(t("alerts.error"), e?.message || 'Failed to upload address proof');
            } finally {
              setIsSubmitting(false);
            }
          },
        },
        {
          text: t("alerts.gallery"),
          onPress: async () => {
            const result = await pickMedia('gallery', { mediaType: 'photo' });
            if (!result) return;
            try {
              setIsSubmitting(true);
              const file = {
                uri: result.uri,
                type: result.type || 'image/jpeg',
                name: result.name || `address_proof_${Date.now()}.jpg`,
              };
              const uploadRes = await UploadsService.uploadKycAddress(file);
              const uploadedUrl = uploadRes?.url || uploadRes?.photoUrl;
              if (!uploadedUrl) {
                throw new Error('Server did not return a stored URL for your address proof. Please retry.');
              }
              setProofUrl(uploadedUrl);
              setProofAdded(true);
            } catch (e: any) {
              Alert.alert(t("alerts.error"), e?.message || 'Failed to upload address proof');
            } finally {
              setIsSubmitting(false);
            }
          },
        },
        { text: t("alerts.cancel"), style: 'cancel' },
      ],
    );
  }, [t]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar
        title={t("application.cobuddy_companion")}
        onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />
      

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

        <View style={styles.phaseBadge}>
          <Icon name="adjust" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.AddressVerificationContent.SECTION_BADGE")}</Text>
        </View>

        <View style={styles.heroWrap}>
            <View style={styles.heroCircle}>
              <Icon name="home" size={44} color={_tc.gold} />
            </View>
            <View style={styles.heroBadge}>
              <Icon name="shield" size={16} color={_tc.gold} />
            </View>
          </View>

          <Text style={styles.headline}>{t("content.application_kyc.AddressVerificationContent.HEADLINE")}</Text>
          <Text style={styles.subheadline}>{t("content.application_kyc.AddressVerificationContent.SUBHEADLINE")}</Text>

          <GlassCard style={styles.privacyCard}>
            <View style={styles.privacyBadgeRow}>
              <View style={styles.privacyIconWrap}>
                <Icon name="lock" size={spacing.iconMd} color={_tc.gold} />
              </View>
              <View style={styles.privacyBadgeContent}>
                <Text style={styles.privacyBadgeTitle}>{t("content.application_kyc.AddressVerificationContent.PRIVACY_BADGE")}</Text>
                <Text style={styles.privacyBadgeNote}>{t("content.application_kyc.AddressVerificationContent.PRIVACY_NOTE")}</Text>
              </View>
            </View>
          </GlassCard>

          <Text style={styles.purposeNote}>{t("content.application_kyc.AddressVerificationContent.PURPOSE_NOTE")}</Text>

          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.AddressVerificationContent.ADDRESS_TITLE").toUpperCase()}</Text>

            <FormInput
              label={t("content.application_kyc.AddressVerificationContent.LINE1_LABEL")}
              value={line1}
              onChangeText={setLine1}
              placeholder={t("content.application_kyc.AddressVerificationContent.LINE1_PLACEHOLDER")}
              error={errors.line1}
              accessibilityLabel={t("accessibility.address_line_1")} />
            
            <FormInput
              label={t("content.application_kyc.AddressVerificationContent.LINE2_LABEL")}
              value={line2}
              onChangeText={setLine2}
              placeholder={t("content.application_kyc.AddressVerificationContent.LINE2_PLACEHOLDER")}
              accessibilityLabel={t("accessibility.address_line_2_optional")} />
            
            <FormInput
              label={t("content.application_kyc.AddressVerificationContent.CITY_LABEL")}
              value={city}
              onChangeText={setCity}
              placeholder={t("content.application_kyc.AddressVerificationContent.CITY_PLACEHOLDER")}
              error={errors.city}
              accessibilityLabel={t("accessibility.city")} />
            

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t("content.application_kyc.AddressVerificationContent.STATE_LABEL")}</Text>
              <TouchableOpacity accessibilityRole="button"
                style={[styles.stateSelector, errors.state ? styles.stateSelectorError : null]}
                onPress={() => setShowStateList(!showStateList)}
                accessibilityLabel={t("accessibility.select_state")}>
                <Text style={state ? styles.stateSelectorValue : styles.stateSelectorPlaceholder}>
                  {state || t("content.application_kyc.AddressVerificationContent.STATE_PLACEHOLDER")}
                </Text>
                <Icon
                  name={showStateList ? 'expand-less' : 'expand-more'}
                  size={20}
                  color={_tc.textMuted} />
                
              </TouchableOpacity>
              {errors.state ? <Text style={styles.errorText}>{errors.state}</Text> : null}
              {showStateList &&
              <View style={styles.stateList}>
                  <ScrollView style={styles.stateScroll} nestedScrollEnabled>
                    {[
                      'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
                      'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
                      'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
                      'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
                      'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
                      'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
                      'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
                    ].map((s) =>
                  <TouchableOpacity accessibilityRole="button"
                    key={s}
                    style={[styles.stateItem, state === s && styles.stateItemSelected]}
                    onPress={() => {setStateVal(s);setShowStateList(false);}}>
                        <Text style={[styles.stateItemText, state === s && styles.stateItemTextSelected]}>
                          {s}
                        </Text>
                      </TouchableOpacity>
                  )}
                  </ScrollView>
                </View>
              }
            </View>

            <FormInput
              label={t("content.application_kyc.AddressVerificationContent.PIN_LABEL")}
              value={pinCode}
              onChangeText={(t) => setPinCode(t.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder={t("content.application_kyc.AddressVerificationContent.PIN_PLACEHOLDER")}
              keyboardType="number-pad"
              maxLength={6}
              error={errors.pinCode}
              accessibilityLabel={t("accessibility.pin_code")} />
            

            <Text style={styles.fieldLabel}>{t("content.application_kyc.AddressVerificationContent.TYPE_LABEL")}</Text>
            <View style={styles.typeRow}>
              {(Array.isArray(t("content.application_kyc.AddressVerificationContent.TYPE_OPTIONS", { returnObjects: true })) ? (t("content.application_kyc.AddressVerificationContent.TYPE_OPTIONS", { returnObjects: true }) as any[]) : []).map((opt, index) =>
              <TouchableOpacity accessibilityRole="button"
                key={`ui-opt-${index}-${opt.value}`}
                style={[
                styles.typeChip,
                addressType === opt.value && styles.typeChipSelected]
                }
                onPress={() => setAddressType(opt.value as AddressType)}
                accessibilityLabel={opt.label}
                accessibilityState={{ selected: addressType === opt.value }}>
                  <Text style={[
                styles.typeChipText,
                addressType === opt.value && styles.typeChipTextSelected]
                }>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity accessibilityRole="button"
              style={styles.checkRow}
              onPress={() => setIdMatch(!idMatch)}
              accessibilityLabel={t("content.application_kyc.AddressVerificationContent.ID_MATCH_LABEL")}
              accessibilityState={{ checked: idMatch }}>
              <View style={[styles.checkbox, idMatch && styles.checkboxChecked]}>
                {idMatch && <Icon name="check" size={14} color="#fff" />}
              </View>
              <Text style={styles.checkLabel}>{t("content.application_kyc.AddressVerificationContent.ID_MATCH_LABEL")}</Text>
            </TouchableOpacity>
          </GlassCard>

          <GlassCard style={styles.card}>
            <View style={styles.proofHeaderRow}>
              <Text style={styles.cardTitle}>{t("content.application_kyc.AddressVerificationContent.PROOF_TITLE").toUpperCase()}</Text>
              <View style={styles.optionalBadge}>
                <Text style={styles.optionalBadgeText}>{t("application.optional")}</Text>
              </View>
            </View>
            <Text style={styles.proofSubtitle}>{t("content.application_kyc.AddressVerificationContent.PROOF_SUBTITLE")}</Text>
            <Text style={styles.proofHint}>{t("content.application_kyc.AddressVerificationContent.PROOF_HINT")}</Text>
            <Text style={styles.proofOptionalNote}>{t("application.adding_address_proof_may_help_speed_up_v")}
            </Text>
            <TouchableOpacity accessibilityRole="button"
              style={[styles.proofUpload, proofAdded && styles.proofUploadDone]}
              onPress={handleProofUpload}
              accessibilityLabel={t("content.application_kyc.AddressVerificationContent.PROOF_CTA")}>
              <View style={[styles.proofIconWrap, proofAdded && styles.proofIconWrapDone]}>
                <Icon
                  name={proofAdded ? 'check-circle' : 'upload-file'}
                  size={spacing.iconMd}
                  color={proofAdded ? _tc.safetyGreen : _tc.gold} />
                
              </View>
              <Text style={[styles.proofUploadText, proofAdded && styles.proofUploadTextDone]}>
                {proofAdded ? t("content.application.AddressVerificationScreen.proof_added_tap_to_change") : t("content.application_kyc.AddressVerificationContent.PROOF_CTA")}
              </Text>
            </TouchableOpacity>
          </GlassCard>

          <View style={styles.bottomPad} />
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.ctaWrap}>
        <ActionButton
          label={isSubmitting ? t("alerts.processing") : t("application.continue")}
          onPress={handleContinue}
          variant="primary"
          disabled={!canContinue || isSubmitting}
          rightIcon={!isSubmitting ? "arrow-forward" : undefined}
          accessibilityLabel={t("accessibility.save_address_and_continue")} />
        
        <ActionButton
          label={t("content.application_kyc.AddressVerificationContent.CTA_SAVE_LATER")}
          onPress={() => {
            setApplicationResumeTarget({ route: Routes.ADDRESS_VERIFICATION });
            setDraftSaved(new Date().toISOString());
            navigation.navigate(Routes.APPLICATION_SAVED_DRAFT as any);
          }}
          variant="ghost"
          style={styles.saveBtn}
          accessibilityLabel={t("accessibility.save_and_continue_later")} />

        
      </View>
    </SafeAreaView>);

}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          flex: { flex: 1 },
          scroll: { flex: 1 },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },

          // Hero
          heroWrap: { alignSelf: 'center', position: 'relative', marginBottom: spacing.sm },
          heroCircle: {
            width: 88, height: 88, borderRadius: 44,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            shadowColor: _tc.gold, shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.2, shadowRadius: 16, elevation: 6
          },
          heroBadge: {
            position: 'absolute', bottom: -2, right: -2,
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: _tc.secondaryBg,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },

          // Headline
          headline: {
            ...textStyles.displayMd,
            color: _tc.textPrimary,
            textAlign: 'center',
            fontFamily: 'PlayfairDisplay-SemiBold'
          },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center'
          },

          // P0 Privacy card
          privacyCard: { gap: spacing.sm },
          privacyBadgeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
          privacyIconWrap: {
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          privacyBadgeContent: { flex: 1 },
          privacyBadgeTitle: {
            ...textStyles.labelMd, color: _tc.gold,
            textTransform: 'uppercase', letterSpacing: 1,
            marginBottom: 4
          },
          privacyBadgeNote: { ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18 },

          purposeNote: {
            ...textStyles.labelSm, color: _tc.textMuted,
            textAlign: 'center', lineHeight: 18
          },

          // Cards
          card: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },

          // Form fields
          fieldBlock: { gap: spacing.xs },
          fieldLabel: {
            ...textStyles.labelSm, color: _tc.textSecondary
          },
          stateSelector: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            borderWidth: 1.5, borderColor: _tc.border, borderRadius: radius.md,
            paddingHorizontal: spacing.md, paddingVertical: 12,
            backgroundColor: _tc.cardSurface
          },
          stateSelectorError: { borderColor: _tc.softWarning },
          stateSelectorValue: { ...textStyles.bodyMd, color: _tc.textPrimary },
          stateSelectorPlaceholder: { ...textStyles.bodyMd, color: _tc.textMuted },
          stateList: {
            borderWidth: 1, borderColor: _tc.border, borderRadius: radius.md,
            backgroundColor: _tc.cardSurface, maxHeight: 200, marginTop: spacing.xs
          },
          stateScroll: { padding: spacing.xs },
          stateItem: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.sm },
          stateItemSelected: { backgroundColor: _tc.goldSubtle },
          stateItemText: { ...textStyles.bodyMd, color: _tc.textPrimary },
          stateItemTextSelected: { color: _tc.gold, fontFamily: 'Inter-SemiBold' },
          errorText: {
            ...textStyles.labelSm, color: _tc.softWarning, marginTop: spacing.xs
          },

          // Address type chips
          typeRow: { flexDirection: 'row', gap: spacing.sm },
          typeChip: {
            flex: 1, borderWidth: 1.5, borderColor: _tc.border, borderRadius: radius.md,
            paddingVertical: spacing.sm, alignItems: 'center', backgroundColor: _tc.cardSurface
          },
          typeChipSelected: { borderColor: _tc.gold, backgroundColor: _tc.goldSubtle },
          typeChipText: { ...textStyles.labelSm, color: _tc.textSecondary },
          typeChipTextSelected: { color: _tc.gold, fontFamily: 'Inter-SemiBold' },

          // ID match checkbox
          checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
          checkbox: {
            width: 22, height: 22, borderRadius: 6,
            borderWidth: 2, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center'
          },
          checkboxChecked: { borderColor: _tc.gold, backgroundColor: _tc.gold },
          checkLabel: {
            flex: 1, ...textStyles.bodySm, color: _tc.textSecondary, lineHeight: 18
          },

          // Address proof
          proofHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
          optionalBadge: {
            backgroundColor: 'rgba(126, 136, 150, 0.15)',
            borderRadius: 20, paddingHorizontal: spacing.sm, paddingVertical: 2
          },
          optionalBadgeText: { ...textStyles.labelXs, color: _tc.textMuted },
          proofSubtitle: { ...textStyles.bodySm, color: _tc.textSecondary },
          proofHint: {
            ...textStyles.labelSm, color: _tc.textMuted,
            fontStyle: 'italic'
          },
          proofOptionalNote: {
            ...textStyles.labelSm, color: 'rgba(126,136,150,0.80)',
            marginTop: spacing.xs, marginBottom: spacing.sm
          },
          proofUpload: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            borderWidth: 1.5, borderStyle: 'dashed', borderColor: _tc.border,
            borderRadius: radius.md, padding: spacing.md,
            backgroundColor: _tc.elevatedSurface
          },
          proofUploadDone: {
            borderStyle: 'solid', borderColor: _tc.gold,
            backgroundColor: _tc.goldSubtle
          },
          proofIconWrap: {
            width: 40, height: 40, borderRadius: 20,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0
          },
          proofIconWrapDone: {
            backgroundColor: _tc.safetyGreenSubtle,
            borderColor: `${_tc.safetyGreen}30`
          },
          proofUploadText: { ...textStyles.labelMd, color: _tc.textSecondary },
          proofUploadTextDone: { color: _tc.safetyGreen },

          bottomPad: { height: spacing.xl },

          // CTA footer
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            gap: spacing.xs
          },
          saveBtn: { marginTop: spacing.xs },
          fieldError: { ...textStyles.bodySm, color: _tc.softWarning, marginTop: spacing.xs, paddingHorizontal: spacing.xs },
          phaseBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: spacing.huge,
            paddingHorizontal: spacing.md,
            paddingVertical: 5,
            marginBottom: spacing.xl
          },
          phaseBadgeText: {
            ...textStyles.capsSm,
            color: _tc.gold,
            letterSpacing: 1
          }
        });