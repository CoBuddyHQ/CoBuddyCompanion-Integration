/**
 * CPN-151 — Edit Basic Profile Screen
 * Lets the companion update their name, tagline, bio, and language preferences.
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, Image,
  StyleSheet, StatusBar, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import AppHeader from '../../components/layout/AppHeader';
import { useProfileStore } from '../../store/slices/profileStore';
import { useAuthStore } from '../../store/slices/authStore';
import { pickMedia, PickerMode } from '../../utils/mediaPicker';
import { resolveMediaUrl } from '../../utils/chatMedia';
import { ENV } from '../../config/env';
import {
  clearPendingCompanionProfileEdit,
  getPendingCompanionProfileEdit,
  PendingCompanionProfileEdit,
  savePendingCompanionProfileEdit,
} from '../../services/pendingProfileEdits';
import { colors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { radius } from '../../theme/radius';
import { Routes } from '../../navigation/routes';
import { useNotificationBannerStore } from '../../services/notifications/notificationBannerStore';
import { useTranslation } from "react-i18next";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name.
  split(' ').
  filter(Boolean).
  slice(0, 2).
  map((n) => n[0].toUpperCase()).
  join('');
}

// ─── Labelled Input ───────────────────────────────────────────────────────────

interface InputProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  hint?: string;
}

const LabelledInput: React.FC<InputProps> = ({
  label, value, onChangeText, placeholder, multiline, maxLength, hint
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={inputStyles.wrap}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[inputStyles.inputWrap, focused && inputStyles.inputWrapFocused]}>
        <TextInput
          style={[inputStyles.input, multiline && inputStyles.inputMulti]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          maxLength={maxLength}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={colors.gold} />
        
      </View>
      <View style={inputStyles.hintRow}>
        {hint ? <Text style={inputStyles.hint}>{hint}</Text> : <View />}
        {maxLength &&
        <Text style={inputStyles.charCount}>{value.length}/{maxLength}</Text>
        }
      </View>
    </View>);

};

const inputStyles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: colors.textSecondary, marginBottom: 7 },
  inputWrap: {
    backgroundColor: '#0D1B2E',
    borderRadius: radius.md,
    borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.md
  },
  inputWrapFocused: { borderColor: colors.gold },
  input: {
    fontFamily: fontFamily.interRegular, fontSize: 14,
    color: colors.textPrimary, paddingVertical: 13, minHeight: 48
  },
  inputMulti: { minHeight: 120, paddingTop: 13 },
  hintRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  hint: { fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.textMuted },
  charCount: { fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.textMuted }
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export function EditBasicProfileScreen(): React.JSX.Element {
  const { t } = useTranslation();

  const navigation = useNavigation<any>();
  const companionId = useAuthStore((s) => s.companionId);
  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);

  // Local editable state — seeded from store
  const [name, setName] = useState(profile?.displayName ?? '');
  const [tagline, setTagline] = useState(profile?.tagline ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [city, setCity] = useState(profile?.city ?? '');
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewPhotoUri, setPreviewPhotoUri] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [pendingSync, setPendingSync] = useState<PendingCompanionProfileEdit | null>(null);
  const isMountedRef = React.useRef(true);
  const isFocusedRef = React.useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      isFocusedRef.current = true;
      useProfileStore.getState().fetchProfile(false);
      return () => {
        isFocusedRef.current = false;
      };
    }, []),
  );

  const serverAvatarUri = resolveMediaUrl(
    profile?.photoUrl || profile?.galleryPhotos?.[0],
    ENV.API_BASE_URL,
  );
  const displayedAvatarUri = previewPhotoUri || serverAvatarUri;

  useEffect(() => {
    setAvatarFailed(false);
  }, [displayedAvatarUri]);

  const handleUploadProfilePhoto = async (mode: PickerMode) => {
    if (uploadingPhoto) return;
    const media = await pickMedia(mode, { mediaType: 'photo', quality: 0.8 });
    if (!media?.uri) return;
    setPreviewPhotoUri(media.uri);
    setAvatarFailed(false);
    setUploadingPhoto(true);
    try {
      const savedUrl = await useProfileStore.getState().uploadProfilePhoto({
        uri: media.uri,
        type: media.type || 'image/jpeg',
        name: media.name || `profile_${Date.now()}.jpg`,
      });
      if (isMountedRef.current) {
        setPreviewPhotoUri(savedUrl);
      }
      if (isMountedRef.current && isFocusedRef.current) {
        Alert.alert(t('alerts.success', 'Success'), t('alerts.photo_uploaded', 'Profile photo updated.'));
      } else {
        useNotificationBannerStore.getState().showBanner({
          id: `profile-photo-${Date.now()}`,
          title: 'Profile Photo Updated',
          body: 'Your profile photo is saved and visible across Home, Profile, and Settings.',
          category: 'profile',
          data: { route: Routes.EDIT_BASIC_PROFILE },
        });
      }
    } catch (e: any) {
      if (isMountedRef.current) setPreviewPhotoUri(null);
      if (isMountedRef.current && isFocusedRef.current) {
        Alert.alert(t('alerts.error', 'Error'), e?.message || 'Unable to upload profile photo.');
      } else {
        useNotificationBannerStore.getState().showBanner({
          id: `profile-photo-err-${Date.now()}`,
          title: 'Profile Photo Upload Failed',
          body: e?.message || 'Unable to upload profile photo.',
          category: 'profile',
          data: { route: Routes.EDIT_BASIC_PROFILE },
        });
      }
    } finally {
      if (isMountedRef.current) setUploadingPhoto(false);
    }
  };

  const handlePickAvatarMenu = () => {
    if (uploadingPhoto) return;
    Alert.alert(
      t('profile.edit_photo', 'Update Profile Photo'),
      t('alerts.choose_an_option', 'Choose an option'),
      [
        { text: t('alerts.take_photo', 'Take Photo'), onPress: () => void handleUploadProfilePhoto('camera') },
        { text: t('alerts.choose_from_gallery', 'Choose from Gallery'), onPress: () => void handleUploadProfilePhoto('gallery') },
        { text: t('profile.manage_gallery', 'Manage Gallery'), onPress: () => navigation.navigate(Routes.GALLERY_PHOTO_MANAGER) },
        { text: t('alerts.cancel', 'Cancel'), style: 'cancel' },
      ],
    );
  };

  useEffect(() => {
    let active = true;
    getPendingCompanionProfileEdit(companionId).then((pending) => {
      if (!active) return;
      setPendingSync(pending);
      if (pending) {
        if (pending.displayName !== undefined) setName(pending.displayName);
        if (pending.tagline !== undefined) setTagline(pending.tagline);
        if (pending.bio !== undefined) setBio(pending.bio);
        if (pending.city !== undefined) setCity(pending.city);
      }
    });
    return () => { active = false; };
  }, [companionId]);

  const languages = profile?.languages ?? ['Hindi', 'English'];
  const initials = getInitials(name);

  // Dirty flag — any field changed or queued offline?
  const isDirty =
    Boolean(pendingSync) ||
    name !== (profile?.displayName ?? '') ||
    tagline !== (profile?.tagline ?? '') ||
    bio !== (profile?.bio ?? '') ||
    city !== (profile?.city ?? '');

  const handleSave = async () => {
    if (loading || !isDirty) return;
    setLoading(true);
    const payload = {
      displayName: name.trim(),
      tagline: tagline.trim(),
      bio: bio.trim(),
      city: city.trim(),
    };
    try {
      await updateProfile(payload);
      await clearPendingCompanionProfileEdit(companionId);
      setPendingSync(null);
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (e: any) {
      const msg = String(e?.message || 'Unable to save profile changes.');
      const isOffline =
        e?.isNetworkError ||
        !e?.response ||
        /network|timeout|connect|unreachable|ECONN/i.test(msg);
      if (isOffline) {
        const queued = await savePendingCompanionProfileEdit(companionId, payload);
        setPendingSync(queued);
        Alert.alert(
          'Pending Sync',
          'Server unreachable. Your edits are marked Pending on this account until the server confirms.',
        );
      } else {
        Alert.alert(t('common.error', 'Error'), msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.rootBg} />
      <AppHeader
        title={t('profile.edit_profile')}
        showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />
      

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {/* ══════════════════════════════════════════
                   AVATAR SECTION
                ══════════════════════════════════════════ */}
          <View style={styles.avatarSection}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('profile.edit_photo', 'Update Profile Photo')}
              activeOpacity={0.85}
              onPress={handlePickAvatarMenu}
              disabled={uploadingPhoto}
              style={styles.avatarWrap}
            >
              <View style={styles.avatar}>
                {displayedAvatarUri && !avatarFailed ? (
                  <Image
                    source={{ uri: displayedAvatarUri }}
                    onError={() => setAvatarFailed(true)}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.avatarText}>{initials}</Text>
                )}
                {uploadingPhoto ? (
                  <View style={styles.avatarUploadingOverlay}>
                    <ActivityIndicator size="small" color={colors.gold} />
                  </View>
                ) : null}
              </View>
              {/* Online dot */}
              <View style={styles.onlineDot} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.editPhotoBtn}
              activeOpacity={0.7}
              disabled={uploadingPhoto}
              onPress={handlePickAvatarMenu}>
              <Icon name="camera-alt" size={14} color={colors.gold} />
              <Text style={styles.editPhotoText}>
                {uploadingPhoto ? 'Uploading...' : ` ${t('profile.edit_photo')} `}
              </Text>
            </TouchableOpacity>
            <Text style={styles.avatarHint}>
               {t('profile.your_profile_photo_must_comply_with_cobuddy_guidelines')} </Text>
          </View>

          {/* ══════════════════════════════════════════
                   FORM
                ══════════════════════════════════════════ */}
          <View style={styles.formSection}>
            {pendingSync ? (
              <View
                accessibilityRole="alert"
                style={{
                  backgroundColor: 'rgba(245,158,11,0.12)',
                  borderWidth: 1,
                  borderColor: colors.softWarning,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                }}>
                <Text style={{ color: colors.softWarning, fontFamily: fontFamily.interSemiBold, fontSize: 13 }}>
                  Pending Server Sync
                </Text>
                <Text style={{ color: colors.textSecondary, fontFamily: fontFamily.interRegular, fontSize: 12, marginTop: 4 }}>
                  Saved offline at {new Date(pendingSync.updatedAt).toLocaleTimeString()}. Tap Save Changes when online to confirm on server.
                </Text>
              </View>
            ) : null}
            <LabelledInput
              label={t('profile.display_name')}
              value={name}
              onChangeText={setName}
              placeholder={t('profile.your_public_display_name')}
              maxLength={30}
              hint={t("content.profile.EditBasicProfileScreen.first_name_or_nickname_only")} />
            

            <LabelledInput
              label={t('profile.tagline')}
              value={tagline}
              onChangeText={setTagline}
              placeholder={t('profile.e_g_explorer_food_enthusiast')}
              maxLength={60}
              hint={t("content.profile.EditBasicProfileScreen.shown_on_your_public_profile")} />
            

            <LabelledInput
              label={t('profile.about_me')}
              value={bio}
              onChangeText={setBio}
              placeholder={t('profile.tell_customers_a_little_about_yourself')}
              multiline
              maxLength={300} />
            

            <LabelledInput
              label={t('profile.city')}
              value={city}
              onChangeText={setCity}
              placeholder={t('profile.your_primary_city')}
              maxLength={40} />
            

            {/* ── Languages (static display + edit link) ── */}
            <View style={styles.staticField}>
              <View style={styles.staticFieldHeader}>
                <Text style={inputStyles.label}> {t('profile.spoken_languages')} </Text>
                <TouchableOpacity accessibilityRole="button" activeOpacity={0.7}
                onPress={() => navigation.navigate(Routes.EDIT_LANGUAGES)}>
                  <Text style={styles.staticFieldLink}> {t('profile.edit')} </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.languageChips}>
                {languages.map((lang) =>
                <View key={lang} style={styles.langChip}>
                    <Icon name="translate" size={12} color={colors.gold} />
                    <Text style={styles.langChipText}>{lang}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* ── Change phone (read-only hint) ── */}
            <TouchableOpacity accessibilityRole="button" style={[styles.staticField, { borderTopWidth: 0 }]}
            onPress={() => Alert.alert(t("alerts.security_restriction"), t("alerts.to_change_your_registered_mobile_number"),


            [{ text: t("alerts.ok") }]
            )} activeOpacity={0.75}>
              <Text style={inputStyles.label}> {t('profile.phone_number')} </Text>
              <View style={styles.phoneRow}>
                <Icon name="lock" size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.phoneText}>
                  {profile?.maskedPhone ?? '+91 ••••••7890'}
                </Text>
                <Icon name="info-outline" size={14} color={colors.gold} style={{ marginLeft: 8 }} />
              </View>
              <Text style={styles.phoneHint}> {t('profile.tap_to_learn_how_to_change_your_number')} </Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ══════════════════════════════════════════
               STICKY SAVE BAR
            ══════════════════════════════════════════ */}
      <View style={styles.stickyBar}>
        {isDirty && !loading &&
        <Text style={styles.unsavedHint}> {t('profile.you_have_unsaved_changes')} </Text>
        }
        <TouchableOpacity accessibilityRole="button"
          style={[styles.saveBtn, !isDirty && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={loading}
          activeOpacity={0.85}
          accessibilityLabel={t("accessibility.save_changes")}>
          {loading ?
          <ActivityIndicator size="small" color={colors.rootBg} /> :

          <>
              <Icon name="check" size={18} color={colors.rootBg} style={{ marginRight: 8 }} />
              <Text style={styles.saveBtnText}> {t('profile.save_changes')} </Text>
            </>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

export default EditBasicProfileScreen;

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.rootBg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },

  // Avatar
  avatarSection: {
    alignItems: 'center', paddingVertical: spacing.xl, marginBottom: spacing.md
  },
  avatarWrap: { position: 'relative', marginBottom: spacing.md },
  avatar: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: '#1A2540',
    borderWidth: 3, borderColor: colors.gold,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: colors.gold, shadowOpacity: 0.25,
    shadowRadius: 10, shadowOffset: { width: 0, height: 0 }
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 44 },
  avatarUploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11,17,32,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fontFamily.interBold, fontSize: 28, color: colors.gold },
  onlineDot: {
    position: 'absolute', bottom: 4, right: 4,
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: colors.safetyGreen,
    borderWidth: 2, borderColor: colors.rootBg
  },
  editPhotoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 6,
    backgroundColor: 'rgba(214,168,79,0.10)',
    borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(214,168,79,0.28)',
    marginBottom: spacing.sm
  },
  editPhotoText: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: colors.gold },
  avatarHint: {
    fontFamily: fontFamily.interRegular, fontSize: 11, color: colors.textMuted,
    textAlign: 'center', maxWidth: 240
  },

  // Form
  formSection: {
    backgroundColor: colors.cardSurface,
    borderRadius: radius.xxl, padding: spacing.lg,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)'
  },

  // Static fields
  staticField: {
    marginBottom: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)'
  },
  staticFieldHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: spacing.sm
  },
  staticFieldLink: { fontFamily: fontFamily.interSemiBold, fontSize: 13, color: colors.gold },
  languageChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(214,168,79,0.10)',
    borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(214,168,79,0.22)',
    paddingHorizontal: 10, paddingVertical: 4
  },
  langChipText: { fontFamily: fontFamily.interMedium, fontSize: 12, color: colors.gold },

  // Phone
  phoneRow: { flexDirection: 'row', alignItems: 'center' },
  phoneText: { fontFamily: fontFamily.interSemiBold, fontSize: 14, color: colors.textSecondary },
  phoneHint: { fontFamily: fontFamily.interRegular, fontSize: 12, color: colors.textMuted },

  // Sticky save bar
  stickyBar: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.rootBg,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)'
  },
  unsavedHint: {
    fontFamily: fontFamily.interRegular, fontSize: 12, color: colors.gold,
    textAlign: 'center', marginBottom: spacing.sm
  },
  saveBtn: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: colors.gold
  },
  saveBtnDisabled: { opacity: 0.55 },
  saveBtnText: { fontFamily: fontFamily.interBold, fontSize: 15, color: colors.rootBg }
});