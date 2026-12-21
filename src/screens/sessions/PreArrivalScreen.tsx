/**
* PreArrivalScreen (CPN-104)
* Shows customer waiting status and pre-arrival checklist before check-in.
*/
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { isTerminalSessionStatus, resolveSessionFromStore, useSessionStore } from '../../store/slices/sessionStore';
import { SessionsService } from '../../services/api/services/sessions.service';
import { formatPublicBookingId } from '../../utils/bookingRef';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useTranslation } from 'react-i18next';


const CHECKLIST = [{ label: "content.sessions.PreArrivalScreen.checklist.0.label", done: "content.sessions.PreArrivalScreen.checklist.0.done" }, { label: "content.sessions.PreArrivalScreen.checklist.1.label", done: "content.sessions.PreArrivalScreen.checklist.1.done" }, { label: "content.sessions.PreArrivalScreen.checklist.2.label", done: "content.sessions.PreArrivalScreen.checklist.2.done" }] as any[];





export function PreArrivalScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string | undefined = route.params?.sessionId;

  const session = useSessionStore((s) =>
    sessionId ? resolveSessionFromStore(s, sessionId) : null
  );
  const upsertSession = useSessionStore((s) => s.upsertSession);

  useFocusEffect(
    React.useCallback(() => {
      if (!sessionId) return;
      let active = true;
      SessionsService.getDetail(sessionId)
        .then((fetched) => {
          if (active && fetched) upsertSession(fetched);
        })
        .catch(() => {});
      return () => { active = false; };
    }, [sessionId, upsertSession])
  );

  const checkInSession = useSessionStore((s) => s.checkInSession);
  const [loading, setLoading] = React.useState(false);
  const didReplaceRef = React.useRef(false);
  const checkInLockRef = React.useRef(false);
  const isTerminal = isTerminalSessionStatus(session?.status);

  // Auto-navigate if session already checked in, active, or terminal (once only — avoids double-replace flicker)
  React.useEffect(() => {
    if (!session || didReplaceRef.current) return;
    if (session.status === 'active' || session.status === 'extending') {
      didReplaceRef.current = true;
      navigation.replace(Routes.ACTIVE_SESSION, { sessionId: session.sessionId });
    } else if (session.status === 'checked_in') {
      didReplaceRef.current = true;
      navigation.replace(Routes.ARRIVAL_CHECK_IN, { sessionId: session.sessionId });
    } else if (session.status === 'completed') {
      didReplaceRef.current = true;
      navigation.replace(Routes.SESSION_COMPLETE, { sessionId: session.sessionId });
    } else if (isTerminalSessionStatus(session.status)) {
      didReplaceRef.current = true;
      navigation.replace(Routes.SESSION_DETAIL, { sessionId: session.sessionId });
    }
  }, [session, navigation]);


  // ── Not found fallback ────────────────────────────────────────────────────
  if (!session) {
    return (
      <SafeAreaView style={s.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
        <AppHeader title={t('sessions.almost_there')} showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
        <View style={s.emptyState}>
          <Icon name="search-off" size={40} color={_tc.textMuted} />
          <Text style={s.emptyText}> {t('sessions.session_not_found')} </Text>
        </View>
      </SafeAreaView>);

  }

  const customerInitials = session.customer.displayInitials;
  const bookingRef = formatPublicBookingId(session.bookingRef);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('sessions.almost_there')} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        {/* Customer waiting card */}
        <View style={s.waitingCard}>
          <View style={s.waitingGlow} />
          <Icon name="person-pin-circle" size={28} color={_tc.softWarning} />
          <Text style={s.waitingTitle}>{session.checkInTime ? t('sessions.your_customer_is_waiting', 'Your customer is waiting!') : t('sessions.heading_to_venue', 'Head to the Venue')}</Text>
          <Text style={s.waitingSub}>{session.checkInTime ? t('sessions.customer_waiting_at_venue', 'Customer has arrived at the meetup spot. Confirm arrival when you reach.') : t('sessions.complete_checklist_before_arrival', 'Complete the checklist and confirm arrival when you reach the venue.')}</Text>

          {/* Customer info — live from store */}
          <View style={s.customerRow}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{customerInitials.charAt(0)}</Text>
            </View>
            <View>
              <Text style={s.customerName}>{customerInitials}</Text>
              {bookingRef ? <Text style={s.customerTag}>Booking ID: {bookingRef}</Text> : null}
            </View>
          </View>
        </View>

        {/* Checklist */}
        <View style={s.card}>
          <Text style={s.cardTitle}> {t('sessions.pre_arrival_checklist')} </Text>
          {CHECKLIST.map((item) =>
          <View key={t(item.label)} style={s.checkRow}>
              <View style={s.checkIcon}>
                <Icon name="check-circle" size={20} color={_tc.safetyGreen} />
              </View>
              <Text style={s.checkLabel}>{t(item.label)}</Text>
            </View>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky button (hidden once session is completed/cancelled) */}
      {!isTerminal && (
        <View style={s.bar}>
          <TouchableOpacity accessibilityRole="button" style={[s.btn, loading && { opacity: 0.7 }]}
          disabled={loading}
          onPress={async () => {
            if (checkInLockRef.current || didReplaceRef.current) return;
            checkInLockRef.current = true;
            setLoading(true);
            try {
              await checkInSession(session.sessionId);
              if (!didReplaceRef.current) {
                didReplaceRef.current = true;
                navigation.replace(Routes.ARRIVAL_CHECK_IN, { sessionId: session.sessionId });
              }
            } catch (e: any) {
              const msg = String(e?.message || '');
              if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('checked') || msg.toLowerCase().includes('active')) {
                if (!didReplaceRef.current) {
                  didReplaceRef.current = true;
                  navigation.replace(Routes.ARRIVAL_CHECK_IN, { sessionId: session.sessionId });
                }
              } else {
                Alert.alert(t('alerts.error', 'Error'), msg || 'Check-in failed');
              }
            } finally {
              checkInLockRef.current = false;
              setLoading(false);
            }
          }} activeOpacity={0.85}>
            <Icon name="where-to-vote" size={18} color={_tc.rootBg} style={{ marginRight: 8 }} />
            <Text style={s.btnText}>{loading ? t("alerts.processing") : t('sessions.i_m_at_the_venue')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>);

}
export default PreArrivalScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
          emptyText: { fontFamily: fontFamily.interSemiBold, fontSize: 15, color: _tc.textMuted },

          waitingCard: {
            backgroundColor: 'rgba(255,171,64,0.08)',
            borderRadius: radius.xxl, padding: spacing.xl,
            borderWidth: 1, borderColor: 'rgba(255,171,64,0.25)',
            alignItems: 'center', marginBottom: spacing.md,
            overflow: 'hidden', position: 'relative'
          },
          waitingGlow: {
            position: 'absolute', top: -50, left: '50%', marginLeft: -70,
            width: 140, height: 140, borderRadius: 70,
            backgroundColor: 'rgba(255,171,64,0.08)'
          },
          waitingTitle: { fontFamily: fontFamily.playfairBold, fontSize: 20, color: _tc.softWarning,
            marginTop: spacing.sm, textAlign: 'center' },
          waitingSub: { fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textMuted,
            marginTop: 4, marginBottom: spacing.lg },
          customerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            backgroundColor: _tc.subtleTint, borderRadius: radius.lg,
            padding: spacing.md, width: '100%' },
          avatar: { width: 44, height: 44, borderRadius: 22,
            backgroundColor: _tc.elevatedSurface,
            borderWidth: 2, borderColor: 'rgba(255,171,64,0.35)',
            alignItems: 'center', justifyContent: 'center' },
          avatarText: { fontFamily: fontFamily.interBold, fontSize: 18, color: _tc.softWarning },
          customerName: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
          customerTag: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted, marginTop: 2 },

          card: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.xl, padding: spacing.lg,
            borderWidth: 1, borderColor: _tc.hairline,
            marginBottom: spacing.md
          },
          cardTitle: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md },
          checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            paddingVertical: 10, borderBottomWidth: 1,
            borderBottomColor: _tc.hairline },
          checkIcon: { flexShrink: 0 },
          checkLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.textPrimary },

          bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            backgroundColor: _tc.rootBg, borderTopWidth: 1, borderTopColor: _tc.hairline },
          btn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold },
          btnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.rootBg }
        });
