import { useSessionStore } from '../store/slices/sessionStore';

describe('P1 #08: Companion chat reconnect sync deduplicates messages by id / clientMessageId', () => {
  beforeEach(() => {
    useSessionStore.getState().setChatMessages([]);
  });

  it('retains exactly one copy when the same message arrives via socket and reconnect sync', () => {
    const store = useSessionStore.getState();
    const base = {
      id: 'srv-msg-101',
      clientMessageId: 'cli-msg-101',
      senderId: 'cust-1',
      senderType: 'customer',
      text: 'Reached gate 2',
      createdAt: '2026-12-27T11:15:00.000Z',
      status: 'sent',
    };

    store.addChatMessage(base);
    store.addChatMessage({ ...base, status: 'delivered' }); // duplicate by id
    store.addChatMessage({ ...base, id: 'srv-msg-101', clientMessageId: 'cli-msg-101' }); // duplicate by clientMessageId

    const msgs = useSessionStore.getState().chatMessages;
    expect(msgs).toHaveLength(1);
    expect(msgs[0].id).toBe('srv-msg-101');
    expect(msgs[0].text).toBe('Reached gate 2');
  });
});
