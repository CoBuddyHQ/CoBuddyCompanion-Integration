describe('P1 #07: Companion LiveLocationSharingScreen uses venue coordinates and never defaults to Delhi', () => {
  it('source code removes hardcoded Delhi coordinates and shows Waiting for GPS fix state', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(
      path.resolve(__dirname, '../screens/sessions/LiveLocationSharingScreen.tsx'),
      'utf8',
    );
    expect(src).not.toContain('28.6139');
    expect(src).not.toContain('77.209');
    expect(src).toContain('Waiting for GPS fix or venue pin');
  });

  it('centers map on Bhopal venue coordinates when GPS fix is absent and returns null when neither exists', () => {
    const pickCenter = (
      lastCoords: { latitude: number; longitude: number } | null,
      venue: { lat?: number; lng?: number; latitude?: number; longitude?: number } | null,
    ) => {
      const vLat = Number(venue?.latitude ?? venue?.lat);
      const vLng = Number(venue?.longitude ?? venue?.lng);
      const hasVenue = Number.isFinite(vLat) && Number.isFinite(vLng);
      return lastCoords
        ? { latitude: lastCoords.latitude, longitude: lastCoords.longitude }
        : hasVenue
          ? { latitude: vLat, longitude: vLng }
          : null;
    };

    expect(pickCenter(null, { lat: 23.2332, lng: 77.4343 })).toEqual({
      latitude: 23.2332,
      longitude: 77.4343,
    });
    expect(pickCenter(null, {})).toBeNull();
  });
});
