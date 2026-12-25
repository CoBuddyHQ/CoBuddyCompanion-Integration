import React from 'react';
import { Alert, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import VerificationNavigator from '../navigation/VerificationNavigator';
import { Routes } from '../navigation/routes';
import { verificationEntryRoute } from '../navigation/applicationFlowResolver';
import { SubmitProfileForApprovalScreen } from '../screens/application/SubmitProfileForApprovalScreen';
import { ProfileReviewPendingScreen } from '../screens/application/ProfileReviewPendingScreen';
import { ResubmitVerificationScreen } from '../screens/application/ResubmitVerificationScreen';
import { KycService } from '../services/api/services/kyc.service';
import { ProfileService } from '../services/api/services/profile.service';
import { useApplicationStore } from '../store/slices/applicationStore';
import { useAuthStore } from '../store/slices/authStore';

jest.mock('@react-navigation/stack', () => ({
  createStackNavigator: () => ({ Navigator: 'Navigator', Screen: 'Screen' }),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (callback: Function) => require('react').useEffect(callback, [callback]),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key.split('.').reduce((v, k) => v?.[k], require('../i18n/locales/en.json')) ?? key,
  }),
}));
jest.mock('../components/actions/ActionButton', () => 'ActionButton');
jest.mock('../components/layout/ScreenTopBar', () => 'ScreenTopBar');
jest.mock('../components/cards/GlassCard', () => 'GlassCard');
jest.mock('../utils/mediaPicker', () => ({ pickMedia: async () => ({ uri: 'file://test.jpg' }) }));
jest.mock('../services/api/services/uploads.service', () => ({
  UploadsService: { uploadKycIdentity: async () => ({ url: 'test-document' }) },
}));

const navigation = {
  canGoBack: () => false, dispatch: jest.fn(), reset: jest.fn(), replace: jest.fn(),
};
const props = { route: {} as any, navigation: navigation as any };
let view: renderer.ReactTestRenderer;

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ authStatus: 'applying' });
  useApplicationStore.getState().resetApplication();
  useApplicationStore.setState({
    bankVerified: true,
    experienceCategories: ['social'],
    onboardingStatus: { completedModules: [
      'basic_details', 'bio', 'interests', 'categories', 'languages', 'photo',
      'declaration', 'work_preference', 'service_area', 'service_style', 'public_venue',
      'boundaries', 'government_id', 'selfie', 'address', 'pricing', 'pan', 'bank', 'upi',
    ], bankVerified: true } as any,
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(KycService, 'submit').mockResolvedValue({ success: true });
  jest.spyOn(ProfileService, 'updateCategories').mockResolvedValue({} as any);
  jest.spyOn(ProfileService, 'submitForReview').mockResolvedValue({ profileStatus: 'submitted' });
  jest.spyOn(KycService, 'getKycStatus').mockResolvedValue({
    onboardingStatus: {
      completedModules: [
        'basic_details', 'bio', 'interests', 'categories', 'languages', 'photo',
        'declaration', 'work_preference', 'service_area', 'service_style', 'public_venue',
        'boundaries', 'government_id', 'selfie', 'address', 'pricing', 'pan', 'bank', 'upi',
      ],
      bankVerified: true,
      verificationStatus: 'pending_review',
    },
  });
});

afterEach(async () => {
  await act(async () => { view?.unmount(); });
  jest.restoreAllMocks();
});

async function mount(screen: React.ReactElement) {
  await act(async () => { view = renderer.create(screen); });
}

function button(key: string) {
  const labels = require('../i18n/locales/en.json').accessibility;
  return view.root.findByProps({ accessibilityLabel: labels[key] || 'accessibility.' + key }).props;
}

async function confirmProfile() {
  await mount(<SubmitProfileForApprovalScreen {...props} />);
  expect(button('submit_profile_for_review').disabled).toBe(true);
  await act(async () => button('confirm_profile_accuracy').onPress());
  expect(button('submit_profile_for_review').disabled).toBe(false);
  return button('submit_profile_for_review').onPress;
}

it('enters the review screen once after both requests succeed, even on a double tap', async () => {
  const submit = await confirmProfile();
  await act(async () => { await Promise.all([submit(), submit()]); });
  expect(KycService.submit).toHaveBeenCalledTimes(1);
  expect(ProfileService.submitForReview).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().authStatus).toBe('pending_verification');
  expect(verificationEntryRoute(useApplicationStore.getState())).toBe(Routes.PROFILE_REVIEW_PENDING);
  expect(navigation.dispatch).not.toHaveBeenCalled();
  await act(async () => { view.update(<VerificationNavigator />); });
  const stack = view.root.findByProps({ initialRouteName: Routes.PROFILE_REVIEW_PENDING });
  const Review = stack.findByProps({ name: stack.props.initialRouteName }).props.component;
  await act(async () => { view.update(<Review {...props} />); });
  expect(view.root.findAllByType(Text).some(node => node.props.children === 'Profile Under Review')).toBe(true);
  expect(KycService.getKycStatus).toHaveBeenCalledWith(true);
  expect(useAuthStore.getState().authStatus).toBe('pending_verification');
});

