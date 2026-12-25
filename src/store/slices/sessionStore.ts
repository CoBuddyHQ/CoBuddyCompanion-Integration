/**
 * CoBuddy Companion App — Session Store (Zustand)
 * ✅ INTEGRATED: Real API calls via SessionsService.
 * Manages upcoming, active, and historical sessions.
 * Tracks live session state (check-in, timer, SOS status).
 * PRIVACY: Customer data stored as summary with masked/initials only.
 */

import { create } from 'zustand';
import { isLiveSession } from '../../utils/sessionEntry';
import type { Session, SessionStatus } from '../types/store.types';
import { SessionsService, type SessionExtension } from '../../services/api/services/sessions.service';

export const TERMINAL_SESSION_STATUSES: ReadonlySet<string> = new Set([
  'completed',
  'cancelled',
  'no_show',
  'disputed',
  'ended_early',
]);

export function isSessionPaymentConfirmed(session?: Partial<Session> | null): boolean {
  const payment = String((session as any)?.paymentStatus || '').toLowerCase();
  return payment === 'paid' || payment === 'completed';
}

export function selectPrioritizedActiveSession(sessions: Session[]): Session | null {
  const candidates = (sessions || []).filter((s) => !isTerminalSessionStatus(s.status));
  const live = candidates.find((s) => isLiveSession(s.status));
  if (live) return live;

  const paidArrival = candidates.find(
    (s) => (s.status === 'checked_in' || s.status === 'pre_arrival') && isSessionPaymentConfirmed(s),
  );
  if (paidArrival) return paidArrival;

  const nowMs = Date.now();
  const STALE_UNSTARTED_MS = 2 * 60 * 60 * 1000;
  return (
    candidates.find((s) => {
      if (s.status !== 'checked_in' && s.status !== 'pre_arrival') return false;
      const ts = new Date((s as any).checkInTime || (s as any).createdAt || 0).getTime();
      return !Number.isFinite(ts) || ts <= 0 || nowMs - ts <= STALE_UNSTARTED_MS;
    }) ?? null
  );
}

let inFlightUpcomingPromise: Promise<Session[]> | null = null;

async function loadUpcomingShared(): Promise<Session[]> {
  if (!inFlightUpcomingPromise) {
    inFlightUpcomingPromise = SessionsService.getUpcoming()
      .then((res) => (Array.isArray(res) ? res : (res as any)?.sessions ?? []))
      .finally(() => {
        inFlightUpcomingPromise = null;
      });
  }
  return inFlightUpcomingPromise;
}

export function isTerminalSessionStatus(status?: string | null): boolean {
  return Boolean(status && TERMINAL_SESSION_STATUSES.has(status.toLowerCase()));
}

export function matchesSessionOrRequestId(
  session: Partial<Session> | null | undefined,
  id: string,
): boolean {
  if (!session || !id) return false;
  if (session.sessionId === id || (session as any).requestId === id) return true;
  if (id.startsWith('CB-') && session.bookingRef === id) return true;
  return false;
}

export function resolveSessionFromStore(
  state: {
    upcomingSessions: Session[];
    activeSession: Session | null;
    sessionHistory: Session[];
  },
  sessionId: string,
): Session | null {
  if (!sessionId) return null;
  const terminalHistory = state.sessionHistory.find(
    (ses) => matchesSessionOrRequestId(ses, sessionId) && isTerminalSessionStatus(ses.status),
  );
  if (terminalHistory) return terminalHistory;
  if (matchesSessionOrRequestId(state.activeSession, sessionId)) {
    return state.activeSession;
  }
  return (
    state.upcomingSessions.find((ses) => matchesSessionOrRequestId(ses, sessionId)) ??
    state.sessionHistory.find((ses) => matchesSessionOrRequestId(ses, sessionId)) ??
    null
  );
}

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
  deliveredAt?: string | null;
  readAt?: string | null;
  editedAt?: string | null;
  isDeleted?: boolean;
  deletedAt?: string | null;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'deleted' | 'failed';
}

