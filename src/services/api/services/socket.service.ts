/**
 * CoBuddy Companion — Enhanced Socket.IO Service
 * Manages 3 namespaces:
 *  - /           Global app socket (booking requests, notifications)
 *  - /sessions   Active session (chat, live location, typing indicators)
 *  - /support    Support ticket live chat
 *
 * Features:
 *  - Auto-reconnect with exponential backoff
 *  - Offline message queue
 *  - Connection status tracking
 *  - JWT auth injection
 */

import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../../../store/slices/authStore';
import { useNotificationStore } from '../../../store/slices/notificationStore';
import { queryClient } from '../../serverState';
import { ENV } from '../../../config/env';
import { useSessionStore } from '../../../store/slices/sessionStore';
import { useRequestStore } from '../../../store/slices/requestStore';
import { useEarningsStore } from '../../../store/slices/earningsStore';
import { Routes } from '../../../navigation/routes';
import { companionCallManager } from './callManager';
import { presentIncomingNotification } from '../../notifications/notificationRouter';
import type { AppNotification } from '../../../store/types/store.types';

const SOCKET_URL = ENV.SOCKET_URL;

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'error';

export interface ChatMessage {
  senderId: string;
  senderType: 'companion' | 'customer' | 'support';
  text: string;
  attachmentUrl?: string;
  timestamp: string;
}

// ─── Message Queue for offline support ────────────────────────────────────────
interface QueuedMessage {
  namespace: 'session' | 'support';
  event: string;
  payload: any;
}

class SocketService {
  private sessionSocket: Socket | null = null;
  private supportSocket: Socket | null = null;
  private appSocket: Socket | null = null;

  private sessionStatus: ConnectionStatus = 'disconnected';
  private supportStatus: ConnectionStatus = 'disconnected';

  private messageQueue: QueuedMessage[] = [];
  private currentSessionId: string | null = null;
  private lastRefreshAt = 0;

  // Callbacks
  private onSessionMessage: ((msg: ChatMessage) => void) | null = null;
  private onSessionDelivered: ((payload: any) => void) | null = null;
  private onSessionRead: ((payload: any) => void) | null = null;
  private onSessionEdited: ((payload: any) => void) | null = null;
  private onSessionDeleted: ((payload: any) => void) | null = null;
  private onSessionRevoked: ((payload: any) => void) | null = null;
  private onTypingIndicator: ((data: { isTyping: boolean; userId: string }) => void) | null = null;
  private onLocationUpdate: ((data: { lat: number; lng: number }) => void) | null = null;
  private onSupportMessage: ((msg: ChatMessage) => void) | null = null;

  setSessionRevokedHandler(handler: ((payload: any) => void) | null): void {
    this.onSessionRevoked = handler;
  }

  isAppConnected(): boolean {
    return Boolean(this.appSocket?.connected);
  }

