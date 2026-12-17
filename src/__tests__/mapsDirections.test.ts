import { buildGoogleMapsDirectionsUrl, isValidCoordinatePair } from '../utils/mapsDirections';

describe('buildGoogleMapsDirectionsUrl', () => {
  it('uses exact coordinate pin including 0,0 without needing an API key', () => {
    expect(buildGoogleMapsDirectionsUrl({ latitude: 28.6139, longitude: 77.209 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=28.6139%2C77.209',
    );
    expect(buildGoogleMapsDirectionsUrl({ latitude: 0, longitude: 0 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=0%2C0',
    );
  });

  it('rejects out-of-range or NaN coordinates and falls back to venue address', () => {
    expect(isValidCoordinatePair(95, 77)).toBe(false);
    expect(isValidCoordinatePair(Number.NaN, 77)).toBe(false);
    expect(
      buildGoogleMapsDirectionsUrl({ latitude: 95, longitude: 77, address: 'Khan Market, Delhi' }),
    ).toBe('https://www.google.com/maps/dir/?api=1&destination=Khan%20Market%2C%20Delhi');
  });

  it('returns null when both pin and address are missing', () => {
    expect(buildGoogleMapsDirectionsUrl({ latitude: null, longitude: null, address: '  ' })).toBeNull();
  });
});
