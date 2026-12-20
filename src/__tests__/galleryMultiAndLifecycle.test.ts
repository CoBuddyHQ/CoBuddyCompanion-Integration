import React from 'react';
import { Alert, Platform } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockLaunchImageLibrary = jest.fn();
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: (...args: any[]) => mockLaunchImageLibrary(...args),
  launchCamera: jest.fn(),
}));

let focusCleanup: (() => void) | undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), canGoBack: () => true }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const ReactLib = require('react');
    ReactLib.useEffect(() => {
      const cleanup = cb();
      if (typeof cleanup === 'function') focusCleanup = cleanup;
      return () => {
        if (typeof cleanup === 'function') cleanup();
      };
    }, []);
  },
}));

jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  return {
    SafeAreaView: ({ children }: any) => ReactLib.createElement('View', null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, fallback?: string) => fallback || k }),
}));
jest.mock('../components/layout/AppHeader', () => 'AppHeader');
jest.mock('../services/api/services/kyc.service', () => ({
  KycService: {
    evaluatePhotoMatch: jest.fn().mockResolvedValue({
      status: 'manual_review',
      message: 'Queued for review',
      photos: [],
    }),
  },
}));

import { pickMultipleMedia } from '../utils/mediaPicker';
import { GalleryPhotoManagerScreen } from '../screens/profile/GalleryPhotoManagerScreen';
import { useProfileStore } from '../store/slices/profileStore';
import { useNotificationBannerStore } from '../services/notifications/notificationBannerStore';

describe('pickMultipleMedia multi-select & validation guards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 35, configurable: true });
  });

  it('passes selectionLimit to Android Photo Picker and filters unsupported, oversized (>=10MB), and duplicate picks', async () => {
    mockLaunchImageLibrary.mockResolvedValue({
      assets: [
        { uri: 'content://media/1', type: 'image/jpeg', fileName: 'one.jpg', fileSize: 1000 },
        { uri: 'content://media/1', type: 'image/jpeg', fileName: 'one.jpg', fileSize: 1000 }, // duplicate
        { uri: 'content://media/2', type: 'image/heic', fileName: 'two.heic', fileSize: 1000 }, // unsupported
        { uri: 'content://media/3', type: 'image/png', fileName: 'exact10.png', fileSize: 10 * 1024 * 1024 }, // ==10MB rejected
        { uri: 'content://media/4', type: 'image/webp', fileName: 'four.webp', fileSize: 2048 },
        { uri: 'content://media/5', type: 'image/jpeg', fileName: 'five.jpg', fileSize: 2048 },
      ],
    });

    const result = await pickMultipleMedia({ selectionLimit: 2 });
    expect(mockLaunchImageLibrary).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: 'photo', selectionLimit: 2 }),
    );
    expect(result.cancelled).toBe(false);
    expect(result.assets).toHaveLength(2);
    expect(result.assets.map((a) => a.name)).toEqual(['one.jpg', 'four.webp']);
    expect(result.skippedDuplicates).toBe(1);
    expect(result.skippedUnsupported).toBe(1);
    expect(result.skippedOversized).toBe(1);
  });

  it('handles cancel and 0 remaining slots cleanly without launching picker', async () => {
    const full = await pickMultipleMedia({ selectionLimit: 0 });
    expect(full.cancelled).toBe(true);
    expect(full.assets).toEqual([]);
    expect(mockLaunchImageLibrary).not.toHaveBeenCalled();

    mockLaunchImageLibrary.mockResolvedValue({ didCancel: true });
    const cancelled = await pickMultipleMedia({ selectionLimit: 4 });
    expect(cancelled.cancelled).toBe(true);
    expect(cancelled.assets).toEqual([]);
  });
});

