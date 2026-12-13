export const TILE_SIZE = 256;
export const MIN_MAP_ZOOM = 10;
export const MAX_MAP_ZOOM = 16;

export interface LatLng {
  latitude: number;
  longitude: number;
}

export const DEFAULT_CITY_COORDS: Record<string, LatLng> = {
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

export function resolveCityViewportCenter(city?: string | null): LatLng {
  const key = String(city || '').trim().toLowerCase();
  if (key && DEFAULT_CITY_COORDS[key]) {
    return DEFAULT_CITY_COORDS[key];
  }
  return { latitude: 23.2599, longitude: 77.4126 };
}

export function clampLatitude(lat: number): number {
  return Math.max(-85.05112878, Math.min(85.05112878, lat));
}

export function normalizeLongitude(lng: number): number {
  let v = lng;
  while (v > 180) v -= 360;
  while (v < -180) v += 360;
  return v;
}

export function latLngToWorldPixel(
  latitude: number,
  longitude: number,
  zoom: number,
): { x: number; y: number } {
  const scale = TILE_SIZE * 2 ** zoom;
  const clampedLat = clampLatitude(latitude);
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((normalizeLongitude(longitude) + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export function worldPixelToLatLng(
  x: number,
  y: number,
  zoom: number,
): LatLng {
  const scale = TILE_SIZE * 2 ** zoom;
  const clampedY = Math.max(0, Math.min(scale, y));
  const longitude = normalizeLongitude((x / scale) * 360 - 180);
  const n = Math.PI - (2 * Math.PI * clampedY) / scale;
  const latitude =
    (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    latitude: Number(clampLatitude(latitude).toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export function radiusKmToPixels(
  radiusKm: number,
  latitude: number,
  zoom: number,
): number {
  const safeKm = Math.max(0.5, Number(radiusKm) || 1);
  const cosLat = Math.max(0.2, Math.cos((clampLatitude(latitude) * Math.PI) / 180));
  const metersPerPixel = (156543.03392 * cosLat) / 2 ** zoom;
  return (safeKm * 1000) / metersPerPixel;
}

export interface TileSpec {
  key: string;
  url: string;
  left: number;
  top: number;
}

export function computeVisibleTiles(
  centerLat: number,
  centerLng: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number,
): TileSpec[] {
  if (viewportWidth <= 0 || viewportHeight <= 0) return [];
  const z = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Math.round(zoom)));
  const maxTiles = 2 ** z;
  const centerPx = latLngToWorldPixel(centerLat, centerLng, z);
  const topLeftX = centerPx.x - viewportWidth / 2;
  const topLeftY = centerPx.y - viewportHeight / 2;

  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + viewportWidth) / TILE_SIZE);
  const minTileY = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
  const maxTileY = Math.min(
    maxTiles - 1,
    Math.floor((topLeftY + viewportHeight) / TILE_SIZE),
  );

  const tiles: TileSpec[] = [];
  for (let tx = minTileX; tx <= maxTileX; tx += 1) {
    const wrappedX = ((tx % maxTiles) + maxTiles) % maxTiles;
    for (let ty = minTileY; ty <= maxTileY; ty += 1) {
      tiles.push({
        key: `${z}-${wrappedX}-${ty}-${tx}`,
        url: `https://a.basemaps.cartocdn.com/dark_all/${z}/${wrappedX}/${ty}.png`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }
  return tiles;
}
