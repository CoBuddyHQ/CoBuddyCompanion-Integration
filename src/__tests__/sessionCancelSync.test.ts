import {
  matchesSessionOrRequestId,
  useSessionStore,
} from '../store/slices/sessionStore';

describe('sessionStore real-time cancel & expiry sync', () => {
  beforeEach(() => {
    useSessionStore.setState({
      upcomingSessions: [
        {
          sessionId: 'sess-real-1',
          requestId: 'req-booking-1',
          bookingRef: 'CB-4KPCZLM4',
          status: 'upcoming',
          category: 'shopping',
          customer: {
            customerId: 'cust-1',
            displayInitials: 'A.S.',
            trustScore: 90,
            isVerified: true,
            totalSessionsWithCompanion: 1,
            sessionCountOverall: 2,
            safetyConsent: true,
            identityVerified: true,
          },
          venue: {
            venueId: 'v-1',
            name: 'German Bakery',
            area: 'KP',
            city: 'Pune',
            isApproved: true,
            venueType: 'PUBLIC',
            meetingPoint: '',
            landmark: '',
          },
          scheduledStart: new Date(Date.now() + 3600_000).toISOString(),
          scheduledEnd: new Date(Date.now() + 7200_000).toISOString(),
          durationMinutes: 60,
          language: 'en',
          baseEarning: 1000,
          bonusEarning: 0,
          estimatedTotal: 1000,
          paymentStatus: 'paid',
          safetyTimerActive: false,
          createdAt: new Date().toISOString(),
        } as any,
      ],
      sessionHistory: [],
      activeSession: null,
    });
  });

  it('matches by sessionId, requestId, and CB- bookingRef', () => {
    const s = useSessionStore.getState().upcomingSessions[0];
    expect(matchesSessionOrRequestId(s, 'sess-real-1')).toBe(true);
    expect(matchesSessionOrRequestId(s, 'req-booking-1')).toBe(true);
    expect(matchesSessionOrRequestId(s, 'CB-4KPCZLM4')).toBe(true);
    expect(matchesSessionOrRequestId(s, 'other-id')).toBe(false);
  });

  it('moves session out of upcomingSessions into sessionHistory when cancelled socket event arrives by requestId', () => {
    useSessionStore.getState().applyAuthoritativeSessionClock({
      sessionId: 'sess-real-1',
      requestId: 'req-booking-1',
      status: 'cancelled',
    });

    const state = useSessionStore.getState();
    expect(state.upcomingSessions).toHaveLength(0);
    expect(state.sessionHistory).toHaveLength(1);
    expect(state.sessionHistory[0].status).toBe('cancelled');
  });

  it('also clears activeSession when terminal socket event matches by requestId', () => {
    const active = useSessionStore.getState().upcomingSessions[0];
    useSessionStore.setState({ activeSession: active });

    useSessionStore.getState().applyAuthoritativeSessionClock({
      sessionId: 'req-booking-1',
      status: 'cancelled',
    });

    const state = useSessionStore.getState();
    expect(state.activeSession).toBeNull();
    expect(state.upcomingSessions).toHaveLength(0);
    expect(state.sessionHistory[0].status).toBe('cancelled');
  });
});
