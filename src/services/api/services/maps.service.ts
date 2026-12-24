import { apiGet, apiPost } from '../client';

export interface RoutePoint {
  latitude: number;
  longitude: number;
}

export interface ComputeRouteResponse {
  found: boolean;
  distanceMeters: number | null;
  distanceText?: string | null;
  durationSeconds: number | null;
  durationText: string | null;
  encodedPolyline: string | null;
  points: RoutePoint[];
  externalDirectionsUrl?: string;
  cached?: boolean;
  isDemo?: boolean;
}

export const MapsService = {
  getStatus: () => apiGet<any>('/companion/maps/status'),

  autocompletePlaces: (payload: { query: string; lat?: number; lng?: number }) =>
    apiPost<{ suggestions: Array<{ placeId: string; title: string; subtitle: string; description: string }> }>('/companion/maps/places/autocomplete', payload),

  reverseGeocode: (lat: number, lng: number) =>
    apiGet<{ found: boolean; address: string; city?: string | null; area?: string | null; state?: string | null }>(
      `/companion/maps/geocode/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
    ),

  computeRoute: (payload: {
    originLat: number;
    originLng: number;
    destLat: number;
    destLng: number;
    travelMode?: 'DRIVE' | 'WALK' | 'TRANSIT';
  }) => apiPost<ComputeRouteResponse>('/companion/maps/routes', payload),
};
