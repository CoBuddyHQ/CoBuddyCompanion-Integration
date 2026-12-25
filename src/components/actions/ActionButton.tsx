/**
 * CoBuddy Companion App — ActionButton Component
 * Primary, Secondary, Ghost, and Destructive variants.
 * Used for all CTAs throughout the app.
 */

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import {textStyles} from '../../theme/typography';
import {spacing} from '../../theme/spacing';
import {radius} from '../../theme/radius';
import {shadows} from '../../theme/shadows';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'gold-outline';
type ButtonSize = 'lg' | 'md' | 'sm';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: string;
  rightIcon?: string;
  fullWidth?: boolean;
  style?: ViewStyle;
  labelStyle?: TextStyle;
  accessibilityLabel?: string;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = true,
  style,
  labelStyle,
  accessibilityLabel,
}) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[`size_${size}`],
        styles[`variant_${variant}`],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        variant === 'primary' && !isDisabled && shadows.goldGlow,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{disabled: isDisabled, busy: loading}}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? _tc.onGold : _tc.gold}
        />
      ) : (
        <View style={styles.inner}>
          {leftIcon && (
            <Icon
              name={leftIcon}
              size={size === 'sm' ? spacing.iconSm : spacing.iconMd}
              color={getLabelColor(variant, isDisabled, _tc)}
              style={styles.leftIcon}
            />
          )}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={[
              styles.label,
              size === 'lg' ? textStyles.buttonLg : size === 'md' ? textStyles.buttonMd : textStyles.buttonSm,
              {color: getLabelColor(variant, isDisabled, _tc)},
              labelStyle,
            ]}>
            {label}
          </Text>
          {rightIcon && (
            <Icon
              name={rightIcon}
              size={size === 'sm' ? spacing.iconSm : spacing.iconMd}
              color={getLabelColor(variant, isDisabled, _tc)}
              style={styles.rightIcon}
            />
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

function getLabelColor(variant: ButtonVariant, disabled: boolean, tc: ThemeColors): string {
  if (disabled) return tc.textMuted;
  switch (variant) {
    case 'primary': return tc.onGold;
    case 'secondary': return tc.gold;
    case 'ghost': return tc.textSecondary;
    case 'destructive': return tc.white;
    case 'gold-outline': return tc.gold;
    default: return tc.onGold;
  }
}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          base: {
            borderRadius: radius.sm,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
          },
          inner: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          },
          fullWidth: {
            width: '100%',
          },
          // Sizes
          size_lg: {height: spacing.buttonHeightLg, paddingHorizontal: spacing.lg},
          size_md: {height: spacing.buttonHeightMd, paddingHorizontal: spacing.lg},
          size_sm: {height: spacing.buttonHeightSm, paddingHorizontal: spacing.md},
          // Variants
          variant_primary: {
            backgroundColor: _tc.gold,
          },
          variant_secondary: {
            backgroundColor: _tc.goldSubtle,
            borderWidth: 1,
            borderColor: _tc.border,
          },
          variant_ghost: {
            backgroundColor: 'transparent',
          },
          variant_destructive: {
            backgroundColor: _tc.softWarning,
          },
          'variant_gold-outline': {
            backgroundColor: 'transparent',
            borderWidth: 1.5,
            borderColor: _tc.gold,
          },
          disabled: {
            opacity: 0.45,
          },
          label: {
            textAlign: 'center',
            flexShrink: 1,
            includeFontPadding: false,
          },
          leftIcon: {marginRight: spacing.xs},
          rightIcon: {marginLeft: spacing.xs},
        });

export default ActionButton;
