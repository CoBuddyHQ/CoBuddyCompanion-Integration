import { PermissionsAndroid, Platform } from 'react-native';
import { launchCamera } from 'react-native-image-picker';
import { captureFrontSelfie } from '../utils/mediaPicker';
import {
  LIVENESS_CHALLENGE_META,
  evaluateFrameQuality,
  resolveBackendLivenessOutcome,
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
});
