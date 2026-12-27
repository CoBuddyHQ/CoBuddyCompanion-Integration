export const MIN_MAP_ZOOM = 10;
export const MAX_MAP_ZOOM = 16;

export interface LatLng {
  latitude: number;
  longitude: number;
}

export function isValidLatLng(coord?: LatLng | null): coord is LatLng {
  return Boolean(
    coord &&
      typeof coord.latitude === 'number' &&
      typeof coord.longitude === 'number' &&
      Number.isFinite(coord.latitude) &&
      Number.isFinite(coord.longitude) &&
      Math.abs(coord.latitude) <= 90 &&
      Math.abs(coord.longitude) <= 180,
  );
}

/**
 * Computes approximate zoom deltas from a coverage radius (km) for react-native-maps Region.
 * Contains zero OpenStreetMap tile math and zero hardcoded fallback city pins.
 */
export function radiusKmToRegionDeltas(
  radiusKm: number,
  latitude: number,
): { latitudeDelta: number; longitudeDelta: number } {
  const safeKm = Math.max(0.5, Number(radiusKm) || 1);
  const cosLat = Math.max(0.2, Math.cos((Math.max(-85, Math.min(85, latitude)) * Math.PI) / 180));
  const latDelta = Math.max(0.012, (safeKm * 2.5) / 111.32);
  const lngDelta = Math.max(0.012, (safeKm * 2.5) / (111.32 * cosLat));
  return {
    latitudeDelta: Number(latDelta.toFixed(5)),
    longitudeDelta: Number(lngDelta.toFixed(5)),
  };
}

/**
 * Known city lookup used ONLY when explicitly matching a user's selected city.
 * Returns null for unknown cities so no invented fallback pin (such as Delhi) is ever shown.
 */
export const KNOWN_CITY_VIEWPORTS: Record<string, LatLng> = {
  bhopal: { latitude: 23.2599, longitude: 77.4126 },
  mumbai: { latitude: 19.076, longitude: 72.8777 },
  delhi: { latitude: 28.6139, longitude: 77.209 },
  'new delhi': { latitude: 28.6139, longitude: 77.209 },
  pune: { latitude: 18.5204, longitude: 73.8567 },
  bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  bangalore: { latitude: 12.9716, longitude: 77.5946 },
  hyderabad: { latitude: 17.385, longitude: 78.4867 },
  indore: { latitude: 22.7196, longitude: 75.8577 },
  jaipur: { latitude: 26.9124, longitude: 75.7873 },
};

export function resolveCityViewportCenter(city?: string | null): LatLng | null {
  const key = String(city || '').trim().toLowerCase();
  if (key && KNOWN_CITY_VIEWPORTS[key]) {
    return KNOWN_CITY_VIEWPORTS[key];
  }
  return null;
}
