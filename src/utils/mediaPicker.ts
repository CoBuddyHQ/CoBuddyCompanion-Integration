/**
 * CoBuddy Companion App — Media Picker Utility
 * Encapsulates react-native-image-picker + Android/iOS permissions.
 */

import { Platform, PermissionsAndroid, Alert, Linking } from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  MediaType,
  PhotoQuality,
  ImagePickerResponse,
  Asset,
} from 'react-native-image-picker';

export interface PickedMedia {
  uri: string;
  type?: string;
  name?: string;
  fileSize?: number;
}

export type PickerMode = 'camera' | 'gallery';

const getPermissionsForMode = (mode: PickerMode, mediaType: MediaType = 'photo'): string[] => {
  if (mode === 'camera') return [PermissionsAndroid.PERMISSIONS.CAMERA];
  if (Number(Platform.Version) < 33) {
    return [PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE];
  }
  const P = PermissionsAndroid.PERMISSIONS as Record<string, string>;
  if (mediaType === 'video' && P.READ_MEDIA_VIDEO) {
    return [P.READ_MEDIA_VIDEO];
  }
  if (mediaType === 'mixed' && P.READ_MEDIA_VIDEO) {
    return [P.READ_MEDIA_IMAGES, P.READ_MEDIA_VIDEO];
  }
  return [P.READ_MEDIA_IMAGES];
};

async function isGalleryPermissionGranted(perms: string[], mediaType: MediaType = 'photo'): Promise<boolean> {
  const checks = await Promise.all(perms.map((p) => PermissionsAndroid.check(p as any).catch(() => false)));
  if (checks.every(Boolean)) return true;
  const P = PermissionsAndroid.PERMISSIONS as Record<string, string>;
  if (Number(Platform.Version) >= 34 && mediaType !== 'video' && P.READ_MEDIA_VISUAL_USER_SELECTED) {
    return await PermissionsAndroid.check(P.READ_MEDIA_VISUAL_USER_SELECTED as any).catch(() => false);
  }
  return false;
}

