/**
 * CoBuddy Companion App — Notification Store (Zustand)
 * ✅ INTEGRATED: Real API calls via NotificationsService.
 * Manages in-app notifications with category tabs and unread tracking.
 * PRIVACY: Notifications never contain raw customer PII.
 */

import { create } from 'zustand';
import type { AppNotification, NotificationCategory } from '../types/store.types';
import { NotificationsService } from '../../services/api/services/index';

interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  activeTab: NotificationCategory | 'all';
  isLoading: boolean;
  error: string | null;
  actionError: string | null;

  // ── API Actions ────────────────────────────────────────────────────────────
  fetchNotifications: (force?: boolean) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<boolean>;
  markAllAsRead: () => Promise<boolean>;
  clearActionError: () => void;

  // ── Local Actions (e.g. from WebSockets) ───────────────────────────────────
  addNotification: (notification: AppNotification) => void;
  removeNotification: (notificationId: string) => void;
  setActiveTab: (tab: NotificationCategory | 'all') => void;
  clearAll: () => void;
}

let lastFetchedAt = 0;

function countUnread(notifications: AppNotification[]): number {
  return notifications.filter((n) => !n.isRead).length;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  activeTab: 'all',
  isLoading: false,
  error: null,
  actionError: null,

  // ── API Actions ────────────────────────────────────────────────────────────
  fetchNotifications: async (force = false) => {
    const existing = get().notifications;
    const now = Date.now();
    if (!force && existing.length > 0 && now - lastFetchedAt < 30000) {
      return;
    }
    if (existing.length === 0) {
      set({ isLoading: true, error: null });
    }
    try {
      const res: any = await NotificationsService.getAll();
      const notifications = Array.isArray(res) ? res : (Array.isArray(res?.notifications) ? res.notifications : []);
      const unreadCount = typeof res?.unreadCount === 'number' ? res.unreadCount : countUnread(notifications);
      lastFetchedAt = Date.now();
      set({ notifications, unreadCount, error: null });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load notifications' });
    } finally {
      set({ isLoading: false });
    }
  },

  markAsRead: async (notificationId: string) => {
    const prevNotifications = get().notifications;
    const prevUnread = get().unreadCount;
    set((state) => {
      const notifications = state.notifications.map((n) =>
        (n.notificationId || (n as any).id) === notificationId ? { ...n, isRead: true } : n
      );
      return { notifications, unreadCount: countUnread(notifications), actionError: null };
    });

    try {
      await NotificationsService.markRead(notificationId);
      return true;
    } catch (e: unknown) {
      set({
        notifications: prevNotifications,
        unreadCount: prevUnread,
        actionError: e instanceof Error ? e.message : 'Could not mark notification as read. Please retry.',
      });
      return false;
    }
  },

  markAllAsRead: async () => {
    const prevNotifications = get().notifications;
    const prevUnread = get().unreadCount;
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
      actionError: null,
    }));

    try {
      await NotificationsService.markAllRead();
      return true;
    } catch (e: unknown) {
      set({
        notifications: prevNotifications,
        unreadCount: prevUnread,
        actionError: e instanceof Error ? e.message : 'Could not mark all notifications as read. Please retry.',
      });
      return false;
    }
  },

  clearActionError: () => set({ actionError: null }),

  // ── Local Actions ──────────────────────────────────────────────────────────
  addNotification: (notification) =>
    set((state) => {
      const id = (notification as any).id || notification.notificationId || `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
      const safeNotif = { ...notification, notificationId: id };
      const filtered = state.notifications.filter(n => ((n as any).id || n.notificationId) !== id);
      const notifications = [safeNotif, ...filtered];
      return {
        notifications,
        unreadCount: countUnread(notifications)
      };
    }),

  removeNotification: (notificationId) =>
    set((state) => {
      const notifications = state.notifications.filter(
        (n) => n.notificationId !== notificationId
      );
      return { notifications, unreadCount: countUnread(notifications) };
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),
  clearAll: () => set({ notifications: [], unreadCount: 0 })
}));