import { apiGet, apiPost } from '../client';

export interface RoutePoint {
  latitude: number;
  longitude: number;
}

export interface ComputeRouteResponse {
  found: boolean;
  fallbackUsed?: boolean;
  distanceSource?: 'google_routes_v2' | 'haversine_straight_line' | string;
  drivingEtaAvailable?: boolean;
  distanceMeters: number | null;
  distanceText?: string | null;
  straightLineDistanceMeters?: number | null;
  straightLineDistanceText?: string | null;
  durationSeconds: number | null;
  durationText: string | null;
  encodedPolyline: string | null;
  points: RoutePoint[];
  externalDirectionsUrl?: string;
  cached?: boolean;
  isDemo?: boolean;
  quotaExhausted?: boolean;
  reason?: string;
}

export const MapsService = {
  getStatus: () => apiGet<any>('/companion/maps/status'),

  autocompletePlaces: (payload: {
    query: string;
    lat?: number;
    lng?: number;
    radiusMeters?: number;
    sessionToken?: string;
  }) =>
    apiPost<{
      suggestions: Array<{ placeId: string; title: string; subtitle: string; description: string }>;
    }>('/companion/maps/places/autocomplete', payload),

  searchPlaces: (payload: { query: string; lat?: number; lng?: number; maxResults?: number }) =>
    apiPost<{
      places: Array<{ placeId: string; name: string; address: string; latitude: number; longitude: number }>;
    }>('/companion/maps/places/search', payload),

  getPlaceDetails: (payload: { placeId: string; sessionToken?: string }) =>
    apiPost<{
      found: boolean;
      placeId: string;
      name?: string;
      address?: string;
      city?: string | null;
      area?: string | null;
      latitude?: number;
      longitude?: number;
    }>('/companion/maps/places/details', payload),

  forwardGeocode: (address: string) =>
    apiGet<{ found: boolean; address?: string; latitude?: number; longitude?: number; placeId?: string }>(
      `/companion/maps/geocode/forward?address=${encodeURIComponent(address)}`,
    ),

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

  computeRouteMatrix: (payload: {
    origins: RoutePoint[];
    destinations: RoutePoint[];
    travelMode?: 'DRIVE' | 'WALK' | 'TRANSIT';
  }) => apiPost<{ fallbackUsed: boolean; provider: string; elements: any[] }>('/companion/maps/routes/matrix', payload),
};
