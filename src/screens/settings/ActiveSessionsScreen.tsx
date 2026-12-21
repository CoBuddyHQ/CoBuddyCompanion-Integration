import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { apiGet, apiDelete } from '../../services/api/client';
import { Endpoints } from '../../services/api/endpoints';
import { useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';

interface SessionRow {
  id: string;
  sid?: string | null;
  deviceInfo: string;
  createdAt: string;
  lastActiveAt?: string;
  isCurrent: boolean;
}

export function ActiveSessionsScreen(): React.JSX.Element {
  const { colors: tc, isDark } = useThemeColors();
  const s = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiGet<SessionRow[] | { data?: SessionRow[] }>(Endpoints.ACCOUNT.SESSIONS);
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setSessions(list);
    } catch {
      Alert.alert('Error', 'Unable to load active device sessions. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const revokeOne = async (row: SessionRow) => {
    Alert.alert(
      'Log Out Device?',
      `This will immediately sign out "${row.deviceInfo}".`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            setBusyId(row.id);
            try {
              await apiDelete(`${Endpoints.ACCOUNT.SESSIONS}/${encodeURIComponent(row.id)}`);
              setSessions((prev) => prev.filter((item) => item.id !== row.id));
            } catch {
              Alert.alert('Error', 'Could not log out that device. Please retry.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const revokeOthers = () => {
    Alert.alert(
      'Log Out All Other Devices?',
      'Every other signed-in phone or device will be logged out immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out Others',
          style: 'destructive',
          onPress: async () => {
            setBusyId('others');
            try {
              await apiDelete(`${Endpoints.ACCOUNT.SESSIONS}/others`);
              await load();
            } catch {
              Alert.alert('Error', 'Could not revoke other sessions. Please retry.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const otherCount = sessions.filter((x) => !x.isCurrent).length;

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={tc.rootBg} />
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
        >
          <Icon name="arrow-back" size={24} color={tc.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Active Sessions</Text>
        <View style={s.backBtn} />
      </View>

      {loading ? (
        <View style={s.centered}>
          <ActivityIndicator color={tc.gold} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={tc.gold}
            />
          }
        >
          {otherCount > 0 ? (
            <TouchableOpacity
              style={s.logoutOthersBtn}
              disabled={busyId === 'others'}
              onPress={revokeOthers}
            >
              <Icon name="devices" size={18} color="#FFFFFF" />
              <Text style={s.logoutOthersText}>
                {busyId === 'others'
                  ? 'Logging out other devices...'
                  : `Log Out All Other Devices (${otherCount})`}
              </Text>
            </TouchableOpacity>
          ) : null}

          {sessions.length === 0 ? (
            <Text style={s.empty}>No active sessions found.</Text>
          ) : (
            sessions.map((row) => (
              <View key={row.id} style={s.card}>
                <View style={s.iconWrap}>
                  <Icon name="smartphone" size={22} color={row.isCurrent ? tc.safetyGreen : tc.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.titleRow}>
                    <Text style={s.deviceTitle} numberOfLines={1}>{row.deviceInfo}</Text>
                    {row.isCurrent ? <Text style={s.currentBadge}>THIS DEVICE</Text> : null}
                  </View>
                  <Text style={s.meta}>
                    Last active: {new Date(row.lastActiveAt || row.createdAt).toLocaleString()}
                  </Text>
                </View>
                {!row.isCurrent ? (
                  <TouchableOpacity
                    style={s.revokeBtn}
                    disabled={busyId === row.id}
                    onPress={() => void revokeOne(row)}
                  >
                    <Text style={s.revokeText}>{busyId === row.id ? '...' : 'Log Out'}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default ActiveSessionsScreen;

const createStyles = (tc: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: tc.rootBg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      height: 56,
      borderBottomWidth: 1,
      borderBottomColor: tc.borderSurface,
    },
    backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontFamily: fontFamily.interBold, fontSize: 18, color: tc.textPrimary },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: spacing.lg, paddingBottom: 48 },
    logoutOthersBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#C0392B',
      borderRadius: radius.xl,
      paddingVertical: 14,
      marginBottom: spacing.lg,
    },
    logoutOthersText: { fontFamily: fontFamily.interBold, fontSize: 14, color: '#FFFFFF' },
    empty: { fontFamily: fontFamily.interRegular, fontSize: 14, color: tc.textSecondary, textAlign: 'center', marginTop: 40 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: tc.cardSurface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: tc.borderSurface,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: tc.goldSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    deviceTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: tc.textPrimary },
    currentBadge: {
      fontFamily: fontFamily.interBold,
      fontSize: 9,
      color: tc.safetyGreen,
      backgroundColor: 'rgba(16,185,129,0.12)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    meta: { fontFamily: fontFamily.interRegular, fontSize: 12, color: tc.textSecondary, marginTop: 2 },
    revokeBtn: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.full,
      backgroundColor: 'rgba(192,57,43,0.12)',
    },
    revokeText: { fontFamily: fontFamily.interBold, fontSize: 12, color: '#C0392B' },
  });
