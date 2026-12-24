import i18next from "i18next"; /**
* GalleryPhotoManagerScreen
* Companion manages their public profile gallery (add, delete, reorder photos).
* Accessed from: CompanionProfileScreen → Gallery section → "Manage".
*/
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, Dimensions, Alert, Image } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useProfileStore } from '../../store/slices/profileStore';
import { KycService } from '../../services/api/services/kyc.service';
import { pickMedia, pickMultipleMedia, PickedMedia } from '../../utils/mediaPicker';
import { useNotificationBannerStore } from '../../services/notifications/notificationBannerStore';
import { Routes } from '../../navigation/routes';
import { resolveMediaUrl } from '../../utils/chatMedia';
import { ENV } from '../../config/env';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { useTranslation } from "react-i18next";

const { width: SCREEN_W } = Dimensions.get('window');
const GRID_PAD = spacing.lg * 2; // total horizontal padding
const GRID_GAP = spacing.sm;
const TILE_SIZE = (SCREEN_W - GRID_PAD - GRID_GAP * 2) / 3;
const MAX_PHOTOS = 9;

// ─── Placeholder colors for mock tiles ───────────────────────────────────────

const TILE_COLORS = ["#334155", "#475569", "#3B4A62", "#2C3A4E", "#42536A", "#37475E", "#2F3E52", "#4B5B73", "#38475C"] as any[];

// ─── Photo Tile ───────────────────────────────────────────────────────────────

type TileMatchStatus = 'matched' | 'mismatch' | 'no_face' | 'manual_review' | 'pending';

interface PhotoTileProps {
  index: number;
  photoRef: string;
  matchStatus?: TileMatchStatus;
  onDelete: () => void;
}

const PhotoTile: React.FC<PhotoTileProps> = ({ index, photoRef, matchStatus, onDelete }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  const [imgFailed, setImgFailed] = React.useState(false);
  const resolvedUri = resolveMediaUrl(photoRef, ENV.API_BASE_URL) || photoRef;
  React.useEffect(() => {
    setImgFailed(false);
  }, [resolvedUri]);
  const isCover = index === 0;
  const isUrl = typeof resolvedUri === 'string' && (resolvedUri.startsWith('http') || resolvedUri.startsWith('file') || resolvedUri.startsWith('data') || resolvedUri.startsWith('content'));
  const colorIdx = photoRef.charCodeAt(photoRef.length - 1) % TILE_COLORS.length;

  return (
    <View style={[styles.tile, { backgroundColor: TILE_COLORS[colorIdx] }]}>
      {isUrl && !imgFailed ? (
        <Image
          source={{ uri: resolvedUri }}
          onError={() => setImgFailed(true)}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <>
          <Icon name="image" size={28} color="rgba(255,255,255,0.22)" />
          {!isUrl && (
            <Text style={styles.tilePhotoLabel} numberOfLines={1}>
              {photoRef.replace(/\.[^.]+$/, '')}
            </Text>
          )}
        </>
      )}

      {/* Cover badge */}
      {isCover &&
      <View style={styles.coverBadge}>
          <Icon name="star" size={9} color={_tc.onGold} />
          <Text style={styles.coverBadgeText}> {t('profile.cover')} </Text>
        </View>
      }

      {/* Delete button (hitSlop brings touch target to 44×44) */}
      <TouchableOpacity accessibilityRole="button"
        style={styles.deleteBtn}
        onPress={onDelete}
        hitSlop={{ top: 11, bottom: 11, left: 11, right: 11 }}
        accessibilityLabel={t("accessibility.delete_photo_num", { num: index + 1 })}>
        <Icon name="close" size={13} color="#fff" />
      </TouchableOpacity>

      {/* Per-photo face-match badge against private live selfie */}
      {(() => {
        const badgeStatus: TileMatchStatus = matchStatus || 'pending';
        return (
          <View
            style={[
              styles.matchPill,
              badgeStatus === 'matched'
                ? styles.matchPillOk
                : badgeStatus === 'manual_review' || badgeStatus === 'pending'
                  ? styles.matchPillReview
                  : styles.matchPillRetry,
            ]}
          >
            <Text style={styles.matchPillText}>
              {badgeStatus === 'matched'
                ? 'Matched'
                : badgeStatus === 'manual_review'
                  ? 'Review'
                  : badgeStatus === 'pending'
                    ? 'Pending'
                    : 'Retake'}
            </Text>
          </View>
        );
      })()}
    </View>);

};

