/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
jest.mock('../src/navigation/RootNavigator', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/components/system/GitHubUpdatePrompt', () => ({ GitHubUpdatePrompt: () => null }));
jest.mock('../src/services/api/services/masterData.service', () => ({
  MasterDataService: {
    fetchMasterData: jest.fn(async () => ({})),
  },
}));
import App from '../App';

test('renders correctly', async () => {
  let renderer: any;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {
    renderer.unmount();
  });
}, 30000);

