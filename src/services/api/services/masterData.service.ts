import { apiGet } from '../client';
import { Endpoints } from '../endpoints';
import { updateAdminConfig } from '../../../config/adminValues';
import { updateDynamicKycContent } from '../../../content/applicationKycContent';

export class MasterDataService {
  private static cachedBundle: any = null;

  static async fetchMasterData(refresh = true): Promise<any> {
    const masterUrl = refresh ? `${Endpoints.MASTER_DATA.BUNDLE}?refresh=1` : Endpoints.MASTER_DATA.BUNDLE;
    const configUrl = refresh ? `${Endpoints.CONFIG.GET_ALL}?refresh=1` : Endpoints.CONFIG.GET_ALL;

    const [masterRes, configRes] = await Promise.allSettled([
      apiGet<any>(masterUrl),
      apiGet<any>(configUrl),
    ]);

    const rawMaster =
      masterRes.status === 'fulfilled'
        ? (masterRes.value as any)?.data || masterRes.value
        : null;
    const rawConfig =
      configRes.status === 'fulfilled'
        ? (configRes.value as any)?.data || configRes.value
        : null;

    const merged = rawMaster && typeof rawMaster === 'object'
      ? { ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}), ...rawMaster }
      : rawConfig && typeof rawConfig === 'object'
        ? rawConfig
        : null;

    if (merged && (merged.cities || merged.interests || merged.systemConfig || merged.adminConfig)) {
      MasterDataService.cachedBundle = merged;
      updateAdminConfig(merged);
      updateDynamicKycContent(merged);
      return merged;
    }
    return MasterDataService.cachedBundle;
  }

  static getCached(): any {
    return MasterDataService.cachedBundle;
  }
}
