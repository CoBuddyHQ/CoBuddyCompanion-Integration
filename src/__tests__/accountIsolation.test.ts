import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearPendingCompanionProfileEdit,
  getPendingCompanionProfileEdit,
  savePendingCompanionProfileEdit,
} from '../services/pendingProfileEdits';
import { useProfileStore } from '../store/slices/profileStore';
import { useApplicationStore } from '../store/slices/applicationStore';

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

  it('never leaks stale KYC completion flags across accounts when backend completedModules is empty', () => {
    useApplicationStore.setState({
      idSubmittedForReview: true,
      selfieCaptureComplete: true,
      livenessComplete: true,
      profilePhotoComplete: true,
      bankVerified: true,
      panConfirmed: true,
      addressDetailsComplete: true,
    });

    useApplicationStore.getState().hydrateOnboardingStatus({
      completedModules: [],
      pendingModules: ['eligibility', 'government_id', 'selfie'],
      profileCompletion: 0,
      verificationStatus: 'not_started',
      applicationStatus: 'draft',
      resumeRoute: 'CPN_022_EligibilityConfirmation',
      lastUpdated: new Date().toISOString(),
    } as any);

    const next = useApplicationStore.getState();
    expect(next.idSubmittedForReview).toBe(false);
    expect(next.selfieCaptureComplete).toBe(false);
    expect(next.livenessComplete).toBe(false);
    expect(next.profilePhotoComplete).toBe(false);
    expect(next.bankVerified).toBe(false);
    expect(next.panConfirmed).toBe(false);
    expect(next.addressDetailsComplete).toBe(false);
  });
});
