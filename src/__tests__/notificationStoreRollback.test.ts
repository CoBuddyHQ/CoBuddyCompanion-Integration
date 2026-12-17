import { useNotificationStore } from '../store/slices/notificationStore';
import { NotificationsService } from '../services/api/services/index';

describe('notificationStore server failure rollback', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useNotificationStore.setState({
      notifications: [
        {
          notificationId: 'n1',
          category: 'booking',
          title: 'New Booking',
          body: 'Request received',
          isRead: false,
          createdAt: '2026-12-17T10:00:00.000Z',
        } as any,
        {
          notificationId: 'n2',
          category: 'session',
          title: 'Session Reminder',
          body: 'Starts soon',
          isRead: false,
          createdAt: '2026-12-17T10:05:00.000Z',
        } as any,
      ],
      unreadCount: 2,
      actionError: null,
      error: null,
    });
  });

  it('reverts badge and notifications when markAllAsRead fails', async () => {
    jest.spyOn(NotificationsService, 'markAllRead').mockRejectedValue(new Error('Network down'));

    const ok = await useNotificationStore.getState().markAllAsRead();
    expect(ok).toBe(false);
    expect(useNotificationStore.getState().unreadCount).toBe(2);
    expect(useNotificationStore.getState().notifications.every((n) => !n.isRead)).toBe(true);
    expect(useNotificationStore.getState().actionError).toContain('Network down');
  });

  it('reverts single notification when markAsRead fails', async () => {
    jest.spyOn(NotificationsService, 'markRead').mockRejectedValue(new Error('Server 500'));

    const ok = await useNotificationStore.getState().markAsRead('n1');
    expect(ok).toBe(false);
    expect(useNotificationStore.getState().unreadCount).toBe(2);
    expect(useNotificationStore.getState().notifications[0].isRead).toBe(false);
    expect(useNotificationStore.getState().actionError).toContain('Server 500');
  });

  it('keeps unreadCount 0 when markAllAsRead succeeds', async () => {
    jest.spyOn(NotificationsService, 'markAllRead').mockResolvedValue({ message: 'ok' } as any);

    const ok = await useNotificationStore.getState().markAllAsRead();
    expect(ok).toBe(true);
    expect(useNotificationStore.getState().unreadCount).toBe(0);
    expect(useNotificationStore.getState().actionError).toBeNull();
  });
});
