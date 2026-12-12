import { PermissionsAndroid, Platform } from 'react-native';
import { SessionsService } from './sessions.service';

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
  startedAtMs: number | null;
  isMuted: boolean;
  isSpeaker: boolean;
  hasAudioStream: boolean;
  endReason?: string;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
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
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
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
  private seenSignals = new Set<string>();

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
  }

  private cleanupRtc() {
    this.clearTimeoutRef();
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
  }

  private async setupPeerConnection(sessionId: string, callId: string): Promise<any | null> {
    const webrtc = loadWebRtc();
    if (!webrtc?.RTCPeerConnection || !webrtc?.mediaDevices) {
      return null;
    }

    const hasPerm = await ensureAudioPermission();
    if (!hasPerm) {
      this.emitState({ endReason: 'Microphone permission denied' });
      return null;
    }

    const pc = new webrtc.RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.peerConnection = pc;

    pc.onicecandidate = (event: any) => {
      if (event?.candidate && this.state.callId === callId) {
        SessionsService.sendCallSignal(sessionId, {
          callId,
          event: 'webrtc_ice',
          data: event.candidate,
        }).catch(() => {});
      }
    };

    pc.ontrack = (event: any) => {
      const stream = event?.streams?.[0];
      if (stream) {
        this.remoteStream = stream;
        this.emitState({
          hasAudioStream: true,
          status: 'connected',
          startedAtMs: this.state.startedAtMs ?? Date.now(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      const cs = pc.connectionState;
      if (cs === 'connected') {
        this.emitState({
          status: 'connected',
          hasAudioStream: true,
          startedAtMs: this.state.startedAtMs ?? Date.now(),
        });
      }
    };

    try {
      const stream = await webrtc.mediaDevices.getUserMedia({ audio: true, video: false });
      this.localStream = stream;
      stream.getTracks().forEach((track: any) => {
        track.enabled = !this.state.isMuted;
        pc.addTrack(track, stream);
      });
    } catch {
      this.cleanupRtc();
      return null;
    }

    return pc;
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
    }).catch(() => {});
  }

  private async flushPendingIce() {
    const webrtc = loadWebRtc();
    if (!webrtc || !this.peerConnection || !this.pendingIce.length) return;
    const queued = [...this.pendingIce];
    this.pendingIce = [];
    for (const c of queued) {
      try {
        await this.peerConnection.addIceCandidate(new webrtc.RTCIceCandidate(c));
      } catch {}
    }
  }

  async startOutgoingCall(sessionId: string, peerName = 'Customer') {
    if (!sessionId) return;
    if (this.state.callId && this.state.sessionId === sessionId && ['ringing_out', 'connecting', 'connected'].includes(this.state.status)) {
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
      startedAtMs: null,
      isMuted: false,
      isSpeaker: false,
      hasAudioStream: false,
      endReason: undefined,
    });

    await SessionsService.sendCallSignal(sessionId, {
      callId,
      event: 'call_initiate',
    }).catch(() => {});

    this.ringTimeout = setTimeout(() => {
      if (this.state.callId === callId && this.state.status === 'ringing_out') {
        void this.endCall('No answer');
      }
    }, 45000);
  }

  async acceptIncomingCall() {
    const { callId, sessionId } = this.state;
    if (!callId || !sessionId) return;

    this.clearTimeoutRef();
    this.emitState({ status: 'connecting', endReason: undefined });

    await SessionsService.sendCallSignal(sessionId, {
      callId,
      event: 'call_accept',
    }).catch(() => {});

    const pc = await this.setupPeerConnection(sessionId, callId);
    if (pc && this.pendingOffer) {
      const offer = this.pendingOffer;
      this.pendingOffer = null;
      await this.applyOfferAndAnswer(offer, sessionId, callId).catch(() => {});
    }

    if (this.state.callId === callId && this.state.status === 'connecting') {
      this.emitState({
        status: 'connected',
        startedAtMs: this.state.startedAtMs ?? Date.now(),
        hasAudioStream: Boolean(pc),
      });
    }
  }

  async declineIncomingCall() {
    const { callId, sessionId } = this.state;
    this.cleanupRtc();
    if (callId && sessionId) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_decline',
      }).catch(() => {});
    }
    this.emitState({ status: 'ended', callId: null, endReason: 'Declined' });
  }

  async endCall(reason = 'Call ended') {
    const { callId, sessionId } = this.state;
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
    try {
      const webrtc = loadWebRtc();
      webrtc?.RTCAudioSession?.setCategory?.(nextSpeaker ? 'Playback' : 'PlayAndRecord');
    } catch {}
    this.emitState({ isSpeaker: nextSpeaker });
    return nextSpeaker;
  }

  async handleInboundSignal(signal: any) {
    if (!signal?.callId || !signal?.event) return;
    if (signal.fromRole === 'companion') return;

    const dedupKey = `${signal.callId}:${signal.event}:${signal.event === 'webrtc_ice' ? JSON.stringify(signal.data) : ''}`;
    if (this.seenSignals.has(dedupKey)) return;
    this.seenSignals.add(dedupKey);
    if (this.seenSignals.size > 200) {
      const first = this.seenSignals.values().next().value;
      if (first) this.seenSignals.delete(first);
    }

    const sessionId = signal.sessionId || signal.bookingId || this.state.sessionId;
    const webrtc = loadWebRtc();

    switch (signal.event) {
      case 'call_initiate': {
        this.cleanupRtc();
        this.emitState({
          callId: signal.callId,
          sessionId,
          peerName: signal.fromName || 'Customer',
          direction: 'incoming',
          status: 'ringing_in',
          startedAtMs: null,
          isMuted: false,
          isSpeaker: false,
          hasAudioStream: false,
          endReason: undefined,
        });
        if (sessionId) {
          SessionsService.sendCallSignal(sessionId, {
            callId: signal.callId,
            event: 'call_ringing',
          }).catch(() => {});
        }
        this.navHandler?.('incoming', {
          callId: signal.callId,
          sessionId,
          customerName: signal.fromName || 'Customer',
        });
        break;
      }

      case 'call_accept': {
        if (this.state.callId !== signal.callId) return;
        this.clearTimeoutRef();
        this.emitState({
          status: 'connecting',
          endReason: undefined,
        });
        const pc = await this.setupPeerConnection(sessionId, signal.callId);
        if (pc) {
          try {
            const offer = await pc.createOffer({ offerToReceiveAudio: true });
            await pc.setLocalDescription(offer);
            await SessionsService.sendCallSignal(sessionId, {
              callId: signal.callId,
              event: 'webrtc_offer',
              data: offer,
            }).catch(() => {});
          } catch {}
        }
        this.emitState({
          status: 'connected',
          startedAtMs: this.state.startedAtMs ?? Date.now(),
          hasAudioStream: Boolean(pc),
        });
        break;
      }

      case 'webrtc_offer': {
        if (this.state.callId !== signal.callId) return;
        if (!this.peerConnection) {
          this.pendingOffer = signal.data;
          return;
        }
        await this.applyOfferAndAnswer(signal.data, sessionId, signal.callId).catch(() => {});
        break;
      }

      case 'webrtc_answer': {
        if (this.state.callId !== signal.callId || !this.peerConnection || !webrtc) return;
        try {
          await this.peerConnection.setRemoteDescription(new webrtc.RTCSessionDescription(signal.data));
          await this.flushPendingIce();
        } catch {}
        break;
      }

      case 'webrtc_ice': {
        if (this.state.callId !== signal.callId || !signal.data || !webrtc) return;
        if (this.peerConnection?.remoteDescription) {
          try {
            await this.peerConnection.addIceCandidate(new webrtc.RTCIceCandidate(signal.data));
          } catch {}
        } else {
          this.pendingIce.push(signal.data);
        }
        break;
      }

      case 'call_decline':
      case 'call_end': {
        if (this.state.callId !== signal.callId) return;
        const reason = signal.event === 'call_decline' ? 'Call declined' : 'Call ended';
        this.cleanupRtc();
        this.emitState({
          status: 'ended',
          callId: null,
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
