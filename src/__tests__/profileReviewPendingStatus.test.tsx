import React from 'react';
import renderer, { act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('react-native-vector-icons/MaterialIcons', () => {
  const ReactLib = require('react');
  const { Text } = require('react-native');
  return ({ name, color }: any) =>
    ReactLib.createElement(Text, { testID: `icon-${name}`, style: { color } }, name);
});

jest.mock('../services/api/services/kyc.service', () => ({
  KycService: { getKycStatus: jest.fn().mockResolvedValue({ onboardingStatus: {} }) },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: any) => {
      if (key === 'content.application_kyc.ProfileReviewPendingContent.STATUS_ITEMS' && opts?.returnObjects) {
        return [
          { label: 'Application Submitted', status: 'Done', detail: 'Received and queued' },
          { label: 'Under Manual Review', status: 'In Progress', detail: 'Team reviewing' },
          { label: 'Decision & Notification', status: 'Pending', detail: '3-5 business days' },
        ];
      }
      if (opts?.returnObjects) return [];
      return key;
    },
  }),
}));

import { ProfileReviewPendingScreen } from '../screens/application/ProfileReviewPendingScreen';
import { colors } from '../theme/colors';

describe('ProfileReviewPendingScreen status rows regression', () => {
  it('maps Title Case STATUS_ITEMS statuses to valid icons and readable colors', async () => {
    let tree: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        React.createElement(ProfileReviewPendingScreen, {
          navigation: { canGoBack: () => false, goBack: jest.fn(), replace: jest.fn(), navigate: jest.fn() } as any,
          route: { key: 'k', name: 'CPN_057_ProfileReviewPending' } as any,
        }),
      );
    });

    const icons = tree!.root.findAll((node) => typeof node.props?.testID === 'string' && node.props.testID.startsWith('icon-'));
    const iconNames = icons.map((i) => i.props.testID);
    expect(iconNames).toContain('icon-check-circle');
    expect(iconNames).toContain('icon-radio-button-checked');
    expect(iconNames).toContain('icon-radio-button-unchecked');

    const submittedText = tree!.root.findByProps({ children: 'Application Submitted' });
    expect(submittedText.props.style.some((s: any) => s?.color === colors.safetyGreen)).toBe(true);
    const reviewText = tree!.root.findByProps({ children: 'Under Manual Review' });
    expect(reviewText.props.style.some((s: any) => s?.color === colors.gold)).toBe(true);
    const decisionText = tree!.root.findByProps({ children: 'Decision & Notification' });
    expect(decisionText.props.style.some((s: any) => s?.color === colors.textSecondary)).toBe(true);
  });
});
