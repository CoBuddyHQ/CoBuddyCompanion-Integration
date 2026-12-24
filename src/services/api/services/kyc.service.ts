import { apiGet, apiPost } from '../client';
import { Endpoints } from '../endpoints';
import { queryClient } from '../../serverState';

export const KycService = {
  getKycStatus: (forceRefresh = false): Promise<any> =>
    forceRefresh
      ? (queryClient.invalidateQueries(['companion', 'kyc_status']),
        apiGet(Endpoints.KYC.STATUS))
      : queryClient.fetchQuery(
          ['companion', 'kyc_status'],
          () => apiGet(Endpoints.KYC.STATUS),
          { staleTime: 30_000, cacheTime: 900_000, persist: true }
        ),
  saveDraft: async (data: any) => {
    const res = await apiPost(Endpoints.KYC.SAVE_DRAFT, data);
    queryClient.invalidateQueries(['companion', 'kyc_status']);
    return res;
  },
  submit: async (data: any) => {
    const res = await apiPost<{ success?: boolean; message?: string; }>(Endpoints.KYC.SUBMIT, data);
    queryClient.invalidateQueries(['companion', 'kyc_status']);
    queryClient.invalidateQueries(['companion', 'profile']);
    return res;
  },
  
  saveBasicDetails: async (data: any) => {
    const res = await apiPost(Endpoints.KYC.BASIC_DETAILS, data);
    queryClient.invalidateQueries(['companion', 'kyc_status']);
    queryClient.invalidateQueries(['companion', 'profile']);
    return res;
  },
    
  saveDeclaration: async (data: any) => {
    const res = await apiPost(Endpoints.KYC.SAVE_DECLARATION, data);
    queryClient.invalidateQueries(['companion', 'kyc_status']);
    return res;
  },
  
    submitGovernmentId: (data: { documentType: string; frontUrl: string; backUrl?: string }) => 
      apiPost(Endpoints.KYC.UPLOAD_GOVERNMENT_ID, data),

  initiateGovtId: (data: {
    documentType: 'AADHAAR' | 'PAN' | 'DRIVING_LICENCE';
    idNumber: string;
    dateOfBirth?: string;
    consentAccepted: boolean;
  }): Promise<any> =>
    apiPost(Endpoints.KYC.INITIATE_GOVT_ID, data),

  verifyGovtIdOtp: (data: {
    documentType: 'AADHAAR' | 'PAN' | 'DRIVING_LICENCE';
    referenceId: string;
    otp: string;
  }): Promise<any> =>
    apiPost(Endpoints.KYC.VERIFY_GOVT_ID_OTP, data),

  startDigiLockerAadhaar: (
    consentAccepted: boolean,
    documentType: 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE' = 'AADHAAR',
  ): Promise<{
    provider: string;
    environment: 'sandbox' | 'production' | null;
    isSandbox?: boolean;
    documentType?: 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE';
    verificationId: string | null;
    referenceId: string | null;
    url: string | null;
    status: string;
    verified?: boolean;
    sandboxVerified?: boolean;
    alreadyVerified?: boolean;
    documentFetched?: boolean;
    photoFetched?: boolean;
    photoByteLength?: number | null;
    message?: string;
  }> =>
    apiPost(Endpoints.KYC.DIGILOCKER_INITIATE, { consentAccepted, documentType }),

  getDigiLockerStatus: (verificationId?: string): Promise<{
    provider: string;
    environment: 'sandbox' | 'production' | null;
    isSandbox?: boolean;
    documentType?: 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE';
    verificationId: string | null;
    referenceId: string | null;
    status: string;
    verified?: boolean;
    sandboxVerified?: boolean;
    documentFetched?: boolean;
    photoFetched?: boolean;
    photoByteLength?: number | null;
    authenticatedAt?: string | null;
    verifiedAt?: string | null;
    message?: string;
  }> =>
    apiGet(
      verificationId
        ? `${Endpoints.KYC.DIGILOCKER_STATUS}?verificationId=${encodeURIComponent(verificationId)}`
        : Endpoints.KYC.DIGILOCKER_STATUS,
    ),

  evaluatePhotoMatch: (): Promise<{
    matched: boolean;
    status: 'not_ready' | 'matched' | 'retake_required' | 'manual_review';
    provider?: string;
    aadhaarKycDone?: boolean;
    liveSelfieSaved?: boolean;
    publicPhotoCount?: number;
    matchedCount?: number;
    mismatchCount?: number;
    manualReviewCount?: number;
    repeatAadhaarRequired?: boolean;
    message?: string;
    photos?: Array<{
      url: string;
      kind: 'profile' | 'gallery';
      status: 'matched' | 'mismatch' | 'no_face' | 'manual_review';
      similarity: number | null;
      reason: string;
    }>;
  }> =>
    apiPost(Endpoints.KYC.PHOTO_MATCH, {}),
    
  submitSelfie: (data: { imageUrl: string; videoUrl?: string }) => 
    apiPost(Endpoints.KYC.UPLOAD_SELFIE, data),

  startLivenessSession: (consentAccepted: boolean): Promise<{
    sessionId: string;
    nonce: string;
    expiresAt: string;
    expiresInSeconds: number;
    challenges: Array<'look_straight' | 'turn_left' | 'turn_right' | 'look_up' | 'blink' | 'hold_center'>;
    singleCaptureOnly: boolean;
    frontCameraRequired: boolean;
    providerConfigured: boolean;
    provider: string;
    mode: 'provider' | 'manual_review';
    isSandbox: boolean;
    consentRecordedAt: string;
    privacyNotice: string;
  }> =>
    apiPost(Endpoints.KYC.LIVENESS_SESSION, { consentAccepted }),

  verifyLivenessSession: (data: {
    sessionId: string;
    nonce: string;
    imageUrl: string;
    consentAccepted: boolean;
  }): Promise<{
    success: boolean;
    sessionId: string;
    selfieReceived: boolean;
    status: 'verified' | 'retake_required' | 'manual_review_required';
    isLive: boolean | null;
    singleFace?: boolean | null;
    provider: string;
    providerConfigured: boolean;
    isSandbox: boolean;
    sandboxResultOnly: boolean;
    kycApproved: boolean;
    challengesIssued: string[];
    ageCheck?: {
      ageYears: number | null;
      eligible18Plus: boolean | null;
      source: 'verified_id_dob' | 'unavailable';
    };
    onboardingStatus?: any;
    livenessCheck?: any;
    message: string;
  }> =>
    apiPost(Endpoints.KYC.LIVENESS_VERIFY, data),
    
  saveAddress: (data: any) => 
    apiPost(Endpoints.KYC.SAVE_ADDRESS, data),
    
  savePan: (data: any) => {
    const rawPan = data?.panNumber || data?.maskedPan || '';
    const maskedPan = data?.maskedPan || (rawPan.length >= 6 ? `${rawPan.slice(0, 4)}****${rawPan.slice(-2)}` : rawPan);
    return apiPost(Endpoints.KYC.SAVE_PAN, { ...data, maskedPan });
  },

  saveBank: (data: any) => {
    const rawAcc = data?.accountNumber || data?.maskedAccount || '';
    const maskedAccount = data?.maskedAccount || (rawAcc.length >= 4 ? `••••${rawAcc.slice(-4)}` : rawAcc || '••••');
    return apiPost(Endpoints.KYC.SAVE_BANK, { ...data, maskedAccount });
  },

  verifyBank: (data: {
    bankId: string;
    bankAccount?: string;
    ifsc?: string;
    name?: string;
    phone?: string;
  }): Promise<{
    success: boolean;
    provider?: string;
    environment?: 'sandbox' | 'production';
    isSandbox?: boolean;
    bankVerified: boolean;
    sandboxVerified?: boolean;
    accountStatus?: string;
    accountStatusCode?: string | null;
    referenceId?: string | null;
    nameAtBank?: string | null;
    bankName?: string | null;
    branch?: string | null;
    city?: string | null;
    nameMatchScore?: string | null;
    nameMatchResult?: string | null;
    message?: string;
    onboardingStatus?: any;
  }> =>
    apiPost(Endpoints.KYC.VERIFY_BANK, data),

  saveUpi: (data: any) => {
    const rawUpi = data?.upiId || data?.maskedUpi || '';
    const maskedUpi = data?.maskedUpi || (rawUpi.includes('@') ? `${rawUpi.slice(0, 2)}••••@${rawUpi.split('@')[1]}` : rawUpi);
    return apiPost(Endpoints.KYC.SAVE_UPI, { ...data, maskedUpi });
  },

  verifyUpi: (data: {
    upiId: string;
    name?: string;
    payoutLabel?: string;
    consentAccepted: boolean;
  }): Promise<{
    success: boolean;
    provider?: string;
    environment?: 'sandbox' | 'production';
    isSandbox?: boolean;
    upiVerified: boolean;
    sandboxVerified?: boolean;
    maskedUpi?: string;
    status?: string;
    referenceId?: string | null;
    nameAtBank?: string | null;
    bankAccountMasked?: string | null;
    ifsc?: string | null;
    message?: string;
    onboardingStatus?: any;
  }> =>
    apiPost(Endpoints.KYC.VERIFY_UPI, data),

  saveEmergencyContact: (data: any) =>
    apiPost(Endpoints.KYC.SAVE_EMERGENCY, data),

  acceptTerms: (): Promise<any> =>
    apiPost(Endpoints.KYC.ACCEPT_TERMS, {}),

  resubmit: (data: { updatedDocuments: string[] }): Promise<any> =>
    apiPost(Endpoints.KYC.RESUBMIT, data),
};
