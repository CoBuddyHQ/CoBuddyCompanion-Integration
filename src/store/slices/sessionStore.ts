/**
 * CoBuddy Companion App — Session Store (Zustand)
 * ✅ INTEGRATED: Real API calls via SessionsService.
 * Manages upcoming, active, and historical sessions.
 * Tracks live session state (check-in, timer, SOS status).
 * PRIVACY: Customer data stored as summary with masked/initials only.
 */

import { create } from 'zustand';
import type { Session, SessionStatus } from '../types/store.types';
import { SessionsService } from '../../services/api/services/sessions.service';

export interface ChatMessage {
  id: string;
  clientMessageId?: string;
  senderId?: string;
  senderType?: 'companion' | 'customer';
  sender?: 'companion' | 'customer'; // legacy support for UI
  text: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  time?: string;
  timestamp?: string;
  status?: 'sending' | 'sent' | 'read' | 'failed';
}

interface SessionState {
  // Lists
  upcomingSessions: Session[];
  sessionHistory: Session[];

  // Active session (one at a time)
  activeSession: Session | null;
  liveElapsedSeconds: number;    // Updated by timer tick
  safetyTimerActive: boolean;
  nextCheckInAt: string | null;  // ISO datetime — scheduled periodic check-in
  
  // Real-time Chat
  chatMessages: ChatMessage[];

  // Loading states
  isLoadingUpcoming: boolean;
  isLoadingHistory: boolean;
  isLoadingActive: boolean;
  error: string | null;

  // ── API Actions ────────────────────────────────────────────────────────────
  fetchUpcomingSessions: () => Promise<void>;
  fetchSessionHistory: (page?: number, limit?: number) => Promise<void>;
  fetchActiveSession: () => Promise<void>;

  /** Start a session (pre_arrival -> active via backend) */
  startSession: (sessionId: string, passCode: string) => Promise<void>;
  /** End a session (active -> completed via backend) */
  endSession: (sessionId: string) => Promise<void>;

  checkInSession: (sessionId: string) => Promise<void>;
  requestExtension: (sessionId: string, extraMinutes: number) => Promise<void>;
  confirmExtension: (sessionId: string, extraMinutes: number) => Promise<void>;
  endEarly: (sessionId: string, reason?: string) => Promise<void>;
  cancelSession: (sessionId: string, reason: string, details?: string) => Promise<void>;
  markNoShow: (sessionId: string) => Promise<void>;
  saveNotes: (sessionId: string, notes: string, isPrivate?: boolean, mood?: string, tags?: string[]) => Promise<void>;
  rateCustomer: (sessionId: string, rating: number, highlights?: string[], comment?: string, isPublic?: boolean) => Promise<void>;
  fetchChatMessages: (sessionId: string) => Promise<void>;
  sendChatMessage: (
    sessionId: string,
    payload: string | { text?: string; attachmentUrl?: string; attachmentType?: string; clientMessageId?: string },
  ) => Promise<void>;
  getCallToken: (sessionId: string) => Promise<string>;
  updateLocation: (sessionId: string, latitude: number, longitude: number, accuracy?: number) => Promise<void>;
  stopLocationSharing: (sessionId: string) => Promise<void>;

  // ── List actions (local state updates) ─────────────────────────────────────
  setUpcomingSessions: (sessions: Session[]) => void;
  setSessionHistory: (sessions: Session[]) => void;
  upsertSession: (session: Session) => void;
  removeSessionById: (sessionId: string) => void;

  // ── Active session actions ─────────────────────────────────────────────────
  setActiveSession: (session: Session | null) => void;
  updateActiveSessionStatus: (status: SessionStatus) => void;
  setCheckInTime: (isoTime: string) => void;
  setCheckOutTime: (isoTime: string) => void;
  setSessionPassCode: (code: string) => void;
  setElapsedSeconds: (seconds: number) => void;
  setSafetyTimerActive: (active: boolean) => void;
  setNextCheckInAt: (isoTime: string | null) => void;
  setSessionNotes: (notes: string) => void;
  setConfirmedEarning: (amount: number) => void;

