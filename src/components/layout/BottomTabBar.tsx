import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet } from
'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { colors, useThemeColors, useThemedStyles, useTextScale, type ThemeColors } from '../../theme/colors';
import { textStyles } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { Routes } from '../../navigation/routes';

// Tab configuration: tab name → icon + i18n key (translated at render time so language changes take effect immediately)
const TAB_CONFIG: Record<string, {icon: string;activeIcon: string;labelKey: string;defaultLabel: string;}> = {
  DashboardTab: { icon: 'home', activeIcon: 'home', labelKey: 'content.layout.BottomTabBar.home', defaultLabel: 'Home' },
  RequestsTab: { icon: 'inbox', activeIcon: 'inbox', labelKey: 'content.layout.BottomTabBar.requests', defaultLabel: 'Requests' },
  SessionsTab: { icon: 'event', activeIcon: 'event', labelKey: 'content.layout.BottomTabBar.sessions', defaultLabel: 'Sessions' },
  EarningsTab: { icon: 'account-balance-wallet', activeIcon: 'account-balance-wallet', labelKey: 'content.layout.BottomTabBar.earnings', defaultLabel: 'Earnings' },
  ProfileTab: { icon: 'person', activeIcon: 'person', labelKey: 'content.layout.BottomTabBar.profile', defaultLabel: 'Profile' }
};

const BottomTabBar: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const { maxFontSizeMultiplier } = useTextScale();
    const { t } = useTranslation();
    const styles = useThemedStyles(_create_styles);
  const insets = useSafeAreaInsets();

  // Hide Tab Bar when navigating deep into stack screens
  const currentRoute = state.routes[state.index];
  const focusedRouteName = getFocusedRouteNameFromRoute(currentRoute);

  const rootRoutes = [
  Routes.HOME_DASHBOARD,
  Routes.BOOKING_REQUESTS_INBOX,
  Routes.UPCOMING_SESSIONS,
  Routes.EARNINGS_DASHBOARD,
  Routes.COMPANION_PROFILE];


  const isDeepScreen = focusedRouteName !== undefined && !rootRoutes.includes(focusedRouteName as any);

  if (isDeepScreen) {
    return null; // Don't render the tab bar at all on nested screens
  }

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name];
          if (!config) return null;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true
            });
            if (!isFocused && !event.defaultPrevented) {
              if (route.name === 'RequestsTab') {
                navigation.navigate('RequestsTab', { screen: Routes.BOOKING_REQUESTS_INBOX });
              } else if (route.name === 'SessionsTab') {
                navigation.navigate('SessionsTab', { screen: Routes.UPCOMING_SESSIONS });
              } else {
                navigation.navigate(route.name);
              }
            }
          };

          const label = t(config.labelKey, { defaultValue: config.defaultLabel });
          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tab}
              onPress={onPress}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: isFocused }}>
              {/* Active indicator dot */}
              {isFocused && <View style={styles.activeIndicator} />}

              {/* Icon */}
              <View style={[styles.iconWrap, isFocused && styles.iconWrapActive]}>
                <Icon
                  name={isFocused ? config.activeIcon : config.icon}
                  size={spacing.iconLg}
                  color={isFocused ? _tc.gold : _tc.textMuted} />
                
              </View>

              {/* Label */}
              <Text
                maxFontSizeMultiplier={Math.min(maxFontSizeMultiplier, 1.2)}
                numberOfLines={1}
                style={[
                styles.label,
                isFocused ? styles.labelActive : styles.labelInactive]
                }>
                {label}
              </Text>
            </TouchableOpacity>);

        })}
      </View>
    </View>);

};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          container: {
            backgroundColor: _tc.secondaryBg,
            borderTopWidth: 1,
            borderTopColor: _tc.borderSurface,
            ...shadows.md
          },
          bar: {
            flexDirection: 'row',
            height: spacing.tabBarHeight,
            alignItems: 'center'
          },
          tab: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: spacing.sm,
            position: 'relative'
          },
          activeIndicator: {
            position: 'absolute',
            top: 0,
            width: 24,
            height: 2,
            borderRadius: 1,
            backgroundColor: _tc.gold
          },
          iconWrap: {
            width: 36,
            height: 28,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            marginBottom: spacing.xxs
          },
          iconWrapActive: {
            backgroundColor: _tc.goldSubtle
          },
          label: {
            ...textStyles.labelXs,
            letterSpacing: 0.3
          },
          labelActive: {
            color: _tc.gold
          },
          labelInactive: {
            color: _tc.textMuted
          }
        });

export default BottomTabBar;