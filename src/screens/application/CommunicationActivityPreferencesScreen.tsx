import { useTranslation } from 'react-i18next';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
/**
 * CPN-030 — CommunicationActivityPreferencesScreen
 * Stitch ref: service_style_preferences_screen_fixed_theme/code.html
 *
 * IMPORTANT: Title is "Communication & Activity Preferences"
 * BANNED: "Service Style Preferences"
 *
 * Content: CommActivityPreferencesContent from applicationKycContent.ts
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.SERVICE_STYLE_PREFERENCES>;

const CommunicationActivityPreferencesScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const {
    commActivityPrefs, updateCommActivityPrefs, setCurrentStage,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();

  const canContinue =
  !!commActivityPrefs.commStyle &&
  !!commActivityPrefs.activityPace;

  const handleContinue = async () => {
    if (!canContinue) {return;}
    setCurrentStage('comm_activity_prefs');

    try {
      await ProfileService.updateCommActivity(commActivityPrefs as unknown as Record<string, unknown>);
    } catch {
      // ApiClient logs request & response
    }

    navigateToNextApplicationStep(navigation, Routes.SERVICE_STYLE_PREFERENCES, {
      missingRequirementKey: 'comm_activity',
    });
  };

  const renderOptionRow = (
  options: ReadonlyArray<{code: string;label: string;icon: string;}>,
  field: 'commStyle' | 'activityPace') =>

  <View style={styles.optionList}>
      {options.map((o, index) => {
      const selected = commActivityPrefs[field] === o.code;
      return (
        <TouchableOpacity accessibilityRole="button"
          key={`ui-opt-${index}-${o.code}`}
          style={[styles.optionRow, selected && styles.optionRowSelected]}
          onPress={() => updateCommActivityPrefs({ [field]: selected ? '' : o.code })}
          activeOpacity={0.75}
          
          accessibilityState={{ selected }}>
            <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
              <Icon name={o.icon} size={20} color={selected ? _tc.rootBg : _tc.gold} />
            </View>
            <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{o.label}</Text>
            {selected && <Icon name="check-circle" size={18} color={_tc.gold} />}
          </TouchableOpacity>);

    })}
    </View>;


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
            <Icon name="shield" size={13} color={_tc.gold} />
            <Text style={styles.phaseBadgeText}>{t("content.application_kyc.CommActivityPreferencesContent.SECTION_BADGE")}</Text>
          </View>

          {/* Hero */}
          <View style={styles.heroWrap}>
            <View style={styles.heroCircle}>
              <Icon name="tune" size={42} color={_tc.gold} />
            </View>
          </View>

          <Text style={styles.headline}>{t("content.application_kyc.CommActivityPreferencesContent.HEADLINE")}</Text>
          <Text style={styles.subheadline}>{t("content.application_kyc.CommActivityPreferencesContent.SUBHEADLINE")}</Text>

          {/* Communication style */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.CommActivityPreferencesContent.COMM_TITLE")}</Text>
            {renderOptionRow(admin.communicationStyles as any, 'commStyle')}
          </GlassCard>

          {/* Activity pace */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.CommActivityPreferencesContent.PACE_TITLE")}</Text>
            {renderOptionRow(admin.activityPaces as any, 'activityPace')}
          </GlassCard>

          

          {/* Accessibility (optional) */}
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>{t("content.application_kyc.CommActivityPreferencesContent.ACCESSIBILITY_TITLE")}</Text>
            <Text style={styles.cardHint}>{t("content.application_kyc.CommActivityPreferencesContent.ACCESSIBILITY_HINT")}</Text>
            <View style={styles.accessibilityInputWrap}>
              <TextInput
                style={styles.accessibilityInput}
                value={commActivityPrefs.accessibilityNote}
                onChangeText={(v) => updateCommActivityPrefs({ accessibilityNote: v })}
                placeholder={t("content.application_kyc.CommActivityPreferencesContent.ACCESSIBILITY_PLACEHOLDER")}
                placeholderTextColor={_tc.textMuted}
                multiline
                maxLength={200}
                textAlignVertical="top"
                returnKeyType="default"
                accessibilityLabel={t("accessibility.accessibility_considerations")} />
              
            </View>
          </GlassCard>

          {/* Privacy note */}
          <GlassCard style={styles.noteCard}>
            <View style={styles.noteRow}>
              <Icon name="info" size={16} color={_tc.gold} />
              <Text style={styles.noteText}>{t("content.application_kyc.CommActivityPreferencesContent.PRIVACY_NOTE")}</Text>
            </View>
          </GlassCard>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={t("content.application_kyc.CommActivityPreferencesContent.CTA_PRIMARY")}
          onPress={handleContinue}
          variant="primary"
          disabled={!canContinue}
          rightIcon={t("application.arrow_forward")}
          accessibilityLabel={t("accessibility.save_communication_preferences_and_conti")} />
        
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
          card: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },
          cardHint: {
            ...textStyles.bodySm,
            color: _tc.textMuted
          },
          optionList: { gap: spacing.sm },
          optionRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          optionRowSelected: {
            backgroundColor: `${_tc.gold}10`,
            borderColor: _tc.border
          },
          optionIcon: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center'
          },
          optionIconSelected: {
            backgroundColor: _tc.gold,
            borderColor: _tc.gold
          },
          optionLabel: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            flex: 1
          },
          optionLabelSelected: { color: _tc.textPrimary },
          
          accessibilityInputWrap: {
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: radius.sm,
            backgroundColor: _tc.elevatedSurface,
            padding: spacing.md,
            minHeight: 80
          },
          accessibilityInput: {
            ...textStyles.bodyMd,
            color: _tc.textPrimary,
            minHeight: 60,
            lineHeight: 22
          },
          noteCard: {},
          noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
          noteText: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            flex: 1,
            lineHeight: 20
          },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border
          }
        });

export default CommunicationActivityPreferencesScreen;