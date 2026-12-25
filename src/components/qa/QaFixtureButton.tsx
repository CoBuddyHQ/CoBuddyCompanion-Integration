import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ENV } from '../../config/env';
import { apiClient } from '../../services/api/client';
import { useThemeColors } from '../../theme/colors';

/**
 * Isolated QA-only fixture trigger for Companion App.
 * - Dead-code eliminated in production/release APKs (__DEV__ === false).
 * - Also gated by ENV.APP_ENV !== 'production'.
 * - Server independently enforces NODE_ENV !== 'production', QA_FIXTURES_ENABLED === 'true',
 *   allowlisted synthetic account, and optional x-qa-fixture-key header.
 * - Persists TEST_SIMULATED provenance ONLY — never sets bankVerified=true or moves real money.
 */
export function isQaFixtureUiEnabled(
  isDev: boolean = typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  appEnv: string = ENV.APP_ENV,
): boolean {
  return Boolean(isDev && String(appEnv || '').toLowerCase() !== 'production');
}

export interface QaFixtureResponse {
  success: boolean;
  status: 'TEST_SIMULATED';
  provider: string;
  environment: string;
  isTestSimulated: true;
  fixture?: Record<string, any>;
  message?: string;
}

interface QaFixtureButtonProps {
  endpoint:
    | '/companion/qa/simulate/bank'
    | '/companion/qa/simulate/upi'
    | '/companion/qa/simulate/kyc'
    | '/companion/qa/simulate/payout';
  onApplied?: (res: QaFixtureResponse) => void;
  testID?: string;
}

export function QaFixtureButton({
  endpoint,
  onApplied,
  testID = 'qa-only-fixture-button',
}: QaFixtureButtonProps): React.JSX.Element | null {
  const { colors } = useThemeColors();
  const [busy, setBusy] = useState(false);

  if (!isQaFixtureUiEnabled()) {
    return null;
  }

  const handlePress = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await apiClient.post<QaFixtureResponse>(endpoint);
      const data = res?.data as any;
      if (!data || data.status !== 'TEST_SIMULATED') {
        Alert.alert('QA Fixture Blocked', 'Server did not return a TEST_SIMULATED fixture response.');
        return;
      }
      onApplied?.(data);
      Alert.alert(
        'QA ONLY · TEST_SIMULATED',
        data.message || 'Dummy fixture applied. Never sets real verified status or moves funds.',
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'QA fixture request rejected by server.';
      Alert.alert('QA Fixture Denied', Array.isArray(msg) ? msg[0] : String(msg));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel="QA ONLY - Fill test data and continue"
        onPress={() => void handlePress()}
        disabled={busy}
        activeOpacity={0.75}
        style={[
          styles.btn,
          { borderColor: colors.warningAmber || '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.08)' },
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.warningAmber || '#F59E0B'} />
        ) : (
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            QA ONLY – Fill test data &amp; continue
          </Text>
        )}
      </TouchableOpacity>
      <Text style={[styles.caption, { color: colors.textSecondary }]}>
        Isolated QA build only · TEST_SIMULATED · Never real KYC or money
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
    alignItems: 'center',
    gap: 3,
  },
  btn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 34,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  caption: {
    fontSize: 10,
    textAlign: 'center',
  },
});

export default QaFixtureButton;
