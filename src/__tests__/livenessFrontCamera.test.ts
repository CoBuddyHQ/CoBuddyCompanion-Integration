import { PermissionsAndroid, Platform } from 'react-native';
import { launchCamera } from 'react-native-image-picker';
import { captureFrontSelfie } from '../utils/mediaPicker';
import {
  LIVENESS_CHALLENGE_META,
  createLivenessChallengeState,
  evaluateFrameQuality,
  resolveBackendLivenessOutcome,
  stepLivenessChallenge,
} from '../utils/livenessGuide';

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

describe('Companion front-camera selfie & liveness guidance', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  });

  it('always requests front camera with saveToPhotos=false and includeBase64=false', async () => {
    (launchCamera as jest.Mock).mockResolvedValue({
      assets: [{ uri: 'file:///tmp/comp_selfie.jpg', type: 'image/jpeg', fileName: 'comp_selfie.jpg' }],
    });

    const res = await captureFrontSelfie();
    expect(launchCamera).toHaveBeenCalledWith(
      expect.objectContaining({
        cameraType: 'front',
        mediaType: 'photo',
        saveToPhotos: false,
        includeBase64: false,
      }),
    );
    expect(res.asset?.uri).toBe('file:///tmp/comp_selfie.jpg');
  });

  it('never falls back to rear camera when front camera is unavailable', async () => {
    (launchCamera as jest.Mock).mockResolvedValue({
      errorCode: 'camera_unavailable',
      errorMessage: 'Front camera unavailable',
    });

    const res = await captureFrontSelfie();
    expect(launchCamera).toHaveBeenCalledTimes(1);
    expect(res.asset).toBeNull();
    expect(res.frontCameraUnavailable).toBe(true);
    expect(res.error).toMatch(/Rear camera fallback is disabled/i);
  });

  it('validates challenge list, frame quality, and backend-driven verification outcomes', () => {
    expect(Object.keys(LIVENESS_CHALLENGE_META)).toHaveLength(6);
    expect(evaluateFrameQuality({ faceCount: 1, faceRatio: 0.45, brightness: 140, sharpness: 0.75, centerX: 0.5, centerY: 0.5 }).passed).toBe(true);
    expect(evaluateFrameQuality({ faceCount: 0, faceRatio: 0, brightness: 140, sharpness: 0.75, centerX: 0.5, centerY: 0.5 }).feedback).toMatch(/No face/i);
    expect(resolveBackendLivenessOutcome({ status: 'verified', isLive: true, sandboxResultOnly: true })).toBe('manual_review_required');
    expect(resolveBackendLivenessOutcome({ status: 'verified', isLive: true, isSandbox: false })).toBe('verified');
  });

  it('advances challenge state machine strictly from live pose and blink transitions', () => {
    const base = {
      faceCount: 1,
      faceRatio: 0.42,
      brightness: 130,
      sharpness: 0.65,
      centerX: 0.5,
      centerY: 0.5,
      yaw: 0,
      pitch: 0,
      roll: 0,
      leftEyeOpen: 0.9,
      rightEyeOpen: 0.9,
    };
    let s = createLivenessChallengeState(['look_straight', 'blink', 'hold_center']);
    for (let i = 0; i < 3; i++) s = stepLivenessChallenge(s, base).state;
    expect(s.currentIndex).toBe(1);
    s = stepLivenessChallenge(s, { ...base, leftEyeOpen: 0.85, rightEyeOpen: 0.85 }).state;
    s = stepLivenessChallenge(s, { ...base, leftEyeOpen: 0.1, rightEyeOpen: 0.1 }).state;
    s = stepLivenessChallenge(s, { ...base, leftEyeOpen: 0.85, rightEyeOpen: 0.85 }).state;
    expect(s.currentIndex).toBe(2);
    // Low light resets hold_center without capturing
    const dim = stepLivenessChallenge(s, { ...base, brightness: 20 });
    expect(dim.shouldCapture).toBe(false);
    expect(dim.state.tone).toBe('warn');
    let captured = false;
    for (let i = 0; i < 4; i++) {
      const r = stepLivenessChallenge(s, base);
      s = r.state;
      captured = r.shouldCapture;
    }
    expect(captured).toBe(true);
  });

  it('keeps native camera active during auto-capture and preserves capture errors on reset', () => {
    const fs = require('fs');
    const path = require('path');
    const modalSource = fs.readFileSync(
      path.resolve(__dirname, '../components/kyc/LiveSelfieCameraModal.tsx'),
      'utf8',
    );
    expect(modalSource).toContain('active={visible && appActive}');
    expect(modalSource).not.toContain('active={visible && appActive && !isCapturing}');
    expect(modalSource).toContain('resetSession(true)');
    expect(modalSource).toContain('if (!preserveError)');
  });
});
