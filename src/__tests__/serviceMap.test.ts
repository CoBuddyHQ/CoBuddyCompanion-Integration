import {
  computeVisibleTiles,
  latLngToWorldPixel,
  radiusKmToPixels,
  resolveCityViewportCenter,
  worldPixelToLatLng,
} from '../components/map/mapGeometry';
import { ProfileService } from '../services/api/services/profile.service';
import { useProfileStore } from '../store/slices/profileStore';

describe('Companion Service Map & Coverage Persistence', () => {
  it('converts coordinates through spherical mercator projection without drift', () => {
    const lat = 23.2599;
    const lng = 77.4126;
    const zoom = 13;
    const px = latLngToWorldPixel(lat, lng, zoom);
    const roundTrip = worldPixelToLatLng(px.x, px.y, zoom);
    expect(Math.abs(roundTrip.latitude - lat)).toBeLessThan(0.001);
    expect(Math.abs(roundTrip.longitude - lng)).toBeLessThan(0.001);
  });

  it('scales geodesic coverage circle larger for larger radiusKm and computes visible tiles', () => {
    const r5 = radiusKmToPixels(5, 23.2599, 12);
    const r15 = radiusKmToPixels(15, 23.2599, 12);
    expect(r15).toBeCloseTo(r5 * 3, 2);

    const tiles = computeVisibleTiles(23.2599, 77.4126, 12, 360, 420);
    expect(tiles.length).toBeGreaterThanOrEqual(4);
    expect(tiles[0].url).toMatch(/^https:\/\/a\.basemaps\.cartocdn\.com\/dark_all\/12\//);
  });

  it('falls back to known city viewport centers without hardcoding unconfirmed pins', () => {
    expect(resolveCityViewportCenter('Mumbai')).toEqual({
      latitude: 19.076,
      longitude: 72.8777,
    });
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
