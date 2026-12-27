import React from 'react';
import { TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import ExperienceCategoriesScreen from '../screens/application/ExperienceCategoriesScreen';
import { AdminConfig, formatCategoryLabel } from '../config/adminValues';
import { useApplicationStore } from '../store/slices/applicationStore';
import { MasterDataService } from '../services/api/services/masterData.service';
import { ProfileService } from '../services/api/services/profile.service';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('../components/actions/ActionButton', () => 'ActionButton');
jest.mock('../components/layout/ScreenTopBar', () => 'ScreenTopBar');
jest.mock('../components/cards/GlassCard', () => 'GlassCard');

const legacy = ['art_culture', 'cafe_conversation', 'city_walk', 'food_experience'];
const catalog = {
  'INT-101': {label: 'Art Galleries', icon: 'palette'},
  'INT-102': {label: 'Board Games', icon: 'category'},
  'INT-103': {label: 'Coffee', icon: 'local-cafe'},
};
const originalCatalog = AdminConfig.categoryDetails;
const originalLimits = AdminConfig.companionCategorySelectionLimits;
let view: renderer.ReactTestRenderer | undefined;
const navigation = {navigate: jest.fn(), canGoBack: () => true, goBack: jest.fn()};
const props = {navigation: navigation as any, route: {} as any};

beforeEach(() => {
  jest.clearAllMocks();
  AdminConfig.categoryDetails = catalog;
  AdminConfig.companionCategorySelectionLimits = {min: 1, max: 3};
  useApplicationStore.getState().resetApplication();
  useApplicationStore.getState().hydrateProfileData({categories: legacy} as any);
  jest.spyOn(MasterDataService, 'fetchMasterData').mockResolvedValue({} as any);
});
afterEach(async () => {
  if (view) await act(async () => view!.unmount());
  view = undefined;
  AdminConfig.categoryDetails = originalCatalog;
  AdminConfig.companionCategorySelectionLimits = originalLimits;
  jest.restoreAllMocks();
});

function tile(label: string) {
  const found = view!.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label);
  if (!found) throw new Error('Missing category tile: ' + label);
  return found.props;
}
function save() { return view!.root.findByType('ActionButton' as any).props; }
async function mount() { await act(async () => {view = renderer.create(<ExperienceCategoriesScreen {...props}/>);}); }

it('replays 4 saved enum categories after login, enables deselection and saves exactly 3', async () => {
  let saved: string[] = [...legacy];
  const update = jest.spyOn(ProfileService, 'updateCategories').mockImplementation(async dto => {
    saved = [...dto.categories];
    return {} as any;
  });
  await mount();
  expect(save().disabled).toBe(true);
  for (const id of legacy) {
    expect(tile(formatCategoryLabel(id)).accessibilityState.checked).toBe(true);
    expect(tile(formatCategoryLabel(id)).disabled).toBe(false);
  }
  expect(tile('Board Games').disabled).toBe(true);
  await act(async () => tile(formatCategoryLabel(legacy[0])).onPress());
  expect(useApplicationStore.getState().experienceCategories).toEqual(legacy.slice(1));
  expect(save().disabled).toBe(false);
  await act(async () => { await save().onPress(); });
  expect(update).toHaveBeenCalledWith({categories: legacy.slice(1)});
  expect(navigation.navigate).toHaveBeenCalledTimes(1);
  // Simulate a fresh store and subsequent profile re-read of the saved server response.
  await act(async () => {view!.unmount(); view = undefined;});
  useApplicationStore.getState().resetApplication();
  useApplicationStore.getState().hydrateProfileData({categories: saved} as any);
  await mount();
  expect(save().disabled).toBe(false);
  expect(useApplicationStore.getState().experienceCategories).toEqual(legacy.slice(1));
});

it('retains corrected selection on server rejection and can retry without navigating early', async () => {
  const update = jest.spyOn(ProfileService, 'updateCategories')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({} as any);
  await mount();
  await act(async () => tile(formatCategoryLabel(legacy[0])).onPress());
  await act(async () => {await save().onPress();});
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(useApplicationStore.getState().experienceCategories).toEqual(legacy.slice(1));
  expect(save().disabled).toBe(false);
  await act(async () => {await save().onPress();});
  expect(update).toHaveBeenCalledTimes(2);
  expect(navigation.navigate).toHaveBeenCalledTimes(1);
});
