import { apiGet } from '../client';
import { Endpoints } from '../endpoints';
import { AdminConfig } from '../../../config/adminValues';
import { MasterDataService as LiveMasterDataService } from './masterData.service';

export const MasterDataService = {
  getLanguages: async () => {
    const bundle = await LiveMasterDataService.fetchMasterData();
    return bundle?.languages ?? [];
  },
  getCities: async () => {
    const bundle = await LiveMasterDataService.fetchMasterData();
    return bundle?.cities ?? [];
  },
  getCategories: async () => {
    const bundle = await LiveMasterDataService.fetchMasterData();
    return bundle?.categories ?? [];
  },
  getInterests: async () => {
    const bundle = await LiveMasterDataService.fetchMasterData();
    return bundle?.interests ?? [];
  },
};

export const ConfigService = {
  getAllConfig: async () => {
    try {
      return await apiGet(`${Endpoints.CONFIG.GET_ALL}?refresh=1`);
    } catch {
      return AdminConfig;
    }
  },
};
