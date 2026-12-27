/**
 * SOSConfirmationScreen (CPN-124)
 * Full-screen SOS sent confirmation — no header, no back gesture.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useSafetyStore } from '../../store/slices/safetyStore';
import { useTranslation } from "react-i18next";

const STATUS_ITEMS_BASE = [
{ icon: 'check-circle', text: 'SOS logged with CoBuddy Safety Team' },
{ icon: 'my-location', text: 'Last available GPS attached if permission was granted' }];


export function SOSConfirmationScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const resolveSOS = useSafetyStore((s) => s.resolveSOS);
  const resetSOS = useSafetyStore((s) => s.resetSOS);
  const activeSosId = useSafetyStore((s) => s.activeSosId);

  // Read the primary contact (or first contact) from the store
  const primary = useSafetyStore((s) =>
  s.trustedContacts.find((c) => c.isEmergencyContact) ?? s.trustedContacts[0] ?? null
  );
  const contactText = primary ?
  `${primary.name} (${primary.maskedPhone}) — Dial manually if needed (auto-call not configured)` :
  'Auto-dispatch not configured — tap 112 dialer directly if unsafe';


  const STATUS_ITEMS = [
  ...STATUS_ITEMS_BASE,
  { icon: 'phone', text: `Emergency Contact: ${contactText}` }];


  const handleCall112 = () => {
    void Linking.openURL('tel:112').catch(() => {
      Alert.alert(
        t('alerts.error', 'Error'),
        'Could not open the phone dialer. Please dial 112 manually for immediate emergency help.',
      );
    });
  };

  const handleCancelSOS = () => {
    if (!activeSosId) {
      Alert.alert(
        'Tracking ID Missing',
        'No active server SOS tracking ID is linked to this screen. Please dial 112 if you still need emergency help, or return to Home to check your safety status.',
        [
          { text: t('alerts.stay_on_alert'), style: 'cancel' },
          {
            text: 'Return Home',
            style: 'default',
            onPress: () => {
              resetSOS();
              (navigation as any).reset({ index: 0, routes: [{ name: 'MainApp' }] });
            },
          },
        ],
      );
      return;
    }
    Alert.alert(t("alerts.are_you_sure_you_are_safe"), t("alerts.cancelling_will_stop_all_sos_alerts_only"),


    [
    { text: t("alerts.stay_on_alert"), style: 'cancel' },
    { text: t("alerts.yes_i_m_safe"), style: 'default',
      onPress: async () => {
        try {
          await resolveSOS();
          (navigation as any).reset({ index: 0, routes: [{ name: 'MainApp' }] });
        } catch {
          Alert.alert(
            t('alerts.error', 'Error'),
            'Could not cancel the SOS alert on the server. Please check your connection and retry.',
          );
        }
      } }]

    );
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#1A0505" />

      <View style={s.body}>
        {/* Shield icon */}
        <View style={s.iconCircle}>
          <Icon name="shield" size={52} color="#fff" />
          <View style={s.checkBadge}>
            <Icon name="check" size={16} color={_tc.safetyGreen} />
          </View>
        </View>

        <Text style={s.title}> {activeSosId ? t('safety.sos_sent') : 'SOS Needs Attention'} </Text>
        <Text style={s.subtitle}>
          {activeSosId
            ? t('safety.help_is_on_the_way')
            : 'No server tracking ID was linked. Call 112 directly if you are unsafe.'}
        </Text>

        {/* Status cards */}
        <View style={s.statusCard}>
          {STATUS_ITEMS.map((item, i) =>
          <View key={item.text} style={[s.statusRow, i === STATUS_ITEMS.length - 1 && s.statusRowLast]}>
              <Icon name={item.icon as any} size={18} color={_tc.safetyGreen} />
              <Text style={s.statusText}>{item.text}</Text>
            </View>
          )}
        </View>

        {/* Response honesty note */}
        <View style={s.etaCard}>
          <Icon name="support-agent" size={16} color={_tc.gold} />
          <Text style={s.etaText}>Support response time varies. Call <Text style={s.etaBold}>112</Text> for immediate emergency help.</Text>
        </View>
      </View>

      {/* Actions */}
      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button" style={s.dialBtn} onPress={handleCall112} activeOpacity={0.85}>
          <Icon name="call" size={18} color="#fff" />
          <Text style={s.dialBtnText}>Call Emergency 112</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={s.cancelBtn} onPress={handleCancelSOS} activeOpacity={0.8}>
          <Text style={s.cancelBtnText}>
            {activeSosId ? t('safety.cancel_sos_i_m_safe') : 'Exit to Home'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}
export default SOSConfirmationScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: '#1A0505' },
          body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },

          iconCircle: {
            width: 110, height: 110, borderRadius: 55,
            backgroundColor: 'rgba(192,57,43,0.35)',
            borderWidth: 2, borderColor: 'rgba(192,57,43,0.60)',
            alignItems: 'center', justifyContent: 'center',
            marginBottom: spacing.xl, position: 'relative'
          },
          checkBadge: {
            position: 'absolute', bottom: 2, right: 2,
            width: 28, height: 28, borderRadius: 14,
            backgroundColor: '#1A0505', borderWidth: 1.5, borderColor: _tc.safetyGreen,
            alignItems: 'center', justifyContent: 'center'
          },

          title: { fontFamily: fontFamily.playfairBold, fontSize: 32, color: '#fff',
            textAlign: 'center', marginBottom: spacing.xs },
          subtitle: { fontFamily: fontFamily.interRegular, fontSize: 16, color: 'rgba(255,255,255,0.55)',
            textAlign: 'center', marginBottom: spacing.xl },

          statusCard: { width: '100%', backgroundColor: 'rgba(192,57,43,0.12)',
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: 'rgba(192,57,43,0.30)', marginBottom: spacing.md },
          statusRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
            paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: _tc.hairline },
          statusRowLast: { borderBottomWidth: 0 },
          statusText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: '#fff', flex: 1, lineHeight: 19 },

          etaCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.10)', borderRadius: radius.md,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)',
            paddingHorizontal: spacing.md, paddingVertical: 10, width: '100%' },
          etaText: { fontFamily: fontFamily.interRegular, fontSize: 13, color: 'rgba(255,255,255,0.70)', flex: 1 },
          etaBold: { fontFamily: fontFamily.interBold, color: _tc.gold },

          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
          dialBtn: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
            borderRadius: radius.md, backgroundColor: '#C0392B' },
          dialBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: '#fff' },
          cancelBtn: { height: 50, alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.30)' },
          cancelBtnText: { fontFamily: fontFamily.interBold, fontSize: 14, color: '#fff' }
        });