// ─── Upload tile ──────────────────────────────────────────────────────────────

const UploadTile: React.FC<{onPress: () => void;}> = ({ onPress }) => {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.uploadTile} onPress={onPress} activeOpacity={0.75}
    accessibilityLabel={t("accessibility.upload_new_photo")}>
    <Icon name="add-photo-alternate" size={28} color={_tc.gold} />
    <Text style={styles.uploadTileText}> {t('profile.add_photo')} </Text>
  </TouchableOpacity>);

};

// ─── Screen ───────────────────────────────────────────────────────────────────

export function GalleryPhotoManagerScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  const [matchResult, setMatchResult] = useState<any>(null);
  const [checkingMatch, setCheckingMatch] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number; currentName?: string } | null>(null);
  const [failedUploads, setFailedUploads] = useState<Array<{ media: PickedMedia; error: string }>>([]);
  const [statusBanner, setStatusBanner] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const isMountedRef = React.useRef(true);
  const isFocusedRef = React.useRef(true);
  const uploadLockRef = React.useRef(false);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshPhotoMatch = React.useCallback(async () => {
    if (isMountedRef.current) setCheckingMatch(true);
    try {
      const res = await KycService.evaluatePhotoMatch();
      if (isMountedRef.current) setMatchResult(res);
    } catch {
      // Leave previous result untouched on transient failure
    } finally {
      if (isMountedRef.current) setCheckingMatch(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      isFocusedRef.current = true;
      useProfileStore.getState().fetchProfile(false);
      void refreshPhotoMatch();
      return () => {
        isFocusedRef.current = false;
      };
    }, [refreshPhotoMatch])
  );

  // Seed local gallery state from store
  const photos = profile?.galleryPhotos || [];
  const [isProcessing, setIsProcessing] = useState(false);

  const runUploadBatch = React.useCallback(
    async (items: PickedMedia[]) => {
      if (items.length === 0 || uploadLockRef.current || isProcessing) return;
      uploadLockRef.current = true;
      if (isMountedRef.current) {
        setIsProcessing(true);
        setStatusBanner(null);
        setUploadProgress({ done: 0, total: items.length, currentName: items[0]?.name });
      }
      let successCount = 0;
      const failures: Array<{ media: PickedMedia; error: string }> = [];

      for (let i = 0; i < items.length; i += 1) {
        const media = items[i];
        const currentCount = useProfileStore.getState().profile?.galleryPhotos?.length ?? 0;
        if (currentCount >= MAX_PHOTOS) {
          failures.push({ media, error: `Gallery limit (${MAX_PHOTOS} photos) reached.` });
          break;
        }
        if (isMountedRef.current) {
          setUploadProgress({ done: i, total: items.length, currentName: media.name });
        }
        try {
          await useProfileStore.getState().uploadGalleryPhoto({
            uri: media.uri,
            type: media.type || 'image/jpeg',
            name: media.name || `gallery_${Date.now()}_${i}.jpg`,
          });
          successCount += 1;
        } catch (e: any) {
          failures.push({
            media,
            error: e?.message || 'Upload failed. Please retry.',
          });
        }
      }

      if (successCount > 0) {
        void refreshPhotoMatch();
      }

      uploadLockRef.current = false;
      if (isMountedRef.current) {
        setUploadProgress(null);
        setIsProcessing(false);
        setFailedUploads(failures);
      }

      const summary =
        failures.length === 0
          ? `${successCount} ${successCount === 1 ? 'photo' : 'photos'} uploaded to your gallery.`
          : successCount > 0
            ? `${successCount} uploaded, ${failures.length} failed. Tap Retry Failed to upload the rest.`
            : `${failures.length} ${failures.length === 1 ? 'photo' : 'photos'} failed to upload. Tap Retry Failed.`;

      // Never fire a blocking Alert on an unrelated screen if user navigated away mid-upload.
      if (isMountedRef.current && isFocusedRef.current) {
        setStatusBanner({
          tone: failures.length === 0 ? 'success' : successCount > 0 ? 'warning' : 'error',
          text: summary,
        });
      } else {
        useNotificationBannerStore.getState().showBanner({
          id: `gallery-upload-${Date.now()}`,
          title: failures.length === 0 ? 'Gallery Updated' : 'Gallery Upload Needs Retry',
          body: summary,
          category: 'profile',
          data: { route: Routes.GALLERY_PHOTO_MANAGER },
        });
      }
    },
    [isProcessing, refreshPhotoMatch],
  );

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleDelete = (idx: number) => {
    Alert.alert(
      idx === 0 ? t("content.profile.GalleryPhotoManagerScreen.delete_cover_photo") : t("content.profile.GalleryPhotoManagerScreen.delete_photo"),
      idx === 0 ? t("content.profile.GalleryPhotoManagerScreen.the_next_photo_will_become_your_new_cove") : t("content.profile.GalleryPhotoManagerScreen.this_photo_will_be_removed_from_your_gal"),
      [
        { text: t("alerts.cancel"), style: 'cancel' },
        {
          text: t("alerts.delete"), style: 'destructive',
          onPress: async () => {
            setIsProcessing(true);
            try {
              const photoId = photos[idx];
              await useProfileStore.getState().deleteGalleryPhoto(photoId);
              void refreshPhotoMatch();
              if (isMountedRef.current && isFocusedRef.current) {
                setStatusBanner({ tone: 'success', text: 'Photo removed from gallery.' });
              }
            } catch (e: any) {
              if (isMountedRef.current && isFocusedRef.current) {
                Alert.alert(t("alerts.error"), e?.message || 'Failed to delete photo');
              }
            } finally {
              if (isMountedRef.current) setIsProcessing(false);
            }
          },
        },
      ],
    );
  };

  const handleUpload = () => {
    if (isProcessing) return;
    const remainingSlots = Math.max(0, MAX_PHOTOS - photos.length);
    if (remainingSlots <= 0) {
      Alert.alert(
        t('validation.maximum_limit_reached', 'Gallery Full'),
        `You already have ${MAX_PHOTOS}/${MAX_PHOTOS} photos. Remove one to add another.`,
      );
      return;
    }

    Alert.alert(
      t("alerts.add_photo"),
      `Select up to ${remainingSlots} ${remainingSlots === 1 ? 'photo' : 'photos'} (${photos.length}/${MAX_PHOTOS} used).`,
      [
        {
          text: t("alerts.take_photo"),
          onPress: async () => {
            const media = await pickMedia('camera', { mediaType: 'photo' });
            if (!media?.uri) return;
            await runUploadBatch([media]);
          },
        },
        {
          text: remainingSlots > 1 ? `Choose from Gallery (up to ${remainingSlots})` : t("alerts.choose_from_gallery"),
          onPress: async () => {
            const picked = await pickMultipleMedia({ selectionLimit: remainingSlots });
            if (picked.error) {
              if (isMountedRef.current && isFocusedRef.current) {
                Alert.alert(t("alerts.error"), picked.error);
              }
              return;
            }
            if (picked.cancelled) return;

            const skippedNotes: string[] = [];
            if (picked.skippedUnsupported > 0) skippedNotes.push(`${picked.skippedUnsupported} unsupported`);
            if (picked.skippedOversized > 0) skippedNotes.push(`${picked.skippedOversized} over 10 MB`);
            if (picked.skippedDuplicates > 0) skippedNotes.push(`${picked.skippedDuplicates} duplicate`);

            if (picked.assets.length === 0) {
              if (isMountedRef.current && isFocusedRef.current) {
                Alert.alert('No Valid Photos', `Skipped ${skippedNotes.join(', ')}. Please pick JPG, PNG, or WebP photos under 10 MB.`);
              }
              return;
            }

            if (skippedNotes.length > 0 && isMountedRef.current) {
              setStatusBanner({
                tone: 'warning',
                text: `Skipped ${skippedNotes.join(', ')}. Uploading ${picked.assets.length} valid ${picked.assets.length === 1 ? 'photo' : 'photos'}.`,
              });
            }
            await runUploadBatch(picked.assets);
          },
        },
        { text: t("alerts.cancel"), style: 'cancel' },
      ],
    );
  };

  const handleSave = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const canAddMore = photos.length < MAX_PHOTOS;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader
        title={t('profile.manage_gallery')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* ══════════════════════════════════════════
                 INFO BANNER
              ══════════════════════════════════════════ */}
        <View style={styles.infoBanner}>
          <Icon name="tips-and-updates" size={16} color={_tc.gold} style={{ flexShrink: 0 }} />
          <Text style={styles.infoBannerText}>
            {t('profile.you_can_add_up_to')}{' '}
            <Text style={styles.infoBannerBold}>{t('profile.9_photos')}</Text>.{' '}
            {t('profile.high_quality_images_get')}{' '}
            <Text style={styles.infoBannerBold}>{t('profile.60_more_bookings')}</Text>
          </Text>
        </View>

        {/* ══════════════════════════════════════════
                 PHOTO COUNT INDICATOR
              ══════════════════════════════════════════ */}
        <View style={styles.countRow}>
          <Text style={styles.countText}>
            <Text style={styles.countNum}>{photos.length}</Text>
            <Text style={styles.countMuted}> / {MAX_PHOTOS} {t('profile.photos')}</Text>
          </Text>
          <View style={styles.countBar}>
            <View style={[styles.countBarFill, { width: `${photos.length / MAX_PHOTOS * 100}%` }]} />
          </View>
        </View>

        {/* ══════════════════════════════════════════
                 UPLOAD PROGRESS / STATUS / RETRY
              ══════════════════════════════════════════ */}
        {uploadProgress ? (
          <View style={styles.progressCard}>
            <View style={styles.matchHeaderRow}>
              <Icon name="cloud-upload" size={16} color={_tc.gold} />
              <Text style={styles.matchCardTitle}>
                Uploading {Math.min(uploadProgress.done + 1, uploadProgress.total)} of {uploadProgress.total}…
              </Text>
            </View>
            <View style={styles.countBar}>
              <View
                style={[
                  styles.countBarFill,
                  { width: `${Math.round(((uploadProgress.done + 0.35) / Math.max(1, uploadProgress.total)) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.matchCardBody}>
              You can keep browsing — uploads finish without blocking alerts.
            </Text>
          </View>
        ) : null}

        {statusBanner ? (
          <View
            accessibilityRole={statusBanner.tone === 'success' ? 'text' : 'alert'}
            accessibilityLiveRegion="polite"
            style={[
              styles.statusCard,
              statusBanner.tone === 'success'
                ? styles.statusOk
                : statusBanner.tone === 'error'
                  ? styles.statusErr
                  : styles.statusWarn,
            ]}
          >
            <Icon
              name={
                statusBanner.tone === 'success'
                  ? 'check-circle'
                  : statusBanner.tone === 'error'
                    ? 'error-outline'
                    : 'warning-amber'
              }
              size={16}
              color={
                statusBanner.tone === 'success'
                  ? _tc.safetyGreen
                  : statusBanner.tone === 'error'
                    ? _tc.errorRed
                    : _tc.warningAmber
              }
            />
            <Text style={styles.statusCardText}>{statusBanner.text}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Dismiss upload status"
              onPress={() => setStatusBanner(null)}
            >
              <Icon name="close" size={16} color={_tc.textMuted} />
            </TouchableOpacity>
          </View>
        ) : null}

        {failedUploads.length > 0 && !isProcessing ? (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.retryCard}>
            <Text style={styles.retryTitle}>
              {failedUploads.length} {failedUploads.length === 1 ? 'photo' : 'photos'} failed to upload
            </Text>
            <Text style={styles.matchCardBody}>{failedUploads[0]?.error}</Text>
            <View style={styles.retryActions}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.retryBtn}
                onPress={() => void runUploadBatch(failedUploads.map((f) => f.media))}
              >
                <Icon name="refresh" size={15} color={_tc.onGold} />
                <Text style={styles.retryBtnText}>Retry Failed ({failedUploads.length})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.discardBtn}
                onPress={() => setFailedUploads([])}
              >
                <Text style={styles.discardBtnText}>Dismiss</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ══════════════════════════════════════════
                 PRIVATE SELFIE PHOTO MATCH STATUS
              ══════════════════════════════════════════ */}
        {matchResult ? (
          <View style={styles.matchCard}>
            <View style={styles.matchHeaderRow}>
              <Icon
                name={
                  matchResult.status === 'matched'
                    ? 'verified'
                    : matchResult.status === 'retake_required'
                      ? 'warning'
                      : 'face'
                }
                size={16}
                color={
                  matchResult.status === 'matched'
                    ? _tc.safetyGreen
                    : matchResult.status === 'retake_required'
                      ? _tc.softWarning
                      : _tc.gold
                }
              />
              <Text style={styles.matchCardTitle}>
                {matchResult.status === 'matched'
                  ? 'Face Match Verified'
                  : matchResult.status === 'retake_required'
                    ? 'Photo Retake Needed'
                    : matchResult.status === 'not_ready'
                      ? 'Selfie Required First'
                      : 'Photo Review Pending'}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => void refreshPhotoMatch()}
                disabled={checkingMatch}
              >
                <Text style={styles.matchRecheckText}>
                  {checkingMatch ? 'Checking…' : 'Re-check'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.matchCardBody}>
              {matchResult.message ||
                'Your public photos are matched against your private live selfie. Aadhaar KYC never needs to be repeated.'}
            </Text>
          </View>
        ) : null}

        {/* ══════════════════════════════════════════
                 PHOTO GRID
              ══════════════════════════════════════════ */}
        <View style={styles.grid}>
          {photos.map((photo, idx) => {
            const matchEntry = Array.isArray(matchResult?.photos)
              ? matchResult.photos.find((p: any) => p?.url === photo)
              : undefined;
            return (
              <PhotoTile
                key={`${photo}-${idx}`}
                index={idx}
                photoRef={photo}
                matchStatus={matchEntry?.status}
                onDelete={() => handleDelete(idx)}
              />
            );
          })}

          {/* Upload tile (only if slots remain) */}
          {canAddMore && <UploadTile onPress={handleUpload} />}
        </View>

        {/* ══════════════════════════════════════════
                 REORDER HINT
              ══════════════════════════════════════════ */}
        <View style={styles.reorderHint}>
          <Icon name="star-outline" size={14} color={_tc.textMuted} />
          <Text style={styles.reorderHintText}>
            The{' '}
            <Text style={{ color: _tc.gold }}>{t('profile.first_photo')}</Text>{' '}
            {t('profile.will_be_your_cover_image')} Drag-to-reorder is not available yet.
          </Text>
        </View>

        {/* Cover photo tip */}
        {photos.length > 0 &&
        <View style={styles.coverTipRow}>
            <View style={styles.coverBadgeLarge}>
              <Icon name="star" size={12} color={_tc.onGold} />
              <Text style={styles.coverBadgeTextLarge}> {t('profile.cover')} </Text>
            </View>
            <Text style={styles.coverTipText}>
              Photo 1 {t('profile.is_currently_your_cover_photo')}
            </Text>
          </View>
        }

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* ══════════════════════════════════════════
               STICKY BOTTOM BAR
            ══════════════════════════════════════════ */}
      <View style={styles.stickyBar}>
        <TouchableOpacity accessibilityRole="button"
          style={[styles.saveBtn, isProcessing && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={isProcessing}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.save_gallery_changes")}>
          <Icon name="check-circle" size={18} color={_tc.onGold} style={{ marginRight: 8 }} />
          <Text style={styles.saveBtnText}>
            {isProcessing ? t("alerts.processing") : t("profile.done")}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default GalleryPhotoManagerScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: { flex: 1, backgroundColor: _tc.rootBg },
          scroll: { flex: 1 },
          content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

          // Banner
          infoBanner: {
            flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
            borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md
          },
          infoBannerText: {
            fontFamily: fontFamily.interRegular, fontSize: 13,
            color: _tc.textSecondary, lineHeight: 19, flex: 1
          },
          infoBannerBold: { fontFamily: fontFamily.interBold, color: _tc.gold },

          // Count
          countRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.md,
            marginBottom: spacing.md
          },
          countText: { fontFamily: fontFamily.interRegular, fontSize: 13 },
          countNum: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.gold },
          countMuted: { color: _tc.textMuted },
          countBar: {
            flex: 1, height: 4, borderRadius: 2,
            backgroundColor: _tc.elevatedSurface, overflow: 'hidden'
          },
          countBarFill: {
            height: '100%', borderRadius: 2, backgroundColor: _tc.gold
          },

          // Grid
          grid: {
            flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP,
            marginBottom: spacing.md
          },

          // Photo tile
          tile: {
            width: TILE_SIZE, height: TILE_SIZE, borderRadius: radius.lg,
            alignItems: 'center', justifyContent: 'center',
            overflow: 'hidden', position: 'relative',
            borderWidth: 1, borderColor: _tc.hairline
          },
          tilePhotoLabel: {
            fontFamily: fontFamily.interRegular, fontSize: 9,
            color: 'rgba(255,255,255,0.25)', marginTop: 4, maxWidth: TILE_SIZE - 8
          },

          // Cover badge
          coverBadge: {
            position: 'absolute', top: 6, left: 6,
            flexDirection: 'row', alignItems: 'center', gap: 2,
            backgroundColor: _tc.gold, borderRadius: radius.full,
            paddingHorizontal: 6, paddingVertical: 2
          },
          coverBadgeText: { fontFamily: fontFamily.interBold, fontSize: 8, color: _tc.onGold },

          // Delete button
          deleteBtn: {
            position: 'absolute', top: 5, right: 5,
            width: 22, height: 22, borderRadius: 11,
            backgroundColor: 'rgba(0,0,0,0.65)',
            alignItems: 'center', justifyContent: 'center'
          },
          matchPill: {
            position: 'absolute', bottom: 5, left: 5, right: 5,
            borderRadius: radius.full, paddingVertical: 2, paddingHorizontal: 6,
            alignItems: 'center',
          },
          matchPillOk: { backgroundColor: 'rgba(16,185,129,0.88)' },
          matchPillReview: { backgroundColor: 'rgba(214,168,79,0.88)' },
          matchPillRetry: { backgroundColor: 'rgba(239,68,68,0.88)' },
          matchPillText: {
            fontFamily: fontFamily.interBold, fontSize: 9, color: _tc.onGold,
          },
          matchCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.28)',
            padding: spacing.md,
            marginBottom: spacing.md,
          },
          matchHeaderRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            marginBottom: 4,
          },
          matchCardTitle: {
            flex: 1,
            fontFamily: fontFamily.interBold,
            fontSize: 13,
            color: _tc.textPrimary,
          },
          matchRecheckText: {
            fontFamily: fontFamily.interSemiBold,
            fontSize: 12,
            color: _tc.gold,
          },
          matchCardBody: {
            fontFamily: fontFamily.interRegular,
            fontSize: 12,
            lineHeight: 17,
            color: _tc.textSecondary,
          },
          progressCard: {
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.28)',
            padding: spacing.md,
            gap: 8,
            marginBottom: spacing.md,
          },
          statusCard: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderRadius: radius.md,
            borderWidth: 1,
            paddingHorizontal: spacing.md,
            paddingVertical: 10,
            marginBottom: spacing.md,
          },
          statusOk: { backgroundColor: 'rgba(109,214,165,0.10)', borderColor: 'rgba(109,214,165,0.35)' },
          statusWarn: { backgroundColor: 'rgba(230,168,23,0.10)', borderColor: 'rgba(230,168,23,0.35)' },
          statusErr: { backgroundColor: 'rgba(224,82,82,0.10)', borderColor: 'rgba(224,82,82,0.35)' },
          statusCardText: { flex: 1, fontFamily: fontFamily.interMedium, fontSize: 12, color: _tc.textPrimary, lineHeight: 17 },
          retryCard: {
            backgroundColor: 'rgba(224,82,82,0.08)',
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: 'rgba(224,82,82,0.35)',
            padding: spacing.md,
            gap: 8,
            marginBottom: spacing.md,
          },
          retryTitle: { fontFamily: fontFamily.interBold, fontSize: 13, color: _tc.errorRed },
          retryActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
          retryBtn: {
            flexDirection: 'row', alignItems: 'center', gap: 6,
            backgroundColor: _tc.gold, borderRadius: radius.md,
            paddingHorizontal: 12, paddingVertical: 8,
          },
          retryBtnText: { fontFamily: fontFamily.interBold, fontSize: 12, color: _tc.onGold },
          discardBtn: { paddingHorizontal: 10, paddingVertical: 8 },
          discardBtnText: { fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted },

          // Upload tile
          uploadTile: {
            width: TILE_SIZE, height: TILE_SIZE, borderRadius: radius.lg,
            borderWidth: 2, borderColor: 'rgba(214,168,79,0.40)', borderStyle: 'dashed',
            alignItems: 'center', justifyContent: 'center', gap: 4,
            backgroundColor: 'rgba(214,168,79,0.05)'
          },
          uploadTileText: { fontFamily: fontFamily.interSemiBold, fontSize: 11, color: _tc.gold },

          // Reorder hint
          reorderHint: {
            flexDirection: 'row', alignItems: 'flex-start', gap: 6,
            marginBottom: spacing.sm
          },
          reorderHintText: {
            fontFamily: fontFamily.interRegular, fontSize: 12,
            color: _tc.textMuted, flex: 1, lineHeight: 18
          },

          // Cover tip
          coverTipRow: {
            flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: _tc.cardSurface,
            borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(214,168,79,0.18)',
            padding: spacing.sm
          },
          coverBadgeLarge: {
            flexDirection: 'row', alignItems: 'center', gap: 3,
            backgroundColor: _tc.gold, borderRadius: radius.full,
            paddingHorizontal: 8, paddingVertical: 3
          },
          coverBadgeTextLarge: { fontFamily: fontFamily.interBold, fontSize: 10, color: _tc.onGold },
          coverTipText: {
            fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.textSecondary, flex: 1
          },

          // Sticky bar
          stickyBar: {
            paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1, borderTopColor: _tc.hairline
          },
          unsavedHint: {
            fontFamily: fontFamily.interRegular, fontSize: 12, color: _tc.gold,
            textAlign: 'center', marginBottom: spacing.sm
          },
          saveBtn: {
            height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: _tc.gold
          },
          saveBtnDisabled: { opacity: 0.45 },
          saveBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: _tc.onGold }
        });