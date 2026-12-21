jest.mock('../services/api/services/sessions.service', () => ({
  SessionsService: {
    getUpcoming: jest.fn().mockResolvedValue([]),
    getHistory: jest.fn().mockResolvedValue([]),
    getDetail: jest.fn().mockResolvedValue(null),
    getChatHistory: jest.fn().mockResolvedValue([]),
    sendChatMessage: jest.fn(),
    sendCallSignal: jest.fn().mockResolvedValue({ relayed: true }),
    getCallToken: jest.fn().mockResolvedValue({ token: 'tok', channel: 'session-s1' }),
  },
}));

import { useSessionStore } from '../store/slices/sessionStore';
import { SessionsService } from '../services/api/services/sessions.service';
import { companionCallManager } from '../services/api/services/callManager';

describe('sessionStore chat deduplication & call signaling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSessionStore.getState().setChatMessages([]);
  });

  it('deduplicates messages sharing id or clientMessageId when sending, polling, and receiving via socket', async () => {
    (SessionsService.sendChatMessage as jest.Mock).mockImplementation(async (_sid, dto) => ({
      id: 'srv-msg-1',
      clientMessageId: dto.clientMessageId,
      senderType: 'companion',
      text: dto.text,
      attachmentUrl: dto.attachmentUrl,
      attachmentType: dto.attachmentType,
      timestamp: '2026-12-12T10:00:00.000Z',
    }));

    await useSessionStore.getState().sendChatMessage('sess-1', {
      text: 'hn',
      attachmentUrl: 'https://cdn.example.com/photo.jpg',
      attachmentType: 'image',
    });

    // Simulate WebSocket receive_message & poll overlap with the same id + clientMessageId
    const sent = useSessionStore.getState().chatMessages[0];
    useSessionStore.getState().addChatMessage({
      id: 'srv-msg-1',
      clientMessageId: sent.clientMessageId,
      senderType: 'companion',
      text: 'hn',
      attachmentUrl: 'https://cdn.example.com/photo.jpg',
      attachmentType: 'image',
      timestamp: '2026-12-12T10:00:00.000Z',
    });

    const list = useSessionStore.getState().chatMessages;
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('srv-msg-1');
    expect(list[0].text).toBe('hn');
    expect(list[0].attachmentUrl).toBe('https://cdn.example.com/photo.jpg');
    expect(list[0].attachmentType).toBe('image');
  });

  it('handles incoming call_initiate -> accept -> remote hangup via companionCallManager', async () => {
    const navCalls: Array<{ screen: string; params: any }> = [];
    companionCallManager.registerNavigationHandler((screen, params) => {
      navCalls.push({ screen, params });
    });

    await companionCallManager.handleInboundSignal({
      callId: 'call-99',
      event: 'call_initiate',
      fromRole: 'customer',
      fromName: 'Avinash',
      sessionId: 'sess-1',
    });

    expect(companionCallManager.getState().status).toBe('ringing_in');
    expect(navCalls[0]).toEqual({
      screen: 'incoming',
      params: { callId: 'call-99', sessionId: 'sess-1', customerName: 'Avinash', callType: 'audio' },
    });

    await companionCallManager.acceptIncomingCall();
    expect(SessionsService.sendCallSignal).toHaveBeenCalledWith('sess-1', {
      callId: 'call-99',
      event: 'call_accept',
      callType: 'audio',
    });

    await companionCallManager.handleInboundSignal({
      callId: 'call-99',
      event: 'call_end',
      fromRole: 'customer',
      sessionId: 'sess-1',
    });
    expect(companionCallManager.getState().status).toBe('ended');
    companionCallManager.resetForLogout();
  });
});