  isSessionConnected(): boolean {
    return Boolean(this.sessionSocket?.connected);
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private getToken(): string | null {
    return useAuthStore.getState().token;
  }

  private makeSocketOptions() {
    return {
      auth: (cb: (data: { token: string | null }) => void) => {
        cb({ token: this.getToken() });
      },
      transports: ['websocket', 'polling'] as any,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    };
  }

  // ─── App Socket (Global Notifications & Booking Alerts) ─────────────────────

  connectApp(): void {
    if (this.appSocket) {
      if (!this.appSocket.connected && !this.appSocket.active) {
        this.appSocket.connect();
      }
      return;
    }
    const token = this.getToken();
    if (!token) return;

    this.appSocket = io(SOCKET_URL, this.makeSocketOptions());

    this.appSocket.on('connect', () => {
      console.log('[Socket] App connected');
      this.refreshSessionState();
      void companionCallManager.checkPendingCall();
    });

    this.appSocket.on('disconnect', (reason) => {
      console.log('[Socket] App disconnected:', reason);
    });

    // New booking request — add to notification store and invalidate requests cache
    this.appSocket.on('new_booking_request', (data: any) => {
      const reqId = data?.requestId || data?.id || `req_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
      console.log('[Socket] New booking request received:', reqId);
      queryClient.invalidateQueries(['requests']);
      useRequestStore.getState().fetchRequests().catch(() => {});
      const notification: AppNotification = {
        id: `req-${reqId}`,
        notificationId: `req-${reqId}`,
        category: 'booking',
        title: 'New Booking Request',
        body: `New request from ${data?.customerInitials ?? 'a customer'}`,
        isRead: false,
        createdAt: new Date().toISOString(),
        actionRoute: Routes.NEW_BOOKING_REQUEST_DETAIL,
        actionParams: { requestId: reqId },
        actionUrl: `/requests/${reqId}`,
        data: { requestId: reqId, route: Routes.NEW_BOOKING_REQUEST_DETAIL, params: { requestId: reqId } },
      } as any;
      useNotificationStore.getState().addNotification(notification);
      presentIncomingNotification({
        id: `req-${reqId}`,
        title: notification.title,
        body: notification.body,
        category: 'booking',
        data: {
          requestId: reqId,
          route: Routes.NEW_BOOKING_REQUEST_DETAIL,
          params: { requestId: reqId },
        },
      });
    });

    // Real-time notification push
    this.appSocket.on('notification', (data: AppNotification) => {
      useNotificationStore.getState().addNotification(data);
      const rawData = (data as any)?.data || {};
      const notifId = String((data as any)?.notificationId || (data as any)?.id || `notif-${Date.now()}`);
      // Avoid double banner when backend emits both new_booking_request and notification for same request
      const isBookingRequestDup = Boolean(rawData?.requestId && String(data?.title || '').toLowerCase().includes('new booking request'));
      if (!isBookingRequestDup && data?.title) {
        presentIncomingNotification({
          id: notifId,
          title: data.title,
          body: data.body || '',
          category: data.category || (data as any)?.type || 'system',
          data: {
            ...rawData,
            route: data.actionRoute || rawData.route,
            params: data.actionParams || rawData.params,
          },
        });
      }
      if (data.category === 'request' || data.category === 'booking') {
        queryClient.invalidateQueries(['requests']);
        useRequestStore.getState().fetchRequests().catch(() => {});
      } else if (data.category === 'session') {
        queryClient.invalidateQueries(['sessions']);
        useSessionStore.getState().fetchUpcomingSessions().catch(() => {});
      } else if (data.category === 'payout' || data.category === 'wallet') {
        queryClient.invalidateQueries(['earnings']);
        useEarningsStore.getState().fetchSummary().catch(() => {});
      }
    });

    this.appSocket.on('booking_updated', () => {
      queryClient.invalidateQueries(['requests']);
      queryClient.invalidateQueries(['sessions']);
      useRequestStore.getState().fetchRequests().catch(() => {});
      this.refreshSessionState();
    });

    this.appSocket.on('session_updated', (data: any) => {
      queryClient.invalidateQueries(['sessions']);
      if (data?.endsAt || typeof data?.durationMinutes === 'number') {
        useSessionStore.getState().applyAuthoritativeSessionClock(data);
      }
      this.refreshSessionState();
    });

    this.appSocket.on('session:updated', (data: any) => {
      queryClient.invalidateQueries(['sessions']);
      if (data) {
        useSessionStore.getState().applyAuthoritativeSessionClock(data);
      }
      this.refreshSessionState();
    });

    this.appSocket.on('session:extension_requested', (data: any) => {
      const ext = data?.extension;
      if (!ext) return;
      queryClient.invalidateQueries(['sessions']);
      useSessionStore.getState().setActiveExtension(ext);
      presentIncomingNotification({
        id: `ext-req-${ext.id}`,
        title: `Extension Request: +${ext.extraMinutes} min`,
        body: `${ext.customerInitials || 'Customer'} requested +${ext.extraMinutes} min (+₹${ext.companionEarning}).`,
        category: 'session',
        data: {
          sessionId: ext.sessionId || data.sessionId,
          extensionId: ext.id,
          route: Routes.EXTEND_SESSION_CONFIRMATION,
          params: {
            sessionId: ext.sessionId || data.sessionId,
            extensionId: ext.id,
            extendedMinutes: ext.extraMinutes,
            isReceiving: true,
          },
        },
      });
    });

    this.appSocket.on('session:extension_updated', (data: any) => {
      const ext = data?.extension;
      if (data?.endsAt || typeof data?.durationMinutes === 'number') {
        useSessionStore.getState().applyAuthoritativeSessionClock(data);
      }
      if (ext) {
        if (['DECLINED', 'CANCELLED', 'EXPIRED', 'PAID'].includes(String(ext.status).toUpperCase())) {
          useSessionStore.getState().setActiveExtension(null);
        } else {
          useSessionStore.getState().setActiveExtension(ext);
        }
      }
      queryClient.invalidateQueries(['sessions']);
    });

    this.appSocket.on('session_revoked', (payload: any) => {
      this.onSessionRevoked?.(payload);
    });

    this.appSocket.on('new_message', (msg: any) => {
      // Auto-ack delivery when a customer message reaches this device
      if (msg?.senderType === 'customer' && msg?.sessionId && msg?.id) {
        const { SessionsService } = require('./sessions.service');
        void SessionsService.markChatDelivered?.(msg.sessionId, [msg.id]).catch(() => {});
      }
    });

    this.appSocket.on('call_signal', (signal: any) => {
      void companionCallManager.handleInboundSignal(signal);
    });

    this.appSocket.on('connect_error', (_err: Error) => {
      console.warn('[Socket] App connection failed.');
    });
  }

  disconnectApp(): void {
    this.appSocket?.disconnect();
    this.appSocket = null;
  }

  private refreshSessionState(): void {
    const now = Date.now();
    if (now - this.lastRefreshAt < 4000) return;
    this.lastRefreshAt = now;
    queryClient.invalidateQueries(['requests']);
    queryClient.invalidateQueries(['sessions']);
    queryClient.invalidateQueries(['earnings']);
    const state = useSessionStore.getState();
    void Promise.allSettled([
      state.fetchActiveSession(), state.fetchUpcomingSessions(), state.fetchSessionHistory(),
    ]);
  }

  // ─── Session Socket (Chat, Location, Typing) ─────────────────────────────────

  connectSession(
    sessionId: string,
    callbacks?: {
      onMessage?: (msg: ChatMessage) => void;
      onDelivered?: (payload: any) => void;
      onRead?: (payload: any) => void;
      onEdited?: (payload: any) => void;
      onDeleted?: (payload: any) => void;
      onTyping?: (data: { isTyping: boolean; userId: string }) => void;
      onLocation?: (data: { lat: number; lng: number }) => void;
    }
  ): void {
    if (this.sessionSocket?.connected && this.currentSessionId === sessionId) return;

    this.onSessionMessage = callbacks?.onMessage ?? null;
    this.onSessionDelivered = callbacks?.onDelivered ?? null;
    this.onSessionRead = callbacks?.onRead ?? null;
    this.onSessionEdited = callbacks?.onEdited ?? null;
    this.onSessionDeleted = callbacks?.onDeleted ?? null;
    this.onTypingIndicator = callbacks?.onTyping ?? null;
    this.onLocationUpdate = callbacks?.onLocation ?? null;
    this.currentSessionId = sessionId;
    this.sessionStatus = 'connecting';

    const token = this.getToken();
    if (!token) {
      console.warn('[Socket] Cannot connect session — no auth token');
      return;
    }

    if (this.sessionSocket) {
      this.sessionSocket.disconnect();
    }

    this.sessionSocket = io(`${SOCKET_URL}/sessions`, this.makeSocketOptions());

    this.sessionSocket.on('connect', () => {
      console.log('[Socket] Session connected');
      this.sessionStatus = 'connected';
      this.sessionSocket?.emit('join_session', { sessionId });

      // Flush queued messages
      this.flushQueue('session');
    });

    this.sessionSocket.on('disconnect', (reason) => {
      console.log('[Socket] Session disconnected:', reason);
      this.sessionStatus = 'disconnected';
    });

    this.sessionSocket.on('connect_error', (_err: Error) => {
      console.warn('[Socket] Session connection failed.');
      this.sessionStatus = 'error';
    });

    this.sessionSocket.on('receive_message', (msg: ChatMessage) => {
      console.log('[Socket] Message received:', msg.senderId);
      this.onSessionMessage?.(msg);
    });

    this.sessionSocket.on('message_delivered', (payload: any) => {
      this.onSessionDelivered?.(payload);
    });

    this.sessionSocket.on('messages_read', (payload: any) => {
      this.onSessionRead?.(payload);
    });

    this.sessionSocket.on('message_edited', (payload: any) => {
      this.onSessionEdited?.(payload);
    });

    this.sessionSocket.on('message_deleted', (payload: any) => {
      this.onSessionDeleted?.(payload);
    });

    this.sessionSocket.on('session_revoked', (payload: any) => {
      this.onSessionRevoked?.(payload);
    });

    this.sessionSocket.on('call_signal', (signal: any) => {
      void companionCallManager.handleInboundSignal(signal);
    });

    this.sessionSocket.on('typing', (data: { isTyping: boolean; userId: string }) => {
      this.onTypingIndicator?.(data);
    });

    this.sessionSocket.on('companion_location_updated', (data: { lat: number; lng: number }) => {
      this.onLocationUpdate?.(data);
    });

    this.sessionSocket.on('companion_joined', (data: any) => {
      console.log('[Socket] Companion joined room:', data.companionId);
    });

    this.sessionSocket.on('session:updated', (data: any) => {
      if (data) {
        useSessionStore.getState().applyAuthoritativeSessionClock(data);
      }
      queryClient.invalidateQueries(['sessions']);
    });

    this.sessionSocket.on('session:extension_requested', (data: any) => {
      if (data?.extension) {
        useSessionStore.getState().setActiveExtension(data.extension);
      }
    });

    this.sessionSocket.on('session:extension_updated', (data: any) => {
      if (data?.endsAt || typeof data?.durationMinutes === 'number') {
        useSessionStore.getState().applyAuthoritativeSessionClock(data);
      }
      if (data?.extension) {
        const st = String(data.extension.status).toUpperCase();
        useSessionStore.getState().setActiveExtension(
          ['DECLINED', 'CANCELLED', 'EXPIRED', 'PAID'].includes(st) ? null : data.extension,
        );
      }
    });
  }

  disconnectSession(): void {
    this.sessionSocket?.disconnect();
    this.sessionSocket = null;
    this.currentSessionId = null;
    this.sessionStatus = 'disconnected';
    this.onSessionMessage = null;
    this.onSessionDelivered = null;
    this.onSessionRead = null;
    this.onSessionEdited = null;
    this.onSessionDeleted = null;
    this.onTypingIndicator = null;
    this.onLocationUpdate = null;
  }

  sendSessionMessage(sessionId: string, text: string, attachmentUrl?: string): void {
    const payload = { sessionId, text, attachmentUrl };
    if (this.sessionSocket?.connected) {
      this.sessionSocket.emit('send_message', payload);
    } else {
      this.messageQueue.push({ namespace: 'session', event: 'send_message', payload });
    }
  }

  sendTypingIndicator(sessionId: string, isTyping: boolean): void {
    this.sessionSocket?.emit('typing', { sessionId, isTyping });
  }

  updateLocation(sessionId: string, lat: number, lng: number, heading?: number): void {
    this.sessionSocket?.emit('update_location', { sessionId, lat, lng, heading });
  }

  getSessionStatus(): ConnectionStatus {
    return this.sessionStatus;
  }

  // ─── Support Socket (Live Support Chat) ──────────────────────────────────────

  connectSupport(
    ticketId: string,
    onMessage?: (msg: ChatMessage) => void
  ): void {
    if (this.supportSocket?.connected) {
      this.supportSocket.emit('join_ticket', { ticketId });
      return;
    }

    this.onSupportMessage = onMessage ?? null;
    this.supportStatus = 'connecting';

    const token = this.getToken();
    if (!token) return;

    this.supportSocket = io(`${SOCKET_URL}/support`, this.makeSocketOptions());

    this.supportSocket.on('connect', () => {
      console.log('[Socket] Support connected');
      this.supportStatus = 'connected';
      this.supportSocket?.emit('join_ticket', { ticketId });
      this.flushQueue('support');
    });

    this.supportSocket.on('disconnect', (reason) => {
      this.supportStatus = 'disconnected';
      console.log('[Socket] Support disconnected:', reason);
    });

    this.supportSocket.on('connect_error', (_err: Error) => {
      this.supportStatus = 'error';
      console.warn('[Socket] Support connection failed.');
    });

    this.supportSocket.on('receive_support_message', (msg: ChatMessage) => {
      this.onSupportMessage?.(msg);
    });
  }

  disconnectSupport(): void {
    this.supportSocket?.disconnect();
    this.supportSocket = null;
    this.supportStatus = 'disconnected';
    this.onSupportMessage = null;
  }

  sendSupportMessage(ticketId: string, text: string, attachmentUrl?: string, clientMessageId?: string): void {
    const payload = { ticketId, text, attachmentUrl, clientMessageId };
    if (this.supportSocket?.connected) {
      this.supportSocket.emit('send_support_message', payload);
    } else {
      this.messageQueue.push({ namespace: 'support', event: 'send_support_message', payload });
    }
  }

  getSupportStatus(): ConnectionStatus {
    return this.supportStatus;
  }

  // ─── Offline Message Queue ────────────────────────────────────────────────────

  private flushQueue(namespace: 'session' | 'support'): void {
    const socket = namespace === 'session' ? this.sessionSocket : this.supportSocket;
    if (!socket?.connected) return;

    const pending = this.messageQueue.filter((m) => m.namespace === namespace);
    pending.forEach((m) => {
      socket.emit(m.event, m.payload);
    });
    this.messageQueue = this.messageQueue.filter((m) => m.namespace !== namespace);

    if (pending.length > 0) {
      console.log(`[Socket] Flushed ${pending.length} queued ${namespace} messages`);
    }
  }

  // ─── Disconnect All ─────────────────────────────────────────────────────────

  disconnectAll(): void {
    this.disconnectApp();
    this.disconnectSession();
    this.disconnectSupport();
    this.messageQueue = [];
    console.log('[Socket] All sockets disconnected');
  }
}

export const socketService = new SocketService();
