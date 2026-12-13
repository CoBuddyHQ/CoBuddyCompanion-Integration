const mockSendCallSignal = jest.fn().mockResolvedValue({ relayed: true });
const mockGetPendingIncomingCall = jest.fn().mockResolvedValue({ pendingCall: null });

jest.mock('../services/api/services/sessions.service', () => ({
  SessionsService: {
    getUpcoming: jest.fn().mockResolvedValue([]),
    getHistory: jest.fn().mockResolvedValue([]),
    getDetail: jest.fn().mockResolvedValue(null),
    getChatHistory: jest.fn().mockResolvedValue([]),
    sendChatMessage: jest.fn(),
    sendCallSignal: (...args: any[]) => mockSendCallSignal(...args),
    getPendingIncomingCall: () => mockGetPendingIncomingCall(),
    getIceServers: jest.fn().mockResolvedValue({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }),
    getCallToken: jest.fn().mockResolvedValue({ token: 'tok', channel: 'session-s1' }),
  },
}));

import { resolveChatMediaUrl, isAttachmentPlaceholderText } from '../utils/chatMedia';
import { companionCallManager } from '../services/api/services/callManager';
import { useSupportStore } from '../store/slices/supportStore';

describe('Companion chat media, support dedup & voice call recovery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normalizes Azure upload URLs and detects attachment placeholders', () => {
    expect(
      resolveChatMediaUrl(
        'http://cobuddy-companion-api-avinash.azurewebsites.net/uploads/public/p.jpg',
        'https://cobuddy-companion-api-avinash.azurewebsites.net/api/v1',
      ),
    ).toBe('https://cobuddy-companion-api-avinash.azurewebsites.net/uploads/public/p.jpg');
    expect(isAttachmentPlaceholderText('📷 Sent a photo')).toBe(true);
    expect(isAttachmentPlaceholderText('See you at the cafe')).toBe(false);
  });

  it('tracks peer ringing, rejects busy calls without dropping active call, and recovers missed calls', async () => {
    const navCalls: any[] = [];
    companionCallManager.registerNavigationHandler((screen, params) => navCalls.push({ screen, params }));

    await companionCallManager.startOutgoingCall('sess-2', 'Vikram');
    const outCallId = companionCallManager.getState().callId!;
    expect(companionCallManager.getState().status).toBe('ringing_out');

    await companionCallManager.handleInboundSignal({
      callId: outCallId,
      event: 'call_ringing',
      fromRole: 'customer',
      sessionId: 'sess-2',
    });
    expect(companionCallManager.getState().isPeerRinging).toBe(true);

    // Simultaneous incoming call while ringing_out must respond call_busy without tearing down active call
    await companionCallManager.handleInboundSignal({
      callId: 'other-call',
      event: 'call_initiate',
      fromRole: 'customer',
      sessionId: 'sess-2',
    });
    expect(mockSendCallSignal).toHaveBeenCalledWith('sess-2', {
      callId: 'other-call',
      event: 'call_busy',
    });
    expect(companionCallManager.getState().callId).toBe(outCallId);

    await companionCallManager.endCall('Done');
    mockGetPendingIncomingCall.mockResolvedValueOnce({
      pendingCall: {
        callId: 'missed-comp-1',
        event: 'call_initiate',
        fromRole: 'customer',
        fromName: 'Vikram',
        sessionId: 'sess-2',
      },
    });
    await companionCallManager.checkPendingCall();
    expect(companionCallManager.getState().status).toBe('ringing_in');
    expect(navCalls[0].params.callId).toBe('missed-comp-1');
    await companionCallManager.declineIncomingCall();
  });

  it('deduplicates support chat messages by clientMessageId while keeping distinct replies', () => {
    useSupportStore.getState().sendLiveChatMessage('Hello', 'cid-1');
    useSupportStore.getState().sendLiveChatMessage('Hello', 'cid-1');
    useSupportStore.getState().receiveLiveChatMessage({ id: 'ag-1', text: 'OK' });
    useSupportStore.getState().receiveLiveChatMessage({ id: 'ag-2', text: 'OK' });
    const msgs = useSupportStore.getState().liveChatMessages;
    expect(msgs.filter((m) => m.id === 'cid-1')).toHaveLength(1);
    expect(msgs.filter((m) => m.text === 'OK')).toHaveLength(2);
  });
});
