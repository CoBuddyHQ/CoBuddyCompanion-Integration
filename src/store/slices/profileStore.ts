/**
 * CoBuddy Companion App — Profile Store (Zustand)
 * ✅ INTEGRATED: Real API calls via ProfileService.
 * Manages the companion's own profile, verification status, and settings.
 * PRIVACY: maskedPhone stored only. Raw phone never persisted.
 */

import { create } from 'zustand';
import type { CompanionProfile, VerificationStatus, ProfileStatus } from '../types/store.types';
import { ProfileService } from '../../services/api/services/profile.service';
import { queryClient } from '../../services/serverState';
import { ENV } from '../../config/env';
import { resolveMediaUrl } from '../../utils/chatMedia';

function normalizeCompanionProfile(profile: CompanionProfile | null): CompanionProfile | null {
  if (!profile) return profile;
  const resolvedPhotoUrl = resolveMediaUrl(profile.photoUrl, ENV.API_BASE_URL) ?? undefined;
  const resolvedGallery = Array.isArray(profile.galleryPhotos)
    ? profile.galleryPhotos
        .map((url) => resolveMediaUrl(url, ENV.API_BASE_URL) || url)
        .filter((url): url is string => Boolean(url))
    : profile.galleryPhotos;
  return {
    ...profile,
    photoUrl: resolvedPhotoUrl || (resolvedGallery && resolvedGallery[0]) || profile.photoUrl,
    galleryPhotos: resolvedGallery,
  };
}

interface ProfileState {
  profile: CompanionProfile | null;
  isLoading: boolean;
  error: string | null;
  lastFetchedAt: number;
  lastMutatedAt: number;

  // ── API Actions ────────────────────────────────────────────────────────────
  fetchProfile: (forceRefresh?: boolean) => Promise<void>;
  toggleAvailability: (isAvailable: boolean) => Promise<void>;
  uploadProfilePhoto: (photo: string | { uri: string; type?: string; name?: string }) => Promise<string>;
  uploadGalleryPhoto: (photo: string | { uri: string; type?: string; name?: string }) => Promise<void>;
  deleteGalleryPhoto: (photoId: string) => Promise<void>;
  
  // ── Local / Partial Update Actions ─────────────────────────────────────────
  setProfile: (profile: CompanionProfile) => void;
  updateVerificationStatus: (status: VerificationStatus) => void;
  updateProfileStatus: (status: ProfileStatus) => void;
  updateAvailability: (isAvailable: boolean) => void;
  updateOnlineStatus: (isOnline: boolean) => void;
  updateTrustScore: (score: number) => void;
  updateRating: (rating: number, totalReviews: number) => void;
  updateProfile: (updates: Partial<CompanionProfile>) => Promise<void>;
  incrementSessionCount: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  isLoading: false,
  error: null,
  lastFetchedAt: 0,
  lastMutatedAt: 0,

  // ── API Actions ────────────────────────────────────────────────────────────
  
  fetchProfile: async (forceRefresh = false) => {
    const state = get();
    const now = Date.now();
    // Skip redundant reloads immediately after a local mutation or when already fresh
    if (state.profile) {
      if (state.lastMutatedAt > 0 && now - state.lastMutatedAt < 4_000) {
        return;
      }
      if (!forceRefresh && now - state.lastFetchedAt < 15_000) {
        return;
      }
    }
    if (!state.profile) {
      set({ isLoading: true, error: null });
    } else {
      set({ error: null });
    }
    try {
      const rawProfile = await ProfileService.getProfile(forceRefresh);
      const profile = normalizeCompanionProfile(rawProfile);
      set({ profile, lastFetchedAt: Date.now() });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load profile' });
    } finally {
      set({ isLoading: false });
    }
  },

  toggleAvailability: async (isAvailable) => {
    // Optimistic update
    get().updateAvailability(isAvailable);
    set({ error: null });
    
    try {
      await ProfileService.toggleAvailability(isAvailable);
    } catch (e: unknown) {
      // Revert on failure
      get().updateAvailability(!isAvailable);
      set({ error: e instanceof Error ? e.message : 'Failed to update availability' });
    }
  },

