import {
  isValidLatLng,
  radiusKmToRegionDeltas,
  resolveCityViewportCenter,
} from '../components/map/mapGeometry';
import { ProfileService } from '../services/api/services/profile.service';
import { useProfileStore } from '../store/slices/profileStore';

describe('Companion Service Map (Google Maps Platform Unification & Coverage Persistence)', () => {
  it('validates lat/lng bounds and scales Google Maps Region deltas with radiusKm', () => {
    expect(isValidLatLng({ latitude: 23.2599, longitude: 77.4126 })).toBe(true);
    expect(isValidLatLng({ latitude: 95, longitude: 77.4126 })).toBe(false);
    expect(isValidLatLng(null)).toBe(false);

    const d5 = radiusKmToRegionDeltas(5, 23.2599);
    const d15 = radiusKmToRegionDeltas(15, 23.2599);
    expect(d15.latitudeDelta).toBeCloseTo(d5.latitudeDelta * 3, 2);
    expect(d15.longitudeDelta).toBeCloseTo(d5.longitudeDelta * 3, 2);
  });

  it('resolves known cities explicitly and returns null for unknown cities (no invented Delhi fallback)', () => {
    expect(resolveCityViewportCenter('Mumbai')).toEqual({
      latitude: 19.076,
      longitude: 72.8777,
    });
    expect(resolveCityViewportCenter('UnknownCityXYZ')).toBeNull();
    expect(resolveCityViewportCenter(null)).toBeNull();
  });

  it('removes all OpenStreetMap tile URLs from InteractiveSlippyMap and mapGeometry', () => {
    const fs = require('fs');
    const path = require('path');
    const mapComp = fs.readFileSync(
      path.resolve(__dirname, '../components/map/InteractiveSlippyMap.tsx'),
      'utf8',
    );
    const mapGeom = fs.readFileSync(
      path.resolve(__dirname, '../components/map/mapGeometry.ts'),
      'utf8',
    );
    expect(mapComp).not.toContain('tile.openstreetmap.org');
    expect(mapComp).toContain('PROVIDER_GOOGLE');
    expect(mapGeom).not.toContain('tile.openstreetmap.org');
    expect(mapGeom).not.toContain('computeVisibleTiles');
  });

  it('persists travelRadius and serviceCenter through ProfileService.updateAreas', async () => {
    const spy = jest.spyOn(ProfileService, 'updateAreas').mockResolvedValue({
      companionId: 'comp-1',
      displayName: 'Riya',
      maskedPhone: '+91 ••••••1234',
      city: 'Bhopal',
      serviceAreas: ['MP Nagar'],
      categories: ['cafe_conversation'],
      languages: ['Hindi'],
      bio: 'Bio',
      hourlyRate: 700,
      travelRadius: 15,
      serviceCenter: { latitude: 23.2599, longitude: 77.4126, label: 'Bhopal' },
      profileStatus: 'published',
      verificationStatus: 'approved',
      trustScore: 90,
      trustLevel: 'trusted',
      rating: 4.8,
      totalReviews: 2,
      totalSessions: 2,
      isAvailable: true,
      isOnline: true,
      photoUrl: null,
      galleryPhotos: [],
      joinedAt: '2026-01-01T00:00:00Z',
    });

    useProfileStore.getState().clearProfile();
    await useProfileStore.getState().updateProfile({
      travelRadius: 15,
      serviceCenter: { latitude: 23.2599, longitude: 77.4126, label: 'Bhopal' },
    });

    expect(spy).toHaveBeenCalledWith({
      travelRadius: 15,
      latitude: 23.2599,
      longitude: 77.4126,
      centerLabel: 'Bhopal',
    });
    expect(useProfileStore.getState().profile?.travelRadius).toBe(15);
    expect(useProfileStore.getState().profile?.serviceCenter?.latitude).toBe(23.2599);
    spy.mockRestore();
  });
});