it('keeps a failed submission retryable and never shows a false confirmation', async () => {
  jest.mocked(KycService.submit).mockResolvedValueOnce({ success: false });
  jest.mocked(ProfileService.submitForReview).mockRejectedValueOnce(new Error('offline'));
  const submit = await confirmProfile();
  await act(async () => submit());
  expect(ProfileService.submitForReview).not.toHaveBeenCalled();
  await act(async () => button('submit_profile_for_review').onPress());
  expect(Alert.alert).toHaveBeenCalledTimes(2);
  expect(useApplicationStore.getState().profileSubmittedForApproval).toBe(false);
  expect(useAuthStore.getState().authStatus).toBe('applying');
  await act(async () => button('submit_profile_for_review').onPress());
  expect(useAuthStore.getState().authStatus).toBe('pending_verification');
});

it('clears stale rejection and replaces the existing verification stack after a correction', async () => {
  useAuthStore.setState({ authStatus: 'pending_verification' });
  useApplicationStore.setState({ profileReviewStatus: 'rejected' });
  expect(verificationEntryRoute(useApplicationStore.getState())).toBe(Routes.PROFILE_EDIT_REJECTED);
  const submit = await confirmProfile();
  await act(async () => submit());
  expect(navigation.dispatch).toHaveBeenCalledWith({
    type: 'RESET', payload: { index: 0, routes: [{ name: Routes.PROFILE_REVIEW_PENDING }] },
  });
  expect(verificationEntryRoute(useApplicationStore.getState())).toBe(Routes.PROFILE_REVIEW_PENDING);
});

it('resets to review after a corrected document is accepted', async () => {
  useAuthStore.setState({ authStatus: 'pending_verification' });
  useApplicationStore.setState({ verificationStatus: 'rejected' });
  const resubmit = jest.spyOn(KycService, 'resubmit').mockResolvedValue({ success: true });
  await mount(<ResubmitVerificationScreen {...props} />);
  await act(async () => button('upload_updated_id_front').onPress());
  const camera = jest.mocked(Alert.alert).mock.calls[0][2]![0];
  await act(async () => { await camera.onPress!(); });
  await act(async () => button('confirm_updated_details').onPress());
  await act(async () => button('resubmit_for_review').onPress());
  expect(resubmit).toHaveBeenCalledWith({ updatedDocuments: ['test-document'] });
  expect(navigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: Routes.PROFILE_REVIEW_PENDING }] });
  expect(useApplicationStore.getState().verificationStatus).toBe('pending');
});

it('restores pending review on restart and routes a fresh rejection to corrections', async () => {
  useAuthStore.setState({ authStatus: 'pending_verification' });
  expect(verificationEntryRoute(useApplicationStore.getState())).toBe(Routes.PROFILE_REVIEW_PENDING);
  jest.mocked(KycService.getKycStatus).mockResolvedValue({ onboardingStatus: { verificationStatus: 'rejected' } });
  await mount(<ProfileReviewPendingScreen {...props} />);
  expect(navigation.replace).toHaveBeenCalledWith(Routes.VERIFICATION_REJECTED);
  expect(verificationEntryRoute(useApplicationStore.getState())).toBe(Routes.VERIFICATION_REJECTED);
  expect(useAuthStore.getState().authStatus).toBe('pending_verification');
});

it('keeps review pending when offline and opens the dashboard only after confirmed approval', async () => {
  useAuthStore.setState({ authStatus: 'pending_verification' });
  jest.mocked(KycService.getKycStatus)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ verificationStatus: 'approved' });
  await mount(<ProfileReviewPendingScreen {...props} />);
  expect(useAuthStore.getState().authStatus).toBe('pending_verification');
  await act(async () => button('check_review_status').onPress());
  expect(useAuthStore.getState().authStatus).toBe('active');
  expect(navigation.replace).not.toHaveBeenCalled();
});

it('blocks final submission if a legacy selection exceeds the category limit', async () => {
  useApplicationStore.setState({ experienceCategories: ['a', 'b', 'c', 'd'] });
  await mount(<SubmitProfileForApprovalScreen {...props} />);
  await act(async () => button('confirm_profile_accuracy').onPress());
  expect(button('submit_profile_for_review').disabled).toBe(true);
  expect(KycService.submit).not.toHaveBeenCalled();
  expect(ProfileService.submitForReview).not.toHaveBeenCalled();
});
