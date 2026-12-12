import i18next from "i18next";
/**
 * InSessionChatScreen (CPN-108) — Premium redesign
 * Real-time chat UI with custom header, avatar, online status, and call shortcut.
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Image, Modal,
  StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchImageLibrary } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { ENV } from '../../config/env';
import { useTranslation } from "react-i18next";

import { socketService } from '../../services/api/services/socket.service';
import { UploadsService } from '../../services/api/services/uploads.service';
import { useSessionStore, ChatMessage } from '../../store/slices/sessionStore';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message extends ChatMessage {}

function resolveChatMedia(msg: Message): { imageUrl: string | null; displayText: string } {
  let rawUrl = msg.attachmentUrl ? String(msg.attachmentUrl).trim() : '';
  let text = msg.text ? String(msg.text).trim() : '';

  if (!rawUrl && text) {
    const legacyMatch = text.match(/^\[Photo Attachment\]\s*(https?:\/\/\S+|\/\S+)$/i);
    if (legacyMatch) {
      rawUrl = legacyMatch[1];
      text = '';
    }
  }

  if (text === '[Attachment]' && rawUrl) {
    text = '';
  }

  if (!rawUrl) {
    return { imageUrl: null, displayText: text };
  }

  if (/^https?:\/\//i.test(rawUrl)) {
    return { imageUrl: rawUrl, displayText: text };
  }

  const origin = ENV.API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return { imageUrl: `${origin}${normalized}`, displayText: text };
}

const Bubble: React.FC<{ msg: Message; onPressImage?: (url: string) => void }> = ({ msg, onPressImage }) => {
  const isMe = msg.sender === 'companion' || msg.senderType === 'companion';
  const displayTime = msg.time || (msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now');
  const { imageUrl, displayText } = resolveChatMedia(msg);
  const showImage = Boolean(imageUrl) && msg.attachmentType !== 'video';

  return (
    <View style={[s.bubbleWrap, isMe && s.bubbleWrapRight]}>
      {!isMe && <View style={s.customerDot} />}
      <View style={[s.bubble, isMe ? s.bubbleMe : s.bubbleThem]}>
        {showImage && imageUrl ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onPressImage?.(imageUrl)}
            accessibilityRole="button"
            accessibilityLabel="View image preview">
            <Image source={{ uri: imageUrl }} style={s.attachmentImage} resizeMode="cover" />
          </TouchableOpacity>
        ) : null}
        {displayText ? <Text style={[s.bubbleText, isMe && s.bubbleTextMe]}>{displayText}</Text> : null}
        <View style={s.bubbleMeta}>
          <Text style={[s.bubbleTime, isMe && s.bubbleTimeMe]}>{displayTime}</Text>
          {isMe &&
          <Icon
            name={msg.status === 'read' ? 'done-all' : msg.status === 'sending' ? 'schedule' : 'done'}
            size={12}
            color={msg.status === 'read' ? colors.safetyGreen : 'rgba(0,0,0,0.40)'}
            style={{ marginLeft: 3 }} />

          }
        </View>
      </View>
    </View>);

};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function InSessionChatScreen(): React.JSX.Element {
  const { t } = useTranslation();

  const navigation = useNavigation<any>();

  const route = useRoute<any>();
  const sessionId: string = route.params?.sessionId ?? '';
  const customerName: string = route.params?.customerName ?? 'Customer';
  const initials = customerName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();

  const messages = useSessionStore(s => s.chatMessages) as Message[];
  const session = useSessionStore((st) =>
    [...st.upcomingSessions, ...(st.activeSession ? [st.activeSession] : []), ...st.sessionHistory].find(
      (ses) => ses.sessionId === sessionId || (ses as any).requestId === sessionId,
    ) ?? null
  );
  const isTerminalSession = !!session && ['completed', 'cancelled', 'no_show', 'disputed'].includes(session.status);
  const [input, setInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  // Connect socket and fetch real message history on mount
  useEffect(() => {
    let interval: any = null;
    if (sessionId) {
      useSessionStore.getState().setChatMessages([]);
      useSessionStore.getState().fetchChatMessages(sessionId);
      socketService.connectSession(sessionId, {
        onMessage: (msg) => {
          useSessionStore.getState().addChatMessage(msg);
        },
      });

      // Periodic background polling fallback to ensure synchronization
      interval = setInterval(() => {
        useSessionStore.getState().fetchChatMessages(sessionId);
      }, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
      socketService.disconnectSession();
    };
  }, [sessionId]);

  // Scroll to bottom on mount or when messages change
  useEffect(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
  }, [messages.length]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isTerminalSession) {return;}

    setInput('');
    useSessionStore.getState().sendChatMessage(sessionId, { text }).catch((e: any) => {
      Alert.alert(t('alerts.error', { defaultValue: 'Send Failed' }), e?.message || 'Could not deliver message.');
    });
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleAttachPhoto = async () => {
    if (uploading || !sessionId || isTerminalSession) return;
    try {
      const res = await launchImageLibrary({ mediaType: 'photo', quality: 0.8 });
      if (res.didCancel || !res.assets?.[0]?.uri) return;
      const asset = res.assets[0];
      setUploading(true);
      const uploaded = await UploadsService.uploadChatPhoto({
        uri: asset.uri,
        type: asset.type || 'image/jpeg',
        name: asset.fileName || `chat_${Date.now()}.jpg`,
      });
      const fileUrl = uploaded?.url || uploaded?.filename;
      if (!fileUrl) {
        Alert.alert('Upload Failed', 'Unable to upload attachment.');
        return;
      }
      await useSessionStore.getState().sendChatMessage(sessionId, {
        text: '[Attachment]',
        attachmentUrl: fileUrl,
        attachmentType: 'image',
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (e: any) {
      Alert.alert('Attachment Error', e?.message || 'Could not send photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0D1B2E" />

      {/* ── Custom Header ── */}
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button"
          onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
          style={s.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Avatar */}
        <View style={s.headerAvatar}>
          <Text style={s.headerAvatarText}>{initials}</Text>
        </View>

        {/* Name + status */}
        <View style={s.headerInfo}>
          <Text style={s.headerName} numberOfLines={1}>{customerName}</Text>
          <Text style={s.headerStatus}> {i18next.t('sessions.active_booking_chat', 'Active Booking Chat')} </Text>
        </View>

        {/* Call shortcut */}
        <TouchableOpacity accessibilityRole="button"
          style={s.callBtn}
          onPress={() => navigation.navigate(Routes.IN_SESSION_CALL, { sessionId, customerName })}
          accessibilityLabel={i18next.t("accessibility.call_customer")}>
          <Icon name="call" size={18} color={colors.gold} />
        </TouchableOpacity>
      </View>

      {/* ── Safety banner ── */}
      <View style={s.safetyPill}>
        <Icon name="lock" size={11} color={colors.gold} />
        <Text style={s.safetyPillText}> {i18next.t('sessions.this_chat_is_monitored_for_your_safety')} </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}>

        {/* ── Messages ── */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m, idx) => m.id || m.clientMessageId || String(idx)}
          renderItem={({ item }) => <Bubble msg={item} onPressImage={setPreviewImageUrl} />}
          contentContainerStyle={s.listContent}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })} />
        

        {/* ── Input bar ── */}
        {isTerminalSession ? (
          <View style={s.readOnlyBar}>
            <Icon name="lock" size={14} color={colors.textMuted} />
            <Text style={s.readOnlyText}>Session ended · Messaging is closed</Text>
          </View>
        ) : (
        <View style={s.inputBar}>
          <TouchableOpacity
            accessibilityRole="button"
            style={s.attachBtn}
            onPress={handleAttachPhoto}
            disabled={uploading}
            accessibilityLabel={i18next.t("accessibility.attach")}>
            {uploading ? (
              <ActivityIndicator size="small" color={colors.gold} />
            ) : (
              <Icon name="add-circle-outline" size={22} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder={i18next.t('sessions.type_a_message')}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
            selectionColor={colors.gold} />
          

          <TouchableOpacity accessibilityRole="button"
            style={[s.sendBtn, !input.trim() && s.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!input.trim()}
            accessibilityLabel={i18next.t("accessibility.send_message")}>
            <Icon name="send" size={17} color={input.trim() ? colors.rootBg : colors.textMuted} />
          </TouchableOpacity>
        </View>
        )}
      </KeyboardAvoidingView>

      <Modal
        visible={Boolean(previewImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageUrl(null)}>
        <View style={s.previewBackdrop}>
          <TouchableOpacity
            accessibilityRole="button"
            style={s.previewClose}
            onPress={() => setPreviewImageUrl(null)}>
            <Icon name="close" size={26} color="#fff" />
          </TouchableOpacity>
          {previewImageUrl ? (
            <Image source={{ uri: previewImageUrl }} style={s.previewFullImage} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>);

}

export default InSessionChatScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.rootBg },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#0D1B2E',
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: 'rgba(214,168,79,0.15)'
  },
  backBtn: { padding: 4, flexShrink: 0 },
  headerAvatar: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(214,168,79,0.18)',
    borderWidth: 2, borderColor: colors.gold,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, position: 'relative'
  },
  headerAvatarText: { fontFamily: fontFamily.interBold, fontSize: 13, color: colors.gold },
  onlineDot: {
    position: 'absolute', bottom: 0, right: 0,
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: colors.safetyGreen,
    borderWidth: 2, borderColor: '#0D1B2E'
  },
  headerInfo: { flex: 1 },
  headerName: { fontFamily: fontFamily.interBold, fontSize: 15, color: colors.textPrimary },
  headerStatus: { fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.safetyGreen, marginTop: 1 },
  callBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(214,168,79,0.12)',
    borderWidth: 1, borderColor: 'rgba(214,168,79,0.30)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },

  // Safety pill
  safetyPill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    backgroundColor: 'rgba(214,168,79,0.07)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(214,168,79,0.10)',
    paddingVertical: 6
  },
  safetyPillText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.textMuted },

  // Message list
  listContent: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm, flexGrow: 1 },

  // Bubbles
  bubbleWrap: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: spacing.sm },
  bubbleWrapRight: { justifyContent: 'flex-end' },
  customerDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: colors.textMuted, marginRight: 6, marginBottom: 6, flexShrink: 0
  },
  bubble: {
    maxWidth: '76%', borderRadius: radius.xl, paddingHorizontal: 14, paddingVertical: 10
  },
  bubbleThem: {
    backgroundColor: '#162336',
    borderBottomLeftRadius: 4,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)'
  },
  bubbleMe: {
    backgroundColor: colors.gold,
    borderBottomRightRadius: 4
  },
  bubbleText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  bubbleTextMe: { color: colors.rootBg },
  attachmentImage: { width: 200, height: 150, borderRadius: 12, marginBottom: 6, backgroundColor: '#0D1B2E' },
  bubbleMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 },
  bubbleTime: { fontFamily: fontFamily.interRegular, fontSize: 10, color: colors.textMuted },
  bubbleTimeMe: { color: 'rgba(0,0,0,0.40)' },
  readOnlyBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, backgroundColor: '#0D1B2E',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)'
  },
  readOnlyText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: colors.textMuted },
  previewBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16
  },
  previewClose: {
    position: 'absolute', top: 48, right: 20, zIndex: 10,
    width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center'
  },
  previewFullImage: { width: '100%', height: '80%' },

  // Input bar
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.sm,
    backgroundColor: '#0D1B2E',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)'
  },
  attachBtn: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  input: {
    flex: 1, backgroundColor: '#162336',
    borderRadius: radius.xxl,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: spacing.md, paddingVertical: 9,
    fontFamily: fontFamily.interRegular, fontSize: 14, color: colors.textPrimary,
    maxHeight: 100
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.gold,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0
  },
  sendBtnDisabled: { backgroundColor: colors.elevatedSurface }
});