import { resolveChannelId, stableNotificationId } from '../services/notifications/notificationBridge';
import { resolveCompanionTarget } from '../services/notifications/notificationRouter';
import { useNotificationBannerStore } from '../services/notifications/notificationBannerStore';
import { Routes } from '../navigation/routes';

describe('Companion push notifications', () => {
  beforeEach(() => {
    useNotificationBannerStore.getState().clearAll();
  });

  it('maps categories to the matching Android notification channels', () => {
    expect(resolveChannelId('booking')).toBe('cobuddy_bookings');
    expect(resolveChannelId('request')).toBe('cobuddy_bookings');
    expect(resolveChannelId('chat')).toBe('cobuddy_chat');
    expect(resolveChannelId('session')).toBe('cobuddy_sessions');
    expect(resolveChannelId('safety')).toBe('cobuddy_safety');
    expect(resolveChannelId('payout')).toBe('cobuddy_payouts');
    expect(resolveChannelId('kyc')).toBe('cobuddy_kyc');
    expect(resolveChannelId('unknown')).toBe('cobuddy_notifications');
  });

  it('generates stable positive notification ids', () => {
    const a = stableNotificationId('req-123');
    const b = stableNotificationId('req-123');
    expect(a).toBe(b);
    expect(a).toBeGreaterThan(0);
  });

  it('routes notification taps to the right Companion screens', () => {
    expect(resolveCompanionTarget({ requestId: 'req_1' })).toEqual({
      screen: Routes.NEW_BOOKING_REQUEST_DETAIL,
      params: { requestId: 'req_1' },
    });
    expect(resolveCompanionTarget({ sessionId: 'ses_1', category: 'chat' })).toEqual({
      screen: Routes.IN_SESSION_CHAT,
      params: { sessionId: 'ses_1' },
    });
    expect(
      resolveCompanionTarget({ route: Routes.SESSION_DETAIL, params: '{"sessionId":"ses_9"}' }),
    ).toEqual({
      screen: Routes.SESSION_DETAIL,
      params: { sessionId: 'ses_9' },
    });
  });

  it('deduplicates rapid identical heads-up banners and queues distinct ones', () => {
    const store = useNotificationBannerStore.getState();
    store.showBanner({ id: 'n1', title: 'New Booking', body: '₹1,200' });
    store.showBanner({ id: 'n1', title: 'New Booking', body: '₹1,200' });
    store.showBanner({ id: 'n2', title: 'New Message', body: 'On my way' });

    expect(useNotificationBannerStore.getState().current?.id).toBe('n1');
    expect(useNotificationBannerStore.getState().queue).toHaveLength(1);
    useNotificationBannerStore.getState().dismissBanner();
    expect(useNotificationBannerStore.getState().current?.id).toBe('n2');
  });
});
