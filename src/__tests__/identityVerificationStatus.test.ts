import { deriveKycSummaryFromResponse } from '../screens/settings/IdentityVerificationStatusScreen';

describe('IdentityVerificationStatusScreen status derivation', () => {
  it('preserves verified identity separately from payout readiness and sandbox flag', () => {
    const res = {
      success: true,
      onboardingStatus: {
        kycSummary: {
          overallStatus: 'verified',
          isSandbox: true,
          rejectionReason: null,
          submittedAt: '2026-12-20T10:00:00.000Z',
          approvedAt: '2026-12-21T10:00:00.000Z',
          rejectedAt: null,
          payoutReady: false,
          remainingSteps: [],
          steps: {
            identity: { status: 'verified', documentType: 'AADHAAR', maskedValue: 'AADHAAR submitted', label: 'Verified' },
            selfie: { status: 'verified', hasLiveness: true, label: 'Verified' },
            pan: { status: 'verified', maskedValue: 'ABXXXXXX1F', label: 'Verified' },
            bank: { status: 'not_started', bankName: null, maskedValue: null, label: 'Not linked' },
            upi: { status: 'not_started', maskedValue: null, label: 'Not linked (optional)' },
          },
        },
      },
    };
    const parsed = deriveKycSummaryFromResponse(res);
    expect(parsed?.overallStatus).toBe('verified');
    expect(parsed?.isSandbox).toBe(true);
    expect(parsed?.payoutReady).toBe(false);
    expect(parsed?.steps.pan.maskedValue).toBe('ABXXXXXX1F');
    expect(parsed?.steps.bank.status).toBe('not_started');
  });

  it('maps pending, rejected with reason, incomplete, and missing payloads honestly', () => {
    expect(
      deriveKycSummaryFromResponse({
        onboardingStatus: {
          verificationStatus: 'pending_review',
          aadhaarKycDone: true,
          liveSelfieSaved: true,
        },
      })?.overallStatus,
    ).toBe('pending_review');

    const rejected = deriveKycSummaryFromResponse({
      onboardingStatus: {
        verificationStatus: 'rejected',
        pendingReviewReason: 'Selfie image was blurry.',
        aadhaarKycDone: true,
      },
    });
    expect(rejected?.overallStatus).toBe('rejected');
    expect(rejected?.rejectionReason).toBe('Selfie image was blurry.');

    const incomplete = deriveKycSummaryFromResponse({
      onboardingStatus: {
        verificationStatus: 'not_started',
        aadhaarKycDone: true,
        liveSelfieSaved: false,
      },
    });
    expect(incomplete?.overallStatus).toBe('incomplete');
    expect(incomplete?.remainingSteps).toContain('Live Selfie & Liveness Check');

    // Never invent a verified state on malformed / missing responses
    expect(deriveKycSummaryFromResponse(null)).toBeNull();
    expect(deriveKycSummaryFromResponse(undefined)).toBeNull();
  });
});
