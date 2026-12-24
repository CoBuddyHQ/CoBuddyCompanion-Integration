/**
 * CoBuddy Companion App — StatusChip Component
 * Small status pills used for session status, request status, payout state, etc.
 * Only CoBuddy brand _tc. No random _tc.
 */

import React from 'react';
import {View, Text, StyleSheet, ViewStyle} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import {textStyles} from '../../theme/typography';
import {spacing} from '../../theme/spacing';
import {radius} from '../../theme/radius';

export type ChipVariant =
  | 'active'        // Safety green — live/active/online
  | 'pending'       // Gold — awaiting action
  | 'success'       // Safety green — completed/approved
  | 'warning'       // Amber — needs attention
  | 'error'         // Red — rejected/failed/cancelled
  | 'neutral'       // Muted — inactive/offline
  | 'info'          // Blue — informational
  | 'verified'      // Gold — verified status
  | 'draft';        // Muted — draft/saved

interface StatusChipProps {
  label: string;
  variant?: ChipVariant;
  icon?: string;
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

function getVariantColors(tc: ThemeColors): Record<ChipVariant, {bg: string; text: string; border: string}> {
  return {
    active:   {bg: tc.safetyGreenSubtle,  text: tc.safetyGreen,  border: tc.safetyGreen},
    pending:  {bg: tc.goldSubtle,         text: tc.gold,         border: tc.border},
    success:  {bg: tc.safetyGreenSubtle,  text: tc.safetyGreen,  border: tc.safetyGreen},
    warning:  {bg: tc.warningAmberSubtle, text: tc.warningAmber, border: tc.warningAmber},
    error:    {bg: tc.softWarningSubtle,  text: tc.softWarning,  border: tc.softWarning},
    neutral:  {bg: tc.elevatedSurface,    text: tc.textMuted,    border: tc.borderSurface},
    info:     {bg: tc.infoBlueSubtle,     text: tc.infoBlue,     border: tc.infoBlue},
    verified: {bg: tc.goldSubtle,         text: tc.gold,         border: tc.border},
    draft:    {bg: tc.elevatedSurface,    text: tc.textMuted,    border: tc.borderSurface},
  };
}

const StatusChip: React.FC<StatusChipProps> = ({
  label,
  variant = 'neutral',
  icon,
  size = 'sm',
  style,
}) => {
    const { colors: _tc } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const c = getVariantColors(_tc)[variant];

  return (
    <View
      style={[
        styles.chip,
        size === 'md' ? styles.chipMd : styles.chipSm,
        {backgroundColor: c.bg, borderColor: c.border},
        style,
      ]}>
      {icon && (
        <Icon
          name={icon}
          size={size === 'md' ? 14 : 11}
          color={c.text}
          style={styles.icon}
        />
      )}
      <Text
        style={[
          size === 'md' ? textStyles.labelSm : textStyles.labelXs,
          {color: c.text},
        ]}>
        {label}
      </Text>
    </View>
  );
};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          chip: {
            flexDirection: 'row',
            alignItems: 'center',
            borderWidth: 1,
            borderRadius: radius.full,
          },
          chipSm: {
            paddingHorizontal: spacing.sm,
            paddingVertical: 3,
            height: spacing.chipHeight - 4,
          },
          chipMd: {
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            height: spacing.chipHeight,
          },
          icon: {
            marginRight: 3,
          },
        });

export default StatusChip;
