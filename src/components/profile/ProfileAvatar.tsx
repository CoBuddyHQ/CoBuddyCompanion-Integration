/**
 * CoBuddy Companion App — ProfileAvatar Component
 * Circular avatar with gold verification ring.
 * Customer PII (name) must always be masked when shown.
 */

import React from 'react';
import {View, Image, Text, StyleSheet, ViewStyle} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import {textStyles} from '../../theme/typography';
import {spacing} from '../../theme/spacing';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl' | 'hero';

interface ProfileAvatarProps {
  /** Image URI — null shows initials fallback */
  uri?: string | null;
  /** Initials to show when no image (e.g. "AK") */
  initials?: string;
  size?: AvatarSize;
  /** Show gold verified ring */
  verified?: boolean;
  /** Show online/active indicator dot */
  online?: boolean;
  style?: ViewStyle;
}

const SIZES: Record<AvatarSize, number> = {
  sm: spacing.avatarSm,
  md: spacing.avatarMd,
  lg: spacing.avatarLg,
  xl: spacing.avatarXl,
  hero: spacing.avatarHero,
};

const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  uri,
  initials = '?',
  size = 'md',
  verified = false,
  online = false,
  style,
}) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const dim = SIZES[size];
  const ringWidth = verified ? (size === 'sm' ? 1.5 : 2) : 0;
  const dotSize = Math.max(10, dim * 0.22);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [uri]);

  return (
    <View style={[styles.wrapper, style]}>
      {/* Avatar circle */}
      <View
        style={[
          styles.ring,
          {
            width: dim + ringWidth * 2 + 2,
            height: dim + ringWidth * 2 + 2,
            borderRadius: (dim + ringWidth * 2 + 2) / 2,
            borderWidth: ringWidth,
            borderColor: verified ? _tc.gold : _tc.borderSurface,
          },
        ]}>
        {uri && !imgFailed ? (
          <Image
            source={{uri}}
            onError={() => setImgFailed(true)}
            style={[styles.image, {width: dim, height: dim, borderRadius: dim / 2}]}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.initials,
              {
                width: dim,
                height: dim,
                borderRadius: dim / 2,
                backgroundColor: _tc.elevatedSurface,
              },
            ]}>
            <Text
              style={[
                size === 'sm' ? textStyles.labelXs : size === 'md' ? textStyles.labelSm : textStyles.labelMd,
                styles.initialsText,
              ]}>
              {initials.slice(0, 2).toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      {/* Verified badge */}
      {verified && size !== 'sm' && (
        <View style={[styles.badge, {bottom: 0, right: 0}]}>
          <Icon name="verified" size={size === 'md' ? 14 : 16} color={_tc.gold} />
        </View>
      )}

      {/* Online indicator */}
      {online && (
        <View
          style={[
            styles.onlineDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              bottom: 1,
              right: verified ? 14 : 1,
            },
          ]}
        />
      )}
    </View>
  );
};

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          wrapper: {
            position: 'relative',
            alignSelf: 'flex-start',
          },
          ring: {
            alignItems: 'center',
            justifyContent: 'center',
          },
          image: {
            backgroundColor: _tc.cardSurface,
          },
          initials: {
            alignItems: 'center',
            justifyContent: 'center',
          },
          initialsText: {
            color: _tc.gold,
          },
          badge: {
            position: 'absolute',
            backgroundColor: _tc.cardSurface,
            borderRadius: 10,
            padding: 1,
          },
          onlineDot: {
            position: 'absolute',
            backgroundColor: _tc.safetyGreen,
            borderWidth: 2,
            borderColor: _tc.cardSurface,
          },
        });

export default ProfileAvatar;