  uploadProfilePhoto: async (photo: string | { uri: string; type?: string; name?: string }) => {
    try {
      const { UploadsService } = require('../../services/api/services/uploads.service');
      const result = await UploadsService.uploadProfilePhoto(photo);
      const rawUrl =
        result?.photoUrl ||
        result?.url ||
        result?.profile?.photoUrl ||
        result?.data?.photoUrl ||
        result?.data?.url;
      const resolvedUrl = resolveMediaUrl(rawUrl, ENV.API_BASE_URL) || rawUrl;
      if (!resolvedUrl) {
        throw new Error('Upload succeeded but server did not return a profile photo URL');
      }
      const serverProfileCandidate = result?.profile || result?.data?.profile || null;
      const serverProfile =
        serverProfileCandidate && (serverProfileCandidate.companionId || serverProfileCandidate.id)
          ? serverProfileCandidate
          : null;
      const state = get();
      const nextProfile = normalizeCompanionProfile(
        serverProfile
          ? { ...(state.profile || {}), ...serverProfile, photoUrl: resolvedUrl }
          : state.profile
            ? { ...state.profile, photoUrl: resolvedUrl }
            : null,
      );
      if (nextProfile) {
        queryClient.setQueryData(['companion', 'profile'], nextProfile, { persist: true });
        set({ profile: nextProfile, lastFetchedAt: Date.now(), lastMutatedAt: Date.now() });
      }
      return resolvedUrl;
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to upload profile photo' });
      throw e;
    }
  },

  uploadGalleryPhoto: async (photo: string | { uri: string; type?: string; name?: string }) => {
    try {
      const { UploadsService } = require('../../services/api/services/uploads.service');
      const { ProfileService } = require('../../services/api/services/profile.service');
      const result = await UploadsService.uploadGalleryPhoto(photo);
      const photoUrl =
        result?.photoUrl ||
        result?.url ||
        result?.data?.photoUrl ||
        result?.data?.url ||
        (Array.isArray(result?.galleryPhotos)
          ? result.galleryPhotos[result.galleryPhotos.length - 1]
          : undefined) ||
        (Array.isArray(result?.data?.galleryPhotos)
          ? result.data.galleryPhotos[result.data.galleryPhotos.length - 1]
          : undefined) ||
        (typeof result === 'string' ? result : undefined);
      if (!photoUrl) {
        throw new Error('Upload succeeded but server did not return a photo URL');
      }
      const serverGallery: string[] | null = Array.isArray(result?.galleryPhotos)
        ? result.galleryPhotos
        : Array.isArray(result?.data?.galleryPhotos)
          ? result.data.galleryPhotos
          : null;
      const state = get();
      const updatedGallery = serverGallery
        ? serverGallery
        : (() => {
            const currentGallery = state.profile?.galleryPhotos || [];
            if (currentGallery.length >= 9) {
              throw new Error('Gallery limit reached (maximum 9 photos).');
            }
            return currentGallery.includes(photoUrl)
              ? currentGallery
              : [...currentGallery, photoUrl];
          })();

      // Avoid overwriting server gallery rows with client-normalized (e.g. 10.0.2.2) URIs
      // when POST /companion/uploads/gallery already persisted & returned the authoritative list.
      let serverProfile: any = null;
      if (!serverGallery) {
        try {
          serverProfile = await ProfileService.updatePhotos({ galleryPhotos: updatedGallery });
        } catch (e) {
          // Log API call
        }
      }

      const rawNext = serverProfile?.companionId
        ? serverProfile
        : state.profile
          ? { ...state.profile, galleryPhotos: updatedGallery }
          : null;
      const nextProfile = normalizeCompanionProfile(rawNext);
      if (nextProfile) {
        queryClient.setQueryData(['companion', 'profile'], nextProfile, { persist: true });
        set({ profile: nextProfile, lastFetchedAt: Date.now(), lastMutatedAt: Date.now() });
      }
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to upload photo' });
      throw e;
    }
  },

  deleteGalleryPhoto: async (photoId: string) => {
    try {
      const { UploadsService } = require('../../services/api/services/uploads.service');
      const { ProfileService } = require('../../services/api/services/profile.service');
      const isUuidLike = /^[0-9a-zA-Z_-]{16,40}$/.test(photoId) && !photoId.includes('/') && !photoId.includes('.');
      if (isUuidLike) {
        try {
          await UploadsService.deleteGalleryPhoto(photoId);
          await get().fetchProfile(true);
          return;
        } catch {
          // Fall through to profile photo list replacement
        }
      }
      const state = get();
      const currentGallery = state.profile?.galleryPhotos || [];
      const updatedGallery = currentGallery.filter(
        (p) => p !== photoId && !p.includes(photoId),
      );

      let serverProfile: any = null;
      try {
        serverProfile = await ProfileService.updatePhotos({ galleryPhotos: updatedGallery });
      } catch {}

      const rawNext = serverProfile?.companionId
        ? serverProfile
        : state.profile
          ? { ...state.profile, galleryPhotos: updatedGallery }
          : null;
      const nextProfile = normalizeCompanionProfile(rawNext);
      if (nextProfile) {
        queryClient.setQueryData(['companion', 'profile'], nextProfile, { persist: true });
        set({ profile: nextProfile, lastFetchedAt: Date.now(), lastMutatedAt: Date.now() });
      }
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to delete photo' });
      throw e;
    }
  },

