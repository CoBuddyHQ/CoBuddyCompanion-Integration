import { handleError } from '../utils/errorHandler';
import { useNotificationStore } from '../store/slices/notificationStore';
import { NotificationsService } from '../services/api/services/index';

jest.mock('../services/api/services/index', () => ({
  NotificationsService: {
    getAll: jest.fn(),
    markRead: jest.fn(),
    markAllRead: jest.fn(),
  },
}));

describe('Companion local audit fixes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useNotificationStore.setState({
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      error: null,
    });
  });

  it('keeps widget verify 503 mapped to AUTH_OTP_UNAVAILABLE instead of SERVER_ERROR', () => {
    const err = handleError(
      {
        isAxiosError: true,
        config: { url: '/auth/companion/otp/widget/verify', baseURL: 'https://example.test/api/v1' },
        response: {
          status: 503,
          data: { message: 'SMS verification is currently unavailable.' },
        },
      },
      'widgetVerify',
    );
    expect(err.code).toBe('AUTH_OTP_UNAVAILABLE');
    expect(err.message).toContain('SMS verification is currently unavailable');
  });

  it('records and clears notificationStore error on failed then successful fetch', async () => {
    (NotificationsService.getAll as jest.Mock).mockRejectedValueOnce(new Error('Network down'));
    await useNotificationStore.getState().fetchNotifications(true);
    expect(useNotificationStore.getState().error).toBe('Network down');

    (NotificationsService.getAll as jest.Mock).mockResolvedValueOnce({
      notifications: [{ id: 'n-1', title: 'Test', body: 'Body', isRead: false, category: 'session', createdAt: new Date().toISOString() }],
      unreadCount: 1,
    });
    await useNotificationStore.getState().fetchNotifications(true);
    expect(useNotificationStore.getState().error).toBeNull();
    expect(useNotificationStore.getState().unreadCount).toBe(1);

    await useNotificationStore.getState().markAsRead('n-1');
    expect(useNotificationStore.getState().unreadCount).toBe(0);
  });
});