  // Bulk status update (used for check-in flow)
  updateSessionStatus: (sessionId: string, status: SessionStatus) => void;

  // Chat
  addChatMessage: (msg: any) => void;
  setChatMessages: (msgs: ChatMessage[]) => void;

  // Loading
  setLoadingUpcoming: (v: boolean) => void;
  setLoadingHistory: (v: boolean) => void;
  setLoadingActive: (v: boolean) => void;
  setError: (error: string | null) => void;
  clearActiveSession: () => void;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  upcomingSessions: [],
  sessionHistory: [],
  activeSession: null,
  liveElapsedSeconds: 0,
  safetyTimerActive: false,
  nextCheckInAt: null,
  chatMessages: [],
  isLoadingUpcoming: false,
  isLoadingHistory: false,
  isLoadingActive: false,
  error: null,

  // ── fetchUpcomingSessions ──────────────────────────────────────────────────
  fetchUpcomingSessions: async () => {
    set({ isLoadingUpcoming: true, error: null });
    try {
      const res = await SessionsService.getUpcoming();
      // res could be { sessions: Session[] } or Session[] based on backend
      const sessions = Array.isArray(res) ? res : (res as any).sessions ?? [];
      set({ upcomingSessions: sessions });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load upcoming sessions' });
    } finally {
      set({ isLoadingUpcoming: false });
    }
  },

  // ── fetchSessionHistory ────────────────────────────────────────────────────
  fetchSessionHistory: async (page = 1, limit = 20) => {
    set({ isLoadingHistory: true, error: null });
    try {
      const res = await SessionsService.getHistory(page, limit);
      const sessions = Array.isArray(res) ? res : (res as any).sessions ?? [];
      
      set(state => ({
        // Append if paginating, replace if first page
        sessionHistory: page === 1 ? sessions : [...state.sessionHistory, ...sessions]
      }));
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load session history' });
    } finally {
      set({ isLoadingHistory: false });
    }
  },

  // ── fetchActiveSession ─────────────────────────────────────────────────────
  fetchActiveSession: async () => {
    set({ isLoadingActive: true, error: null });
    try {
      // Logic assumes you list upcoming and find the 'active' one.
      // Alternatively, you can add an endpoint for GET /companion/sessions/active
      const res = await SessionsService.getUpcoming();
      const sessions = Array.isArray(res) ? res : (res as any).sessions ?? [];
      
      const active = sessions.find((s: Session) => 
        ['pre_arrival', 'checked_in', 'active'].includes(s.status)
      );
      
      if (active) {
        set({ activeSession: active, liveElapsedSeconds: 0 }); // reset timer locally on load
      } else {
        set({ activeSession: null });
      }
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load active session' });
    } finally {
      set({ isLoadingActive: false });
    }
  },

