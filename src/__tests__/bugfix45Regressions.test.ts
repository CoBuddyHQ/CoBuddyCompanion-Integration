import { useSafetyStore } from '../store/slices/safetyStore';
import { SafetyService } from '../services/api/services/index';

jest.mock('../services/api/services/index', () => ({
  SafetyService: {
    triggerSos: jest.fn(),
    resolveSos: jest.fn(),
  },
}));

describe('45-bug audit regressions (Companion App)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSafetyStore.setState({
      sosStatus: 'idle',
      sosTriggeredAt: null,
      activeSosId: null,
      error: null,
      timer: { status: 'idle', durationMinutes: 0, startedAt: null, expiresAt: null, sessionId: null },
    });
  });

  it('P0 #03: triggerSOS normalizes id / data.sosId and rejects missing tracking ID honestly', async () => {
    (SafetyService.triggerSos as jest.Mock).mockResolvedValueOnce({ data: { sosId: 'sos-nested-1' } });
    await useSafetyStore.getState().triggerSOS();
    expect(useSafetyStore.getState().activeSosId).toBe('sos-nested-1');

    (SafetyService.triggerSos as jest.Mock).mockResolvedValueOnce({ id: 'sos-id-2' });
    await useSafetyStore.getState().triggerSOS();
    expect(useSafetyStore.getState().activeSosId).toBe('sos-id-2');

    useSafetyStore.setState({ activeSosId: null, sosStatus: 'idle' });
    (SafetyService.triggerSos as jest.Mock).mockResolvedValueOnce({ ok: true });
    await expect(useSafetyStore.getState().triggerSOS()).rejects.toThrow(/tracking ID/i);
    expect(useSafetyStore.getState().activeSosId).toBeNull();
  });

  it('P1 #17 & P2 #30: ServiceAreaMapScreen uses theme textPrimary and VenueMeetingPointDetailScreen avoids handleDirections recenter', () => {
    const fs = require('fs');
    const path = require('path');
    const serviceArea = fs.readFileSync(
      path.join(__dirname, '../screens/profile/ServiceAreaMapScreen.tsx'),
      'utf8',
    );
    expect(serviceArea).not.toContain('color="#fff"');
    expect(serviceArea).not.toContain("hTitle: { fontFamily: fontFamily.interBold, fontSize: 17, color: '#fff' }");

    const sosConfirm = fs.readFileSync(
      path.join(__dirname, '../screens/safety/SOSConfirmationScreen.tsx'),
      'utf8',
    );
    expect(sosConfirm).toContain('tel:112');
    expect(sosConfirm).toContain('barStyle="light-content"');

    const venueDetail = fs.readFileSync(
      path.join(__dirname, '../screens/sessions/VenueMeetingPointDetailScreen.tsx'),
      'utf8',
    );
    expect(venueDetail).not.toContain('onRecenterPress={handleDirections}');
    expect(venueDetail).toContain('Share.share');
  });
});
