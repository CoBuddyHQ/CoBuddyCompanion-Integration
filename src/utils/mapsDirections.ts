/**
 * Builds an official Google Maps Directions URL (no API key required).
 * Doc: https://developers.google.com/maps/documentation/urls/get-started
 */
export type DirectionsTravelMode = "transit" | "driving" | "walking";

export interface DirectionsTarget {
  travelMode?: DirectionsTravelMode;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function buildGoogleMapsDirectionsUrl(target: DirectionsTarget): string | null {
  const { latitude, longitude, address, travelMode } = target || {};
  const modeParam = travelMode ? "&travelmode=" + travelMode : "";
  if (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    isValidCoordinatePair(latitude, longitude) &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${latitude},${longitude}`)}${modeParam}`;
  }
  const cleanAddr = typeof address === 'string' ? address.trim() : '';
  if (cleanAddr.length > 0) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddr)}${modeParam}`;
  }
  return null;
}