  // ── startSession ───────────────────────────────────────────────────────────
  startSession: async (sessionId, passCode) => {
    set({ isLoadingActive: true, error: null });
    try {
      const res = await SessionsService.verifyCustomer(sessionId, { passCode });
      const nowIso = new Date().toISOString();
      const updatedData = (res as any)?.session || res || {};
      const checkInTime = updatedData.checkInTime || nowIso;
      
      set(state => {
        const base = state.activeSession?.sessionId === sessionId ? state.activeSession :
          state.upcomingSessions.find(s => s.sessionId === sessionId) || ({} as any);
        const active: Session = {
          ...base,
          ...updatedData,
          sessionId,
          status: 'active',
          checkInTime,
        };
        return {
          activeSession: active,
          upcomingSessions: state.upcomingSessions.filter(s => s.sessionId !== sessionId),
          liveElapsedSeconds: 0,
        };
      });
      // Background sync
      get().fetchActiveSession();
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to start session' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  // ── endSession ─────────────────────────────────────────────────────────────
  endSession: async (sessionId) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.completeSession(sessionId);
      
      // Move to history
      get().updateSessionStatus(sessionId, 'completed');
      set({ activeSession: null, liveElapsedSeconds: 0, safetyTimerActive: false });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to end session' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  checkInSession: async (sessionId) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.checkIn(sessionId);
      get().updateSessionStatus(sessionId, 'checked_in');
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to check in' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  requestExtension: async (sessionId, extraMinutes) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.requestExtension(sessionId, { extraMinutes });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to request extension' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  confirmExtension: async (sessionId, extraMinutes) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.confirmExtension(sessionId, { extraMinutes });
      const current = get().activeSession;
      if (current && current.sessionId === sessionId) {
        set({
          activeSession: {
            ...current,
            durationMinutes: current.durationMinutes + extraMinutes,
          },
        });
      }
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to confirm extension' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  endEarly: async (sessionId, reason) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.endEarly(sessionId, { reason });
      get().updateSessionStatus(sessionId, 'completed');
      set({ activeSession: null, liveElapsedSeconds: 0, safetyTimerActive: false });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to end session early' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  cancelSession: async (sessionId, reason, details) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.cancelSession(sessionId, { reason, details });
      get().updateSessionStatus(sessionId, 'cancelled');
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to cancel session' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  markNoShow: async (sessionId) => {
    set({ isLoadingActive: true, error: null });
    try {
      await SessionsService.markNoShow(sessionId);
      get().updateSessionStatus(sessionId, 'no_show');
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to mark no-show' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  saveNotes: async (sessionId, notes, isPrivate = true, mood, tags) => {
    set({ error: null });
    try {
      await SessionsService.saveNotes(sessionId, {
        notes,
        isPrivate,
        ...(mood ? { mood } : {}),
        ...(tags && tags.length > 0 ? { tags } : {}),
      });
      get().setSessionNotes(notes);
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to save notes' });
      throw e;
    }
  },

  rateCustomer: async (sessionId, rating, highlights = [], comment = '', isPublic = false) => {
    set({ error: null });
    try {
      await SessionsService.rateCustomer(sessionId, { rating, highlights, comment, isPublic });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to rate customer' });
      throw e;
    }
  },

  fetchChatMessages: async (sessionId) => {
    set({ error: null });
    try {
      const res = await SessionsService.getChatHistory(sessionId);
      if (res && Array.isArray(res)) {
        const mapped = res.map((m: any) => ({
          id: m.id,
          clientMessageId: m.clientMessageId,
          senderId: m.senderId,
          senderType: m.senderType,
          sender: (m.senderType === 'companion' || m.sender === 'companion' ? 'companion' : 'customer') as 'companion' | 'customer',
          text: m.text || '',
          attachmentUrl: m.attachmentUrl || null,
          attachmentType: m.attachmentType || null,
          timestamp: m.timestamp || m.createdAt,
          time: m.time || new Date(m.timestamp || m.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: m.status || 'sent',
        }));
        const pendingOptimistic = get().chatMessages.filter(
          (local) =>
            (local.status === 'sending' || local.status === 'failed') &&
            !mapped.some(
              (srv) =>
                srv.id === local.id ||
                (local.clientMessageId && srv.clientMessageId === local.clientMessageId),
            ),
        );
        get().setChatMessages([...mapped, ...pendingOptimistic]);
      }
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to fetch chat messages' });
    }
  },

  sendChatMessage: async (sessionId, input) => {
    set({ error: null });
    const payload = typeof input === 'string' ? { text: input } : input;
    const cleanText = payload.text?.trim() || (payload.attachmentUrl ? '[Attachment]' : '');
    const clientMessageId =
      payload.clientMessageId ||
      `comp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    get().addChatMessage({
      id: clientMessageId,
      clientMessageId,
      senderType: 'companion',
      sender: 'companion',
      text: cleanText,
      attachmentUrl: payload.attachmentUrl || null,
      attachmentType: payload.attachmentType || null,
      timestamp: new Date().toISOString(),
      status: 'sending',
    });

    try {
      const res = await SessionsService.sendChatMessage(sessionId, {
        text: cleanText,
        attachmentUrl: payload.attachmentUrl,
        attachmentType: payload.attachmentType,
        clientMessageId,
      });

      const resObj = res && typeof res === 'object' ? (res as Record<string, any>) : { text: cleanText };
      get().addChatMessage({
        ...resObj,
        clientMessageId: resObj.clientMessageId || clientMessageId,
        status: 'sent',
      });
    } catch (e: unknown) {
      set(state => ({
        chatMessages: state.chatMessages.map(m =>
          m.id === clientMessageId || m.clientMessageId === clientMessageId
            ? { ...m, status: 'failed' as const }
            : m,
        ),
        error: e instanceof Error ? e.message : 'Failed to send message',
      }));
      throw e;
    }
  },

  getCallToken: async (sessionId) => {
    set({ error: null });
    try {
      const res = await SessionsService.getCallToken(sessionId);
      return (res as any)?.token || '';

    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to get call token' });
      throw e;
    }
  },

  updateLocation: async (sessionId, latitude, longitude, accuracy) => {
    try {
      await SessionsService.updateLocation(sessionId, { latitude, longitude, accuracy });
    } catch (e: unknown) {
      console.warn('Failed to update location', e);
    }
  },

  stopLocationSharing: async (sessionId) => {
    try {
      await SessionsService.stopLocationSharing(sessionId);
    } catch (e: unknown) {
      console.warn('Failed to stop location sharing', e);
    }
  },

  // ── Local Setters ──────────────────────────────────────────────────────────
  setUpcomingSessions: sessions => set({ upcomingSessions: sessions }),
  setSessionHistory: sessions => set({ sessionHistory: sessions }),

  upsertSession: session =>
    set(state => {
      const update = (list: Session[]) => {
        const idx = list.findIndex(s => s.sessionId === session.sessionId);
        if (idx >= 0) {
          const next = [...list];
          next[idx] = session;
          return next;
        }
        return [session, ...list];
      };
      return {
        upcomingSessions: update(state.upcomingSessions),
        // If session is completed/cancelled, also update active
        activeSession:
          state.activeSession?.sessionId === session.sessionId
            ? session
            : state.activeSession,
      };
    }),

  removeSessionById: sessionId =>
    set(state => ({
      upcomingSessions: state.upcomingSessions.filter(
        s => s.sessionId !== sessionId,
      ),
    })),

  setActiveSession: session => set({ activeSession: session, liveElapsedSeconds: 0 }),

  updateActiveSessionStatus: status =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, status } }
        : state,
    ),

  setCheckInTime: isoTime =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, checkInTime: isoTime } }
        : state,
    ),

  setCheckOutTime: isoTime =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, checkOutTime: isoTime } }
        : state,
    ),

  setSessionPassCode: code =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, sessionPassCode: code } }
        : state,
    ),

  setElapsedSeconds: seconds => set({ liveElapsedSeconds: seconds }),
  setSafetyTimerActive: active => set({ safetyTimerActive: active }),
  setNextCheckInAt: isoTime => set({ nextCheckInAt: isoTime }),

  setSessionNotes: notes =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, notes } }
        : state,
    ),

  setConfirmedEarning: amount =>
    set(state =>
      state.activeSession
        ? { activeSession: { ...state.activeSession, confirmedEarning: amount } }
        : state,
    ),

  // ── Chat Actions ───────────────────────────────────────────────────────────
  addChatMessage: (msg: any) => {
    const incomingId = msg.id || msg.clientMessageId || String(Date.now());
    const incomingClientId = msg.clientMessageId;
    const mapped: ChatMessage = {
      id: incomingId,
      clientMessageId: incomingClientId,
      senderId: msg.senderId,
      senderType: msg.senderType,
      sender: msg.senderType === 'companion' || msg.sender === 'companion' ? 'companion' : 'customer',
      text: msg.text || '',
      attachmentUrl: msg.attachmentUrl || null,
      attachmentType: msg.attachmentType || null,
      timestamp: msg.timestamp || msg.createdAt,
      time: msg.time || new Date(msg.timestamp || msg.createdAt || Date.now()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
      status: msg.status || 'sent',
    };
    const mappedMs = mapped.timestamp ? new Date(mapped.timestamp).getTime() : Date.now();
    set(state => {
      let existingIdx = state.chatMessages.findIndex(
        m =>
          m.id === mapped.id ||
          (incomingClientId && (m.clientMessageId === incomingClientId || m.id === incomingClientId)),
      );
      if (existingIdx < 0) {
        existingIdx = state.chatMessages.findIndex(m => {
          const mMs = m.timestamp ? new Date(m.timestamp).getTime() : 0;
          return (
            m.sender === mapped.sender &&
            (m.text || '') === (mapped.text || '') &&
            (m.attachmentUrl || '') === (mapped.attachmentUrl || '') &&
            mMs > 0 &&
            mappedMs > 0 &&
            Math.abs(mMs - mappedMs) < 2000
          );
        });
      }
      if (existingIdx >= 0) {
        const next = [...state.chatMessages];
        next[existingIdx] = {
          ...next[existingIdx],
          ...mapped,
          attachmentUrl: mapped.attachmentUrl || next[existingIdx].attachmentUrl,
          attachmentType: mapped.attachmentType || next[existingIdx].attachmentType,
        };
        return { chatMessages: next };
      }
      return { chatMessages: [...state.chatMessages, mapped] };
    });
  },

  setChatMessages: (msgs: ChatMessage[]) =>
    set(() => {
      const deduped: ChatMessage[] = [];
      for (const item of msgs) {
        const itemMs = item.timestamp ? new Date(item.timestamp).getTime() : 0;
        let dupIdx = deduped.findIndex(
          m =>
            m.id === item.id ||
            (item.clientMessageId && (m.clientMessageId === item.clientMessageId || m.id === item.clientMessageId)),
        );
        if (dupIdx < 0) {
          dupIdx = deduped.findIndex(m => {
            const mMs = m.timestamp ? new Date(m.timestamp).getTime() : 0;
            return (
              m.sender === item.sender &&
              (m.text || '') === (item.text || '') &&
              (m.attachmentUrl || '') === (item.attachmentUrl || '') &&
              mMs > 0 &&
              itemMs > 0 &&
              Math.abs(mMs - itemMs) < 2000
            );
          });
        }
        if (dupIdx >= 0) {
          deduped[dupIdx] = { ...deduped[dupIdx], ...item };
        } else {
          deduped.push(item);
        }
      }
      return { chatMessages: deduped };
    }),

  updateSessionStatus: (sessionId, status) =>
    set(state => {
      const session =
        state.upcomingSessions.find(s => s.sessionId === sessionId) ??
        (state.activeSession?.sessionId === sessionId ? state.activeSession : null);
      if (!session) { return state; }
      
      const updated = { ...session, status };
      const isActive   = status === 'active' || status === 'checked_in' || status === 'pre_arrival';
      const isTerminal = status === 'completed' || status === 'cancelled' || status === 'no_show' || status === 'disputed';
      
      return {
        upcomingSessions: state.upcomingSessions.filter(s => s.sessionId !== sessionId),
        activeSession:  isActive   ? updated : isTerminal ? null : state.activeSession,
        sessionHistory: isTerminal ? [updated, ...state.sessionHistory] : state.sessionHistory,
      };
    }),

  setLoadingUpcoming: v => set({ isLoadingUpcoming: v }),
  setLoadingHistory: v => set({ isLoadingHistory: v }),
  setLoadingActive: v => set({ isLoadingActive: v }),
  setError: error => set({ error }),

  clearActiveSession: () =>
    set({
      activeSession: null,
      liveElapsedSeconds: 0,
      safetyTimerActive: false,
      nextCheckInAt: null,
    }),
}));
