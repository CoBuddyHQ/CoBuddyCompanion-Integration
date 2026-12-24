/**
 * SupportTicketDetailScreen (CPN-169)
 * View and reply to a support ticket.
 */
import React, { useState, useRef, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useSupportStore, Message, SupportTicket } from '../../store/slices/supportStore';
import { useTranslation } from "react-i18next";

export function SupportTicketDetailScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const { ticketId = '', isNew = false } = route.params ?? {};

  const ticket = useSupportStore((s) => s.tickets.find((t) => t.id === ticketId));
  const messages = ticket?.messages ?? [];
  const addTicketReply = useSupportStore((s) => s.addTicketReply);
  const fetchTicketDetail = useSupportStore((s) => s.fetchTicketDetail);

  const [reply, setReply] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  useFocusEffect(
    useCallback(() => {
      if (!ticketId) return;
      fetchTicketDetail(ticketId);
      const timer = setInterval(() => fetchTicketDetail(ticketId), 5000);
      return () => clearInterval(timer);
    }, [ticketId, fetchTicketDetail])
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTicketDetail(ticketId).finally(() => setRefreshing(false));
  }, [ticketId, fetchTicketDetail]);

  const handleSend = async () => {
    const trimmed = reply.trim();
    if (!trimmed || sending) {return;}
    setSending(true);
    setReply('');
    try {
      await addTicketReply(ticketId, trimmed);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e: any) {
      setReply(trimmed);
      Alert.alert(t('alerts.error', { defaultValue: 'Reply Failed' }), e?.message || 'Unable to send reply. Please retry.');
    } finally {
      setSending(false);
    }
  };

  const renderMsg = ({ item }: {item: Message;}) => {
    const isMe = item.from === 'me';
    return (
      <View style={[s.msgRow, isMe && s.msgRowMe]}>
        {!isMe &&
        <View style={s.agentAvatar}>
            <Icon name="headset-mic" size={16} color={_tc.gold} />
          </View>
        }
        <View style={[s.bubble, isMe ? s.bubbleMe : s.bubbleAgent]}>
          <Text style={[s.bubbleText, isMe && s.bubbleTextMe]}>{item.text}</Text>
          <Text style={[s.bubbleTime, isMe && s.bubbleTimeMe]}>{item.time}</Text>
        </View>
      </View>);

  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={ticketId ? `Ticket #${ticketId}` : t('support.ticket_detail', { defaultValue: 'Ticket Detail' })} showBack
      onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      {/* Success banner */}
      {isNew &&
      <View style={s.successBanner}>
          <Icon name="check-circle" size={16} color={_tc.safetyGreen} />
          <Text style={s.successText}> {t('support.ticket_submitted_successfully')} </Text>
        </View>
      }

      {/* Ticket info card */}
      <View style={s.infoCard}>
        <View style={s.statusRow}>
          <View style={s.statusBadge}>
            <Text style={s.statusText}>{ticket?.status ?? 'Open'}</Text>
          </View>
          <View style={s.priorityBadge}>
            <Text style={s.priorityText}>{ticket?.priority ?? 'Normal'}  {t('support.priority')} </Text>
          </View>
        </View>
        <Text style={s.infoSubject}>{ticket?.subject ?? 'Subject unavailable'}</Text>
        <Text style={s.infoMeta}>
          {[ticket?.category ?? 'Category', ticket?.date ?? 'Unknown'].filter(Boolean).join(` ${t("content.support.SupportTicketDetailScreen.text")} `)}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMsg}
          contentContainerStyle={s.msgList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={_tc.gold}
              colors={[_tc.gold]}
            />
          }
        />

        {/* Reply bar */}
        <View style={s.inputBar}>
          <TextInput style={s.replyInput} value={reply} onChangeText={setReply}
          placeholder={t('support.add_a_reply')} placeholderTextColor={_tc.textMuted}
          selectionColor={_tc.gold} multiline />
          <TouchableOpacity accessibilityRole="button" style={[s.sendBtn, !reply.trim() && s.sendBtnDisabled]}
          onPress={handleSend} disabled={!reply.trim()} activeOpacity={0.8}>
            <Icon name="send" size={20} color={reply.trim() ? _tc.onGold : _tc.textMuted} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>);

}
export default SupportTicketDetailScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          successBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: 'rgba(109,214,165,0.10)', borderBottomWidth: 1,
            borderBottomColor: 'rgba(109,214,165,0.20)', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
          successText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.safetyGreen },
          infoCard: { backgroundColor: _tc.cardSurface, marginHorizontal: spacing.lg,
            marginVertical: spacing.sm, borderRadius: radius.xl, padding: spacing.md,
            borderWidth: 1, borderColor: _tc.hairline },
          statusRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
          statusBadge: { backgroundColor: 'rgba(109,214,165,0.12)', borderRadius: radius.full,
            borderWidth: 1, borderColor: 'rgba(109,214,165,0.25)', paddingHorizontal: 10, paddingVertical: 3 },
          statusText: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.safetyGreen },
          priorityBadge: { backgroundColor: _tc.elevatedSurface, borderRadius: radius.full,
            paddingHorizontal: 10, paddingVertical: 3 },
          priorityText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },
          infoSubject: { fontFamily: fontFamily.interBold, fontSize: 14, color: _tc.textPrimary, marginBottom: 4 },
          infoMeta: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          msgList: { padding: spacing.lg, gap: spacing.md },
          msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
          msgRowMe: { flexDirection: 'row-reverse' },
          agentAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(214,168,79,0.12)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.25)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          bubble: { maxWidth: '75%', borderRadius: radius.xl, padding: spacing.md },
          bubbleAgent: { backgroundColor: _tc.cardSurface, borderWidth: 1, borderColor: _tc.hairline,
            borderBottomLeftRadius: 4 },
          bubbleMe: { backgroundColor: _tc.gold, borderBottomRightRadius: 4 },
          bubbleText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary, lineHeight: 20 },
          bubbleTextMe: { color: _tc.onGold },
          bubbleTime: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textMuted, marginTop: 4 },
          bubbleTimeMe: { color: 'rgba(10,18,32,0.60)', textAlign: 'right' },
          inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm,
            paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, paddingBottom: spacing.lg,
            borderTopWidth: 1, borderTopColor: _tc.hairline },
          replyInput: { flex: 1, backgroundColor: _tc.cardSurface, borderRadius: radius.xl,
            borderWidth: 1.5, borderColor: _tc.hairline,
            paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary,
            maxHeight: 100 },
          sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: _tc.gold,
            alignItems: 'center', justifyContent: 'center' },
          sendBtnDisabled: { backgroundColor: _tc.elevatedSurface }
        });