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

export type CallType = 'audio' | 'video';

export interface ActiveCallState {
  callId: string | null;
  callType: CallType;
  sessionId: string;
  peerName: string;
  direction: 'outgoing' | 'incoming';
  status: CallStatus;
  isPeerRinging?: boolean;
  iceState?: string;
  startedAtMs: number | null;
  isMuted: boolean;
  isSpeaker: boolean;
  isCameraEnabled: boolean;
  isFrontCamera: boolean;
  isRemoteCameraEnabled: boolean;
  localStreamURL: string | null;
  remoteStreamURL: string | null;
  pendingVideoUpgradeFromPeer: boolean;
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

async function ensureCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const already = await PermissionsAndroid.check?.(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    if (already) return true;
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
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
    callType: 'audio',
    sessionId: '',
    peerName: 'Customer',
    direction: 'outgoing',
    status: 'idle',
    isPeerRinging: false,
    startedAtMs: null,
    isMuted: false,
    isSpeaker: false,
    isCameraEnabled: false,
    isFrontCamera: true,
    isRemoteCameraEnabled: false,
    localStreamURL: null,
    remoteStreamURL: null,
    pendingVideoUpgradeFromPeer: false,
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

  private buildForegroundPayload(callType: CallType = this.state.callType) {
    return {
      route: this.state.status === 'ringing_in' ? 'CPN_207_IncomingCall' : 'CPN_109_InSessionCall',
      callId: this.state.callId,
      callType,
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
      callType: 'audio',
      sessionId: '',
      peerName: 'Customer',
      direction: 'outgoing',
      status: 'idle',
      isPeerRinging: false,
      iceState: undefined,
      startedAtMs: null,
      isMuted: false,
      isSpeaker: false,
      isCameraEnabled: false,
      isFrontCamera: true,
      isRemoteCameraEnabled: false,
      localStreamURL: null,
      remoteStreamURL: null,
      pendingVideoUpgradeFromPeer: false,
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
      callAudio.setProximityDisabled(this.state.callType === 'video');
      callAudio.startCallAudio(this.state.isSpeaker);
      callAudio.startForegroundCall(
        `In ${this.state.callType === 'video' ? 'video ' : ''}call with ${this.state.peerName || 'Customer'}`,
        'Tap to return to call',
        {
          callType: this.state.callType,
          startedAtMs,
          payload: this.buildForegroundPayload(this.state.callType),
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

  private async setupPeerConnection(
    sessionId: string,
    callId: string,
    callType: CallType = this.state.callType,
  ): Promise<any | null> {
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

    let enableVideo = callType === 'video';
    if (enableVideo) {
      const hasCam = await ensureCameraPermission();
      if (this.state.callId !== callId) return null;
      if (!hasCam) {
        enableVideo = false;
        this.emitState({ isCameraEnabled: false });
      }
    }

    await ensureBluetoothConnectPermission().catch(() => false);
    if (this.state.callId !== callId) return null;

    // Switch audio mode BEFORE WebRTC acquires AudioRecord
    callAudio.setProximityDisabled(enableVideo);
    callAudio.startCallAudio(enableVideo ? true : this.state.isSpeaker);

    const iceServers = await this.resolveIceServers();
    if (this.state.callId !== callId) return null;
    const pc = new webrtc.RTCPeerConnection({ iceServers });

    pc.onicecandidate = (event: any) => {
      if (event?.candidate && this.state.callId === callId) {
        SessionsService.sendCallSignal(sessionId, {
          callId,
          event: 'webrtc_ice',
          callType: this.state.callType,
          data: event.candidate,
        } as any).catch((err) => console.warn('[CompanionCall] ICE send failed', err));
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
          const remoteURL = typeof stream.toURL === 'function' ? stream.toURL() : null;
          const hasVideoTrack = Boolean(stream.getVideoTracks?.().length);
          this.emitState({
            ...(remoteURL ? { remoteStreamURL: remoteURL } : {}),
            ...(hasVideoTrack ? { isRemoteCameraEnabled: true } : {}),
          });
        }
        if (event?.track?.kind === 'video') {
          this.emitState({ isRemoteCameraEnabled: true });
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
      stream = await webrtc.mediaDevices.getUserMedia({
        audio: true,
        video: enableVideo
          ? { facingMode: this.state.isFrontCamera ? 'user' : 'environment', width: 640, height: 480, frameRate: 24 }
          : false,
      });
    } catch (err) {
      console.warn('[CompanionCall] getUserMedia failed', err);
      if (enableVideo) {
        try {
          stream = await webrtc.mediaDevices.getUserMedia({ audio: true, video: false });
          enableVideo = false;
        } catch {
          try { pc.close?.(); } catch {}
          this.emitState({ endReason: 'Microphone unavailable' });
          return null;
        }
      } else {
        try { pc.close?.(); } catch {}
        this.emitState({ endReason: 'Microphone unavailable' });
        return null;
      }
    }

    if (this.state.callId !== callId) {
      try { stream.getTracks().forEach((track: any) => track.stop?.()); } catch {}
      try { pc.close?.(); } catch {}
      return null;
    }

    this.localStream = stream;
    stream.getTracks().forEach((track: any) => {
      if (track.kind === 'audio') track.enabled = !this.state.isMuted;
      if (track.kind === 'video') track.enabled = enableVideo;
      pc.addTrack(track, stream);
    });

    const localURL = typeof stream.toURL === 'function' ? stream.toURL() : null;
    this.emitState({
      isCameraEnabled: enableVideo,
      localStreamURL: enableVideo ? localURL : null,
      ...(enableVideo ? { isSpeaker: true } : {}),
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
        offerToReceiveVideo: this.state.callType === 'video',
      });
      await pc.setLocalDescription(offer);
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'webrtc_offer',
        callType: this.state.callType,
        data: offer,
      } as any);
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
      callType: this.state.callType,
      data: answer,
    } as any).catch((err) => console.warn('[CompanionCall] webrtc_answer send failed', err));
  }

  async startOutgoingCall(sessionId: string, customerName = 'Customer', callType: CallType = 'audio') {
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
      if (callType === 'video') {
        await ensureCameraPermission().catch(() => false);
      }

      this.cleanupRtc();
      const callId = `call_comp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      this.emitState({
        callId,
        callType,
        sessionId,
        peerName,
        direction: 'outgoing',
        status: 'ringing_out',
        isPeerRinging: false,
        iceState: undefined,
        startedAtMs: null,
        isMuted: false,
        isSpeaker: callType === 'video',
        isCameraEnabled: callType === 'video',
        isFrontCamera: true,
        isRemoteCameraEnabled: callType === 'video',
        localStreamURL: null,
        remoteStreamURL: null,
        pendingVideoUpgradeFromPeer: false,
        hasAudioStream: false,
        endReason: undefined,
      });

      callAudio.startForegroundCall(
        `Calling ${peerName}...`,
        callType === 'video' ? 'Video call — tap to return' : 'Voice call — tap to return',
        {
          callType,
          payload: this.buildForegroundPayload(callType),
        },
      );
      try {
        const res = await SessionsService.sendCallSignal(sessionId, {
          callId,
          event: 'call_initiate',
          callType,
        } as any);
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
    const { callId, sessionId, callType } = this.state;
    if (!callId || !sessionId) return;

    this.clearTimeoutRef();
    callAudio.stopTones();
    this.emitState({ status: 'connecting', isPeerRinging: false, endReason: undefined });

    const pc = await this.setupPeerConnection(sessionId, callId, callType);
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
        callType,
      } as any);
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
        {
          callType,
          payload: this.buildForegroundPayload(callType),
        },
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
    const { callId, sessionId, callType } = this.state;
    if (callId) this.handledCallIds.add(callId);
    this.cleanupRtc();
    if (callId && sessionId) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_decline',
        callType,
      } as any).catch(() => {});
    }
    this.emitState({
      status: 'ended',
      callId: null,
      isPeerRinging: false,
      iceState: undefined,
      localStreamURL: null,
      remoteStreamURL: null,
      endReason: 'Declined',
    });
  }

  async endCall(reason = 'Call ended') {
    const { callId, sessionId, callType } = this.state;
    if (callId) this.handledCallIds.add(callId);
    this.cleanupRtc();
    if (callId && sessionId) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_end',
        callType,
        data: { reason },
      } as any).catch(() => {});
    }
    this.emitState({
      status: 'ended',
      callId: null,
      isPeerRinging: false,
      iceState: undefined,
      startedAtMs: null,
      localStreamURL: null,
      remoteStreamURL: null,
      isCameraEnabled: false,
      isRemoteCameraEnabled: false,
      pendingVideoUpgradeFromPeer: false,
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

  async toggleCamera(): Promise<boolean> {
    const { callId, sessionId } = this.state;
    if (!callId || !sessionId) return false;
    const existingVideoTracks = this.localStream?.getVideoTracks?.() || [];
    if (existingVideoTracks.length > 0) {
      const next = !this.state.isCameraEnabled;
      existingVideoTracks.forEach((t: any) => {
        t.enabled = next;
      });
      this.emitState({ isCameraEnabled: next, callType: next ? 'video' : this.state.callType });
      callAudio.setProximityDisabled(next || this.state.isRemoteCameraEnabled);
      void SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_video_toggle',
        callType: this.state.callType,
        data: { enabled: next },
      } as any).catch(() => {});
      return next;
    }
    await this.requestVideoUpgrade();
    return this.state.isCameraEnabled;
  }

  switchCamera(): void {
    try {
      const tracks = this.localStream?.getVideoTracks?.() || [];
      tracks.forEach((t: any) => t._switchCamera?.());
      this.emitState({ isFrontCamera: !this.state.isFrontCamera });
    } catch {}
  }

  async requestVideoUpgrade(): Promise<void> {
    const { callId, sessionId } = this.state;
    if (!callId || !sessionId) return;
    const hasCam = await ensureCameraPermission();
    if (!hasCam) return;
    this.emitState({ callType: 'video' });
    await SessionsService.sendCallSignal(sessionId, {
      callId,
      event: 'call_upgrade_request',
      callType: 'video',
    } as any).catch(() => {});
  }

  async respondVideoUpgrade(accept: boolean): Promise<void> {
    const { callId, sessionId } = this.state;
    this.emitState({ pendingVideoUpgradeFromPeer: false });
    if (!callId || !sessionId) return;
    if (!accept) {
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'call_upgrade_decline',
        callType: 'audio',
      } as any).catch(() => {});
      return;
    }
    await this.enableLocalVideoTrackAndRenegotiate(sessionId, callId);
    await SessionsService.sendCallSignal(sessionId, {
      callId,
      event: 'call_upgrade_accept',
      callType: 'video',
    } as any).catch(() => {});
  }

  private async enableLocalVideoTrackAndRenegotiate(sessionId: string, callId: string) {
    const webrtc = loadWebRtc();
    if (!webrtc || !this.peerConnection) return;
    const hasCam = await ensureCameraPermission();
    if (!hasCam || this.state.callId !== callId) return;
    try {
      const camStream = await webrtc.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: this.state.isFrontCamera ? 'user' : 'environment', width: 640, height: 480, frameRate: 24 },
      });
      const vTrack = camStream.getVideoTracks?.()[0];
      if (!vTrack) return;
      if (this.localStream) {
        this.localStream.addTrack?.(vTrack);
        this.peerConnection.addTrack(vTrack, this.localStream);
      } else {
        this.localStream = camStream;
        this.peerConnection.addTrack(vTrack, camStream);
      }
      const localURL = typeof this.localStream?.toURL === 'function' ? this.localStream.toURL() : null;
      this.emitState({
        callType: 'video',
        isCameraEnabled: true,
        isSpeaker: true,
        localStreamURL: localURL,
      });
      callAudio.setProximityDisabled(true);
      callAudio.setSpeaker(true);
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await this.peerConnection.setLocalDescription(offer);
      await SessionsService.sendCallSignal(sessionId, {
        callId,
        event: 'webrtc_offer',
        callType: 'video',
        data: offer,
      } as any);
    } catch (err) {
      console.warn('[CompanionCall] enableLocalVideoTrackAndRenegotiate failed', err);
    }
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
          : signal.event === 'call_video_toggle'
            ? String(Boolean(signal.data?.enabled))
            : '';
    const dedupKey = `${signal.callId}:${signal.event}:${dedupSuffix}`;
    if (signal.event !== 'call_video_toggle' && this.seenSignals.has(dedupKey)) return;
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
          } as any).catch(() => {});
          return;
        }

        const callType: CallType = signal.callType === 'video' ? 'video' : 'audio';
        this.cleanupRtc();
        this.emitState({
          callId: signal.callId,
          callType,
          sessionId,
          peerName: signal.fromName || 'Customer',
          direction: 'incoming',
          status: 'ringing_in',
          isPeerRinging: false,
          iceState: undefined,
          startedAtMs: null,
          isMuted: false,
          isSpeaker: callType === 'video',
          isCameraEnabled: callType === 'video',
          isFrontCamera: true,
          isRemoteCameraEnabled: callType === 'video',
          localStreamURL: null,
          remoteStreamURL: null,
          pendingVideoUpgradeFromPeer: false,
          hasAudioStream: false,
          endReason: undefined,
        });
        callAudio.startIncomingRing();
        SessionsService.sendCallSignal(sessionId, {
          callId: signal.callId,
          event: 'call_ringing',
          callType,
        } as any).catch(() => {});
        this.ringTimeout = setTimeout(() => {
          if (this.state.callId === signal.callId && this.state.status === 'ringing_in') {
            this.handledCallIds.add(signal.callId);
            this.cleanupRtc();
            SessionsService.sendCallSignal(sessionId, {
              callId: signal.callId,
              event: 'call_missed',
              callType,
            } as any).catch(() => {});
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
          callType,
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
        const pc = await this.setupPeerConnection(sessionId, signal.callId, this.state.callType);
        if (pc) {
          try {
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: this.state.callType === 'video',
            });
            await pc.setLocalDescription(offer);
            await SessionsService.sendCallSignal(sessionId, {
              callId: signal.callId,
              event: 'webrtc_offer',
              callType: this.state.callType,
              data: offer,
            } as any).catch((err) => console.warn('[CompanionCall] webrtc_offer send failed', err));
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

      case 'call_video_toggle': {
        if (this.state.callId !== signal.callId) return;
        this.emitState({ isRemoteCameraEnabled: Boolean(signal.data?.enabled) });
        break;
      }

      case 'call_upgrade_request': {
        if (this.state.callId !== signal.callId) return;
        this.emitState({ pendingVideoUpgradeFromPeer: true });
        break;
      }

      case 'call_upgrade_accept': {
        if (this.state.callId !== signal.callId) return;
        await this.enableLocalVideoTrackAndRenegotiate(sessionId, signal.callId);
        break;
      }

      case 'call_upgrade_decline': {
        if (this.state.callId !== signal.callId) return;
        this.emitState({ callType: 'audio', pendingVideoUpgradeFromPeer: false });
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
          localStreamURL: null,
          remoteStreamURL: null,
          isCameraEnabled: false,
          isRemoteCameraEnabled: false,
          pendingVideoUpgradeFromPeer: false,
          hasAudioStream: false,
          endReason: reason,
        });
        break;
      }
    }
  }
}

export const companionCallManager = new CompanionCallManager();