interface SessionState {
  // Lists
  upcomingSessions: Session[];
  sessionHistory: Session[];

  // Active session (one at a time)
  activeSession: Session | null;
  liveElapsedSeconds: number;    // Updated by timer tick
  serverOffsetMs: number;        // serverTime - deviceNow for cross-device timer sync
  activeExtension: SessionExtension | null;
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
  fetchExtensions: (sessionId: string) => Promise<SessionExtension | null>;
  respondToExtension: (sessionId: string, extId: string, action: 'accept' | 'decline', reason?: string) => Promise<SessionExtension | null>;
  setActiveExtension: (ext: SessionExtension | null) => void;
  applyAuthoritativeSessionClock: (payload: {
    sessionId?: string;
    requestId?: string;
    bookingId?: string;
    endsAt?: string | null;
    scheduledEnd?: string | null;
    durationMinutes?: number;
    extensionMinutes?: number;
    estimatedTotal?: number;
    serverTime?: string | null;
    version?: number;
    status?: string;
  }) => void;
  endEarly: (
    sessionId: string,
    reason?: string,
    endCategory?: 'voluntary' | 'safety_emergency' | 'customer_request' | 'mutual_agreement',
    details?: string,
  ) => Promise<void>;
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
  updateLocation: (
    sessionId: string,
    latitude: number,
    longitude: number,
    accuracy?: number,
    meta?: { timestamp?: string; consentGranted?: boolean; provider?: string },
  ) => Promise<void>;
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
  serverOffsetMs: 0,
  activeExtension: null,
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
      const raw = await loadUpcomingShared();
      const sessions = (raw as Session[]).filter((s) => !isTerminalSessionStatus(s.status));
      const terminalFromUpcoming = (raw as Session[]).filter((s) => isTerminalSessionStatus(s.status));
      set((state) => {
        const mergedHistory = [...state.sessionHistory];
        for (const item of terminalFromUpcoming) {
          const idx = mergedHistory.findIndex((h) => matchesSessionOrRequestId(h, item.sessionId));
          if (idx >= 0) mergedHistory[idx] = item;
          else mergedHistory.unshift(item);
        }
        const prioritized = selectPrioritizedActiveSession(sessions);
        const activeStillLive = state.activeSession
          ? sessions.find((s) => matchesSessionOrRequestId(s, state.activeSession!.sessionId))
          : null;
        return {
          upcomingSessions: sessions,
          sessionHistory: mergedHistory,
          activeSession:
            activeStillLive ??
            prioritized ??
            (state.activeSession && isTerminalSessionStatus(state.activeSession.status) ? null : state.activeSession),
        };
      });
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
      const sessions: Session[] = Array.isArray(res) ? res : (res as any).sessions ?? [];

      set((state) => {
        const nextHistory =
          page === 1
            ? sessions
            : [
                ...state.sessionHistory,
                ...sessions.filter(
                  (s) => !state.sessionHistory.some((existing) => existing.sessionId === s.sessionId),
                ),
              ];
        const historyIds = new Set<string>();
        for (const item of nextHistory) {
          if (item.sessionId) historyIds.add(item.sessionId);
          if ((item as any).requestId) historyIds.add((item as any).requestId);
        }
        const filteredUpcoming = state.upcomingSessions.filter(
          (u) => !historyIds.has(u.sessionId) && !((u as any).requestId && historyIds.has((u as any).requestId)),
        );
        const clearActive =
          state.activeSession &&
          (historyIds.has(state.activeSession.sessionId) ||
            ((state.activeSession as any).requestId && historyIds.has((state.activeSession as any).requestId)));
        return {
          sessionHistory: nextHistory,
          upcomingSessions: filteredUpcoming,
          activeSession: clearActive ? null : state.activeSession,
        };
      });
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
      const sessions = await loadUpcomingShared();
      const active = selectPrioritizedActiveSession(sessions as Session[]);