export async function requestPickerPermission(
  mode: PickerMode,
  mediaType: MediaType = 'photo',
): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const perms = getPermissionsForMode(mode, mediaType);
    const alreadyGranted =
      mode === 'camera'
        ? await PermissionsAndroid.check(perms[0] as any)
        : await isGalleryPermissionGranted(perms, mediaType);
    if (alreadyGranted) return true;

    const isCamera = mode === 'camera';
    const P = PermissionsAndroid.PERMISSIONS as Record<string, string>;
    let allGranted = false;
    let permanentlyDenied = false;

    if (perms.length === 1) {
      const result = await PermissionsAndroid.request(perms[0] as any, {
        title: isCamera ? 'Camera Permission' : 'Photos & Media Permission',
        message: isCamera
          ? 'CoBuddy Companion needs camera access to take a clear photo.'
          : 'CoBuddy Companion needs access to your photos or videos.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      });
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        allGranted = true;
      } else if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        permanentlyDenied = true;
      }
    } else {
      const results = await PermissionsAndroid.requestMultiple(perms as any);
      allGranted = perms.every((p) => (results as any)[p] === PermissionsAndroid.RESULTS.GRANTED);
      permanentlyDenied = perms.some(
        (p) => (results as any)[p] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
      );
    }

    if (!allGranted && !isCamera && Number(Platform.Version) >= 34 && P.READ_MEDIA_VISUAL_USER_SELECTED) {
      allGranted = await PermissionsAndroid.check(P.READ_MEDIA_VISUAL_USER_SELECTED as any).catch(() => false);
    }
    if (allGranted) return true;

    if (permanentlyDenied) {
      Alert.alert(
        'Permission Required',
        `CoBuddy Companion needs ${isCamera ? 'Camera' : 'Photos & Media'} permission. Enable it in Settings to continue.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
        ],
      );
    } else {
      Alert.alert(
        `${isCamera ? 'Camera' : 'Photos'} Permission Denied`,
        `Please allow ${isCamera ? 'Camera' : 'Photos & Media'} access when prompted so you can attach a file.`,
        [{ text: 'OK' }],
      );
    }
    return false;
  } catch {
    return false;
  }
}

export async function pickMedia(
  mode: PickerMode,
  options?: {
    mediaType?: MediaType;
    quality?: PhotoQuality;
    videoQuality?: 'low' | 'medium' | 'high';
    durationLimit?: number;
    cameraType?: 'front' | 'back';
    saveToPhotos?: boolean;
  },
): Promise<PickedMedia | null> {
  const requestedMediaType = options?.mediaType ?? ('photo' as MediaType);
  // Android 13+ (API 33+) uses the system Photo Picker for photo selection without storage permission prompts.
  const useAndroidSystemPhotoPicker =
    mode === 'gallery' &&
    Platform.OS === 'android' &&
    Number(Platform.Version) >= 33 &&
    requestedMediaType === 'photo';
  if (!useAndroidSystemPhotoPicker) {
    const granted = await requestPickerPermission(mode, requestedMediaType);
    if (!granted) return null;
  }

  const pickerOptions = {
    mediaType: requestedMediaType,
    quality: options?.quality ?? 0.8,
    maxWidth: 1600,
    maxHeight: 1600,
    videoQuality: options?.videoQuality ?? 'medium',
    durationLimit: options?.durationLimit ?? 15,
    cameraType: options?.cameraType ?? 'back',
    saveToPhotos: options?.saveToPhotos ?? false,
    includeBase64: false,
  };

  try {
    const response: ImagePickerResponse =
      mode === 'camera'
        ? await launchCamera(pickerOptions)
        : await launchImageLibrary(pickerOptions);

    if (response.didCancel) return null;
    if (response.errorCode) {
      Alert.alert('Error', response.errorMessage || 'Failed to select media');
      return null;
    }

    if (response.assets && response.assets.length > 0) {
      const asset: Asset = response.assets[0];
      if (!asset.uri) return null;

      const rawMime = String(asset.type || '').trim().toLowerCase();
      const isVideo = requestedMediaType === 'video' || rawMime.startsWith('video/');
      if (!isVideo && (rawMime.includes('heic') || rawMime.includes('heif'))) {
        Alert.alert('Unsupported Format', 'Please choose a JPG, PNG, or WebP photo (HEIC is not supported yet).');
        return null;
      }
      const mime =
        rawMime === 'image/jpg'
          ? 'image/jpeg'
          : rawMime || (isVideo ? 'video/mp4' : 'image/jpeg');
      const ext =
        mime === 'image/png'
          ? '.png'
          : mime === 'image/webp'
            ? '.webp'
            : isVideo
              ? mime.includes('quicktime') ? '.mov' : '.mp4'
              : '.jpg';
      const rawName = (asset.fileName || '').trim();
      const lowerName = rawName.toLowerCase();
      const hasAllowedExt = /\.(jpg|jpeg|jfif|png|webp|mp4|mov)$/.test(lowerName);
      const normalizedName = hasAllowedExt ? rawName : `upload_${Date.now()}${ext}`;

      return {
        uri: asset.uri,
        type: mime,
        name: normalizedName,
        fileSize: asset.fileSize,
      };
    }
    return null;
  } catch (err: any) {
    if (!err?.message?.includes('cancel')) {
      Alert.alert('Error', 'Could not open camera or gallery. Please try again.');
    }
    return null;
  }
}

export interface MultiPickResult {
  assets: PickedMedia[];
  skippedUnsupported: number;
  skippedOversized: number;
  skippedDuplicates: number;
  cancelled: boolean;
  error?: string;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function normalizeImageAsset(asset: Asset): { media?: PickedMedia; reason?: 'unsupported' | 'oversized' | 'missing' } {
  if (!asset?.uri) return { reason: 'missing' };
  const rawMime = String(asset.type || '').trim().toLowerCase();
  const rawName = (asset.fileName || '').trim();
  const lowerName = rawName.toLowerCase();
  if (
    rawMime.includes('heic') ||
    rawMime.includes('heif') ||
    /\.(heic|heif|gif|bmp|svg|tiff?)$/.test(lowerName)
  ) {
    return { reason: 'unsupported' };
  }
  if (typeof asset.fileSize === 'number' && asset.fileSize >= MAX_IMAGE_BYTES) {
    return { reason: 'oversized' };
  }
  const mime =
    rawMime === 'image/jpg'
      ? 'image/jpeg'
      : rawMime && rawMime.startsWith('image/')
        ? rawMime
        : 'image/jpeg';
  const ext =
    mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
  const hasAllowedExt = /\.(jpg|jpeg|jfif|png|webp)$/.test(lowerName);
  const normalizedName = hasAllowedExt ? rawName : `upload_${Date.now()}_${Math.random().toString(36).slice(2, 6)}${ext}`;
  return {
    media: {
      uri: asset.uri,
      type: mime,
      name: normalizedName,
      fileSize: asset.fileSize,
    },
  };
}

/**
 * Multi-select photo picker for Android Photo Picker (API 33+) & gallery.
 * Enforces `selectionLimit` strictly, validates format & max size (10 MB),
 * and deduplicates repeated picks within the same batch.
 */
export async function pickMultipleMedia(options?: {
  selectionLimit?: number;
  quality?: PhotoQuality;
}): Promise<MultiPickResult> {
  const limit = Math.max(0, Math.floor(options?.selectionLimit ?? 9));
  if (limit === 0) {
    return {
      assets: [],
      skippedUnsupported: 0,
      skippedOversized: 0,
      skippedDuplicates: 0,
      cancelled: true,
    };
  }

  const useAndroidSystemPhotoPicker =
    Platform.OS === 'android' && Number(Platform.Version) >= 33;
  if (!useAndroidSystemPhotoPicker) {
    const granted = await requestPickerPermission('gallery', 'photo');
    if (!granted) {
      return {
        assets: [],
        skippedUnsupported: 0,
        skippedOversized: 0,
        skippedDuplicates: 0,
        cancelled: true,
      };
    }
  }

  try {
    const response: ImagePickerResponse = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: limit,
      quality: options?.quality ?? 0.8,
      maxWidth: 1600,
      maxHeight: 1600,
    });

    if (response.didCancel) {
      return {
        assets: [],
        skippedUnsupported: 0,
        skippedOversized: 0,
        skippedDuplicates: 0,
        cancelled: true,
      };
    }
    if (response.errorCode) {
      return {
        assets: [],
        skippedUnsupported: 0,
        skippedOversized: 0,
        skippedDuplicates: 0,
        cancelled: false,
        error: response.errorMessage || 'Failed to select photos.',
      };
    }

    const rawAssets = Array.isArray(response.assets) ? response.assets : [];
    const accepted: PickedMedia[] = [];
    const seenKeys = new Set<string>();
    let skippedUnsupported = 0;
    let skippedOversized = 0;
    let skippedDuplicates = 0;

    for (const raw of rawAssets) {
      if (accepted.length >= limit) break;
      const parsed = normalizeImageAsset(raw);
      if (!parsed.media) {
        if (parsed.reason === 'unsupported') skippedUnsupported += 1;
        else if (parsed.reason === 'oversized') skippedOversized += 1;
        continue;
      }
      const dedupKey = `${parsed.media.uri}::${parsed.media.fileSize || 0}`;
      if (seenKeys.has(dedupKey)) {
        skippedDuplicates += 1;
        continue;
      }
      seenKeys.add(dedupKey);
      accepted.push(parsed.media);
    }

    return {
      assets: accepted,
      skippedUnsupported,
      skippedOversized,
      skippedDuplicates,
      cancelled: accepted.length === 0 && skippedUnsupported === 0 && skippedOversized === 0,
    };
  } catch (err: any) {
    return {
      assets: [],
      skippedUnsupported: 0,
      skippedOversized: 0,
      skippedDuplicates: 0,
      cancelled: false,
      error: err?.message || 'Could not open gallery. Please try again.',
    };
  }
}


export interface FrontSelfieCaptureResult {
  asset: PickedMedia | null;
  cancelled: boolean;
  permissionDenied: boolean;
  frontCameraUnavailable: boolean;
  error?: string;
}

/**
 * Strictly requests the front-facing selfie camera for Companion KYC verification.
 * - Never falls back to the rear camera if the front camera is unavailable.
 * - Never saves biometric selfies to the device gallery (saveToPhotos: false).
 * - Never returns base64 strings (includeBase64: false).
 */
export async function captureFrontSelfie(options?: {
  quality?: PhotoQuality;
}): Promise<FrontSelfieCaptureResult> {
  const granted = await requestPickerPermission('camera', 'photo');
  if (!granted) {
    return {
      asset: null,
      cancelled: false,
      permissionDenied: true,
      frontCameraUnavailable: false,
      error: 'Camera permission is required to capture a live front-camera selfie.',
    };
  }

  try {
    const response: ImagePickerResponse = await launchCamera({
      mediaType: 'photo',
      cameraType: 'front',
      quality: options?.quality ?? 0.9,
      maxWidth: 1600,
      maxHeight: 1600,
      saveToPhotos: false,
      includeBase64: false,
    });

    if (response.didCancel) {
      return {
        asset: null,
        cancelled: true,
        permissionDenied: false,
        frontCameraUnavailable: false,
      };
    }

    if (response.errorCode) {
      const isUnavailable =
        response.errorCode === 'camera_unavailable' ||
        /front|camera.*unavailable|no camera/i.test(String(response.errorMessage || ''));
      return {
        asset: null,
        cancelled: false,
        permissionDenied: response.errorCode === 'permission',
        frontCameraUnavailable: isUnavailable,
        error: isUnavailable
          ? 'Front-facing camera is unavailable on this device. Rear camera fallback is disabled for identity verification.'
          : response.errorMessage || 'Could not capture front-camera selfie. Please retry.',
      };
    }

    const asset = response.assets?.[0];
    if (!asset?.uri) {
      return {
        asset: null,
        cancelled: false,
        permissionDenied: false,
        frontCameraUnavailable: false,
        error: 'Camera did not return a valid image. Please retry.',
      };
    }

    const rawMime = String(asset.type || '').trim().toLowerCase();
    if (rawMime.includes('heic') || rawMime.includes('heif')) {
      return {
        asset: null,
        cancelled: false,
        permissionDenied: false,
        frontCameraUnavailable: false,
        error: 'Unsupported selfie format (HEIC). Please configure camera output to JPEG.',
      };
    }

    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime || 'image/jpeg';
    const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
    const rawName = (asset.fileName || '').trim();
    const name = /\.(jpg|jpeg|jfif|png|webp)$/i.test(rawName)
      ? rawName
      : `selfie_${Date.now()}${ext}`;

    return {
      asset: {
        uri: asset.uri,
        type: mime,
        name,
        fileSize: asset.fileSize,
      },
      cancelled: false,
      permissionDenied: false,
      frontCameraUnavailable: false,
    };
  } catch (err: any) {
    return {
      asset: null,
      cancelled: false,
      permissionDenied: false,
      frontCameraUnavailable: /unavailable|no camera/i.test(String(err?.message || '')),
      error:
        'Could not open the front-facing camera. Rear camera fallback is disabled for KYC verification.',
    };
  }
}