  // ── Local Actions ──────────────────────────────────────────────────────────

  setProfile: profile => set({ profile: normalizeCompanionProfile(profile), error: null }),

  updateVerificationStatus: status =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, verificationStatus: status } }
        : state,
    ),

  updateProfileStatus: status =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, profileStatus: status } }
        : state,
    ),

  updateAvailability: isAvailable =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, isAvailable } }
        : state,
    ),

  updateOnlineStatus: isOnline =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, isOnline } }
        : state,
    ),

  updateTrustScore: score =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, trustScore: score } }
        : state,
    ),

  updateRating: (rating, totalReviews) =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, rating, totalReviews } }
        : state,
    ),

  updateProfile: async (updates) => {
    set({ isLoading: true, error: null });
    try {
      let latestProfile: any = null;
      if (updates.displayName !== undefined || updates.city !== undefined || updates.tagline !== undefined) {
        latestProfile = await ProfileService.updateBasic({
          ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}),
          ...(updates.city !== undefined ? { city: updates.city } : {}),
          ...(updates.tagline !== undefined ? { tagline: updates.tagline } : {}),
        });
      }
      if (updates.bio !== undefined) {
        latestProfile = await ProfileService.updateBio({ bio: updates.bio });
      }
      if (updates.languages !== undefined) {
        latestProfile = await ProfileService.updateLanguages({ languages: updates.languages });
      }
      if (updates.categories !== undefined) {
        latestProfile = await ProfileService.updateCategories({ categories: updates.categories });
      }
      if (
        updates.serviceAreas !== undefined ||
        updates.travelRadius !== undefined ||
        updates.serviceCenter !== undefined ||
        updates.willingToTravel !== undefined
      ) {
        latestProfile = await ProfileService.updateAreas({
          ...(updates.serviceAreas !== undefined ? { serviceAreas: updates.serviceAreas } : {}),
          ...(updates.travelRadius !== undefined ? { travelRadius: updates.travelRadius } : {}),
          ...(updates.willingToTravel !== undefined ? { willingToTravel: updates.willingToTravel } : {}),
          ...(updates.serviceCenter
            ? {
                latitude: updates.serviceCenter.latitude,
                longitude: updates.serviceCenter.longitude,
                ...(updates.serviceCenter.label ? { centerLabel: updates.serviceCenter.label } : {}),
              }
            : {}),
        });
      }
      if (updates.hourlyRate !== undefined || updates.sessionDurations !== undefined || (updates as any).sessionDuration !== undefined) {
        const d = (updates as any).sessionDuration ?? updates.sessionDurations?.[0] ?? get().profile?.sessionDuration;
        latestProfile = await ProfileService.updatePricing({
          hourlyRate: updates.hourlyRate ?? get().profile?.hourlyRate ?? 0,
          sessionDuration: d,
          sessionDurations: updates.sessionDurations ?? (d ? [d] : undefined),
        });
      }

      set(state => {
        const nextProfile = latestProfile?.companionId
          ? { ...(state.profile || {}), ...latestProfile, ...updates }
          : state.profile
            ? { ...state.profile, ...updates }
            : (updates as CompanionProfile);
        queryClient.setQueryData(['companion', 'profile'], nextProfile, { persist: true });
        return {
          profile: nextProfile,
          lastFetchedAt: Date.now(),
          lastMutatedAt: Date.now(),
        };
      });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to update profile' });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  incrementSessionCount: () =>
    set(state =>
      state.profile
        ? { profile: { ...state.profile, totalSessions: state.profile.totalSessions + 1 } }
        : state,
    ),

  setLoading: loading => set({ isLoading: loading }),
  setError: error => set({ error }),
  clearProfile: () => set({
    profile: null,
    error: null,
    isLoading: false,
    lastFetchedAt: 0,
    lastMutatedAt: 0,
  }),
}));
