import { useTranslation } from 'react-i18next';
/**
 * CPN-025 — BackgroundDeclarationScreen
 * Stitch ref: background_declaration_screen/code.html
 *
 * Content: BackgroundDeclarationContent from applicationKycContent.ts
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert } from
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

import { useApplicationStore, BackgroundDeclKey } from '../../store/slices/applicationStore';
import { KycService } from '../../services/api/services/kyc.service';

type Props = StackScreenProps<ApplicationStackParamList, typeof Routes.BACKGROUND_DECLARATION>;
type DeclKey = BackgroundDeclKey;

const BackgroundDeclarationScreen: React.FC<Props> = ({ navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const {
    backgroundDeclaration, setBackgroundDeclaration, setCurrentStage,
    missingRequirementFixContext, completeMissingRequirementFix, clearMissingRequirementFix
  } = useApplicationStore();
  
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const allConfirmed = ((Array.isArray(t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true })) ? (t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true }) as any[]) : [])).every(
    (d) => backgroundDeclaration[d.id as DeclKey]
  );

  const handleToggle = (id: string) => {
    const newVal = !backgroundDeclaration[id as DeclKey];
    setBackgroundDeclaration(id as DeclKey, newVal);
  };

  const handleContinue = async () => {
    const vals = Object.values(backgroundDeclaration);
    const completed = vals.every(Boolean);
    if (!completed) {return;}
    
    setIsSubmitting(true);
    try {
      await KycService.saveDeclaration({
        ...backgroundDeclaration,
        agreedAt: new Date().toISOString()
      });

      setCurrentStage('background_declaration');
      navigateToNextApplicationStep(navigation, Routes.BACKGROUND_DECLARATION, {
        missingRequirementKey: 'background_declaration',
      });
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e.message || 'Failed to save declaration');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScreenTopBar title={t("application.cobuddy_companion")} onBack={() => cancelMissingRequirementFixAndReturn(navigation, missingRequirementFixContext.isActive, missingRequirementFixContext.returnRoute, clearMissingRequirementFix)} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Phase badge */}
        <View style={styles.phaseBadge}>
          <Icon name="shield" size={13} color={_tc.gold} />
          <Text style={styles.phaseBadgeText}>{t("content.application_kyc.BackgroundDeclarationContent.SECTION_BADGE")}</Text>
        </View>

        {/* Hero */}
        <View style={styles.heroWrap}>
          <View style={styles.heroCircle}>
            <Icon name="gavel" size={42} color={_tc.gold} />
          </View>
        </View>

        <Text style={styles.headline}>{t("content.application_kyc.BackgroundDeclarationContent.HEADLINE")}</Text>
        <Text style={styles.subheadline}>{t("content.application_kyc.BackgroundDeclarationContent.SUBHEADLINE")}</Text>

        {/* Declaration list */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>{t("content.application_kyc.BackgroundDeclarationContent.SECTION_TITLE")}</Text>
          <Text style={styles.cardBody}>{t("content.application_kyc.BackgroundDeclarationContent.SECTION_BODY")}</Text>

          <View style={styles.declList}>
            {((Array.isArray(t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true })) ? (t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true }) as any[]) : [])).map((item, index) => {
              const checked = backgroundDeclaration[item.id as DeclKey];
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={`ui-opt-${index}-${item.id}`}
                  style={[styles.declRow, checked && styles.declRowChecked]}
                  onPress={() => handleToggle(item.id)}
                  activeOpacity={0.75}
                  
                  accessibilityState={{ checked }}
                  accessibilityLabel={item.label}>
                  <View style={[styles.declIcon, checked && styles.declIconChecked]}>
                    <Icon
                      name={checked ? 'check' : item.icon}
                      size={18}
                      color={checked ? _tc.onGold : _tc.gold} />
                    
                  </View>
                  <Text style={[styles.declLabel, checked && styles.declLabelChecked]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>);

            })}
          </View>
        </GlassCard>

        {/* Legal note */}
        <GlassCard style={styles.legalCard}>
          <View style={styles.legalRow}>
            <Icon name="info" size={16} color={_tc.gold} />
            <Text style={styles.legalText}>{t("content.application_kyc.BackgroundDeclarationContent.LEGAL_NOTE")}</Text>
          </View>
        </GlassCard>

        {/* Progress */}
        <View style={styles.progressHint}>
          <Text style={styles.progressHintText}>
            {((Array.isArray(t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true })) ? (t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true }) as any[]) : [])).filter(
              (d) => backgroundDeclaration[d.id as DeclKey]
            ).length}{' '}
            / {((Array.isArray(t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true })) ? (t("content.application_kyc.BackgroundDeclarationContent.DECLARATIONS", { returnObjects: true }) as any[]) : [])).length}{' '}{t("application.confirmed")}
          </Text>
        </View>

      </ScrollView>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        <ActionButton
          label={isSubmitting ? t("alerts.processing") : t("content.application_kyc.BackgroundDeclarationContent.CTA_PRIMARY")}
          onPress={handleContinue}
          variant="primary"
          disabled={!allConfirmed || isSubmitting}
          rightIcon={!isSubmitting ? t("application.arrow_forward") : undefined}
          accessibilityLabel={t("accessibility.confirm_declaration_and_continue")} />
        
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
          card: { gap: spacing.md },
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
          declList: { gap: spacing.sm },
          declRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          declRowChecked: {
            borderColor: _tc.border,
            backgroundColor: `${_tc.gold}12`
          },
          declIcon: {
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          },
          declIconChecked: {
            backgroundColor: _tc.gold,
            borderColor: _tc.gold
          },
          declLabel: {
            ...textStyles.bodyMd,
            color: _tc.textSecondary,
            flex: 1,
            lineHeight: 22
          },
          declLabelChecked: { color: _tc.textPrimary },
          legalCard: {},
          legalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
          legalText: {
            ...textStyles.bodySm,
            color: _tc.textSecondary,
            flex: 1,
            lineHeight: 20
          },
          progressHint: {
            alignSelf: 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 1,
            borderColor: _tc.border
          },
          progressHintText: {
            ...textStyles.labelSm,
            color: _tc.textMuted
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

export default BackgroundDeclarationScreen;