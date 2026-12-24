import React, { useEffect } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { AlertButton, AlertOptions } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { radius } from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { ThemedAlertVariant, useThemedAlertStore } from '../../services/alerts/themedAlertStore';

function getVariantMeta(
  tc: ThemeColors,
): Record<ThemedAlertVariant, { icon: string; accent: string; bg: string; label: string }> {
  return {
    success: { icon: 'check-circle', accent: tc.safetyGreen, bg: tc.safetyGreenSubtle, label: 'SUCCESS' },
    error: { icon: 'error-outline', accent: tc.errorRed, bg: tc.errorRedSubtle, label: 'ERROR' },
    danger: { icon: 'warning-amber', accent: tc.softWarning, bg: tc.softWarningSubtle, label: 'CONFIRM' },
    warning: { icon: 'warning-amber', accent: tc.warningAmber, bg: tc.warningAmberSubtle, label: 'NOTICE' },
    photo: { icon: 'photo-camera', accent: tc.gold, bg: tc.goldSubtle, label: 'PROFILE PHOTO' },
    info: { icon: 'info-outline', accent: tc.gold, bg: tc.goldSubtle, label: 'KOBUDDY' },
  };
}

function getButtonIcon(label: string, style?: AlertButton['style']): string | null {
  const lower = label.toLowerCase();
  if (style === 'cancel') return null;
  if (/take photo|camera/.test(lower)) return 'camera-alt';
  if (/gallery|choose from|library|upload/.test(lower)) return 'photo-library';
  if (/manage gallery|photos/.test(lower)) return 'collections';
  if (/log ?out|sign ?out/.test(lower)) return 'logout';
  if (/delete|remove/.test(lower)) return 'delete-outline';
  if (/retry|try again/.test(lower)) return 'refresh';
  if (/settings/.test(lower)) return 'settings';
  return null;
}

