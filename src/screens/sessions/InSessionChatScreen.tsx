import i18next from "i18next";
/**
 * InSessionChatScreen (CPN-108) — Premium redesign
 * Real-time chat UI with custom header, avatar, online status, and call shortcut.
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Image, Modal, AppState,
  StyleSheet, StatusBar, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { ENV } from '../../config/env';
import { useTranslation } from "react-i18next";

import { socketService } from '../../services/api/services/socket.service';
import { SessionsService } from '../../services/api/services/sessions.service';
import { UploadsService } from '../../services/api/services/uploads.service';
import { useSessionStore, ChatMessage } from '../../store/slices/sessionStore';
import { pickMedia } from '../../utils/mediaPicker';
import { extractLegacyAttachment, isAttachmentPlaceholderText, resolveChatMediaUrl } from '../../utils/chatMedia';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message extends ChatMessage {}

interface PendingUpload {
  uri: string;
  type?: string;
  name?: string;
  status: 'uploading' | 'failed';
  errorMessage?: string;
}

function resolveChatMedia(msg: Message): { imageUrl: string | null; displayText: string } {
  const { rawUrl, cleanText } = extractLegacyAttachment(msg.attachmentUrl, msg.text);
  const imageUrl = resolveChatMediaUrl(rawUrl, ENV.API_BASE_URL);
  const displayText = imageUrl && isAttachmentPlaceholderText(cleanText) ? '' : cleanText;
  return { imageUrl, displayText };
}

const Bubble: React.FC<{
  msg: Message;
  onPressImage?: (url: string) => void;
  onRetryFailed?: (msg: Message) => void;
  onLongPressOwn?: (msg: Message) => void;
}> = React.memo(({ msg, onPressImage, onRetryFailed, onLongPressOwn }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
  const isMe = msg.sender === 'companion' || msg.senderType === 'companion';
  const displayTime = msg.time || (msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now');
  const { imageUrl, displayText } = resolveChatMedia(msg);
  const showImage = Boolean(imageUrl) && msg.attachmentType !== 'video' && !msg.isDeleted;
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [retrySeed, setRetrySeed] = useState(0);

  return (
    <View style={[s.bubbleWrap, isMe && s.bubbleWrapRight]}>
      {!isMe && <View style={s.customerDot} />}
      <TouchableOpacity
        activeOpacity={0.92}
        delayLongPress={280}
        onLongPress={
          isMe && !msg.isDeleted && msg.status !== 'sending' && msg.status !== 'failed'
            ? () => onLongPressOwn?.(msg)
            : undefined
        }
        style={[s.bubble, isMe ? s.bubbleMe : s.bubbleThem, msg.status === 'failed' && { opacity: 0.8 }]}>
        {msg.isDeleted ? (
          <Text style={[s.bubbleText, isMe && s.bubbleTextMe, { fontStyle: 'italic', opacity: 0.72 }]}>
            This message was unsent
          </Text>
        ) : (
          <>
        {showImage && imageUrl ? (
          imgError ? (
            <TouchableOpacity
              style={[s.imageErrorBox, isMe && { backgroundColor: 'rgba(0,0,0,0.16)' }]}
              onPress={() => {
                setImgError(false);
                setRetrySeed((k) => k + 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Retry loading image"
            >
              <Icon name="broken-image" size={24} color={isMe ? _tc.onGold : _tc.gold} />
              <Text style={[s.imageErrorText, isMe && { color: _tc.onGold }]}>
                Image unavailable · Tap to retry
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => onPressImage?.(imageUrl)}
              accessibilityRole="button"
              accessibilityLabel="View image preview">
              <View style={s.imageWrap}>
                <Image
                  key={`${imageUrl}-${retrySeed}`}
                  source={{ uri: imageUrl }}
                  style={s.attachmentImage}
                  resizeMode="cover"
                  onLoadStart={() => setImgLoading(true)}
                  onLoadEnd={() => setImgLoading(false)}
                  onError={() => {
                    setImgLoading(false);
                    setImgError(true);
                  }}
                />
                {imgLoading ? (
                  <View style={s.imageLoaderOverlay}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          )
        ) : null}
        {displayText ? <Text style={[s.bubbleText, isMe && s.bubbleTextMe]}>{displayText}</Text> : null}
          </>
        )}
        <View style={s.bubbleMeta}>
          {msg.editedAt && !msg.isDeleted ? (
            <Text style={[s.bubbleTime, isMe && s.bubbleTimeMe, { fontStyle: 'italic', marginRight: 4 }]}>edited</Text>
          ) : null}
          <Text style={[s.bubbleTime, isMe && s.bubbleTimeMe]}>{displayTime}</Text>
          {isMe && msg.status === 'failed' ? (
            <TouchableOpacity onPress={() => onRetryFailed?.(msg)} style={{ marginLeft: 6 }}>
              <Text style={{ fontSize: 10, color: '#7F1D1D', fontFamily: fontFamily.interBold }}>Retry</Text>
            </TouchableOpacity>
          ) : isMe && !msg.isDeleted ? (
            <Icon
              name={
                msg.status === 'read' || msg.status === 'delivered'
                  ? 'done-all'
                  : msg.status === 'sending'
                    ? 'schedule'
                    : 'done'
              }
              size={13}
              color={msg.status === 'read' ? '#0284C7' : 'rgba(0,0,0,0.45)'}
              style={{ marginLeft: 3 }} />
          ) : null}
        </View>
      </TouchableOpacity>
    </View>);

});

// ─── Screen ───────────────────────────────────────────────────────────────────

export function InSessionChatScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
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
  const [pendingUpload, setPendingUpload] = useState<PendingUpload | null>(null);
  const [attachSheetVisible, setAttachSheetVisible] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const listRef = useRef<FlatList>(null);
  const lastSendRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  // Connect socket and fetch real message history on mount
  useEffect(() => {
    let interval: any = null;
    if (sessionId) {
      useSessionStore.getState().setChatMessages([]);
      useSessionStore.getState().fetchChatMessages(sessionId);
      void SessionsService.markChatRead(sessionId).catch(() => {});
      socketService.connectSession(sessionId, {
        onMessage: (msg: any) => {
          useSessionStore.getState().addChatMessage(msg);
          if (msg?.senderType === 'customer') {
            void SessionsService.markChatRead(sessionId).catch(() => {});
          }
        },
        onDelivered: (payload: any) => {
          if (payload?.role === 'companion') return;
          const prev = useSessionStore.getState().chatMessages;
          useSessionStore.getState().setChatMessages(
            prev.map((m) =>
              (m.sender === 'companion' || m.senderType === 'companion') &&
              !m.readAt &&
              m.status !== 'read' &&
              m.status !== 'sending' &&
              m.status !== 'failed'
                ? { ...m, deliveredAt: payload?.deliveredAt || new Date().toISOString(), status: 'delivered' as const }
                : m,
            ),
          );
        },
        onRead: (payload: any) => {
          if (payload?.role === 'companion') return;
          const prev = useSessionStore.getState().chatMessages;
          useSessionStore.getState().setChatMessages(
            prev.map((m) =>
              (m.sender === 'companion' || m.senderType === 'companion') &&
              m.status !== 'sending' &&
              m.status !== 'failed'
                ? { ...m, readAt: payload?.readAt || new Date().toISOString(), status: 'read' as const }
                : m,
            ),
          );
        },
        onEdited: (payload: any) => {
          if (!payload?.message?.id) return;
          useSessionStore.getState().addChatMessage({
            ...payload.message,
            sender: payload.message.senderType === 'companion' ? 'companion' : 'customer',
          });
        },
        onDeleted: (payload: any) => {
          const prev = useSessionStore.getState().chatMessages;
          useSessionStore.getState().setChatMessages(
            prev.map((m) =>
              m.id === payload?.messageId ||
              (payload?.clientMessageId && m.clientMessageId === payload.clientMessageId)
                ? { ...m, isDeleted: true, status: 'deleted' as const, text: 'This message was unsent', attachmentUrl: null }
                : m,
            ),
          );
        },
      });

      // Sync immediately whenever app returns to foreground (avoids 10s wait after reconnect/background)
      const appSub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          useSessionStore.getState().fetchChatMessages(sessionId);
        }
      });

      // Fallback polling ONLY when socket is disconnected and app is foregrounded
      interval = setInterval(() => {
        if (AppState.currentState === 'active' && !socketService.isSessionConnected()) {
          useSessionStore.getState().fetchChatMessages(sessionId);
        }
      }, 10000);
      return () => {
        appSub.remove();
        if (interval) clearInterval(interval);
        socketService.disconnectSession();
      };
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
    if (!text || isTerminalSession || uploading) {return;}
    const now = Date.now();
    if (lastSendRef.current.text === text && now - lastSendRef.current.at < 500) {
      return;
    }
    lastSendRef.current = { text, at: now };

    setInput('');
    useSessionStore.getState().sendChatMessage(sessionId, { text }).catch((e: any) => {
      Alert.alert(t('alerts.error', { defaultValue: 'Send Failed' }), e?.message || 'Could not deliver message.');
    });
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleRetryMessage = (msg: Message) => {
    if (!sessionId || isTerminalSession) return;
    useSessionStore.getState().sendChatMessage(sessionId, {
      text: msg.text || (msg.attachmentUrl ? '[Attachment]' : ''),
      attachmentUrl: msg.attachmentUrl || undefined,
      attachmentType: msg.attachmentType || undefined,
      clientMessageId: msg.clientMessageId || msg.id,
    }).catch((e: any) => {
      Alert.alert(t('alerts.error', { defaultValue: 'Send Failed' }), e?.message || 'Could not deliver message.');
    });
  };

  const uploadInFlight = useRef(false);
  const performPhotoUpload = async (item: PendingUpload) => {
    if (uploadInFlight.current || !sessionId || isTerminalSession) return;
    uploadInFlight.current = true;
    let mediaUploaded = false;
    setUploading(true);
    setPendingUpload({ ...item, status: 'uploading', errorMessage: undefined });
    try {
      const uploaded = await UploadsService.uploadChatPhoto({
        uri: item.uri,
        type: item.type || 'image/jpeg',
        name: item.name || `chat_${Date.now()}.jpg`,
      });
      const fileUrl = uploaded?.url || uploaded?.filename;
      if (!fileUrl) {
        throw new Error('Server did not return uploaded image URL.');
      }
      mediaUploaded = true;
      const caption = input.trim();
      if (caption) setInput('');
      setPendingUpload(null);
      await useSessionStore.getState().sendChatMessage(sessionId, {
        text: caption || '[Attachment]',
        attachmentUrl: fileUrl,
        attachmentType: 'image',
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (e: any) {
      const errMsg = e?.message || 'Could not send photo.';
      if (!mediaUploaded) {
        setPendingUpload({ ...item, status: 'failed', errorMessage: errMsg });
      }
      // A send failure already has a retryable chat bubble with the uploaded URL and original message ID.
      Alert.alert(mediaUploaded ? 'Send Failed' : 'Attachment Error', errMsg);
    } finally {
      uploadInFlight.current = false;
      setUploading(false);
    }
  };

  const handlePickMode = async (mode: 'camera' | 'gallery') => {
    setAttachSheetVisible(false);
    if (uploading || !sessionId || isTerminalSession) return;
    const media = await pickMedia(mode, { mediaType: 'photo', quality: 0.8 });
    if (!media?.uri) return;
    await performPhotoUpload({
      uri: media.uri,
      type: media.type,
      name: media.name,
      status: 'uploading',
    });
  };

  const handleAttachPhoto = () => {
    if (uploading || !sessionId || isTerminalSession) return;
    setAttachSheetVisible(true);
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.secondaryBg} />

      {/* ── Custom Header ── */}
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button"
          onPress={() => navigation.canGoBack() ? navigation.goBack() : undefined}
          style={s.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={22} color={_tc.textPrimary} />
        </TouchableOpacity>

        {/* Avatar */}
        <View style={s.headerAvatar}>
          <Text style={s.headerAvatarText}>{initials}</Text>
        </View>

        {/* Name + status */}
        <View style={s.headerInfo}>
          <Text style={s.headerName} numberOfLines={1}>{customerName}</Text>
          <Text style={s.headerStatus}>
            {' '}{isTerminalSession ? 'Read-only History' : i18next.t('sessions.active_booking_chat', 'Active Booking Chat')}{' '}
          </Text>
        </View>

        {/* Voice Call shortcut — hidden on terminal/closed sessions */}
        {!isTerminalSession && (
          <TouchableOpacity accessibilityRole="button"
            style={s.callBtn}
            onPress={() => navigation.navigate(Routes.IN_SESSION_CALL, { sessionId, customerName })}
            accessibilityLabel={i18next.t("accessibility.call_customer")}>
            <Icon name="call" size={18} color={_tc.gold} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Safety banner ── */}
      <View style={s.safetyPill}>
        <Icon name="lock" size={11} color={_tc.gold} />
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
          renderItem={({ item }) => (
            <Bubble
              msg={item}
              onPressImage={setPreviewImageUrl}
              onRetryFailed={handleRetryMessage}
              onLongPressOwn={isTerminalSession ? () => {} : setSelectedMsg}
            />
          )}
          contentContainerStyle={s.listContent}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })} />
        

        {/* ── Pending photo upload banner ── */}
        {!isTerminalSession && pendingUpload ? (
          <View style={s.pendingBanner}>
            <Image source={{ uri: pendingUpload.uri }} style={s.pendingThumb} resizeMode="cover" />
            <View style={{ flex: 1 }}>
              <Text style={s.pendingTitle} numberOfLines={1}>
                {pendingUpload.status === 'uploading' ? 'Uploading photo...' : 'Photo upload failed'}
              </Text>
              <Text style={s.pendingSub} numberOfLines={1}>
                {pendingUpload.status === 'uploading'
                  ? 'Sending attachment to customer'
                  : pendingUpload.errorMessage || 'Tap retry to upload again'}
              </Text>
            </View>
            {pendingUpload.status === 'uploading' ? (
              <ActivityIndicator size="small" color={_tc.gold} />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity style={s.retryBtn} onPress={() => void performPhotoUpload(pendingUpload)}>
                  <Text style={s.retryBtnText}>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPendingUpload(null)}>
                  <Icon name="close" size={18} color={_tc.textMuted} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : null}

        {/* ── Input bar ── */}
        {isTerminalSession ? (
          <View style={s.readOnlyBar}>
            <Icon name="lock" size={14} color={_tc.textMuted} />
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
              <ActivityIndicator size="small" color={_tc.gold} />
            ) : (
              <Icon name="add-circle-outline" size={22} color={_tc.textMuted} />
            )}
          </TouchableOpacity>

          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder={i18next.t('sessions.type_a_message')}
            placeholderTextColor={_tc.textMuted}
            multiline
            maxLength={500}
            selectionColor={_tc.gold} />
          

          <TouchableOpacity accessibilityRole="button"
            style={[s.sendBtn, (!input.trim() || uploading) && s.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!input.trim() || uploading}
            accessibilityLabel={i18next.t("accessibility.send_message")}>
            <Icon name="send" size={17} color={input.trim() && !uploading ? _tc.onGold : _tc.textMuted} />
          </TouchableOpacity>
        </View>
        )}
      </KeyboardAvoidingView>

      {/* Camera / Gallery Picker Sheet */}
      <Modal
        visible={attachSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAttachSheetVisible(false)}>
        <TouchableOpacity
          style={s.sheetOverlay}
          activeOpacity={1}
          onPress={() => setAttachSheetVisible(false)}>
          <View style={s.attachSheet}>
            <Text style={s.attachSheetTitle}>Send Attachment</Text>
            <View style={s.attachSheetRow}>
              <TouchableOpacity style={s.attachSheetOption} onPress={() => void handlePickMode('camera')}>
                <View style={s.attachSheetIcon}>
                  <Icon name="photo-camera" size={24} color={_tc.gold} />
                </View>
                <Text style={s.attachSheetLabel}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.attachSheetOption} onPress={() => void handlePickMode('gallery')}>
                <View style={s.attachSheetIcon}>
                  <Icon name="photo-library" size={24} color={_tc.gold} />
                </View>
                <Text style={s.attachSheetLabel}>Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMsg(null)}>
        <TouchableOpacity
          style={s.sheetOverlay}
          activeOpacity={1}
          onPress={() => setSelectedMsg(null)}>
          <View style={s.attachSheet}>
            <Text style={s.attachSheetTitle}>Message Actions</Text>
            {selectedMsg && !selectedMsg.attachmentUrl ? (
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: _tc.borderSurface }}
                onPress={() => {
                  setEditDraft(selectedMsg.text || '');
                  setEditingMsg(selectedMsg);
                  setSelectedMsg(null);
                }}>
                <Icon name="edit" size={22} color={_tc.textPrimary} />
                <Text style={{ fontFamily: fontFamily.interSemiBold, fontSize: 15, color: _tc.textPrimary }}>Edit Message</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
              onPress={() => {
                const target = selectedMsg;
                setSelectedMsg(null);
                if (!target?.id || !sessionId) return;
                Alert.alert('Unsend Message?', 'This message will be removed for both of you.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Unsend',
                    style: 'destructive',
                    onPress: () => {
                      void SessionsService.deleteChatMessage(sessionId, target.id)
                        .then(() => {
                          const prev = useSessionStore.getState().chatMessages;
                          useSessionStore.getState().setChatMessages(
                            prev.map((m) =>
                              m.id === target.id
                                ? { ...m, isDeleted: true, status: 'deleted' as const, text: 'This message was unsent', attachmentUrl: null }
                                : m,
                            ),
                          );
                        })
                        .catch((err: any) => Alert.alert('Cannot unsend', err?.message || 'Please retry.'));
                    },
                  },
                ]);
              }}>
              <Icon name="undo" size={22} color="#C0392B" />
              <Text style={{ fontFamily: fontFamily.interBold, fontSize: 15, color: '#C0392B' }}>Unsend for Everyone</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={Boolean(editingMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingMsg(null)}>
        <View style={s.sheetOverlay}>
          <View style={s.attachSheet}>
            <Text style={s.attachSheetTitle}>Edit Message</Text>
            <TextInput
              value={editDraft}
              onChangeText={setEditDraft}
              multiline
              autoFocus
              style={{
                borderWidth: 1,
                borderColor: _tc.borderSurface,
                borderRadius: 12,
                padding: 12,
                color: _tc.textPrimary,
                minHeight: 72,
                marginBottom: 16,
              }}
              placeholder="Update message..."
              placeholderTextColor={_tc.textMuted}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: _tc.borderSurface, alignItems: 'center' }}
                onPress={() => setEditingMsg(null)}>
                <Text style={{ color: _tc.textPrimary, fontFamily: fontFamily.interSemiBold }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: _tc.gold, alignItems: 'center' }}
                onPress={() => {
                  const clean = editDraft.trim();
                  const targetId = editingMsg?.id;
                  if (!clean || !targetId || !sessionId) return;
                  void SessionsService.editChatMessage(sessionId, targetId, clean)
                    .then((updated: any) => {
                      useSessionStore.getState().addChatMessage({
                        ...updated,
                        sender: 'companion',
                        senderType: 'companion',
                      });
                      setEditingMsg(null);
                      setEditDraft('');
                    })
                    .catch((err: any) => Alert.alert('Cannot edit', err?.message || 'Please retry.'));
                }}>
                <Text style={{ color: _tc.onGold, fontFamily: fontFamily.interBold }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },

          // Header
          header: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: _tc.secondaryBg,
            paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
            borderBottomWidth: 1, borderBottomColor: 'rgba(214,168,79,0.15)'
          },
          backBtn: { padding: 4, flexShrink: 0 },
          headerAvatar: {
            width: 38, height: 38, borderRadius: 19,
            backgroundColor: 'rgba(214,168,79,0.18)',
            borderWidth: 2, borderColor: _tc.gold,
            alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, position: 'relative'
          },
          headerAvatarText: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.gold },
          onlineDot: {
            position: 'absolute', bottom: 0, right: 0,
            width: 10, height: 10, borderRadius: 5,
            backgroundColor: _tc.safetyGreen,
            borderWidth: 2, borderColor: _tc.secondaryBg
          },
          headerInfo: { flex: 1 },
          headerName: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary },
          headerStatus: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.safetyGreen, marginTop: 1 },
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
          safetyPillText: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },

          // Message list
          listContent: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm, flexGrow: 1 },

          // Bubbles
          bubbleWrap: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: spacing.sm },
          bubbleWrapRight: { justifyContent: 'flex-end' },
          customerDot: {
            width: 6, height: 6, borderRadius: 3,
            backgroundColor: _tc.textMuted, marginRight: 6, marginBottom: 6, flexShrink: 0
          },
          bubble: {
            maxWidth: '76%', borderRadius: radius.xl, paddingHorizontal: 14, paddingVertical: 10
          },
          bubbleThem: {
            backgroundColor: _tc.cardSurface,
            borderBottomLeftRadius: 4,
            borderWidth: 1, borderColor: _tc.hairline
          },
          bubbleMe: {
            backgroundColor: _tc.gold,
            borderBottomRightRadius: 4
          },
          bubbleText: { fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary, lineHeight: 20 },
          bubbleTextMe: { color: _tc.onGold },
          imageWrap: { position: 'relative', borderRadius: 12, overflow: 'hidden', marginBottom: 6 },
          attachmentImage: { width: 200, height: 150, borderRadius: 12, backgroundColor: _tc.secondaryBg },
          imageLoaderOverlay: {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: 'rgba(0,0,0,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
          },
          imageErrorBox: {
            width: 200,
            height: 108,
            borderRadius: 12,
            backgroundColor: _tc.subtleTint,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
            marginBottom: 6,
            gap: 6,
          },
          imageErrorText: { fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.textMuted, textAlign: 'center' },
          pendingBanner: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: 8,
            backgroundColor: _tc.elevatedSurface,
            borderTopWidth: 1,
            borderTopColor: _tc.border,
          },
          pendingThumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: _tc.secondaryBg },
          pendingTitle: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textPrimary },
          pendingSub: { fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted },
          retryBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: _tc.gold },
          retryBtnText: { fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.onGold },
          sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
          attachSheet: {
            backgroundColor: _tc.cardSurface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 20,
            paddingBottom: 32,
          },
          attachSheetTitle: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.textPrimary, textAlign: 'center', marginBottom: 16 },
          attachSheetRow: { flexDirection: 'row', justifyContent: 'space-around' },
          attachSheetOption: { alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 20 },
          attachSheetIcon: {
            width: 56, height: 56, borderRadius: 28,
            backgroundColor: 'rgba(214,168,79,0.14)', borderWidth: 1, borderColor: 'rgba(214,168,79,0.35)',
            alignItems: 'center', justifyContent: 'center',
          },
          attachSheetLabel: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textPrimary },
          bubbleMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 },
          bubbleTime: { fontFamily: fontFamily.interRegular, fontSize: 10, color: _tc.textMuted },
          bubbleTimeMe: { color: 'rgba(0,0,0,0.40)' },
          readOnlyBar: {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
            paddingVertical: 12, backgroundColor: _tc.secondaryBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          readOnlyText: { fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textMuted },
          previewBackdrop: {
            flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16
          },
          previewClose: {
            position: 'absolute', top: 48, right: 20, zIndex: 10,
            width: 40, height: 40, borderRadius: 20, backgroundColor: _tc.subtleTint,
            alignItems: 'center', justifyContent: 'center'
          },
          previewFullImage: { width: '100%', height: '80%' },

          // Input bar
          inputBar: {
            flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm,
            paddingHorizontal: spacing.sm, paddingVertical: spacing.sm,
            backgroundColor: _tc.secondaryBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          attachBtn: {
            width: 38, height: 38, borderRadius: 19,
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          input: {
            flex: 1, backgroundColor: _tc.inputBg,
            borderRadius: radius.xxl,
            borderWidth: 1.5, borderColor: _tc.hairline,
            paddingHorizontal: spacing.md, paddingVertical: 9,
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary,
            maxHeight: 100
          },
          sendBtn: {
            width: 40, height: 40, borderRadius: 20,
            backgroundColor: _tc.gold,
            alignItems: 'center', justifyContent: 'center', flexShrink: 0
          },
          sendBtnDisabled: { backgroundColor: _tc.elevatedSurface }
        });