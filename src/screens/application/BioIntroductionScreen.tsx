import { useTranslation } from 'react-i18next';
/**
 * CPN-024 ï¿½ BioIntroductionScreen
 * Stitch ref: bio_introduction_screen/code.html
 *
 * Content: BioIntroContent from applicationKycContent.ts
 * Validator: validateBio from validators.ts
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput } from
'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenTopBar from '../../components/layout/ScreenTopBar';
import GlassCard from '../../components/cards/GlassCard';
import ActionButton from '../../components/actions/ActionButton';
import { ApplicationStackParamList } from '../../types/navigation.types';
import { Routes } from '../../navigation/routes';
import { navigateToMissingRequirementReturn, cancelMissingRequirementFixAndReturn } from '../../navigation/missingRequirementNavigation';
import { navigateToNextApplicationStep } from '../../navigation/applicationFlowResolver';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

import { useApplicationStore } from '../../store/slices/applicationStore';
import { ProfileService } from '../../services/api/services/profile.service';
import { validateBio } from '../../utils/validators';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.BIO_INTRODUCTION>;

const BioIntroductionScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const {
    professionalBio, setProfessionalBio, setCurrentStage,
    profileCorrectionContext, completeProfileCorrection,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();
  const [bioError, setBioError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  const charCount = professionalBio.trim().length;
  const wordCount = professionalBio.trim() ? professionalBio.trim().split(/\s+/).length : 0;
  const liveBioValidationError = charCount > 0 ? validateBio(professionalBio) : null;
  const canContinue = charCount >= 50 && charCount <= 500 && !liveBioValidationError;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleContinue = async () => {
    if (isSubmitting) return;
    const err = validateBio(professionalBio);
    setBioError(err);
    if (err) {return;}

    setIsSubmitting(true);
    try {
      await ProfileService.updateBio({ bio: professionalBio.trim() });
    } catch {
      setBioError('Could not save your bio to the server. Please check your connection and try again.');
      setIsSubmitting(false);
      return;
    }

    useApplicationStore.getState().saveDraftToBackend();

    setCurrentStage('bio_intro');
    setIsSubmitting(false);
    navigateToNextApplicationStep(navigation, Routes.BIO_INTRODUCTION, {
      correctionSection: 'bio',
      missingRequirementKey: 'bio',
    });
  };

  const charHint = t("content.application_kyc.BioIntroContent.CHAR_HINT").
  replace('{current}', String(charCount)).
  replace('{max}', String(500));

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* Phase badge */}
          <View style={styles.phaseBadge}>
            <Icon name="badge" size={13} color={_tc.gold} />
            <Text style={styles.phaseBadgeText}>{t("content.application_kyc.BioIntroContent.SECTION_BADGE")}</Text>
          </View>

          {/* Hero */}
          <View style={styles.heroWrap}>
            <View style={styles.heroCircle}>
              <Icon name="edit" size={42} color={_tc.gold} />
            </View>
          </View>

          <Text style={styles.headline}>{t("content.application_kyc.BioIntroContent.HEADLINE")}</Text>
          <Text style={styles.subheadline}>{t("content.application_kyc.BioIntroContent.SUBHEADLINE")}</Text>

          {/* Bio text area */}
          <GlassCard style={styles.card}>
            <Text style={styles.fieldLabel}>{t("content.application_kyc.BioIntroContent.BIO_LABEL")}</Text>
            <View style={[styles.textAreaWrap, focused && styles.textAreaFocused, bioError ? styles.textAreaError : null]}>
              <TextInput
                style={styles.textArea}
                value={professionalBio}
                onChangeText={(v) => {
                  setProfessionalBio(v);
                  if (bioError) {setBioError(validateBio(v));}
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  setBioError(validateBio(professionalBio));
                }}
                placeholder={t("content.application_kyc.BioIntroContent.BIO_PLACEHOLDER")}
                placeholderTextColor={_tc.textMuted}
                multiline
                maxLength={500}
                returnKeyType="default"
                textAlignVertical="top"
                accessibilityLabel={t("accessibility.professional_bio")} />
              
            </View>
            {/* Char count */}
            <View style={styles.charRow}>
              {bioError ?
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorText}>{bioError}</Text> :
              charCount < 50 ?
              <Text style={styles.charHintWarn}>
                  {`Minimum 50 characters required (${charCount}/50 · ${50 - charCount} more to continue · ${wordCount} word${wordCount === 1 ? '' : 's'})`}
                </Text> :

              <Text style={styles.charHintOk}>{charHint}</Text>
              }
            </View>
          </GlassCard>

          {/* Writing guidelines */}
          <GlassCard style={styles.card}>
            <Text style={styles.guideTitle}>{t("content.application_kyc.BioIntroContent.GUIDELINES_TITLE")}</Text>
            <View style={styles.guideList}>
              {((Array.isArray(t("content.application_kyc.BioIntroContent.GUIDELINES", { returnObjects: true })) ? (t("content.application_kyc.BioIntroContent.GUIDELINES", { returnObjects: true }) as any[]) : [])).map((g, i) => {
                const isDo = g.icon === 'check_circle';
                return (
                  <View key={`ui-opt-${i}-${i}`} style={styles.guideRow}>
                    <Icon
                      name={isDo ? 'check-circle' : 'cancel'}
                      size={18}
                      color={isDo ? _tc.safetyGreen : _tc.softWarning} />
                    
                    <Text style={[styles.guideText, !isDo && styles.guideTextDont]}>{g.text}</Text>
                  </View>);

              })}
            </View>
          </GlassCard>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        {!canContinue && (
          <Text style={{ fontSize: 12, color: "#F59E0B", textAlign: "center", marginBottom: 8 }}>
            {liveBioValidationError || `Minimum 50 characters required to continue (${Math.max(0, 50 - charCount)} more chars needed)`}
          </Text>
        )}
        <ActionButton
          label={t("content.application_kyc.BioIntroContent.CTA_PRIMARY")}
          onPress={handleContinue}
          variant="primary"
          disabled={!canContinue || isSubmitting}
          loading={isSubmitting}
          rightIcon={t("application.arrow_forward")}
          accessibilityLabel={t("accessibility.save_bio_and_continue")} />
        
      </View>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          flex: { flex: 1 },
          scroll: { flex: 1 },
          content: {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.xl,
            gap: spacing.lg
          },
          phaseBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border
          },
          phaseBadgeText: {
            ...textStyles.labelSm,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1
          },
          heroWrap: { alignSelf: 'center' },
          heroCircle: {
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: _tc.gold,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.15,
            shadowRadius: 12,
            elevation: 4
          },
          headline: {
            ...textStyles.displaySm,
            color: _tc.textPrimary,
            textAlign: 'center',
            fontFamily: 'PlayfairDisplay-SemiBold'
          },
          subheadline: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            textAlign: 'center'
          },
          card: { gap: spacing.sm },
          fieldLabel: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1
          },
          textAreaWrap: {
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: radius.sm,
            backgroundColor: _tc.elevatedSurface,
            padding: spacing.md,
            minHeight: 160
          },
          textAreaFocused: { borderColor: _tc.gold },
          textAreaError: { borderColor: _tc.softWarning },
          textArea: {
            ...textStyles.bodyMd,
            color: _tc.textPrimary,
            flex: 1,
            minHeight: 136,
            lineHeight: 24
          },
          charRow: { marginTop: 2 },
          charHintOk: {
            ...textStyles.bodySm,
            color: _tc.textMuted
          },
          charHintWarn: {
            ...textStyles.bodySm,
            color: _tc.gold
          },
          errorText: {
            ...textStyles.bodySm,
            color: _tc.softWarning,
            lineHeight: 18
          },
          guideTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1
          },
          guideList: { gap: spacing.sm },
          guideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
          guideText: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            flex: 1,
            lineHeight: 18
          },
          guideTextDont: { color: _tc.textMuted },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border
          }
        });

export default BioIntroductionScreen;