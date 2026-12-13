import { apiGet } from '../client';
import { Endpoints } from '../endpoints';
import { updateAdminConfig } from '../../../config/adminValues';
import { updateDynamicKycContent } from '../../../content/applicationKycContent';

export class MasterDataService {
  private static cachedBundle: any = null;
  private static inFlight: Promise<any> | null = null;
  private static lastFetchedAt = 0;
  private static lastFingerprint = '';
  private static readonly CACHE_TTL_MS = 5 * 60 * 1000;
  private static readonly MIN_REFRESH_INTERVAL_MS = 30 * 1000;

  static async fetchMasterData(refresh = false): Promise<any> {
    const now = Date.now();
    if (MasterDataService.cachedBundle) {
      const age = now - MasterDataService.lastFetchedAt;
      if (!refresh && age < MasterDataService.CACHE_TTL_MS) {
        return MasterDataService.cachedBundle;
      }
      if (refresh && age < MasterDataService.MIN_REFRESH_INTERVAL_MS) {
        return MasterDataService.cachedBundle;
      }
    }

    if (MasterDataService.inFlight) {
      return MasterDataService.inFlight;
    }

    const masterUrl = refresh ? `${Endpoints.MASTER_DATA.BUNDLE}?refresh=1` : Endpoints.MASTER_DATA.BUNDLE;
    const configUrl = refresh ? `${Endpoints.CONFIG.GET_ALL}?refresh=1` : Endpoints.CONFIG.GET_ALL;

    const task = (async () => {
      try {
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

        if (
          merged &&
          (merged.cities ||
            merged.interests ||
            merged.systemConfig ||
            merged.adminConfig ||
            'maintenanceMode' in merged ||
            'isMaintenanceMode' in merged ||
            'forceUpdateAndroid' in merged ||
            'minVersionAndroid' in merged)
        ) {
          MasterDataService.cachedBundle = merged;
          MasterDataService.lastFetchedAt = Date.now();
          let nextFingerprint = '';
          try {
            nextFingerprint = JSON.stringify(merged);
          } catch {
            nextFingerprint = String(Date.now());
          }
          if (nextFingerprint !== MasterDataService.lastFingerprint) {
            MasterDataService.lastFingerprint = nextFingerprint;
            updateAdminConfig(merged);
            updateDynamicKycContent(merged);
          }
          return merged;
        }
        return MasterDataService.cachedBundle;
      } finally {
        MasterDataService.inFlight = null;
      }
    })();

    MasterDataService.inFlight = task;
    return task;
  }

  static getCached(): any {
    return MasterDataService.cachedBundle;
  }
}
