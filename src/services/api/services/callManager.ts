import { DeviceEventEmitter, PermissionsAndroid, Platform } from 'react-native';
import { SessionsService } from './sessions.service';
import { callAudio, ensureBluetoothConnectPermission } from './callAudio';

export type CallStatus =
  | 'idle'
  | 'ringing_out'
  | 'ringing_in'
  | 'connecting'
  | 'connected'
  | 'ended';

export interface ActiveCallState {
  callId: string | null;
  sessionId: string;
  peerName: string;
  direction: 'outgoing' | 'incoming';
  status: CallStatus;
  isPeerRinging?: boolean;
  iceState?: string;
  startedAtMs: number | null;
  isMuted: boolean;
  isSpeaker: boolean;
  hasAudioStream: boolean;
  endReason?: string;
}

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
];

function loadWebRtc(): any | null {
  try {
    return require('react-native-webrtc');
  } catch {
    return null;
  }
}

async function ensureAudioPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const already = await PermissionsAndroid.check?.(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    if (already) return true;
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    if (granted === undefined) return true;
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

class CompanionCallManager {
  private state: ActiveCallState = {
    callId: null,
    sessionId: '',
    peerName: 'Customer',
    direction: 'outgoing',
    status: 'idle',
    isPeerRinging: false,
    startedAtMs: null,
    isMuted: false,
    isSpeaker: false,
    hasAudioStream: false,
  };

  private listeners = new Set<(state: ActiveCallState) => void>();
  private navHandler: ((screen: 'incoming' | 'active', params: any) => void) | null = null;
  private peerConnection: any = null;
  private localStream: any = null;
  private remoteStream: any = null;
  private pendingIce: any[] = [];
  private pendingOffer: any = null;
  private ringTimeout: ReturnType<typeof setTimeout> | null = null;
  private connectTimeout: ReturnType<typeof setTimeout> | null = null;
  private disconnectedTimer: ReturnType<typeof setTimeout> | null = null;
  private iceRestartAttempted = false;
  private hasStartedConnectedAudio = false;
  private seenSignals = new Set<string>();
  private handledCallIds = new Set<string>();
  private cachedIceServers: any[] | null = null;
  private iceCachedAt = 0;
  private isStartingOutgoing = false;
  private hangUpSub: { remove?: () => void } | null = null;

  constructor() {
    if (Platform.OS === 'android' && DeviceEventEmitter?.addListener) {
      this.hangUpSub = DeviceEventEmitter.addListener('CoBuddyCallHangUp', () => {
        if (this.state.callId) {
          void this.endCall('Call ended');
        }
      });
    }
  }

  private buildForegroundPayload() {
    return {
      route: this.state.status === 'ringing_in' ? 'CPN_207_IncomingCall' : 'CPN_109_InSessionCall',
      callId: this.state.callId,
      sessionId: this.state.sessionId,
      customerName: this.state.peerName,
      direction: this.state.direction,
    };
  }

  resetForLogout() {
    this.isStartingOutgoing = false;
    this.cleanupRtc();
    this.seenSignals.clear();
    this.handledCallIds.clear();
    this.cachedIceServers = null;
    this.iceCachedAt = 0;
    this.emitState({
      callId: null,
      sessionId: '',
      peerName: 'Customer',
      direction: 'outgoing',
      status: 'idle',
      isPeerRinging: false,
      iceState: undefined,
      startedAtMs: null,
      isMuted: false,
      isSpeaker: false,
      hasAudioStream: false,
      endReason: undefined,
    });
  }

  registerNavigationHandler(handler: (screen: 'incoming' | 'active', params: any) => void) {
    this.navHandler = handler;
  }

  getState(): ActiveCallState {
    return { ...this.state };
  }

  subscribe(listener: (state: ActiveCallState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState(patch: Partial<ActiveCallState>) {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private clearTimeoutRef() {
    if (this.ringTimeout) {
      clearTimeout(this.ringTimeout);
      this.ringTimeout = null;
    }
    if (this.connectTimeout) {
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
    if (this.disconnectedTimer) {
      clearTimeout(this.disconnectedTimer);
      this.disconnectedTimer = null;
    }
  }

  private markConnected(hasAudio = true) {
    if (this.connectTimeout) {
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
    if (this.disconnectedTimer) {
      clearTimeout(this.disconnectedTimer);
      this.disconnectedTimer = null;
    }
    const alreadyConnected = this.state.status === 'connected' && this.hasStartedConnectedAudio;
    const startedAtMs = this.state.startedAtMs ?? Date.now();
    if (!alreadyConnected) {
      this.hasStartedConnectedAudio = true;
      callAudio.startCallAudio(this.state.isSpeaker);
      callAudio.startForegroundCall(
        `In call with ${this.state.peerName || 'Customer'}`,
        'Tap to return to call',
        {
          startedAtMs,
          payload: this.buildForegroundPayload(),
        },
      );
    }
    this.emitState({
      status: 'connected',
      hasAudioStream: hasAudio || this.state.hasAudioStream,
      startedAtMs,
      iceState: 'connected',
    });
  }

  private cleanupRtc() {
    this.clearTimeoutRef();
    this.hasStartedConnectedAudio = false;
    callAudio.stopForegroundCall();
    callAudio.stopCallAudio();
    try {
      this.localStream?.getTracks?.()?.forEach?.((t: any) => t.stop?.());
    } catch {}
    try {
      this.remoteStream?.getTracks?.()?.forEach?.((t: any) => t.stop?.());
    } catch {}
    try {
      this.peerConnection?.close?.();
    } catch {}
    this.localStream = null;
    this.remoteStream = null;
    this.peerConnection = null;
    this.pendingIce = [];
    this.pendingOffer = null;
    this.iceRestartAttempted = false;
  }

  private async resolveIceServers(): Promise<any[]> {
    if (this.cachedIceServers && Date.now() - this.iceCachedAt < 5 * 60 * 1000) {
      return this.cachedIceServers;
    }
    try {
      const getter = (SessionsService as any)?.getIceServers;
      if (typeof getter === 'function') {
        const res = await Promise.race([
          getter(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
        ]);
        if (Array.isArray(res?.iceServers) && res.iceServers.length > 0) {
          this.cachedIceServers = res.iceServers;
          this.iceCachedAt = Date.now();
          return res.iceServers;
        }
      }
    } catch (err) {
      console.warn('[CompanionCall] ICE fetch failed, using defaults', err);
    }
    return DEFAULT_ICE_SERVERS;
  }

  private async setupPeerConnection(sessionId: string, callId: string): Promise<any | null> {
    const webrtc = loadWebRtc();
    if (!webrtc?.RTCPeerConnection || !webrtc?.mediaDevices) {
      return null;
    }

    const hasPerm = await ensureAudioPermission();
    if (this.state.callId !== callId) return null;
    if (!hasPerm) {
      this.emitState({ endReason: 'Microphone permission denied' });
      return null;
    }

    await ensureBluetoothConnectPermission().catch(() => false);
    if (this.state.callId !== callId) return null;

    // Switch audio mode BEFORE WebRTC acquires AudioRecord
    callAudio.startCallAudio(this.state.isSpeaker);

    const iceServers = await this.resolveIceServers();
    if (this.state.callId !== callId) return null;
    const pc = new webrtc.RTCPeerConnection({ iceServers });

    pc.onicecandidate = (event: any) => {
      if (event?.candidate && this.state.callId === callId) {
        SessionsService.sendCallSignal(sessionId, {
          callId,
          event: 'webrtc_ice',
          data: event.candidate,
        }).catch((err) => console.warn('[CompanionCall] ICE send failed', err));
      }
    };

    pc.ontrack = (event: any) => {
      if (this.state.callId !== callId) return;
      const stream =
        event?.streams?.[0] ||
        (event?.track && webrtc.MediaStream ? new webrtc.MediaStream([event.track]) : null);
      if (stream || event?.track) {
        if (stream) {
          this.remoteStream = stream;
        }
        this.markConnected(true);
      }
    };

    pc.oniceconnectionstatechange = async () => {
      if (this.state.callId !== callId || !this.peerConnection) return;
      const iceState = pc.iceConnectionState;
      this.emitState({ iceState });
      if (iceState === 'connected' || iceState === 'completed') {
        this.markConnected(true);
      } else if (iceState === 'disconnected') {
        if (!this.disconnectedTimer) {
          this.disconnectedTimer = setTimeout(() => {
            this.disconnectedTimer = null;
            if (this.state.callId === callId && pc.iceConnectionState === 'disconnected') {
              void this.attemptIceRestart(pc, sessionId, callId);
            }
          }, 6000);
        }
      } else if (iceState === 'failed') {
        await this.attemptIceRestart(pc, sessionId, callId);
      }
    };

    pc.onconnectionstatechange = () => {
      if (this.state.callId !== callId) return;
      if (pc.connectionState === 'connected') {
        this.markConnected(true);
      } else if (pc.connectionState === 'failed' && this.iceRestartAttempted) {
        void this.endCall('Audio connection failed');
      }
    };

    let stream: any;
    try {
      stream = await webrtc.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch (err) {
      console.warn('[CompanionCall] getUserMedia failed', err);
      try { pc.close?.(); } catch {}
      this.emitState({ endReason: 'Microphone unavailable' });
      return null;
    }

    if (this.state.callId !== callId) {
      try { stream.getTracks().forEach((track: any) => track.stop?.()); } catch {}
      try { pc.close?.(); } catch {}
      return null;
    }

    this.localStream = stream;
    stream.getTracks().forEach((track: any) => {
      if (track.kind === 'audio') track.enabled = !this.state.isMuted;
      pc.addTrack(track, stream);
    });

    // Assign peerConnection ONLY AFTER local tracks are added (prevents recvonly SDP answer race)
    this.peerConnection = pc;

    this.connectTimeout = setTimeout(() => {
      if (this.state.callId === callId && this.state.status === 'connecting') {
        void this.endCall('Connection timed out');
      }
    }, 25000);

    return pc;
  }

  private async attemptIceRestart(pc: any, sessionId: string, callId: string) {
    if (this.iceRestartAttempted || this.state.callId !== callId) return;
    this.iceRestartAttempted = true;
    try {
      const offer = await pc.createOffer({
        iceRestart: true,
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });
      await pc.setLocalDescription(offer);
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'webrtc_offer',
        data: offer,
      });
    } catch (err) {
      console.warn('[CompanionCall] ICE restart failed', err);
    }
  }

  private async flushPendingIce() {
    const webrtc = loadWebRtc();
    if (!webrtc || !this.peerConnection || !this.pendingIce.length) return;
    const queued = [...this.pendingIce];
    this.pendingIce = [];
    for (const c of queued) {
      try {
        await this.peerConnection.addIceCandidate(new webrtc.RTCIceCandidate(c));
      } catch (err) {
        console.warn('[CompanionCall] addIceCandidate failed', err);
      }
    }
  }

  private async applyOfferAndAnswer(offerSdp: any, sessionId: string, callId: string) {
    const webrtc = loadWebRtc();
    if (!webrtc || !this.peerConnection) return;
    await this.peerConnection.setRemoteDescription(new webrtc.RTCSessionDescription(offerSdp));
    await this.flushPendingIce();
    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);
    await SessionsService.sendCallSignal(sessionId, {
      callId,
      event: 'webrtc_answer',
      data: answer,
    }).catch((err) => console.warn('[CompanionCall] webrtc_answer send failed', err));
  }

  async startOutgoingCall(sessionId: string, customerName = 'Customer') {
    const peerName = customerName && customerName !== 'Unavailable' ? customerName : 'Customer';
    if (
      this.isStartingOutgoing ||
      (this.state.callId && ['ringing_out', 'connecting', 'connected'].includes(this.state.status))
    ) {
      return;
    }
    this.isStartingOutgoing = true;
    try {
      const hasMic = await ensureAudioPermission();
      if (!hasMic) {
        this.emitState({ status: 'ended', endReason: 'Microphone permission required' });
        return;
      }

      this.cleanupRtc();
      const callId = `call_comp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      this.emitState({
        callId,
        sessionId,
        peerName,
        direction: 'outgoing',
        status: 'ringing_out',
        isPeerRinging: false,
        iceState: undefined,
        startedAtMs: null,
        isMuted: false,
        isSpeaker: false,
        hasAudioStream: false,
        endReason: undefined,
      });

      callAudio.startForegroundCall(
        `Calling ${peerName}...`,
        'Voice call — tap to return',
        { payload: this.buildForegroundPayload() },
      );
      try {
        const res = await SessionsService.sendCallSignal(sessionId, {
          callId,
          event: 'call_initiate',
        });
        if (this.state.callId !== callId) return;
        if (res && (res as any).relayed === false) {
          await this.endCall('Unable to reach customer');
          return;
        }
      } catch {
        if (this.state.callId === callId) {
          await this.endCall('Unable to reach customer');
        }
        return;
      }

      this.ringTimeout = setTimeout(() => {
        if (this.state.callId === callId && this.state.status === 'ringing_out') {
          void this.endCall('No answer');
        }
      }, 45000);
    } finally {
      this.isStartingOutgoing = false;
    }
  }

  async acceptIncomingCall() {
    const { callId, sessionId } = this.state;
    if (!callId || !sessionId) return;

    this.clearTimeoutRef();
    callAudio.stopTones();
    this.emitState({ status: 'connecting', isPeerRinging: false, endReason: undefined });

    const pc = await this.setupPeerConnection(sessionId, callId);
    if (this.state.callId !== callId) {
      this.cleanupRtc();
      return;
    }
    if (!pc && loadWebRtc()) {
      await this.endCall(this.state.endReason || 'Microphone permission required');
      return;
    }

    try {
      const res = await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_accept',
      });
      if (this.state.callId !== callId) return;
      if (res && (res as any).relayed === false) {
        await this.endCall('Unable to connect call');
        return;
      }
    } catch {
      if (this.state.callId === callId) {
        await this.endCall('Unable to connect call');
      }
      return;
    }

    if (pc) {
      callAudio.startForegroundCall(
        `Connecting to ${this.state.peerName || 'Customer'}...`,
        'Tap to return to call',
        { payload: this.buildForegroundPayload() },
      );
      if (this.pendingOffer) {
        const offer = this.pendingOffer;
        this.pendingOffer = null;
        await this.applyOfferAndAnswer(offer, sessionId, callId).catch((err) => {
          console.warn('[CompanionCall] applyOfferAndAnswer failed', err);
          if (this.state.callId === callId) void this.endCall('Audio negotiation failed');
        });
      }
    }
  }

  async declineIncomingCall() {
    const { callId, sessionId } = this.state;
    if (callId) this.handledCallIds.add(callId);
    this.cleanupRtc();
    if (callId && sessionId) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_decline',
      }).catch(() => {});
    }
    this.emitState({
      status: 'ended',
      callId: null,
      isPeerRinging: false,
      iceState: undefined,
      endReason: 'Declined',
    });
  }

  async endCall(reason = 'Call ended') {
    const { callId, sessionId } = this.state;
    if (callId) this.handledCallIds.add(callId);
    this.cleanupRtc();
    if (callId && sessionId) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_end',
        data: { reason },
      }).catch(() => {});
    }
    this.emitState({
      status: 'ended',
      callId: null,
      isPeerRinging: false,
      iceState: undefined,
      startedAtMs: null,
      hasAudioStream: false,
      endReason: reason,
    });
  }

  toggleMute(): boolean {
    const nextMuted = !this.state.isMuted;
    try {
      this.localStream?.getAudioTracks?.()?.forEach?.((track: any) => {
        track.enabled = !nextMuted;
      });
    } catch {}
    this.emitState({ isMuted: nextMuted });
    return nextMuted;
  }

  toggleSpeaker(): boolean {
    const nextSpeaker = !this.state.isSpeaker;
    callAudio.setSpeaker(nextSpeaker);
    this.emitState({ isSpeaker: nextSpeaker });
    return nextSpeaker;
  }

  async checkPendingCall() {
    if (['ringing_out', 'ringing_in', 'connecting', 'connected'].includes(this.state.status)) {
      return;
    }
    try {
      const getter = (SessionsService as any)?.getPendingIncomingCall;
      if (typeof getter !== 'function') return;
      const res = await getter();
      const pending = res?.pendingCall;
      if (pending?.callId && !this.handledCallIds.has(pending.callId)) {
        await this.handleInboundSignal(pending);
      }
    } catch {}
  }

  async handleInboundSignal(signal: any) {
    if (!signal?.callId || !signal?.event) return;
    if (signal.fromRole === 'companion') return;

    const dedupSuffix =
      signal.event === 'webrtc_ice'
        ? JSON.stringify(signal.data)
        : signal.event === 'webrtc_offer' || signal.event === 'webrtc_answer'
          ? `${String(signal.data?.sdp || '').length}:${String(signal.data?.sdp || '').slice(0, 64)}:${String(signal.data?.sdp || '').slice(-48)}`
          : '';
    const dedupKey = `${signal.callId}:${signal.event}:${dedupSuffix}`;
    if (this.seenSignals.has(dedupKey)) return;
    this.seenSignals.add(dedupKey);
    if (this.seenSignals.size > 300) {
      const first = this.seenSignals.values().next().value;
      if (first) this.seenSignals.delete(first);
    }

    const sessionId = signal.sessionId || signal.bookingId || this.state.sessionId;
    const webrtc = loadWebRtc();

    switch (signal.event) {
      case 'call_initiate': {
        if (this.handledCallIds.has(signal.callId) || !sessionId) return;
        if (
          signal.expiresAt &&
          Number.isFinite(Date.parse(String(signal.expiresAt))) &&
          Date.parse(String(signal.expiresAt)) <= Date.now()
        ) {
          this.handledCallIds.add(signal.callId);
          return;
        }
        const alreadyBusy =
          this.state.callId &&
          this.state.callId !== signal.callId &&
          ['ringing_out', 'ringing_in', 'connecting', 'connected'].includes(this.state.status);
        if (alreadyBusy) {
          SessionsService.sendCallSignal(sessionId, {
            callId: signal.callId,
            event: 'call_busy',
          }).catch(() => {});
          return;
        }

        this.cleanupRtc();
        this.emitState({
          callId: signal.callId,
          sessionId,
          peerName: signal.fromName || 'Customer',
          direction: 'incoming',
          status: 'ringing_in',
          isPeerRinging: false,
          iceState: undefined,
          startedAtMs: null,
          isMuted: false,
          isSpeaker: false,
          hasAudioStream: false,
          endReason: undefined,
        });
        callAudio.startIncomingRing();
        SessionsService.sendCallSignal(sessionId, {
          callId: signal.callId,
          event: 'call_ringing',
        }).catch(() => {});
        this.ringTimeout = setTimeout(() => {
          if (this.state.callId === signal.callId && this.state.status === 'ringing_in') {
            this.handledCallIds.add(signal.callId);
            this.cleanupRtc();
            SessionsService.sendCallSignal(sessionId, {
              callId: signal.callId,
              event: 'call_missed',
            }).catch(() => {});
            this.emitState({
              status: 'ended',
              callId: null,
              isPeerRinging: false,
              endReason: 'Missed call',
            });
          }
        }, 45000);
        this.navHandler?.('incoming', {
          callId: signal.callId,
          sessionId,
          customerName: signal.fromName || 'Customer',
        });
        break;
      }

      case 'call_ringing': {
        if (this.state.callId !== signal.callId) return;
        if (this.state.status === 'ringing_out' && !this.state.isPeerRinging) {
          callAudio.startOutgoingRingback();
          this.emitState({ isPeerRinging: true });
        }
        break;
      }

      case 'call_accept': {
        if (this.state.callId !== signal.callId) return;
        this.clearTimeoutRef();
        callAudio.stopTones();
        this.emitState({ status: 'connecting', isPeerRinging: false, endReason: undefined });
        const pc = await this.setupPeerConnection(sessionId, signal.callId);
        if (pc) {
          try {
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: false,
            });
            await pc.setLocalDescription(offer);
            await SessionsService.sendCallSignal(sessionId, {
              callId: signal.callId,
              event: 'webrtc_offer',
              data: offer,
            }).catch((err) => console.warn('[CompanionCall] webrtc_offer send failed', err));
          } catch (err) {
            console.warn('[CompanionCall] createOffer failed', err);
          }
        } else if (loadWebRtc()) {
          await this.endCall(this.state.endReason || 'Microphone access denied');
        }
        break;
      }

      case 'webrtc_offer': {
        if (this.state.callId !== signal.callId) return;
        if (!this.peerConnection) {
          this.pendingOffer = signal.data;
          return;
        }
        await this.applyOfferAndAnswer(signal.data, sessionId, signal.callId).catch((err) =>
          console.warn('[CompanionCall] applyOfferAndAnswer failed', err),
        );
        break;
      }

      case 'webrtc_answer': {
        if (this.state.callId !== signal.callId || !this.peerConnection || !webrtc) return;
        try {
          await this.peerConnection.setRemoteDescription(new webrtc.RTCSessionDescription(signal.data));
          await this.flushPendingIce();
        } catch (err) {
          console.warn('[CompanionCall] setRemoteDescription answer failed', err);
        }
        break;
      }

      case 'webrtc_ice': {
        if (this.state.callId !== signal.callId || !signal.data || !webrtc) return;
        if (this.peerConnection?.remoteDescription) {
          try {
            await this.peerConnection.addIceCandidate(new webrtc.RTCIceCandidate(signal.data));
          } catch (err) {
            console.warn('[CompanionCall] addIceCandidate failed', err);
          }
        } else {
          this.pendingIce.push(signal.data);
        }
        break;
      }

      case 'call_busy':
      case 'call_decline':
      case 'call_missed':
      case 'call_expired':
      case 'call_cancel':
      case 'call_end': {
        if (this.state.callId !== signal.callId) return;
        this.handledCallIds.add(signal.callId);
        const reason =
          signal.event === 'call_busy'
            ? 'Customer is busy on another call'
            : signal.event === 'call_decline'
              ? 'Call declined'
              : signal.event === 'call_missed' || signal.event === 'call_expired'
                ? 'Missed call'
                : signal.data?.reason || 'Call ended';
        this.cleanupRtc();
        this.emitState({
          status: 'ended',
          callId: null,
          isPeerRinging: false,
          iceState: undefined,
          startedAtMs: null,
          hasAudioStream: false,
          endReason: reason,
        });
        break;
      }
    }
  }
}

export const companionCallManager = new CompanionCallManager();
