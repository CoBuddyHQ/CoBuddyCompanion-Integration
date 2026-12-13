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
  },
): Promise<PickedMedia | null> {
  const requestedMediaType = options?.mediaType ?? ('photo' as MediaType);
  const granted = await requestPickerPermission(mode, requestedMediaType);
  if (!granted) return null;

  const pickerOptions = {
    mediaType: options?.mediaType ?? ('photo' as MediaType),
    quality: options?.quality ?? (0.8 as PhotoQuality),
    videoQuality: options?.videoQuality ?? 'medium',
    durationLimit: options?.durationLimit ?? 15,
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

      return {
        uri: asset.uri,
        type: asset.type || (options?.mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
        name: asset.fileName || `upload_${Date.now()}.${options?.mediaType === 'video' ? 'mp4' : 'jpg'}`,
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
