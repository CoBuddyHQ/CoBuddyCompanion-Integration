import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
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
    const updateRoute = () => {
      if (navigationRef.isReady()) {
        setRouteName(navigationRef.getCurrentRoute()?.name || '');
      }
    };
    updateRoute();
    const navUnsub = navigationRef.addListener?.('state', updateRoute);
    return () => {
      unsub();
      if (typeof navUnsub === 'function') navUnsub();
    };
  }, []);

  const active =
    call.callId && ['ringing_in', 'ringing_out', 'connecting', 'connected'].includes(call.status);
  if (!active || routeName === Routes.IN_SESSION_CALL || routeName === Routes.INCOMING_CALL) {
    return null;
  }

  const label =
    call.status === 'ringing_in'
      ? `Incoming ${call.callType === 'video' ? 'video' : 'voice'} call · ${call.peerName}`
      : call.status === 'connected'
        ? `Ongoing ${call.callType === 'video' ? 'video' : 'voice'} call · ${call.peerName}`
        : call.direction === 'incoming'
          ? `Connecting to ${call.peerName}...`
          : `Calling ${call.peerName}...`;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[
        styles.bar,
        { top: Math.max(insets.top, 8), backgroundColor: colors.safetyGreen },
      ]}
      onPress={() => {
        if (navigationRef.isReady()) {
          const target =
            call.status === 'ringing_in' ? Routes.INCOMING_CALL : Routes.IN_SESSION_CALL;
          (navigationRef.navigate as any)(target, {
            sessionId: call.sessionId,
            customerName: call.peerName,
            callId: call.callId,
            callType: call.callType,
            isIncoming: call.direction === 'incoming',
          });
        }
      }}
      accessibilityRole="button"
      accessibilityLabel="Return to active call"
    >
      <Icon name={call.callType === 'video' ? 'videocam' : 'phone-in-talk'} size={18} color="#07111F" />
      <Text style={styles.text} numberOfLines={1}>
        {label} — Tap to return
      </Text>
      <TouchableOpacity
        onPress={(e) => {
          e.stopPropagation();
          void companionCallManager.endCall('Call ended');
        }}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel="End call"
      >
        <Icon name="call-end" size={20} color="#07111F" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 10000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    elevation: 16,
  },
  text: {
    flex: 1,
    color: '#07111F',
    fontSize: 13,
    fontWeight: '700',
  },
});
