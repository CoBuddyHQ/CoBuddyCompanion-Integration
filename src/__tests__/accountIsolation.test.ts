import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearPendingCompanionProfileEdit,
  getPendingCompanionProfileEdit,
  savePendingCompanionProfileEdit,
} from '../services/pendingProfileEdits';
import { useProfileStore } from '../store/slices/profileStore';

describe('Companion cross-account isolation & offline pending edits', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('resets profile cache timestamps when clearing profile state', () => {
    useProfileStore.setState({
      profile: { companionId: 'comp-a', displayName: 'A' } as any,
      lastFetchedAt: 999999,
      lastMutatedAt: 999999,
      error: 'old error',
    });

    useProfileStore.getState().clearProfile();

    const next = useProfileStore.getState();
    expect(next.profile).toBeNull();
    expect(next.lastFetchedAt).toBe(0);
    expect(next.lastMutatedAt).toBe(0);
    expect(next.error).toBeNull();
  });

  it('isolates offline pending profile edits strictly by companionId', async () => {
    await savePendingCompanionProfileEdit('comp-a', {
      displayName: 'Companion A Pending',
      bio: 'Updated offline',
    });

    expect((await getPendingCompanionProfileEdit('comp-a'))?.displayName).toBe(
      'Companion A Pending',
    );
    expect(await getPendingCompanionProfileEdit('comp-b')).toBeNull();

    await clearPendingCompanionProfileEdit('comp-a');
    expect(await getPendingCompanionProfileEdit('comp-a')).toBeNull();
  });
});
