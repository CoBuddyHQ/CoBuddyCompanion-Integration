import { getApplicationReadiness } from '../store/selectors/applicationReadinessSelector';
import type { ReadinessSelectorInput } from '../store/selectors/applicationReadinessSelector';

function makeBaseInput(overrides: Partial<ReadinessSelectorInput> = {}): ReadinessSelectorInput {
  return {
    onboardingStatus: {
      completedModules: [
        'basic_details',
        'bio',
        'interests',
        'categories',
        'languages',
        'photo',
        'declaration',
        'work_preference',
        'service_area',
        'service_style',
        'public_venue',
        'boundaries',
        'government_id',
        'address',
        'pricing',
        'pan',
        'bank',
      ],
    },
    basicDetails: {
      legalName: 'Test Companion',
      displayName: 'Test Companion',
      dateOfBirth: '1998-01-01',
      gender: 'male',
    },
    professionalBio: 'Friendly local companion who enjoys coffee spots, city walks, and engaging conversations.',
    interestTags: ['coffee'],
    experienceCategories: ['cafe_conversation'],
    spokenLanguages: ['English'],
    profilePhotoComplete: true,
    backgroundDeclaration: { cleanRecord: true },
    workPreference: { durations: ['1hr'], days: ['Mon'], timeRanges: ['Evening'] },
    city: 'Pune',
    broadAreas: ['Koregaon Park'],
    commActivityPrefs: { commStyle: 'friendly', activityPace: 'relaxed', groupPreference: '1on1' },
    venuePreferences: ['cafe'],
    boundariesAccepted: true,
    selectedIdType: 'aadhaar',
    idSubmittedForReview: true,
    selfieCaptureComplete: true,
    livenessComplete: true,
    addressDetailsComplete: true,
    addressProofSubmitted: false,
    sessionRateINR: 800,
    panConfirmed: true,
    bankVerified: false,
    upiVerified: false,
    ...overrides,
  };
}

describe('Companion Bank Skip-to-Review Readiness Gate', () => {
  it('unlocks Admin review submission (100%, ready=true) when backend completedModules has bank even while bankVerified is false', () => {
    const state = makeBaseInput({ bankVerified: false });
    const result = getApplicationReadiness(state);

    expect(result.ready).toBe(true);
    expect(result.completedMandatory).toBe(result.totalMandatory);
    expect(result.percentage).toBe(100);
    expect(result.missing).toHaveLength(0);
    expect(state.bankVerified).toBe(false);
  });

  it('keeps application incomplete if bank is neither in completedModules nor verified', () => {
    const state = makeBaseInput({
      bankVerified: false,
      onboardingStatus: {
        completedModules: makeBaseInput().onboardingStatus!.completedModules!.filter((m) => m !== 'bank'),
      },
    });
    const result = getApplicationReadiness(state);

    expect(result.ready).toBe(false);
    expect(result.missing.map((m) => m.key)).toContain('bank');
  });

  it('prevents 100% readiness when bio is under 50 chars, service areas exceed max, or pricing is out of range', () => {
    const shortBio = getApplicationReadiness(makeBaseInput({ professionalBio: 'Too short bio' }));
    expect(shortBio.ready).toBe(false);
    expect(shortBio.missing.map((m) => m.key)).toContain('bio');

    const tooManyAreas = getApplicationReadiness(
      makeBaseInput({ broadAreas: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'] }),
    );
    expect(tooManyAreas.ready).toBe(false);
    expect(tooManyAreas.missing.map((m) => m.key)).toContain('city');

    const badPrice = getApplicationReadiness(makeBaseInput({ sessionRateINR: 5000 }));
    expect(badPrice.ready).toBe(false);
    expect(badPrice.missing.map((m) => m.key)).toContain('pricing');
  });
});