      if (active) {
        const startedAtStr =
          (active as any).actualStartTime ||
          (active as any).startedAt ||
          active.checkInTime ||
          active.scheduledStart ||
          active.createdAt;
        const parsedStart = startedAtStr ? new Date(startedAtStr).getTime() : NaN;
        const computedElapsed = isLiveSession(active.status) && Number.isFinite(parsedStart)
          ? Math.max(0, Math.floor((Date.now() - parsedStart) / 1000))
          : 0;
        set({ activeSession: active, liveElapsedSeconds: computedElapsed });
      } else {
        set({ activeSession: null, liveElapsedSeconds: 0 });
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
      if (!sessionId || !/^\d{4}$/.test(passCode)) throw new Error('Enter the four-digit customer code.');
      const res = await SessionsService.verifyCustomer(sessionId, { passCode });
      const updatedData = res as Session & { verified?: boolean };
      if (updatedData?.verified !== true || updatedData.sessionId !== sessionId || !isLiveSession(updatedData.status)) {
        throw new Error('The server has not confirmed this session. Check the code and try again.');
      }
      
      set(state => {
        const base = state.activeSession?.sessionId === sessionId ? state.activeSession :
          state.upcomingSessions.find(s => s.sessionId === sessionId) || ({} as any);
        const active: Session = {
          ...base,
          ...updatedData,
          sessionId,
          status: updatedData.status,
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
      try { require('react-native').NativeModules?.LocationModule?.stopWatch?.(); } catch {}
      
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
      // Do not optimistically increment durationMinutes; timers update only from verified server PAID events.
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to confirm extension' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  fetchExtensions: async (sessionId) => {
    try {
      const res = await SessionsService.getExtensions(sessionId);
      const serverMs = res?.serverTime ? new Date(res.serverTime).getTime() : NaN;
      const offset = Number.isFinite(serverMs) ? serverMs - Date.now() : get().serverOffsetMs;
      set((state) => ({
        serverOffsetMs: offset,
        activeExtension: res?.activeExtension ?? null,
        activeSession:
          res?.session &&
          state.activeSession &&
          matchesSessionOrRequestId(state.activeSession, sessionId)
            ? { ...state.activeSession, ...res.session }
            : state.activeSession,
      }));
      return res?.activeExtension ?? null;
    } catch {
      return get().activeExtension;
    }
  },

  respondToExtension: async (sessionId, extId, action, reason) => {
    set({ isLoadingActive: true, error: null });
    try {
      const res = await SessionsService.respondToExtension(sessionId, extId, action, reason);
      const serverMs = res?.serverTime ? new Date(res.serverTime).getTime() : NaN;
      const nextExt = res?.extension ?? null;
      set((state) => ({
        serverOffsetMs: Number.isFinite(serverMs) ? serverMs - Date.now() : state.serverOffsetMs,
        activeExtension:
          nextExt && ['DECLINED', 'CANCELLED', 'EXPIRED'].includes(nextExt.status) ? null : nextExt,
      }));
      return nextExt;
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to respond to extension' });
      throw e;
    } finally {
      set({ isLoadingActive: false });
    }
  },

  setActiveExtension: (ext) => set({ activeExtension: ext }),

  applyAuthoritativeSessionClock: (payload) => {
    if (!payload) return;
    const matchIds = [payload.sessionId, payload.requestId, payload.bookingId].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0,
    );
    const matchesTarget = (s: Session | null | undefined) =>
      Boolean(s && (matchIds.length === 0 || matchIds.some((id) => matchesSessionOrRequestId(s, id))));
    const serverMs = payload.serverTime ? new Date(payload.serverTime).getTime() : NaN;
    const isTerminalUpdate = isTerminalSessionStatus(payload.status);
    set((state) => {
      const nextOffset = Number.isFinite(serverMs) ? serverMs - Date.now() : state.serverOffsetMs;
      const matchesActive = Boolean(state.activeSession && matchesTarget(state.activeSession));
      const patchSession = (s: Session): Session => ({
        ...s,
        ...(payload.endsAt ? { endsAt: payload.endsAt } : {}),
        ...(payload.scheduledEnd ? { scheduledEnd: payload.scheduledEnd } : payload.endsAt ? { scheduledEnd: payload.endsAt } : {}),
        ...(typeof payload.durationMinutes === 'number' ? { durationMinutes: payload.durationMinutes } : {}),
        ...(typeof payload.extensionMinutes === 'number' ? { extensionMinutes: payload.extensionMinutes } : {}),
        ...(typeof payload.estimatedTotal === 'number' ? { estimatedTotal: payload.estimatedTotal } : {}),
        ...(typeof payload.version === 'number' ? { version: payload.version } : {}),
        ...(payload.serverTime ? { serverTime: payload.serverTime } : {}),
        ...(payload.status ? { status: payload.status as SessionStatus } : {}),
      });

      if (isTerminalUpdate && matchIds.length > 0) {
        const matchedExisting =
          state.upcomingSessions.find(matchesTarget) ||
          (matchesActive ? state.activeSession : null) ||
          state.sessionHistory.find(matchesTarget);
        const nextUpcoming = state.upcomingSessions.filter((s) => !matchesTarget(s));
        const nextHistory = matchedExisting
          ? [
              patchSession(matchedExisting),
              ...state.sessionHistory.filter((s) => !matchesTarget(s)),
            ]
          : state.sessionHistory.map((s) => (matchesTarget(s) ? patchSession(s) : s));
        return {
          serverOffsetMs: nextOffset,
          activeSession: matchesActive ? null : state.activeSession,
          upcomingSessions: nextUpcoming,
          sessionHistory: nextHistory,
        };
      }

      return {
        serverOffsetMs: nextOffset,
        activeSession: matchesActive && state.activeSession ? patchSession(state.activeSession) : state.activeSession,
        upcomingSessions: state.upcomingSessions.map((s) =>
          matchIds.length > 0 && matchesTarget(s) ? patchSession(s) : s,
        ),
      };
    });
  },

  endEarly: async (sessionId, reason, endCategory, details) => {
    set({ isLoadingActive: true, error: null });
    try {
      const res: any = await SessionsService.endEarly(sessionId, { reason, endCategory, details });
      try { require('react-native').NativeModules?.LocationModule?.stopWatch?.(); } catch {}
      const resolvedStatus =
        res?.status === 'disputed' ||
        (endCategory && endCategory !== 'voluntary')
          ? 'disputed'
          : 'cancelled';
      get().updateSessionStatus(sessionId, resolvedStatus);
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
      try { require('react-native').NativeModules?.LocationModule?.stopWatch?.(); } catch {}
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
      const rawList = Array.isArray(res)
        ? res
        : Array.isArray((res as any)?.messages)
          ? (res as any).messages
          : null;
      if (rawList) {
        const mapped = rawList.map((m: any) => ({
          id: m.id,
          sessionId: m.sessionId || sessionId,
          clientMessageId: m.clientMessageId,
          senderId: m.senderId,
          senderType: m.senderType,
          sender: (m.senderType === 'companion' || m.sender === 'companion' ? 'companion' : 'customer') as 'companion' | 'customer',
          text: m.text || '',
          attachmentUrl: m.attachmentUrl || null,
          attachmentType: m.attachmentType || null,
          timestamp: m.timestamp || m.createdAt,
          time: m.time || new Date(m.timestamp || m.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          deliveredAt: m.deliveredAt || null,
          readAt: m.readAt || null,
          editedAt: m.editedAt || null,
          isDeleted: Boolean(m.isDeleted),
          deletedAt: m.deletedAt || null,
          status: m.isDeleted
            ? 'deleted'
            : m.readAt || m.isRead || m.status === 'read'
              ? 'read'
              : m.deliveredAt || m.status === 'delivered'
                ? 'delivered'
                : m.status || 'sent',
        }));
        const pendingOptimistic = get().chatMessages.filter(
          (local: any) =>
            (local.status === 'sending' || local.status === 'failed') &&
            (!local.sessionId || local.sessionId === sessionId) &&
            !mapped.some(
              (srv: any) =>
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
      sessionId,
      clientMessageId,
      senderType: 'companion',
      sender: 'companion',
      text: cleanText,
      attachmentUrl: payload.attachmentUrl || null,
      attachmentType: payload.attachmentType || null,
      timestamp: new Date().toISOString(),
      status: 'sending',
    } as any);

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
        sessionId: resObj.sessionId || sessionId,
        sender: resObj.sender || 'companion',
        senderType: resObj.senderType || 'companion',
        clientMessageId: resObj.clientMessageId || clientMessageId,
        status: 'sent',
      } as any);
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

  updateLocation: async (sessionId, latitude, longitude, accuracy, meta) => {
    await SessionsService.updateLocation(sessionId, {
      latitude,
      longitude,
      accuracy,
      timestamp: meta?.timestamp || new Date().toISOString(),
      consentGranted: meta?.consentGranted ?? true,
      provider: meta?.provider,
    });
  },

  stopLocationSharing: async (sessionId) => {
    const result = await SessionsService.stopLocationSharing(sessionId);
    if (result?.stopped !== true || result?.adminSynced !== true) {
      throw new Error('Location sharing stop was not confirmed by the safety server.');
    }
  },

  // ── Local Setters ──────────────────────────────────────────────────────────
  setUpcomingSessions: sessions => set({ upcomingSessions: sessions }),
  setSessionHistory: sessions => set({ sessionHistory: sessions }),

  upsertSession: session =>
    set(state => {
      const matches = (item: Session) =>
        item.sessionId === session.sessionId ||
        Boolean((session as any).requestId && (item as any).requestId === (session as any).requestId) ||
        Boolean((item as any).requestId && (item as any).requestId === session.sessionId);

      const upsertInto = (list: Session[]) => {
        const idx = list.findIndex(matches);
        if (idx >= 0) {
          const next = [...list];
          next[idx] = session;
          return next;
        }
        return [session, ...list];
      };

      const isTerminal = isTerminalSessionStatus(session.status);
      const isActive = ['pre_arrival', 'checked_in', 'active', 'extending'].includes(session.status);

      if (isTerminal) {
        return {
          upcomingSessions: state.upcomingSessions.filter(s => !matches(s)),
          sessionHistory: upsertInto(state.sessionHistory),
          activeSession:
            state.activeSession && matches(state.activeSession) ? null : state.activeSession,
        };
      }

      return {
        upcomingSessions: upsertInto(state.upcomingSessions),
        sessionHistory: state.sessionHistory.filter(s => !matches(s)),
        activeSession: isActive
          ? session
          : state.activeSession && matches(state.activeSession)
            ? session
            : state.activeSession,
      };
    }),

  removeSessionById: sessionId =>
    set(state => ({
      upcomingSessions: state.upcomingSessions.filter(
        s => !matchesSessionOrRequestId(s, sessionId),
      ),
      activeSession: matchesSessionOrRequestId(state.activeSession, sessionId)
        ? null
        : state.activeSession,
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
      const session = resolveSessionFromStore(state, sessionId);
      if (!session) { return state; }

      const resolvedId = session.sessionId;
      const updated = { ...session, status };
      const isActive = status === 'active' || status === 'checked_in' || status === 'pre_arrival' || status === 'extending';
      const isTerminal = isTerminalSessionStatus(status);

      const nextHistory = state.sessionHistory.filter(s => !matchesSessionOrRequestId(s, resolvedId) && !matchesSessionOrRequestId(s, sessionId));
      const filteredUpcoming = state.upcomingSessions.filter(s => !matchesSessionOrRequestId(s, resolvedId) && !matchesSessionOrRequestId(s, sessionId));

      return {
        upcomingSessions: isTerminal ? filteredUpcoming : [updated, ...filteredUpcoming],
        activeSession: isActive ? updated : isTerminal ? null : state.activeSession,
        sessionHistory: isTerminal ? [updated, ...nextHistory] : nextHistory,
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
