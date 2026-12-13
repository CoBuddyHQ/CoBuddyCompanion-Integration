import { getCurrentDeviceLocation, isValidCoordinates } from '../services/deviceLocation';

describe('Companion native GPS adapter', () => {
  it('never fabricates hardcoded coordinates when native GPS is unavailable', async () => {
    await expect(getCurrentDeviceLocation()).rejects.toMatchObject({
      code: 'UNAVAILABLE',
    });
  });

  it('validates coordinate bounds strictly', () => {
    expect(isValidCoordinates(12.9716, 77.5946)).toBe(true);
    expect(isValidCoordinates(95, 77.5946)).toBe(false);
    expect(isValidCoordinates(12.97, 200)).toBe(false);
    expect(isValidCoordinates(NaN, 77.5)).toBe(false);
  });
});
