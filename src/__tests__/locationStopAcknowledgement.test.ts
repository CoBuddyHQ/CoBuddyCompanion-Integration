import { SessionsService } from '../services/api/services/sessions.service';
import { useSessionStore } from '../store/slices/sessionStore';

describe('Companion safety location stop acknowledgement', () => {
  afterEach(() => jest.restoreAllMocks());

  it('does not treat a successful HTTP reply as Admin confirmation', async () => {
    jest.spyOn(SessionsService, 'stopLocationSharing').mockResolvedValue({stopped: true, adminSynced: false});
    await expect(useSessionStore.getState().stopLocationSharing('session-1')).rejects.toThrow('not confirmed');
  });

  it('preserves the network failure for the retry UI', async () => {
    jest.spyOn(SessionsService, 'stopLocationSharing').mockRejectedValue(new Error('offline'));
    await expect(useSessionStore.getState().stopLocationSharing('session-1')).rejects.toThrow('offline');
  });

  it('completes only when both flags are confirmed', async () => {
    jest.spyOn(SessionsService, 'stopLocationSharing').mockResolvedValue({stopped: true, adminSynced: true});
    await expect(useSessionStore.getState().stopLocationSharing('session-1')).resolves.toBeUndefined();
  });
});
