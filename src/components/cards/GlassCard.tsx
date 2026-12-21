/**
 * CoBuddy Companion App — GlassCard
 */
import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { radius } from '../../theme/radius';
import { spacing } from '../../theme/spacing';

interface GlassCardProps {
  children: ReactNode;
  style?: ViewStyle;
  goldLeftBar?: boolean;
  borderStrength?: 'subtle' | 'normal' | 'strong';
  padding?: number;
}

const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  goldLeftBar = false,
  borderStrength = 'normal',
  padding,
}) => {
  const { colors } = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const borderColor =
    borderStrength === 'subtle'
      ? colors.glassBorderSubtle
      : borderStrength === 'strong'
        ? colors.glassBorderStrong
        : colors.glassBorderNormal;
  const contentPad = padding !== undefined ? { padding } : {};
  return (
    <View style={[styles.card, { borderColor }, style]}>
      {goldLeftBar && <View style={styles.leftBar} />}
      <View style={[goldLeftBar ? styles.contentWithBar : styles.content, contentPad]}>
        {children}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.glassBg,
    borderWidth: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  leftBar: {
    width: 3,
    backgroundColor: colors.gold,
    borderTopLeftRadius: radius.xl,
    borderBottomLeftRadius: radius.xl,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  contentWithBar: {
    flex: 1,
    padding: spacing.lg,
    paddingLeft: spacing.md,
    gap: spacing.sm,
  },
});

export default GlassCard;
