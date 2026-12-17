import { apiClient, apiUpload } from '../client';
import { Endpoints } from '../endpoints';

function extractUri(file: any): string {
  if (typeof file === 'string') return file;
  if (file && typeof file.uri === 'string') return file.uri;
  return '';
}

function isValidMediaUri(uri: string): boolean {
  if (!uri || typeof uri !== 'string') return false;
  return (
    uri.startsWith('content://') ||
    uri.startsWith('file://') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://') ||
    uri.startsWith('data:')
  );
}

function normalizeUploadMeta(
  file: any,
  prefix: string,
  kind: 'image' | 'video' | 'document' = 'image',
): { uri: string; type: string; name: string } {
  const uri = extractUri(file);
  const rawMime = String(file?.type || '').trim().toLowerCase();
  if (kind === 'image' && (rawMime.includes('heic') || rawMime.includes('heif'))) {
    throw new Error('HEIC photos are not supported yet. Please pick a JPG, PNG, or WebP photo.');
  }
  const type =
    rawMime === 'image/jpg'
      ? 'image/jpeg'
      : rawMime || (kind === 'video' ? 'video/mp4' : 'image/jpeg');
  const ext =
    type === 'image/png'
      ? '.png'
      : type === 'image/webp'
        ? '.webp'
        : type === 'application/pdf'
          ? '.pdf'
          : type.startsWith('video/')
            ? type.includes('quicktime') ? '.mov' : '.mp4'
            : '.jpg';
  const rawName = String(file?.name || '').trim();
  const hasAllowedExt = /\.(jpg|jpeg|jfif|png|webp|pdf|mp4|mov)$/i.test(rawName);
  const name = hasAllowedExt ? rawName : `${prefix}_${Date.now()}${ext}`;
  return { uri, type, name };
}

export const UploadsService = {
  uploadProfilePhoto: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid image file provided');
    }

    const meta = normalizeUploadMeta(file, 'profile_photo', 'image');
    const formData = new FormData();
    formData.append('photo', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.PROFILE_PHOTO, formData, 60_000);
  },

  uploadGalleryPhoto: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid image file provided');
    }

    const meta = normalizeUploadMeta(file, 'gallery_photo', 'image');
    const formData = new FormData();
    formData.append('photo', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.GALLERY_PHOTO, formData, 60_000);
  },

  deleteGalleryPhoto: async (photoId: string) => {
    const url = Endpoints.UPLOADS.DELETE_PHOTO.replace(':photoId', photoId);
    const response = await apiClient.delete(url);
    return response.data;
  },

  uploadKycIdentity: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid document file provided');
    }

    const meta = normalizeUploadMeta(file, 'kyc_identity', 'document');
    const formData = new FormData();
    formData.append('document', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.KYC_IDENTITY, formData, 60_000);
  },

  uploadKycSelfie: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid video/photo file provided');
    }

    const meta = normalizeUploadMeta(file, 'kyc_selfie', 'video');
    const formData = new FormData();
    formData.append('video', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.KYC_SELFIE, formData, 60_000);
  },

  uploadKycAddress: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid address proof file provided');
    }

    const meta = normalizeUploadMeta(file, 'kyc_address', 'document');
    const formData = new FormData();
    formData.append('document', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.KYC_ADDRESS, formData, 60_000);
  },

  uploadEvidence: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid evidence file provided');
    }

    const meta = normalizeUploadMeta(file, 'evidence', 'document');
    const formData = new FormData();
    formData.append('document', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.EVIDENCE, formData, 60_000);
  },

  uploadChatPhoto: async (file: any) => {
    const uri = extractUri(file);
    if (!isValidMediaUri(uri)) {
      throw new Error('No valid image file provided');
    }

    const meta = normalizeUploadMeta(file, 'chat', 'image');
    const formData = new FormData();
    formData.append('photo', meta as any);

    return apiUpload<any>(Endpoints.UPLOADS.CHAT_MEDIA, formData, 60_000);
  },
};
