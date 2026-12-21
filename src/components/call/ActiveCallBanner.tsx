import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { companionCallManager, type ActiveCallState } from '../../services/api/services/callManager';
import { navigationRef } from '../../../App';
import { Routes } from '../../navigation/routes';
import { useThemeColors } from '../../theme/colors';

export const ActiveCallBanner: React.FC = () => {
  const [call, setCall] = useState<ActiveCallState>(() => companionCallManager.getState());
  const [routeName, setRouteName] = useState<string>('');
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();

  useEffect(() => {
    const unsub = companionCallManager.subscribe(setCall);
    const timer = setInterval(() => {
      if (navigationRef.isReady()) {
        setRouteName(navigationRef.getCurrentRoute()?.name || '');
      }
    }, 500);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, []);

  const active = call.callId && ['ringing_out', 'connecting', 'connected'].includes(call.status);
  if (!active || routeName === Routes.IN_SESSION_CALL || routeName === Routes.INCOMING_CALL) {
    return null;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[
        styles.bar,
        { top: Math.max(insets.top, 8), backgroundColor: colors.safetyGreen },
      ]}
      onPress={() => {
        if (navigationRef.isReady()) {
          (navigationRef.navigate as any)(Routes.IN_SESSION_CALL, {
            sessionId: call.sessionId,
            customerName: call.peerName,
            callId: call.callId,
            isIncoming: call.direction === 'incoming',
          });
        }
      }}
      accessibilityRole="button"
      accessibilityLabel="Return to active voice call"
    >
      <Icon name="phone-in-talk" size={16} color="#07111F" />
      <Text style={styles.text} numberOfLines={1}>
        {call.status === 'connected' ? `Ongoing call · ${call.peerName}` : `Calling ${call.peerName}...`} — Tap to return
      </Text>
      <TouchableOpacity
        onPress={(e) => {
          e.stopPropagation();
          void companionCallManager.endCall('Call ended');
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="End call"
      >
        <Icon name="call-end" size={18} color="#07111F" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    elevation: 6,
  },
  text: {
    flex: 1,
    color: '#07111F',
    fontSize: 13,
    fontWeight: '700',
  },
});
