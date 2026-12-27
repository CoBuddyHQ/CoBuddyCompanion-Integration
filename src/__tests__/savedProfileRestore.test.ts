import {useApplicationStore} from '../store/slices/applicationStore';
import {getApplicationReadiness} from '../store/selectors/applicationReadinessSelector';

test('saved profile restores checklist without granting identity or bank approval', () => {
  const app = useApplicationStore.getState();
  app.resetApplication();
  app.hydrateProfileData({
    city: 'Bhopal', serviceAreas: ['Lake'], bio: 'A quiet afternoon at a cafe with books and interesting conversations.',
    languages: ['Hindi'], interestTags: ['Books'], venuePreferences: ['cafe'],
    photoUrl: 'https://example.org/avatar.png',
  });
  const state = useApplicationStore.getState();
  expect(state.broadAreas).toEqual(['Lake']);
  const missing = getApplicationReadiness(state).missing.map(item => item.key);
  for (const key of ['city', 'bio', 'interests', 'languages', 'profile_photo', 'venue_preference']) {
    expect(missing).not.toContain(key);
  }
  expect(missing).toContain('bank');
  expect(state.idSubmittedForReview).toBe(false);
  app.resetApplication();
});
