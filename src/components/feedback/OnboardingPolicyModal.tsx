import React, { useEffect } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';

import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { radius } from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { textStyles } from '../../theme/typography';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';

export type OnboardingPolicyDocType = 'terms' | 'safety' | 'privacy' | 'guidelines';

interface OnboardingPolicyModalProps {
  visible: boolean;
  docType: OnboardingPolicyDocType | null;
  onClose: () => void;
}

export function OnboardingPolicyModal({
  visible,
  docType,
  onClose,
}: OnboardingPolicyModalProps): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const admin = useAdminConfig();

  useEffect(() => {
    if (visible) {
      MasterDataService.fetchMasterData(false).catch(() => {});
    }
  }, [visible]);

  const publishedMatch = React.useMemo(() => {
    if (!docType || !Array.isArray(admin.publishedPolicies)) return null;
    const matcher =
      docType === 'terms'
        ? /term/i
        : docType === 'privacy'
          ? /privacy/i
          : docType === 'safety'
            ? /safety/i
            : /guideline|companion|conduct|standard/i;
    return (
      admin.publishedPolicies.find(
        (p) => matcher.test(String(p.docKey || '')) || matcher.test(String(p.title || '')),
      ) || null
    );
  }, [admin.publishedPolicies, docType]);

  const fallback = React.useMemo(() => {
    const items = t('content.auth_onboarding.TermsConsentContent.SECTION_2_ITEMS', {
      returnObjects: true,
    });
    const list = Array.isArray(items) ? items.map(String) : [];
    const policyItems = t('content.auth_onboarding.TermsConsentContent.POLICY_ITEMS', {
      returnObjects: true,
    });
    const cards = Array.isArray(policyItems) ? (policyItems as Array<{ title: string; body: string }>) : [];

    if (docType === 'privacy') {
      return {
        title: t('content.auth_onboarding.TermsConsentContent.PRIVACY_LINK'),
        sections: [
          {
            heading: t('content.auth_onboarding.TermsConsentContent.SECTION_3_TITLE'),
            body: t('content.auth_onboarding.TermsConsentContent.SECTION_3_BODY'),
          },
          {
            heading: t('onboarding.your_information_is_protected'),
            body: t(
              'onboarding.verification_details_are_used_only_for_trust_safety_compliance_and_platform_operations',
            ),
          },
        ],
      };
    }

    if (docType === 'safety') {
      return {
        title: t('content.auth_onboarding.TermsConsentContent.SAFETY_LINK'),
        sections: [
          ...cards.map((c) => ({ heading: c.title, body: c.body })),
          ...(list.length > 0
            ? [{ heading: t('content.auth_onboarding.TermsConsentContent.SECTION_2_TITLE'), body: list.map((i) => `• ${i}`).join('\n') }]
            : []),
        ],
      };
    }

    if (docType === 'guidelines') {
      return {
        title: t('content.auth_onboarding.RoleConfirmContent.CTA_SECONDARY'),
        sections: [
          {
            heading: t('content.auth_onboarding.RoleConfirmContent.ROLE_TITLE'),
            body: t('content.auth_onboarding.RoleConfirmContent.ROLE_SUBTITLE'),
          },
          {
            heading: t('content.auth_onboarding.TermsConsentContent.SECTION_1_TITLE'),
            body: t('content.auth_onboarding.TermsConsentContent.SECTION_1_BODY'),
          },
          ...(list.length > 0
            ? [{ heading: t('content.auth_onboarding.TermsConsentContent.SECTION_2_TITLE'), body: list.map((i) => `• ${i}`).join('\n') }]
            : []),
        ],
      };
    }

    return {
      title: t('content.auth_onboarding.TermsConsentContent.TERMS_LINK'),
      sections: [
        {
          heading: t('content.auth_onboarding.TermsConsentContent.SECTION_1_TITLE'),
          body: t('content.auth_onboarding.TermsConsentContent.SECTION_1_BODY'),
        },
        ...(list.length > 0
          ? [{ heading: t('content.auth_onboarding.TermsConsentContent.SECTION_2_TITLE'), body: list.map((i) => `• ${i}`).join('\n') }]
          : []),
        {
          heading: t('content.auth_onboarding.TermsConsentContent.SECTION_3_TITLE'),
          body: t('content.auth_onboarding.TermsConsentContent.SECTION_3_BODY'),
        },
      ],
    };
  }, [docType, t]);

  const title = publishedMatch?.title || fallback.title;

  return (
    <Modal
      visible={visible && docType !== null}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.close', 'Close')}
            style={styles.closeBtn}
            onPress={onClose}
          >
            <Icon name="close" size={22} color={_tc.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {publishedMatch?.version ? (
            <View style={styles.versionBadge}>
              <Icon name="verified-user" size={14} color={_tc.gold} />
              <Text style={styles.versionText}>v{publishedMatch.version}</Text>
            </View>
          ) : null}

          {publishedMatch?.content ? (
            <Text style={styles.bodyText}>{publishedMatch.content}</Text>
          ) : (
            fallback.sections.map((section, idx) => (
              <View key={`${section.heading}-${idx}`} style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>{section.heading}</Text>
                <Text style={styles.bodyText}>{section.body}</Text>
              </View>
            ))
          )}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.doneBtn}
            onPress={onClose}
          >
            <Text style={styles.doneBtnText}>{t('common.close', 'Close')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          header: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: _tc.border,
          },
          headerTitle: {
            ...textStyles.headlineMd,
            color: _tc.textPrimary,
            flex: 1,
            marginRight: spacing.sm,
          },
          closeBtn: {
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: _tc.cardSurface,
            borderWidth: 1,
            borderColor: _tc.border,
            alignItems: 'center',
            justifyContent: 'center',
          },
          scroll: { flex: 1 },
          content: { padding: spacing.lg, gap: spacing.md },
          versionBadge: {
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'flex-start',
            gap: spacing.xs,
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border,
            borderRadius: radius.full,
            paddingHorizontal: spacing.sm,
            paddingVertical: 4,
          },
          versionText: { ...textStyles.labelSm, color: _tc.gold },
          sectionCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: _tc.border,
            padding: spacing.md,
            gap: spacing.xs,
          },
          sectionHeading: { ...textStyles.labelLg, color: _tc.gold },
          bodyText: { ...textStyles.bodyMd, color: _tc.textSecondary, lineHeight: 22 },
          footer: {
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
            backgroundColor: _tc.rootBg,
          },
          doneBtn: {
            width: '100%',
            backgroundColor: _tc.gold,
            borderRadius: radius.md,
            paddingVertical: spacing.md,
            alignItems: 'center',
          },
          doneBtnText: { ...textStyles.labelLg, color: _tc.onGold },
        });

export default OnboardingPolicyModal;
