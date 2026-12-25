import { categorySelectionValid, categorySelectionLimits, categoryChoicesWithSaved } from '../../config/categorySelection';
import { useTranslation } from 'react-i18next';
/**
 * CPN-026 ï¿½ ExperienceCategoriesScreen
 * Stitch ref: experience_categories_selection_screen/code.html
 *
 * Content: ExperienceCategoriesContent from applicationKycContent.ts
 * Layout: 2-column grid of selectable category tiles
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity } from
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
import { useAdminConfig } from '../../config/adminValues';
import { ProfileService } from '../../services/api/services/profile.service';
import { MasterDataService } from '../../services/api/services/masterData.service';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.EXPERIENCE_CATEGORIES>;

const ExperienceCategoriesScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const admin = useAdminConfig();

  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);

  const {
    experienceCategories, toggleExperienceCategory, setCurrentStage,
    profileCorrectionContext, completeProfileCorrection,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();

  const categories = React.useMemo(
    () => categoryChoicesWithSaved(admin.categoryDetails, experienceCategories),
    [admin.categoryDetails, experienceCategories],
  );

  const { min: MIN_SELECT, max: MAX_SELECT } = categorySelectionLimits();
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState('');
  const count = experienceCategories.length;
  const canContinue = categorySelectionValid(experienceCategories);

  const handleContinue = async () => {
    if (!canContinue || saving) return;
    setSaving(true);
    setSaveError('');
    try {
      await ProfileService.updateCategories({ categories: experienceCategories });
      setCurrentStage('experience_categories');
    } catch (e: any) {
      setSaveError(e?.response?.data?.message || e?.message || 'Unable to save categories. Please retry.');
      return;
    } finally {
      setSaving(false);
    }

    navigateToNextApplicationStep(navigation, Routes.EXPERIENCE_CATEGORIES, {
      correctionSection: 'experience_categories',
      missingRequirementKey: 'experience',
    });
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="shield" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.ExperienceCategoriesContent.SECTION_BADGE")}</Text>
        </View>

        {/* Hero */}
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="category" size={42} color={_tc.gold} />
          </View>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.ExperienceCategoriesContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.ExperienceCategoriesContent.SUBHEADLINE")}</Text>

        {/* Selection info pill */}
        <View style={styles.selectionPill}>
          <Icon
            name={count > MAX_SELECT ? 'warning' : canContinue ? 'check-circle' : 'radio-button-unchecked'}
            size={14}
            color={count > MAX_SELECT ? _tc.warningAmber : canContinue ? _tc.safetyGreen : _tc.textMuted} />
          
          <Text style={[styles.selectionPillText, canContinue && styles.selectionPillTextActive, count > MAX_SELECT && {color: _tc.warningAmber}]}>{count}/{MAX_SELECT} selected</Text>
        </View>

        {/* Grid */}
        <GlassCard style={styles.gridCard}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.ExperienceCategoriesContent.SECTION_TITLE")}</Text>
          <Text style={styles.cardBody}>{t("content.application_kyc.ExperienceCategoriesContent.SECTION_BODY")}</Text>

          <View style={styles.grid}>
            {categories.map((cat) => {
              const selected = experienceCategories.includes(cat.id);
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={cat.id}
                  style={[styles.tile, selected && styles.tileSelected, (!selected && count >= MAX_SELECT) && {opacity: 0.5}]}
                  onPress={() => {
                    if (saving || (!selected && count >= MAX_SELECT)) return;
                    setSaveError('');
                    toggleExperienceCategory(cat.id);
                  }}
                  activeOpacity={0.75}
                  
                  disabled={saving || (!selected && count >= MAX_SELECT)}
                  accessibilityState={{ checked: selected, disabled: saving || (!selected && count >= MAX_SELECT) }}
                  accessibilityLabel={cat.label}>
                  {selected &&
                  <View style={styles.tileCheck}>
                      <Icon name="check-circle" size={16} color={_tc.gold} />
                    </View>
                  }
                  <View style={[styles.tileIconWrap, selected && styles.tileIconWrapSelected]}>
                    <Icon
                      name={cat.icon}
                      size={24}
                      color={selected ? _tc.gold : _tc.textSecondary} />
                    
                  </View>
                  <Text style={[styles.tileLabel, selected && styles.tileLabelSelected]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>);

            })}
          </View>
        </GlassCard>

        {/* Approved note */}
        <View style={styles.approvedNote}>
          <Icon name="verified-user" size={14} color={_tc.safetyGreen} />
          <Text style={styles.approvedNoteText}>{t("content.application_kyc.ExperienceCategoriesContent.APPROVED_NOTE")}</Text>
        </View>

      </ScrollView>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        {!canContinue &&
        <Text style={styles.disabledTip}>{count > MAX_SELECT ? `Select at most ${MAX_SELECT} categories. Deselect one or more to continue.` : `Select ${MIN_SELECT}–${MAX_SELECT} distinct categories.`}</Text>
        }
        {!!saveError && <Text accessibilityRole="alert" style={styles.disabledTip}>{saveError}</Text>}
        <ActionButton
          label={t("content.application_kyc.ExperienceCategoriesContent.CTA_PRIMARY")}
          onPress={handleContinue}
          variant="primary"
          disabled={!canContinue || saving}
          rightIcon={t("application.arrow_forward")}
          accessibilityLabel={t("accessibility.save_experience_categories_and_continue")} />
        
      </View>
    </SafeAreaView>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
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
          selectionPill: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          selectionPillText: {
            ...textStyles.labelSm,
            color: _tc.textMuted
          },
          selectionPillTextActive: { color: _tc.safetyGreen },
          gridCard: { gap: spacing.md },
          cardTitle: {
            ...textStyles.labelMd,
            color: _tc.gold,
            textTransform: 'uppercase',
            letterSpacing: 1.2
          },
          cardBody: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            lineHeight: 20
          },
          grid: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: spacing.sm
          },
          tile: {
            width: '47%',
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            gap: spacing.xs,
            position: 'relative'
          },
          tileSelected: {
            borderColor: _tc.gold,
            backgroundColor: `${_tc.gold}10`
          },
          tileCheck: {
            position: 'absolute',
            top: spacing.sm,
            right: spacing.sm
          },
          tileIconWrap: {
            width: 40,
            height: 40,
            borderRadius: radius.sm,
            backgroundColor: _tc.cardSurface,
            alignItems: 'center',
            justifyContent: 'center'
          },
          tileIconWrapSelected: { backgroundColor: `${_tc.gold}15` },
          tileLabel: {
            ...textStyles.labelSm,
            color: _tc.textSecondary
          },
          tileLabelSelected: { color: _tc.textPrimary },
          approvedNote: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            alignSelf: 'center'
          },
          approvedNoteText: {
            ...textStyles.bodySm,
            color: _tc.textMuted
          },
          ctaWrap: {
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.md,
            paddingTop: spacing.sm,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            gap: spacing.xs
          },
          disabledTip: {
            ...textStyles.bodySm,
            color: _tc.textMuted,
            textAlign: 'center'
          }
        });

export default ExperienceCategoriesScreen;