export const ThemedAlertHost: React.FC = () => {
  const { colors: tc, isDark } = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const current = useThemedAlertStore((s) => s.current);
  const dismissCurrent = useThemedAlertStore((s) => s.dismissCurrent);

  useEffect(() => {
    const originalAlert = Alert.alert;
    const patchedAlert = (
      title: string,
      message?: string,
      buttons?: AlertButton[],
      options?: AlertOptions,
    ) => {
      useThemedAlertStore.getState().show(title, message, buttons, options);
    };
    (Alert as any).alert = patchedAlert;
    return () => {
      if ((Alert as any).alert === patchedAlert) {
        (Alert as any).alert = originalAlert;
      }
      useThemedAlertStore.getState().clearAll();
    };
  }, []);

  if (!current) return null;

  const meta = getVariantMeta(tc)[current.variant];
  const cancelable = current.options?.cancelable ?? true;
  const buttons = current.buttons;

  const isSideBySide =
    buttons.length === 2 &&
    buttons.every((b) => String(b.text || 'OK').length <= 14);

  const orderedButtons = (() => {
    if (isSideBySide) {
      const cancelBtn = buttons.find((b) => b.style === 'cancel');
      if (cancelBtn) {
        return [cancelBtn, ...buttons.filter((b) => b !== cancelBtn)];
      }
      return buttons;
    }
    const cancelBtns = buttons.filter((b) => b.style === 'cancel');
    const actionBtns = buttons.filter((b) => b.style !== 'cancel');
    return [...actionBtns, ...cancelBtns];
  })();

  const handleBackdropClose = () => {
    if (!cancelable) return;
    dismissCurrent(true);
  };

  const handlePressButton = (btn: AlertButton) => {
    dismissCurrent(false);
    if (typeof btn.onPress === 'function') {
      try {
        btn.onPress();
      } catch {
        // Button handler owns its own error feedback
      }
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleBackdropClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={handleBackdropClose}
        accessibilityViewIsModal
      >
        <Pressable
          style={[styles.card, { borderColor: `${meta.accent}55` }]}
          onPress={() => {}}
          accessibilityRole="alert"
        >
          <View style={[styles.accentBar, { backgroundColor: meta.accent }]} />

          <View style={styles.header}>
            <View style={[styles.iconWrap, { backgroundColor: meta.bg, borderColor: `${meta.accent}55` }]}>
              <Icon name={meta.icon as any} size={26} color={meta.accent} />
            </View>
            <Text style={[styles.badge, { color: meta.accent }]}>{meta.label}</Text>
            <Text style={styles.title}>{current.title}</Text>
          </View>

          {current.message ? (
            <ScrollView
              style={styles.messageScroll}
              contentContainerStyle={styles.messageContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.message}>{current.message}</Text>
            </ScrollView>
          ) : null}

          <View style={[styles.actionsWrap, isSideBySide && styles.actionsRow]}>
            {orderedButtons.map((btn, idx) => {
              const label = btn.text || 'OK';
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              const isPrimary =
                !isCancel &&
                !isDestructive &&
                (buttons.length === 1 ||
                  (isSideBySide && idx === orderedButtons.length - 1) ||
                  (!isSideBySide && idx === 0 && current.variant !== 'photo'));
              const btnIcon = !isSideBySide ? getButtonIcon(label, btn.style) : null;

              const btnBg = isPrimary
                ? current.variant === 'error'
                  ? tc.errorRed
                  : current.variant === 'success'
                    ? tc.safetyGreen
                    : tc.gold
                : isDestructive
                  ? tc.errorRedSubtle
                  : isCancel
                    ? 'transparent'
                    : tc.elevatedSurface;

              const btnBorder = isPrimary
                ? 'transparent'
                : isDestructive
                  ? tc.errorRed
                  : isCancel
                    ? tc.borderSurface
                    : tc.border;

              const btnTextColor = isPrimary
                ? tc.onGold
                : isDestructive
                  ? tc.errorRed
                  : isCancel
                    ? tc.textSecondary
                    : tc.textPrimary;

              return (
                <TouchableOpacity
                  key={`${label}-${idx}`}
                  style={[
                    styles.button,
                    isSideBySide && styles.buttonHalf,
                    { backgroundColor: btnBg, borderColor: btnBorder },
                  ]}
                  activeOpacity={0.82}
                  onPress={() => handlePressButton(btn)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                >
                  {btnIcon ? (
                    <Icon
                      name={btnIcon as any}
                      size={18}
                      color={isPrimary ? tc.onGold : isDestructive ? tc.errorRed : tc.gold}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.buttonText,
                      { color: btnTextColor },
                      isPrimary && styles.buttonTextPrimary,
                    ]}
                    numberOfLines={2}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const createStyles = (tc: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(4, 9, 18, 0.78)' : 'rgba(17, 24, 39, 0.50)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: isDark ? 0.55 : 0.2,
      shadowRadius: 24,
      elevation: 24,
    },
    accentBar: { height: 3, width: '100%' },
    header: {
      alignItems: 'center',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      paddingBottom: spacing.sm,
    },
    iconWrap: {
      width: 54,
      height: 54,
      borderRadius: 27,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    badge: {
      fontFamily: fontFamily.interBold,
      fontSize: 10,
      letterSpacing: 1.2,
      marginBottom: 4,
    },
    title: {
      fontFamily: fontFamily.interBold,
      fontSize: 18,
      color: tc.textPrimary,
      textAlign: 'center',
    },
    messageScroll: { maxHeight: 220, paddingHorizontal: spacing.xl },
    messageContent: { paddingTop: spacing.xs, paddingBottom: spacing.md },
    message: {
      fontFamily: fontFamily.interRegular,
      fontSize: 14,
      lineHeight: 21,
      color: tc.textSecondary,
      textAlign: 'center',
    },
    actionsWrap: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      gap: spacing.sm,
    },
    actionsRow: { flexDirection: 'row', gap: spacing.sm },
    button: {
      minHeight: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
    },
    buttonHalf: { flex: 1 },
    buttonText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, textAlign: 'center' },
    buttonTextPrimary: { fontFamily: fontFamily.interBold },
  });