describe('GalleryPhotoManagerScreen partial failure, retry, lifecycle & cover display', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    focusCleanup = undefined;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 35, configurable: true });
    useNotificationBannerStore.setState({ current: null } as any);
  });

  it('enforces remaining slots, handles partial upload failure + Retry Failed, and suppresses blocking Alert after blur', async () => {
    const initialPhotos = ['https://cdn.example/p1.jpg', 'https://cdn.example/p2.jpg'];
    const mockFetch = jest.fn().mockResolvedValue(undefined);
    const mockUpload = jest
      .fn()
      .mockImplementationOnce(async () => {
        useProfileStore.setState((s) => ({
          profile: { ...(s.profile as any), galleryPhotos: [...(s.profile?.galleryPhotos || []), 'https://cdn.example/p3.jpg'] },
        }));
      })
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockImplementationOnce(async () => {
        useProfileStore.setState((s) => ({
          profile: { ...(s.profile as any), galleryPhotos: [...(s.profile?.galleryPhotos || []), 'https://cdn.example/p4.jpg'] },
        }));
      });

    useProfileStore.setState({
      profile: { id: 'c1', galleryPhotos: initialPhotos } as any,
      fetchProfile: mockFetch,
      uploadGalleryPhoto: mockUpload,
      deleteGalleryPhoto: jest.fn(),
    } as any);

    const alertSpy = jest.spyOn(Alert, 'alert');
    mockLaunchImageLibrary.mockResolvedValue({
      assets: [
        { uri: 'content://media/a', type: 'image/jpeg', fileName: 'a.jpg', fileSize: 1000 },
        { uri: 'content://media/b', type: 'image/jpeg', fileName: 'b.jpg', fileSize: 1000 },
      ],
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(React.createElement(GalleryPhotoManagerScreen));
    });

    // Cover tip should show clean "Photo 1" label rather than raw HTTPS URL
    const textContents = tree.root
      .findAll((n) => String(n.type) === 'Text')
      .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children || '')))
      .join(' | ');
    expect(textContents).toContain('Photo 1');
    expect(textContents).not.toContain('cdn.example/p1');

    // Trigger Add Photo -> Choose from Gallery (up to 7)
    const addBtn = tree.root.findByProps({ accessibilityLabel: 'accessibility.upload_new_photo' });
    act(() => {
      addBtn.props.onPress();
    });
    const addButtons = alertSpy.mock.calls[0]?.[2] as any[];
    const galleryOption = addButtons.find((b) => String(b.text).includes('Choose from Gallery'));
    expect(galleryOption.text).toContain('up to 7');

    alertSpy.mockClear();
    await act(async () => {
      await galleryOption.onPress();
    });

    // 1 succeeded, 1 failed -> inline Retry Failed card shown, no blocking Alert after batch
    expect(mockUpload).toHaveBeenCalledTimes(2);
    expect(alertSpy).not.toHaveBeenCalled();
    const retryText = tree.root
      .findAll((n) => String(n.type) === 'Text')
      .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children || '')))
      .join(' | ');
    expect(retryText).toContain('Retry Failed (1)');

    // Retry Failed uploads only the failed photo and succeeds
    const retryBtn = tree.root.findAllByProps({ accessibilityRole: 'button' }).find((n) =>
      n.findAll((c) => {
        if (String(c.type) !== 'Text') return false;
        const txt = Array.isArray(c.props.children) ? c.props.children.join('') : String(c.props.children || '');
        return txt.includes('Retry Failed (1)');
      }).length > 0,
    );
    expect(retryBtn).toBeDefined();
    await act(async () => {
      await retryBtn!.props.onPress();
    });
    expect(mockUpload).toHaveBeenCalledTimes(3);
    expect(useProfileStore.getState().profile?.galleryPhotos).toHaveLength(4);

    // Navigating away (blur) mid-upload suppresses blocking Alert and posts non-blocking banner
    let resolveSlow!: () => void;
    mockUpload.mockImplementationOnce(
      () => new Promise<void>((res) => { resolveSlow = res; }),
    );
    mockLaunchImageLibrary.mockResolvedValue({
      assets: [{ uri: 'content://media/c', type: 'image/jpeg', fileName: 'c.jpg', fileSize: 1000 }],
    });
    const bannerSpy = jest.spyOn(useNotificationBannerStore.getState(), 'showBanner');
    act(() => {
      addBtn.props.onPress();
    });
    const opt2 = (alertSpy.mock.calls[0]?.[2] as any[]).find((b) => String(b.text).includes('Choose from Gallery'));
    alertSpy.mockClear();

    let pendingUpload!: Promise<void>;
    await act(async () => {
      pendingUpload = opt2.onPress();
    });
    // Simulate user navigating away before slow upload completes
    act(() => {
      focusCleanup?.();
    });
    await act(async () => {
      resolveSlow();
      await pendingUpload;
    });
    expect(alertSpy).not.toHaveBeenCalled();
    expect(bannerSpy).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Gallery Updated' }),
    );

    await act(async () => {
      tree.unmount();
    });
  }, 15000);
});
