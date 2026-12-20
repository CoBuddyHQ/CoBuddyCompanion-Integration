import type { NotificationPrefs } from '../store/slices/settingsStore';

export function parseWholeRupees(input: string): number | null {
  return /^[0-9]{1,7}$/.test(input.trim()) ? Number(input.trim()) : null;
}

export function togglePreference(
  baseline: NotificationPrefs,
  edits: Record<string, boolean>,
  key: string,
): Record<string, boolean> {
  if (key === 'safety_alerts') return edits;
  return {...edits, [key]: !(edits[key] ?? baseline[key] ?? true)};
}

export const PROFILE_PHOTO_LIMIT_BYTES = 10 * 1024 * 1024;

const photoExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function validateProfilePhoto(asset: {
  uri?: string;
  type?: string;
  fileName?: string;
  fileSize?: number;
}): {error: 'missing' | 'format' | 'size'} | {uri: string; type: string; extension: string} {
  if (!asset.uri) return {error: 'missing'};

  const format = asset.type?.trim().toLowerCase();
  const suffix = (asset.fileName ?? asset.uri).split(/[?#]/, 1)[0].split('.').pop()?.toLowerCase() ?? '';
  const inferred = /^(jpe?g|jfif)$/.test(suffix) ? 'image/jpeg' : 'image/' + suffix;
  const type = !format || format === 'application/octet-stream'
    ? inferred
    : format === 'image/jpg' ? 'image/jpeg' : format;
  const extension = photoExtensions[type];
  if (typeof extension !== 'string') return {error: 'format'};
  if (asset.fileSize !== undefined && asset.fileSize >= PROFILE_PHOTO_LIMIT_BYTES) return {error: 'size'};
  return {uri: asset.uri, type, extension};
}
