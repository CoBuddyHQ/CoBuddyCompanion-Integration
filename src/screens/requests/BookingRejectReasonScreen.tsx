import { useTranslation } from 'react-i18next';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
/**
 * CPN-086 — Booking Reject Reason Screen
 * Companion selects a reason before declining a booking request.
 */
import React, { useState } from 'react';
import {
  TextInput, StyleSheet, StatusBar, ActivityIndicator, Alert,
  View, Text, ScrollView, TouchableOpacity } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';

import AppHeader from '../../components/layout/AppHeader';
import { useRequestStore } from '../../store/slices/requestStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import type { RequestsStackParamList } from '../../types/navigation.types';
import { RequestsService } from '../../services/api/services/requests.service';

type Props = StackScreenProps<RequestsStackParamList, typeof Routes.BOOKING_REJECT_REASON>;

export function BookingRejectReasonScreen({ route, navigation }: Props): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const { requestId } = route.params;
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const REASONS = admin.sessionReasons.filter(r => r.appliesTo.includes('COMPANION_REJECT') || r.appliesTo.includes('ANY'));
  const updateRequestStatus = useRequestStore((s) => s.updateRequestStatus);
  const request = useRequestStore(
    (s) => s.pendingRequests.find((r) => r.requestId === requestId) ?? null
  );

  const [selected, setSelected] = useState<string | null>(null);
  const [otherText, setOtherText] = useState('');
  const [loading, setLoading] = useState(false);
  const declineInFlightRef = React.useRef(false);

  const canDecline = selected !== null && !loading && (
  String(selected).toLowerCase() !== 'other' || otherText.trim().length > 0);

  const handleDecline = async () => {
    if (!canDecline || declineInFlightRef.current) {return;}
    
    const effectiveReason = String(selected).toLowerCase() === 'other' ? otherText.trim() : selected!;
    
    declineInFlightRef.current = true;
    setLoading(true);
    try {
      await RequestsService.declineRequest(requestId, { reason: effectiveReason });
      updateRequestStatus(requestId, 'declined');
      navigation.replace(Routes.BOOKING_DECLINED_SUCCESS, {
        requestId,
        customerInitials: request?.customer?.displayInitials,
      });
    } catch (e: any) {
      Alert.alert(t("alerts.error"), e.message || 'Failed to decline booking');
    } finally {
      declineInFlightRef.current = false;
      setLoading(false);
    }
  };

  if (!request) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
        <AppHeader title={t("application.decline_request")} showBack />
        <View style={styles.centeredMsg}>
          <Icon name="search-off" size={44} color={_tc.textMuted} />
          <Text style={styles.centeredTitle}>{t("application.request_not_found")}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>{t("application.go_back")}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>);

  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t("application.decline_request")} showBack />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* ── Heading ── */}
        <Text style={styles.heading}>{t("application.why_are_you_declining_this_request")}</Text>
        <Text style={styles.subheading}>{t("application.please_select_a_reason_this_helps_us_mat")}

        </Text>

        {/* ── Reason options ── */}
        <View style={styles.optionsList}>
          {REASONS.map((reason) => {
            const isSelected = selected === reason.code;
            return (
              <TouchableOpacity accessibilityRole="button"
                key={reason.code}
                style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                onPress={() => setSelected(reason.code)}
                activeOpacity={0.75}
                
                accessibilityState={{ selected: isSelected }}>
                <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                  {reason.label}
                </Text>
                <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>);

          })}
        </View>

        {/* ── Other text input ── */}
        {String(selected).toLowerCase() === 'other' &&
        <View style={styles.otherWrap}>
            <Text style={styles.otherLabel}>{t("application.additional_details_required")}</Text>
            <TextInput
            style={styles.otherInput}
            value={otherText}
            onChangeText={setOtherText}
            placeholder={t("application.describe_your_reason")}
            placeholderTextColor={_tc.textMuted}
            multiline
            maxLength={200}
            textAlignVertical="top"
            accessibilityLabel={t("accessibility.other_reason_details")} />
          
            <Text style={styles.charCount}>{otherText.length}/200</Text>
          </View>
        }

        {/* ── Warning banner ── */}
        <View style={styles.warningBanner}>
          <Icon name="warning" size={15} color={_tc.softWarning} style={{ flexShrink: 0 }} />
          <Text style={styles.warningText}>{t("application.declining_too_many_requests_may_affect_y")}

          </Text>
        </View>

        <View style={{ height: 16 }} />
      </ScrollView>

      {/* ── Sticky footer ── */}
      <View style={styles.footer}>
        <TouchableOpacity accessibilityRole="button"
          style={[styles.btnDecline, !canDecline && styles.btnDisabled]}
          onPress={handleDecline}
          disabled={!canDecline}
          activeOpacity={0.8}
          accessibilityLabel={t("accessibility.confirm_decline")}>
          {loading ?
          <ActivityIndicator size="small" color={_tc.white} /> :

          <>
              <Icon name="close" size={18}
            color={canDecline ? _tc.white : _tc.textMuted}
            style={{ marginRight: 8 }} />
              <Text style={[styles.btnDeclineText, !canDecline && styles.btnDisabledText]}>{t("application.confirm_decline")}

            </Text>
            </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default BookingRejectReasonScreen;

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: 24 },

          heading: {
            fontFamily: fontFamily.playfairSemiBold,
            fontSize: 20, color: _tc.gold, marginBottom: spacing.sm
          },
          subheading: {
            fontFamily: fontFamily.interRegular,
            fontSize: 14, color: _tc.textMuted, lineHeight: 20, marginBottom: spacing.xl
          },

          optionsList: { gap: spacing.sm },
          optionRow: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.lg, padding: spacing.md,
            borderWidth: 1, borderColor: _tc.hairline
          },
          optionRowSelected: {
            borderColor: _tc.gold,
            backgroundColor: 'rgba(214,168,79,0.07)'
          },
          optionText: {
            fontFamily: fontFamily.interRegular,
            fontSize: 14, color: _tc.textSecondary, flex: 1
          },
          optionTextSelected: {
            fontFamily: fontFamily.interSemiBold, color: _tc.textPrimary
          },
          radioOuter: {
            width: 20, height: 20, borderRadius: 10,
            borderWidth: 2, borderColor: _tc.border,
            alignItems: 'center', justifyContent: 'center',
            marginLeft: spacing.md, flexShrink: 0
          },
          radioOuterSelected: { borderColor: _tc.gold },
          radioInner: {
            width: 10, height: 10, borderRadius: 5, backgroundColor: _tc.gold
          },

          otherWrap: { marginTop: spacing.md },
          otherLabel: {
            fontFamily: fontFamily.interMedium,
            fontSize: 13, color: _tc.textSecondary, marginBottom: spacing.sm
          },
          otherInput: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.md, borderWidth: 1, borderColor: _tc.border,
            padding: spacing.md, minHeight: 96,
            fontFamily: fontFamily.interRegular, fontSize: 14,
            color: _tc.textPrimary, lineHeight: 20
          },
          charCount: {
            fontFamily: fontFamily.interRegular,
            fontSize: 11, color: _tc.textMuted,
            textAlign: 'right', marginTop: 4
          },

          warningBanner: {
            flexDirection: 'row', alignItems: 'flex-start',
            backgroundColor: 'rgba(217,108,108,0.10)',
            borderWidth: 1, borderColor: 'rgba(217,108,108,0.28)',
            borderRadius: radius.md, padding: spacing.md,
            marginTop: spacing.xl, gap: spacing.sm
          },
          warningText: {
            fontFamily: fontFamily.interRegular,
            fontSize: 13, color: _tc.softWarning, lineHeight: 19, flex: 1
          },

          footer: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          btnDecline: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.softWarning
          },
          btnDeclineText: { fontFamily: fontFamily.interBold, fontSize: 16, color: _tc.white },
          btnDisabled: { backgroundColor: _tc.elevatedSurface },
          btnDisabledText: { color: _tc.textMuted },

          centeredMsg: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
          centeredTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.textPrimary, marginTop: spacing.md },
          backBtn: { marginTop: spacing.lg, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, borderRadius: radius.full, borderWidth: 1, borderColor: _tc.border },
          backBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary }
        });