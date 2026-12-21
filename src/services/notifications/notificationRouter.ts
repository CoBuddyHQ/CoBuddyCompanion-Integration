import { AppState } from 'react-native';
import { Routes } from '../../navigation/routes';
import { useNotificationBannerStore } from './notificationBannerStore';
import { showSystemTrayNotification } from './notificationBridge';

type NavigateFn = (screen: string, params?: Record<string, unknown>) => void;

let _navigate: NavigateFn | null = null;
let _pendingPayload: Record<string, unknown> | null = null;

export function registerNotificationNavigator(fn: NavigateFn): void {
  _navigate = fn;
  if (_pendingPayload) {
    const queued = _pendingPayload;
    _pendingPayload = null;
    routeNotificationTap(queued);
  }
}

export function resolveCompanionTarget(
  data?: Record<string, unknown>,
): { screen: string; params?: Record<string, unknown> } | null {
  if (!data) return null;
  let parsedParams: Record<string, unknown> | undefined;
  if (typeof data.params === 'string') {
    try {
      const obj = JSON.parse(data.params);
      if (obj && typeof obj === 'object') parsedParams = obj;
    } catch {
      parsedParams = undefined;
    }
  } else if (data.params && typeof data.params === 'object') {
    parsedParams = data.params as Record<string, unknown>;
  }

  const route = typeof data.route === 'string' && data.route.trim() ? data.route.trim() : '';
  if (route === Routes.IN_SESSION_CALL || route === Routes.INCOMING_CALL) {
    return {
      screen: route,
      params: {
        sessionId: data.sessionId,
        customerName: data.customerName || data.peerName || 'Customer',
        callId: data.callId,
        callType: data.callType === 'video' ? 'video' : 'audio',
        isIncoming: data.direction === 'incoming',
        ...parsedParams,
      },
    };
  }
  if (route) {
    return { screen: route, params: parsedParams };
  }

  const requestId = typeof data.requestId === 'string' ? data.requestId : undefined;
  const sessionId = typeof data.sessionId === 'string' ? data.sessionId : undefined;
  const ticketId = typeof data.ticketId === 'string' ? data.ticketId : undefined;
  const category = String(data.category || data.type || '').toLowerCase();

  if (requestId) {
    return { screen: Routes.NEW_BOOKING_REQUEST_DETAIL, params: { requestId } };
  }
  if (sessionId && category.includes('chat')) {
    return { screen: Routes.IN_SESSION_CHAT, params: { sessionId } };
  }
  if (sessionId) {
    return { screen: Routes.SESSION_DETAIL, params: { sessionId } };
  }
  if (ticketId) {
    return { screen: Routes.SUPPORT_TICKET_DETAIL, params: { ticketId } };
  }
  if (category.includes('booking') || category.includes('request')) {
    return { screen: Routes.BOOKING_REQUESTS_INBOX };
  }
  if (category.includes('payout') || category.includes('wallet') || category.includes('earning')) {
    return { screen: Routes.EARNINGS_DASHBOARD };
  }
  return { screen: Routes.NOTIFICATION_CENTER };
}

export function routeNotificationTap(data?: Record<string, unknown>): void {
  if (!data) return;
  if (!_navigate) {
    _pendingPayload = data;
    return;
  }
  const target = resolveCompanionTarget(data);
  if (target) {
    _navigate(target.screen, target.params);
  }
}

export function presentIncomingNotification(input: {
  id: string;
  title: string;
  body: string;
  category?: string;
  data?: Record<string, unknown>;
}): void {
  if (!input.title) return;
  const isForeground = AppState.currentState === 'active';
  if (isForeground) {
    useNotificationBannerStore.getState().showBanner({
      id: input.id,
      title: input.title,
      body: input.body,
      category: input.category,
      data: input.data,
    });
  } else {
    void showSystemTrayNotification({
      id: input.id,
      title: input.title,
      body: input.body,
      category: input.category,
      data: input.data,
    });
  }
}
