import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, NativeModules } from 'react-native';
import { io, Socket } from 'socket.io-client';
import { getSocketConfig } from '@/services/apiClient';
import {
  acceptCall as apiAcceptCall,
  endCall as apiEndCall,
  getActiveCall as apiGetActiveCall,
  getCallPresence as apiGetCallPresence,
  getIceServers as apiGetIceServers,
  initiateCall as apiInitiateCall,
  rejectCall as apiRejectCall,
} from '@/services/callsService';
import { QUERY_KEYS, queryClient } from '@/services/queryClient';
import { ActiveCallState, Conversation } from '@/types';
import { normalizeConversation, normalizeMessage, normalizeNotification } from '@/utils/normalizers';
import {
  classifyNativeMediaError,
  computeCallSafetyCode,
  E2eeCallState,
  extractDtlsFingerprintFromSdp,
  getWebRtcModule,
  INITIAL_E2EE_STATE,
  isWebRtcNativeAvailable,
  requestNativeCameraTrack,
  requestNativeCallMedia,
  serializeIceCandidate,
  serializeSdp,
  stopNativeMediaStream,
} from '@/utils/webrtcCall';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const FALLBACK_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

interface TypingEntry {
  userId: string | null;
  userName: string;
}

interface StartCallParams {
  conversationId?: string | null;
  thoughtId?: string | null;
  calleeId?: string | null;
  participantName?: string | null;
  participantAvatar?: string | null;
  participantRole?: string | null;
  callType?: 'audio' | 'video';
}

interface SocketContextValue {
  isSocketConnected: boolean;
  onlineUserIds: Set<string>;
  isUserOnline: (userId?: string | null) => boolean;
  checkUserPresence: (userId?: string | null) => Promise<boolean>;
  typingByConv: Record<string, TypingEntry>;
  joinConversation: (conversationId?: string | null) => void;
  emitTypingStart: (conversationId?: string | null) => void;
  emitTypingStop: (conversationId?: string | null) => void;
  activeCall: ActiveCallState | null;
  incomingCall: ActiveCallState | null;
  localStream: any | null;
  remoteStream: any | null;
  remoteMediaTick: number;
  callSeconds: number;
  isMuted: boolean;
  isVideoOff: boolean;
  facingMode: 'user' | 'environment';
  isMinimized: boolean;
  setIsMinimized: React.Dispatch<React.SetStateAction<boolean>>;
  isSpeakerOn: boolean;
  connectionStatus: 'idle' | 'calling' | 'connecting' | 'connected' | 'reconnecting' | 'failed';
  peerMediaState: { audioEnabled: boolean; videoEnabled: boolean };
  upgradeState: 'outgoing_pending' | 'incoming_request' | null;
  e2eeState: E2eeCallState;
  webrtcSupported: boolean;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
  toggleSpeaker: () => void;
  startCall: (params: StartCallParams) => Promise<boolean>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: (reason?: string) => Promise<void>;
  endCall: (reason?: string) => Promise<void>;
  requestUpgradeToVideo: () => Promise<void>;
  respondToVideoUpgrade: (accepted: boolean) => Promise<void>;
}

const SocketContext = createContext<SocketContextValue>({
  isSocketConnected: false,
  onlineUserIds: new Set(),
  isUserOnline: () => false,
  checkUserPresence: async () => false,
  typingByConv: {},
  joinConversation: () => {},
  emitTypingStart: () => {},
  emitTypingStop: () => {},
  activeCall: null,
  incomingCall: null,
  localStream: null,
  remoteStream: null,
  remoteMediaTick: 0,
  callSeconds: 0,
  isMuted: false,
  isVideoOff: false,
  facingMode: 'user',
  isMinimized: false,
  setIsMinimized: () => {},
  isSpeakerOn: false,
  connectionStatus: 'idle',
  peerMediaState: { audioEnabled: true, videoEnabled: true },
  upgradeState: null,
  e2eeState: INITIAL_E2EE_STATE,
  webrtcSupported: false,
  toggleMute: () => {},
  toggleCamera: () => {},
  switchCamera: async () => {},
  toggleSpeaker: () => {},
  startCall: async () => false,
  acceptIncomingCall: async () => {},
  rejectIncomingCall: async () => {},
  endCall: async () => {},
  requestUpgradeToVideo: async () => {},
  respondToVideoUpgrade: async () => {},
});

function extractCallId(payload: any): string | null {
  const id = payload?.callId || payload?.call?._id || payload?.call?.id || payload?._id || payload?.id;
  return id ? String(id) : null;
}

function extractEntityId(val: any): string | null {
  if (!val) return null;
  if (typeof val === 'object') {
    const raw = val._id || val.id || null;
    return raw ? String(raw) : null;
  }
  return String(val);
}

function normalizeCallPayload(payload: any, activeUserId?: string): ActiveCallState | null {
  const rawCall = payload?.call || payload;
  const callId = extractCallId(payload) || extractCallId(rawCall);
  if (!callId) return null;

  const callerObj =
    (rawCall?.caller && typeof rawCall.caller === 'object' ? rawCall.caller : null) ||
    (rawCall?.callerId && typeof rawCall.callerId === 'object' ? rawCall.callerId : null);
  const calleeObj =
    (rawCall?.callee && typeof rawCall.callee === 'object' ? rawCall.callee : null) ||
    (rawCall?.calleeId && typeof rawCall.calleeId === 'object' ? rawCall.calleeId : null);

  const callerId = extractEntityId(callerObj || rawCall?.callerId || rawCall?.caller);
  const calleeId = extractEntityId(calleeObj || rawCall?.calleeId || rawCall?.callee);
  const isIncoming = callerId && activeUserId && String(callerId) !== String(activeUserId);

  const participantName = isIncoming
    ? callerObj?.name || rawCall?.callerName || payload?.participantName || 'Participant'
    : calleeObj?.name || rawCall?.calleeName || payload?.participantName || 'Participant';

  const participantAvatar = isIncoming
    ? callerObj?.avatar || rawCall?.callerAvatar || null
    : calleeObj?.avatar || rawCall?.calleeAvatar || null;

  return {
    callId,
    conversationId: extractEntityId(rawCall?.conversationId || rawCall?.conversation),
    thoughtId: extractEntityId(rawCall?.thoughtId || rawCall?.thought),
    calleeId,
    callType: rawCall?.callType === 'audio' ? 'audio' : 'video',
    status: rawCall?.status || 'ringing',
    statusText: rawCall?.status === 'connected' ? '' : 'Incoming call...',
    participantId: isIncoming ? callerId : calleeId,
    participantName,
    participantAvatar,
    participantRole: isIncoming
      ? callerObj?.role || rawCall?.callerRole || 'participant'
      : calleeObj?.role || rawCall?.calleeRole || 'participant',
    isCaller: !isIncoming,
    startedAt: rawCall?.startedAt ? new Date(rawCall.startedAt).getTime() : Date.now(),
    acceptedAt: rawCall?.acceptedAt ? new Date(rawCall.acceptedAt).getTime() : null,
    connectedAt: rawCall?.connectedAt ? new Date(rawCall.connectedAt).getTime() : null,
    ringTimeoutMs: Number(rawCall?.ringTimeoutMs) || 45000,
  };
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();

  if (!isAuthenticated || !user?.id) {
    return <SocketContext.Provider value={DEFAULT_SOCKET_VALUE}>{children}</SocketContext.Provider>;
  }

  return (
    <AuthenticatedSocketManager key={user.id} user={user} logout={logout}>
      {children}
    </AuthenticatedSocketManager>
  );
}

const DEFAULT_SOCKET_VALUE: SocketContextValue = {
  isSocketConnected: false,
  onlineUserIds: new Set(),
  isUserOnline: () => false,
  checkUserPresence: async () => false,
  typingByConv: {},
  joinConversation: () => {},
  emitTypingStart: () => {},
  emitTypingStop: () => {},
  activeCall: null,
  incomingCall: null,
  localStream: null,
  remoteStream: null,
  remoteMediaTick: 0,
  callSeconds: 0,
  isMuted: false,
  isVideoOff: false,
  facingMode: 'user',
  isMinimized: false,
  setIsMinimized: () => {},
  isSpeakerOn: false,
  connectionStatus: 'idle',
  peerMediaState: { audioEnabled: true, videoEnabled: true },
  upgradeState: null,
  e2eeState: INITIAL_E2EE_STATE,
  webrtcSupported: false,
  toggleMute: () => {},
  toggleCamera: () => {},
  switchCamera: async () => {},
  toggleSpeaker: () => {},
  startCall: async () => false,
  acceptIncomingCall: async () => {},
  rejectIncomingCall: async () => {},
  endCall: async () => {},
  requestUpgradeToVideo: async () => {},
  respondToVideoUpgrade: async () => {},
};

function AuthenticatedSocketManager({
  children,
  user,
  logout,
}: {
  children: React.ReactNode;
  user: NonNullable<ReturnType<typeof useAuth>['user']>;
  logout: (reason?: string) => Promise<void>;
}) {
  const { showToast } = useToast();

  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [typingByConv, setTypingByConv] = useState<Record<string, TypingEntry>>({});
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCall, setIncomingCall] = useState<ActiveCallState | null>(null);
  const [localStream, setLocalStream] = useState<any | null>(null);
  const [remoteStream, setRemoteStream] = useState<any | null>(null);
  const [remoteMediaTick, setRemoteMediaTick] = useState(0);
  const [callElapsedSeconds, setCallElapsedSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMinimized, setIsMinimized] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'calling' | 'connecting' | 'connected' | 'reconnecting' | 'failed'
  >('idle');
  const [peerMediaState, setPeerMediaState] = useState({ audioEnabled: true, videoEnabled: true });
  const [upgradeState, setUpgradeState] = useState<'outgoing_pending' | 'incoming_request' | null>(null);
  const [e2eeState, setE2eeState] = useState<E2eeCallState>(INITIAL_E2EE_STATE);

  const webrtcSupported = useMemo(() => isWebRtcNativeAvailable(), []);

  const inCallManagerRef = useRef<any | null>(null);
  const getInCallManager = useCallback(() => {
    if (inCallManagerRef.current !== null) return inCallManagerRef.current;
    if (!NativeModules?.InCallManager) {
      inCallManagerRef.current = null;
      return null;
    }
    try {
      // Optional until the native development build is regenerated.
      const mod = require('react-native-incall-manager');
      inCallManagerRef.current = mod?.default || mod || null;
    } catch {
      inCallManagerRef.current = null;
    }
    return inCallManagerRef.current;
  }, []);

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<any | null>(null);
  const pcCreationPromiseRef = useRef<Promise<any | null> | null>(null);
  const localStreamRef = useRef<any | null>(null);
  const remoteStreamRef = useRef<any | null>(null);
  const joinedConvIdRef = useRef<string | null>(null);
  const activeCallRef = useRef<ActiveCallState | null>(null);
  const incomingCallRef = useRef<ActiveCallState | null>(null);
  const pendingIceCandidatesRef = useRef<any[]>([]);
  const pendingOfferRef = useRef<any | null>(null);
  const iceServersPromiseRef = useRef<Promise<any[]> | null>(null);
  const pendingUpgradeTrackRef = useRef<any | null>(null);
  const isMutedRef = useRef(false);
  const isVideoOffRef = useRef(false);
  const facingModeRef = useRef<'user' | 'environment'>('user');
  const isAcceptingRef = useRef(false);
  const isEndingRef = useRef(false);
  const cancelledCallAttemptRef = useRef(false);
  const disconnectRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastIceRestartAtRef = useRef(0);
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectionTimeoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardConnectionTimeoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initiateFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inCallStartedKeyRef = useRef<string | null>(null);

  const activeUserRef = useRef(user);
  useEffect(() => {
    activeUserRef.current = user;
  }, [user]);

  const setActiveCallSync = useCallback(
    (updater: ActiveCallState | null | ((prev: ActiveCallState | null) => ActiveCallState | null)) => {
      const next = typeof updater === 'function' ? updater(activeCallRef.current) : updater;
      activeCallRef.current = next;
      setActiveCall(next);
    },
    []
  );

  const setIncomingCallSync = useCallback(
    (updater: ActiveCallState | null | ((prev: ActiveCallState | null) => ActiveCallState | null)) => {
      const next = typeof updater === 'function' ? updater(incomingCallRef.current) : updater;
      incomingCallRef.current = next;
      setIncomingCall(next);
    },
    []
  );

  const clearAutoClose = useCallback(() => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  }, []);

  const teardownMediaAndWebRTC = useCallback(() => {
    clearAutoClose();
    if (initiateFallbackTimerRef.current) {
      clearTimeout(initiateFallbackTimerRef.current);
      initiateFallbackTimerRef.current = null;
    }
    inCallStartedKeyRef.current = null;
    if (connectionTimeoutTimerRef.current) {
      clearTimeout(connectionTimeoutTimerRef.current);
      connectionTimeoutTimerRef.current = null;
    }
    if (hardConnectionTimeoutTimerRef.current) {
      clearTimeout(hardConnectionTimeoutTimerRef.current);
      hardConnectionTimeoutTimerRef.current = null;
    }
    if (disconnectRestartTimerRef.current) {
      clearTimeout(disconnectRestartTimerRef.current);
      disconnectRestartTimerRef.current = null;
    }

    if (pendingUpgradeTrackRef.current) {
      try {
        pendingUpgradeTrackRef.current.stop();
      } catch {
        // Ignore stopped track error
      }
      pendingUpgradeTrackRef.current = null;
    }

    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      stopNativeMediaStream(localStreamRef.current);
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;

    pendingIceCandidatesRef.current = [];
    pendingOfferRef.current = null;
    iceServersPromiseRef.current = null;
    pcCreationPromiseRef.current = null;
    isAcceptingRef.current = false;
    isMutedRef.current = false;
    isVideoOffRef.current = false;
    facingModeRef.current = 'user';

    setLocalStream(null);
    setRemoteStream(null);
    setRemoteMediaTick(0);
    setCallElapsedSeconds(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setFacingMode('user');
    setIsMinimized(false);
    setIsSpeakerOn(false);
    setConnectionStatus('idle');
    setPeerMediaState({ audioEnabled: true, videoEnabled: true });
    setUpgradeState(null);
    setE2eeState(INITIAL_E2EE_STATE);
  }, [clearAutoClose]);

  const resetCallState = useCallback(() => {
    try {
      getInCallManager()?.setForceSpeakerphoneOn?.(false);
      getInCallManager()?.stopRingtone?.();
      getInCallManager()?.stopRingback?.();
      getInCallManager()?.stop?.();
    } catch {
      // Ignore audio-route cleanup errors.
    }
    teardownMediaAndWebRTC();
    setActiveCallSync(null);
    setIncomingCallSync(null);
    isEndingRef.current = false;
  }, [getInCallManager, setActiveCallSync, setIncomingCallSync, teardownMediaAndWebRTC]);

  const syncE2eeFromPeerConnection = useCallback((pc: any, callId: string | null) => {
    if (!pc) return;
    const localFp = extractDtlsFingerprintFromSdp(pc.localDescription?.sdp);
    const remoteFp = extractDtlsFingerprintFromSdp(pc.remoteDescription?.sdp);
    if (!localFp || !remoteFp) return;
    const verified = computeCallSafetyCode(localFp, remoteFp, callId);
    setE2eeState({
      active: true,
      protocol: 'DTLS-SRTP',
      safetyCode: verified?.safetyCode || null,
      fingerprintTag: verified?.fingerprintTag || null,
    });
  }, []);

  const flushPendingIceCandidates = useCallback(async (pc: any) => {
    const webrtc = getWebRtcModule();
    if (!webrtc || !pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
    const queued = [...pendingIceCandidatesRef.current];
    pendingIceCandidatesRef.current = [];
    for (const candidate of queued) {
      if (!candidate || !candidate.candidate) continue;
      try {
        await pc.addIceCandidate(new webrtc.RTCIceCandidate(candidate));
      } catch {
        // Ignore queued candidate error
      }
    }
  }, []);

  const attemptIceRestart = useCallback(async (callId: string) => {
    const pc = pcRef.current;
    const socket = socketRef.current;
    if (!pc || !socket?.connected || !callId) return;

    const now = Date.now();
    if (now - lastIceRestartAtRef.current < 4000) return;
    lastIceRestartAtRef.current = now;

    try {
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      const serialized = serializeSdp(pc.localDescription);
      if (serialized) {
        socket.emit('call:offer', {
          callId,
          sdp: serialized,
          iceRestart: true,
        });
      }
    } catch {
      // Ignore ICE restart failure
    }
  }, []);

  const fetchIceServersCached = useCallback(() => {
    if (!iceServersPromiseRef.current) {
      const timeoutFallback = new Promise<any[]>((resolve) => {
        setTimeout(() => resolve(FALLBACK_ICE_SERVERS), 2500);
      });
      const fetchTask = apiGetIceServers()
        .then((res) => (Array.isArray(res?.iceServers) && res.iceServers.length > 0 ? res.iceServers : FALLBACK_ICE_SERVERS))
        .catch(() => FALLBACK_ICE_SERVERS);
      iceServersPromiseRef.current = Promise.race([fetchTask, timeoutFallback]);
    }
    return iceServersPromiseRef.current;
  }, []);

  const createConfiguredPeerConnection = useCallback(
    async (callId: string, stream: any) => {
      if (pcCreationPromiseRef.current) {
        await pcCreationPromiseRef.current.catch(() => {});
        if (pcRef.current) return pcRef.current;
      }

      const task = (async () => {
        const webrtc = getWebRtcModule();
        if (!webrtc) return null;

        const rawIceServers = await fetchIceServersCached();
        const iceServers = (Array.isArray(rawIceServers) ? rawIceServers : FALLBACK_ICE_SERVERS)
          .filter(Boolean)
          .map((server: any) => {
            const copy = { ...server };
            if (Array.isArray(copy.urls)) copy.urls = [...copy.urls];
            return copy;
          });
        if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(callId)) {
          return null;
        }
        if (pcRef.current) {
          try {
            pcRef.current.close();
          } catch {
            // Ignore close error
          }
        }

        let pc: any;
        try {
          pc = new webrtc.RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4 });
        } catch {
          pc = new webrtc.RTCPeerConnection({ iceServers });
        }
        pcRef.current = pc;

        if (connectionTimeoutTimerRef.current) {
          clearTimeout(connectionTimeoutTimerRef.current);
          connectionTimeoutTimerRef.current = null;
        }
        if (hardConnectionTimeoutTimerRef.current) {
          clearTimeout(hardConnectionTimeoutTimerRef.current);
          hardConnectionTimeoutTimerRef.current = null;
        }
        connectionTimeoutTimerRef.current = setTimeout(() => {
          if (
            pcRef.current === pc &&
            pc.iceConnectionState !== 'connected' &&
            pc.iceConnectionState !== 'completed' &&
            pc.connectionState !== 'connected'
          ) {
            attemptIceRestart(callId);
          }
        }, 12000);
        hardConnectionTimeoutTimerRef.current = setTimeout(() => {
          if (
            pcRef.current === pc &&
            activeCallRef.current &&
            String(activeCallRef.current.callId) === String(callId) &&
            pc.iceConnectionState !== 'connected' &&
            pc.iceConnectionState !== 'completed' &&
            pc.connectionState !== 'connected'
          ) {
            setConnectionStatus('failed');
            setActiveCallSync((prev) =>
              prev && String(prev.callId) === String(callId)
                ? { ...prev, status: 'failed', statusText: 'Could not connect. Check your network and try again.' }
                : prev
            );
          }
        }, 32000);

        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach((track: any) => {
            pc.addTrack(track, stream);
          });
        }

        pc.onicecandidate = (event: any) => {
          if (event?.candidate?.candidate && socketRef.current?.connected) {
            const cand = serializeIceCandidate(event.candidate);
            if (cand) {
              socketRef.current.emit('call:ice-candidate', {
                callId,
                candidate: cand,
              });
            }
          }
        };

        pc.ontrack = (event: any) => {
          if (connectionTimeoutTimerRef.current) {
            clearTimeout(connectionTimeoutTimerRef.current);
            connectionTimeoutTimerRef.current = null;
          }
          const incomingStream = event?.streams?.[0] || null;
          let nextRemoteStream = incomingStream;

          if (!nextRemoteStream && event?.track) {
            const existing = remoteStreamRef.current;
            if (existing && typeof existing.addTrack === 'function') {
              existing.addTrack(event.track);
              nextRemoteStream = existing;
            } else {
              nextRemoteStream = new webrtc.MediaStream([event.track]);
            }
          }

          if (nextRemoteStream) {
            nextRemoteStream.onaddtrack = () => {
              setRemoteMediaTick((t) => t + 1);
            };
            remoteStreamRef.current = nextRemoteStream;
            setRemoteStream(nextRemoteStream);
            setRemoteMediaTick((t) => t + 1);
          }

          if (event?.track) {
            event.track.onunmute = () => {
              setRemoteMediaTick((t) => t + 1);
            };
            if (event.track.kind === 'video') {
              setPeerMediaState((prev) => ({ ...prev, videoEnabled: true }));
            }
          }
        };

        pc.oniceconnectionstatechange = () => {
          const state = pc.iceConnectionState;
          const curr = activeCallRef.current;
          if (!curr || String(curr.callId) !== String(callId)) return;

          if (state === 'connected' || state === 'completed') {
            if (connectionTimeoutTimerRef.current) {
              clearTimeout(connectionTimeoutTimerRef.current);
              connectionTimeoutTimerRef.current = null;
            }
            if (hardConnectionTimeoutTimerRef.current) {
              clearTimeout(hardConnectionTimeoutTimerRef.current);
              hardConnectionTimeoutTimerRef.current = null;
            }
            if (disconnectRestartTimerRef.current) {
              clearTimeout(disconnectRestartTimerRef.current);
              disconnectRestartTimerRef.current = null;
            }
            setConnectionStatus('connected');
            setActiveCallSync((prev) => {
              if (!prev || String(prev.callId) !== String(callId)) return prev;
              const connectedAt = prev.connectedAt || prev.acceptedAt || Date.now();
              return { ...prev, status: 'connected', statusText: '', connectedAt };
            });
          } else if (state === 'disconnected') {
            setConnectionStatus('reconnecting');
            setActiveCallSync((prev) =>
              prev && String(prev.callId) === String(callId)
                ? { ...prev, statusText: 'Reconnecting...' }
                : prev
            );
            if (!disconnectRestartTimerRef.current) {
              disconnectRestartTimerRef.current = setTimeout(() => {
                disconnectRestartTimerRef.current = null;
                if (
                  pcRef.current === pc &&
                  (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed')
                ) {
                  attemptIceRestart(callId);
                }
              }, 1500);
            }
          } else if (state === 'failed') {
            setConnectionStatus('reconnecting');
            setActiveCallSync((prev) =>
              prev && String(prev.callId) === String(callId)
                ? { ...prev, statusText: 'Reconnecting...' }
                : prev
            );
            attemptIceRestart(callId);
          }
        };

        pc.onconnectionstatechange = () => {
          const state = pc.connectionState;
          const curr = activeCallRef.current;
          if (!curr || String(curr.callId) !== String(callId)) return;
          if (state === 'connected') {
            if (connectionTimeoutTimerRef.current) {
              clearTimeout(connectionTimeoutTimerRef.current);
              connectionTimeoutTimerRef.current = null;
            }
            if (hardConnectionTimeoutTimerRef.current) {
              clearTimeout(hardConnectionTimeoutTimerRef.current);
              hardConnectionTimeoutTimerRef.current = null;
            }
            setConnectionStatus('connected');
            setActiveCallSync((prev) => {
              if (!prev || String(prev.callId) !== String(callId)) return prev;
              const connectedAt = prev.connectedAt || prev.acceptedAt || Date.now();
              return { ...prev, status: 'connected', statusText: '', connectedAt };
            });
          } else if (state === 'failed') {
            attemptIceRestart(callId);
          }
        };

        return pc;
      })();

      pcCreationPromiseRef.current = task;
      try {
        return await task;
      } finally {
        if (pcCreationPromiseRef.current === task) {
          pcCreationPromiseRef.current = null;
        }
      }
    },
    [attemptIceRestart, fetchIceServersCached, setActiveCallSync]
  );

  const processIncomingOffer = useCallback(
    async ({ callId, sdp, isRenegotiation = false }: { callId: string; sdp: any; isRenegotiation?: boolean }) => {
      const webrtc = getWebRtcModule();
      const pc = pcRef.current;
      const curr = activeCallRef.current;
      if (!webrtc || !pc || !curr || String(curr.callId) !== String(callId) || !sdp) {
        return;
      }

      try {
        if (pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Ignore rollback error
          }
        }

        await pc.setRemoteDescription(new webrtc.RTCSessionDescription(sdp));
        await flushPendingIceCandidates(pc);

        if (isRenegotiation && sdp?.sdp && /m=video\s+[1-9]/.test(sdp.sdp)) {
          setActiveCallSync((prev) =>
            prev && String(prev.callId) === String(callId)
              ? { ...prev, callType: 'video' }
              : prev
          );
        }

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        syncE2eeFromPeerConnection(pc, callId);

        const serializedAnswer = serializeSdp(pc.localDescription);
        if (serializedAnswer) {
          socketRef.current?.emit('call:answer', {
            callId,
            sdp: serializedAnswer,
          });
        }

      } catch {
        // Ignore offer negotiation failure
      }
    },
    [flushPendingIceCandidates, setActiveCallSync, syncE2eeFromPeerConnection]
  );

  const scheduleAutoClose = useCallback(
    (delayMs = 1800) => {
      clearAutoClose();
      autoCloseTimerRef.current = setTimeout(() => {
        resetCallState();
      }, delayMs);
    },
    [clearAutoClose, resetCallState]
  );

  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      return undefined;
    }
    const baseTime = activeCall.connectedAt || activeCall.acceptedAt || Date.now();
    const interval = setInterval(() => {
      setCallElapsedSeconds(Math.max(0, Math.floor((Date.now() - baseTime) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeCall]);

  const callSeconds = activeCall?.status === 'connected' ? callElapsedSeconds : 0;

  useEffect(() => {
    if (!activeCall || !localStream) {
      inCallStartedKeyRef.current = null;
      return undefined;
    }
    const callKey = String(activeCall.callId || activeCall.startedAt || 'active');
    const manager = getInCallManager();
    try {
      if (inCallStartedKeyRef.current !== callKey) {
        inCallStartedKeyRef.current = callKey;
        manager?.stopRingtone?.();
        manager?.stopRingback?.();
        manager?.start?.({ media: activeCall.callType === 'video' ? 'video' : 'audio' });
        manager?.setKeepScreenOn?.(activeCall.callType === 'video');
      }
      manager?.setForceSpeakerphoneOn?.(isSpeakerOn);
    } catch {
      // Some Android builds do not expose the optional audio route module.
    }
    return undefined;
  }, [activeCall, localStream, isSpeakerOn, getInCallManager]);

  const toggleSpeaker = useCallback(() => {
    setIsSpeakerOn((previous) => {
      const next = !previous;
      try {
        getInCallManager()?.setForceSpeakerphoneOn?.(next);
      } catch {
        // Ignore route changes when the native module is unavailable.
      }
      return next;
    });
  }, [getInCallManager]);

  const syncActiveCalls = useCallback(async () => {
    if (!activeUserRef.current?.id) return;
    try {
      const data = await apiGetActiveCall();
      if (data.incomingCall && !activeCallRef.current) {
        const normalized = normalizeCallPayload(data.incomingCall, activeUserRef.current?.id);
        if (normalized) setIncomingCallSync(normalized);
      }
    } catch {
      // Ignore silent sync error
    }
  }, [setIncomingCallSync]);

  useEffect(() => {
    const socketConfig = getSocketConfig();
    if (!socketConfig.url || !socketConfig.auth.token) {
      return undefined;
    }

    const timersMap = typingTimersRef.current;

    let isDisposed = false;
    const socket = io(socketConfig.url, {
      auth: socketConfig.auth,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (isDisposed) return;
      setIsSocketConnected(true);
      if (joinedConvIdRef.current) {
        socket.emit('conversation:join', { conversationId: joinedConvIdRef.current });
      }
      syncActiveCalls();
    });

    socket.on('disconnect', () => {
      if (isDisposed) return;
      setIsSocketConnected(false);
    });

    socket.io.on('reconnect_attempt', () => {
      socket.auth = getSocketConfig().auth;
    });

    socket.on('session:revoked', (payload: any) => {
      if (isDisposed) return;
      resetCallState();
      socket.disconnect();
      logout('session_revoked');
      showToast(
        'Session Ended',
        payload?.message || 'Your session was revoked or signed in elsewhere.',
        'warning'
      );
    });

    socket.on('message:new', (payload: any) => {
      if (isDisposed || !payload) return;
      const rawConv = payload.conversation || null;
      const convId =
        payload.conversationId ||
        rawConv?._id ||
        rawConv?.id ||
        payload.message?.conversationId ||
        null;
      const normalizedConv = rawConv ? normalizeConversation(rawConv) : null;
      const normalizedMsg = payload.message
        ? normalizeMessage(payload.message, convId || normalizedConv?.id || null)
        : null;
      const targetConvId = normalizedConv?.id || (convId != null ? String(convId) : null);
      if (!targetConvId) return;

      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) => {
        const idx = prev.findIndex((c) => String(c.id) === String(targetConvId));
        if (idx === -1) {
          const baseConv: Conversation =
            normalizedConv || {
              id: targetConvId,
              thinkId: null,
              clientId: null,
              clientName: 'Client',
              clientAvatar: null,
              consultantId: null,
              consultantName: 'Consultant',
              consultantAvatar: null,
              status: 'accepted',
              messages: normalizedMsg ? [normalizedMsg] : [],
              updatedAt: normalizedMsg?.createdAt || new Date().toISOString(),
            };
          if (
            normalizedConv &&
            normalizedMsg &&
            !normalizedConv.messages.some((m) => String(m.id) === String(normalizedMsg.id))
          ) {
            baseConv.messages = [...normalizedConv.messages, normalizedMsg];
          }
          return [baseConv, ...prev];
        }

        return prev.map((c, i) => {
          if (i !== idx) return c;
          let nextMsgs = c.messages || [];
          if (normalizedMsg) {
            const exists = nextMsgs.some((m) => String(m.id) === String(normalizedMsg.id));
            if (exists) {
              nextMsgs = nextMsgs.map((m) =>
                String(m.id) === String(normalizedMsg.id) ? { ...m, ...normalizedMsg } : m
              );
            } else {
              const uid = activeUserRef.current?.id;
              const isFromMe =
                uid && normalizedMsg.senderId && String(normalizedMsg.senderId) === String(uid);
              const optMatch = isFromMe
                ? nextMsgs.find(
                    (m) =>
                      m.isOptimistic &&
                      String(m.text || '').trim() === String(normalizedMsg.text || '').trim()
                  )
                : null;
              if (optMatch) {
                nextMsgs = nextMsgs.map((m) => (m.id === optMatch.id ? normalizedMsg : m));
              } else {
                nextMsgs = [...nextMsgs, normalizedMsg];
              }
            }
          } else if (normalizedConv?.messages?.length) {
            nextMsgs = normalizedConv.messages;
          }
          return {
            ...c,
            ...(normalizedConv ? { ...normalizedConv, messages: nextMsgs } : { messages: nextMsgs }),
            updatedAt: normalizedMsg?.createdAt || normalizedConv?.updatedAt || c.updatedAt,
          };
        });
      });
    });

    socket.on('message:deleted', (payload: any) => {
      if (isDisposed || !payload?.conversationId || !payload?.messageId) return;
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) =>
          String(c.id) === String(payload.conversationId)
            ? {
                ...c,
                messages: (c.messages || []).filter(
                  (m) => String(m.id) !== String(payload.messageId)
                ),
              }
            : c
        )
      );
    });

    socket.on('conversation:read', (payload: any) => {
      if (isDisposed || !payload?.conversationId) return;
      const readBy = payload?.readBy;
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) => {
          if (String(c.id) !== String(payload.conversationId)) return c;
          return {
            ...c,
            messages: (c.messages || []).map((m) => {
              if (m.isRead) return m;
              const shouldMark = readBy ? !m.senderId || String(m.senderId) !== String(readBy) : true;
              return shouldMark ? { ...m, isRead: true } : m;
            }),
          };
        })
      );
    });

    socket.on('conversation:created', (payload: any) => {
      if (isDisposed) return;
      const normalized = normalizeConversation(payload?.conversation || payload);
      if (!normalized?.id) return;
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) => {
        const exists = prev.some((c) => String(c.id) === String(normalized.id));
        if (exists) return prev.map((c) => (String(c.id) === String(normalized.id) ? normalized : c));
        return [normalized, ...prev];
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.MY_THOUGHTS });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ALL_THOUGHTS });
    });

    socket.on('notification:new', (payload: any) => {
      if (isDisposed) return;
      const normalized = normalizeNotification(payload?.notification || payload);
      if (!normalized?.id) return;
      queryClient.setQueryData(QUERY_KEYS.NOTIFICATIONS, (prev: any[] = []) => {
        if (prev.some((n) => String(n.id) === String(normalized.id))) {
          return prev.map((n) => (String(n.id) === String(normalized.id) ? { ...n, ...normalized } : n));
        }
        return [normalized, ...prev];
      });
    });

    socket.on('presence:snapshot', (payload: any) => {
      if (isDisposed) return;
      const list = Array.isArray(payload?.onlineUserIds) ? payload.onlineUserIds : [];
      setOnlineUserIds(new Set(list.map(String)));
    });

    socket.on('presence:update', (payload: any) => {
      if (isDisposed || !payload?.userId) return;
      const uid = String(payload.userId);
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (payload.online) next.add(uid);
        else next.delete(uid);
        return next;
      });
    });

    socket.on('typing:start', (payload: any) => {
      if (isDisposed) return;
      const convId = payload?.conversationId;
      const uid = payload?.userId || payload?.senderId;
      if (!convId || (uid && String(uid) === String(activeUserRef.current?.id))) return;
      const convKey = String(convId);

      const existing = typingTimersRef.current.get(convKey);
      if (existing) clearTimeout(existing);

      setTypingByConv((prev) => ({
        ...prev,
        [convKey]: {
          userId: uid ? String(uid) : null,
          userName: payload?.userName || payload?.name || 'Typing',
        },
      }));

      const timer = setTimeout(() => {
        typingTimersRef.current.delete(convKey);
        setTypingByConv((prev) => {
          if (!prev[convKey]) return prev;
          const next = { ...prev };
          delete next[convKey];
          return next;
        });
      }, 5000);
      typingTimersRef.current.set(convKey, timer);
    });

    socket.on('typing:stop', (payload: any) => {
      if (isDisposed || !payload?.conversationId) return;
      const convKey = String(payload.conversationId);
      const existing = typingTimersRef.current.get(convKey);
      if (existing) {
        clearTimeout(existing);
        typingTimersRef.current.delete(convKey);
      }
      setTypingByConv((prev) => {
        if (!prev[convKey]) return prev;
        const next = { ...prev };
        delete next[convKey];
        return next;
      });
    });

    // Call signaling events
    socket.on('call:ringing', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (initiateFallbackTimerRef.current) {
        clearTimeout(initiateFallbackTimerRef.current);
        initiateFallbackTimerRef.current = null;
      }
      setActiveCallSync((prev) =>
        prev
          ? {
              ...prev,
              callId,
              status: prev.status === 'calling' ? 'ringing' : prev.status,
              statusText: prev.status === 'calling' ? 'Ringing...' : prev.statusText,
            }
          : prev
      );
    });

    socket.on('call:busy', (payload: any) => {
      if (isDisposed) return;
      setActiveCallSync((prev) =>
        prev
          ? { ...prev, status: 'busy', statusText: payload?.message || 'User is on another call' }
          : prev
      );
      scheduleAutoClose(2000);
    });

    socket.on('call:accepted', async (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || cancelledCallAttemptRef.current) return;
      // Acceptance can be broadcast to both participants. Offer creation is
      // caller-only; the callee waits for the caller's call:offer.
      if (!curr.isCaller) return;
      if (curr.callId && callId && String(curr.callId) !== String(callId)) return;

      const resolvedCallId = curr.callId || callId;
      const webrtc = getWebRtcModule();

      if (!webrtc || !resolvedCallId) {
        showToast(
          'Call Unavailable',
          'Live calls require the latest OverThink mobile app with calling support.',
          'error'
        );
        resetCallState();
        return;
      }

      setConnectionStatus('connecting');
      setActiveCallSync((prev) =>
        prev
          ? {
              ...prev,
              callId: resolvedCallId,
              status: 'connecting',
              statusText: 'Connecting...',
              acceptedAt: prev.acceptedAt || Date.now(),
            }
          : prev
      );

      try {
        // Guard against duplicate call:accepted events recreating an active offer
        if (
          pcRef.current &&
          pcRef.current.localDescription &&
          pcRef.current.signalingState !== 'closed'
        ) {
          return;
        }
        const pc = await createConfiguredPeerConnection(resolvedCallId, localStreamRef.current);
        if (!pc) return;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        const serializedOffer = serializeSdp(pc.localDescription);
        if (serializedOffer) {
          socket.emit('call:offer', {
            callId: resolvedCallId,
            sdp: serializedOffer,
          });
        }
      } catch (err: any) {
        showToast('Call Failed', err?.message || 'Could not establish the call connection.', 'error');
        if (socket.connected) {
          socket.emit('call:end', { callId: resolvedCallId, durationSeconds: 0, reason: 'connection_failed' });
        }
        resetCallState();
      }
    });

    socket.on('call:incoming', (payload: any) => {
      if (isDisposed) return;
      const normalized = normalizeCallPayload(payload, activeUserRef.current?.id);
      if (!normalized?.callId || activeCallRef.current) return;
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(normalized.callId)
      ) {
        return;
      }
      fetchIceServersCached();
      setIncomingCallSync(normalized);
      socket.emit('call:ring-ack', { callId: normalized.callId });
      try {
        getInCallManager()?.startRingtone?.('_DEFAULT_');
      } catch {
        // Optional ringtone module
      }
    });

    socket.on('call:offer', async (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId || !payload?.sdp) return;
      if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(callId)) return;
      if (pcCreationPromiseRef.current) {
        await pcCreationPromiseRef.current.catch(() => {});
      }
      if (!pcRef.current) {
        pendingOfferRef.current = payload;
        const curr = activeCallRef.current;
        if (curr && !curr.isCaller && localStreamRef.current) {
          pendingOfferRef.current = null;
          await createConfiguredPeerConnection(callId, localStreamRef.current);
          await processIncomingOffer(payload);
        }
        return;
      }
      await processIncomingOffer({
        callId,
        sdp: payload.sdp,
        isRenegotiation: Boolean(payload.isRenegotiation),
      });
    });

    socket.on('call:answer', async (payload: any) => {
      if (isDisposed) return;
      const webrtc = getWebRtcModule();
      const callId = extractCallId(payload);
      const pc = pcRef.current;
      const curr = activeCallRef.current;
      if (!webrtc || !pc || !curr || !payload?.sdp || String(curr.callId) !== String(callId)) return;

      try {
        await pc.setRemoteDescription(new webrtc.RTCSessionDescription(payload.sdp));
        await flushPendingIceCandidates(pc);
        syncE2eeFromPeerConnection(pc, callId);
      } catch {
        // Ignore answer error
      }
    });

    socket.on('call:ice-candidate', async (payload: any) => {
      if (isDisposed) return;
      const webrtc = getWebRtcModule();
      const callId = extractCallId(payload);
      const candidate = payload?.candidate;
      if (!webrtc || !callId || !candidate) return;

      const activeMatches =
        activeCallRef.current && String(activeCallRef.current.callId) === String(callId);
      const incomingMatches =
        incomingCallRef.current && String(incomingCallRef.current.callId) === String(callId);
      if (!activeMatches && !incomingMatches) return;

      const pc = pcRef.current;
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new webrtc.RTCIceCandidate(candidate));
        } catch {
          // Ignore ICE error
        }
      } else {
        pendingIceCandidatesRef.current.push(candidate);
      }
    });

    socket.on('call:media-state', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || (callId && String(curr.callId) !== String(callId))) return;
      if (payload?.userId && String(payload.userId) === String(activeUserRef.current?.id)) return;

      setPeerMediaState((prev) => ({
        audioEnabled:
          payload?.audioEnabled !== undefined ? Boolean(payload.audioEnabled) : prev.audioEnabled,
        videoEnabled:
          payload?.videoEnabled !== undefined ? Boolean(payload.videoEnabled) : prev.videoEnabled,
      }));
    });

    socket.on('call:upgrade-request', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || !callId || String(curr.callId) !== String(callId)) return;
      if (curr.callType === 'video') return;
      setUpgradeState('incoming_request');
    });

    socket.on('call:upgrade-response', async (payload: any) => {
      if (isDisposed) return;
      const webrtc = getWebRtcModule();
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || !callId || String(curr.callId) !== String(callId)) return;

      if (!payload?.accepted) {
        if (pendingUpgradeTrackRef.current) {
          try {
            pendingUpgradeTrackRef.current.stop();
          } catch {
            // Ignore
          }
          pendingUpgradeTrackRef.current = null;
        }
        setUpgradeState(null);
        showToast('Video Declined', `${curr.participantName} kept the call on audio only.`, 'info');
        return;
      }

      const track = pendingUpgradeTrackRef.current;
      pendingUpgradeTrackRef.current = null;
      setUpgradeState(null);
      if (!webrtc || !track || !pcRef.current) return;

      const currStream = localStreamRef.current || new webrtc.MediaStream();
      currStream.addTrack(track);
      const updatedStream = new webrtc.MediaStream(currStream.getTracks());
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
      isVideoOffRef.current = false;
      setIsVideoOff(false);
      setIsSpeakerOn(true);
      setActiveCallSync((prev) =>
        prev && String(prev.callId) === String(callId) ? { ...prev, callType: 'video' } : prev
      );

      pcRef.current.addTrack(track, updatedStream);
      socket.emit('call:media-state', {
        callId: curr.callId,
        audioEnabled: !isMutedRef.current,
        videoEnabled: true,
      });

      try {
        const offer = await pcRef.current.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pcRef.current.setLocalDescription(offer);
        const serializedUpgrade = serializeSdp(pcRef.current.localDescription);
        if (serializedUpgrade) {
          socket.emit('call:offer', {
            callId: curr.callId,
            sdp: serializedUpgrade,
            isRenegotiation: true,
          });
        }
      } catch {
        // Ignore renegotiation failure
      }
    });

    socket.on('call:answered-elsewhere', () => {
      if (isDisposed) return;
      setIncomingCallSync(null);
    });

    socket.on('call:rejected', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (incomingCallRef.current && incomingCallRef.current.callId === callId) {
        setIncomingCallSync(null);
        return;
      }
      if (activeCallRef.current && activeCallRef.current.callId === callId) {
        setActiveCallSync((prev) =>
          prev
            ? {
                ...prev,
                status: 'rejected',
                statusText: payload?.reason === 'busy' ? 'User is on another call' : 'Call declined',
              }
            : prev
        );
        scheduleAutoClose(1800);
      }
    });

    socket.on('call:missed', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (incomingCallRef.current && incomingCallRef.current.callId === callId) {
        showToast(
          'Missed Call',
          `Missed ${incomingCallRef.current.callType} call from ${incomingCallRef.current.participantName}`,
          'info'
        );
        setIncomingCallSync(null);
        return;
      }
      if (activeCallRef.current && activeCallRef.current.callId === callId) {
        setActiveCallSync((prev) => (prev ? { ...prev, status: 'missed', statusText: 'No answer' } : prev));
        scheduleAutoClose(1800);
      }
    });

    socket.on('call:ended', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      const matchesIncoming =
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(callId);
      const currActive = activeCallRef.current;
      const matchesActive =
        currActive &&
        String(currActive.callId) === String(callId);
      if (matchesActive && !currActive.connectedAt && payload?.reason && !['hangup', 'cancelled', 'completed'].includes(String(payload.reason))) {
        showToast('Call Ended', payload?.message || `Call disconnected (${payload.reason}).`, 'info');
      }
      if (matchesIncoming || matchesActive) resetCallState();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CALLS });
    });

    socket.on('call:error', (payload: any) => {
      if (isDisposed) return;
      showToast('Call Error', payload?.message || 'A call connection error occurred.', 'error');
      resetCallState();
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        if (socketRef.current && !socketRef.current.connected) {
          socketRef.current.auth = getSocketConfig().auth;
          socketRef.current.connect();
        }
        syncActiveCalls();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CONVERSATIONS });
      }
    });

    return () => {
      isDisposed = true;
      appStateSub.remove();
      timersMap.forEach((t) => clearTimeout(t));
      timersMap.clear();
      teardownMediaAndWebRTC();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [
    user.id,
    createConfiguredPeerConnection,
    fetchIceServersCached,
    flushPendingIceCandidates,
    getInCallManager,
    logout,
    processIncomingOffer,
    resetCallState,
    scheduleAutoClose,
    setActiveCallSync,
    setIncomingCallSync,
    showToast,
    syncActiveCalls,
    syncE2eeFromPeerConnection,
    teardownMediaAndWebRTC,
  ]);

  const joinConversation = useCallback((conversationId?: string | null) => {
    const convId = conversationId ? String(conversationId) : null;
    joinedConvIdRef.current = convId;
    if (convId && socketRef.current?.connected) {
      socketRef.current.emit('conversation:join', { conversationId: convId });
    }
  }, []);

  const emitTypingStart = useCallback((conversationId?: string | null) => {
    if (!conversationId || !socketRef.current?.connected) return;
    socketRef.current.emit('typing:start', { conversationId: String(conversationId) });
  }, []);

  const emitTypingStop = useCallback((conversationId?: string | null) => {
    if (!conversationId || !socketRef.current?.connected) return;
    socketRef.current.emit('typing:stop', { conversationId: String(conversationId) });
  }, []);

  const checkUserPresence = useCallback(async (userId?: string | null) => {
    if (!userId) return false;
    try {
      const res = await apiGetCallPresence(userId);
      const uid = String(res.userId || userId);
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (res.online) next.add(uid);
        else next.delete(uid);
        return next;
      });
      return Boolean(res.online);
    } catch {
      return false;
    }
  }, []);

  const isUserOnline = useCallback(
    (userId?: string | null) => Boolean(userId && onlineUserIds.has(String(userId))),
    [onlineUserIds]
  );

  const startCall = useCallback(
    async ({
      conversationId = null,
      thoughtId = null,
      calleeId = null,
      participantName = 'Participant',
      participantAvatar = null,
      participantRole = 'participant',
      callType = 'video',
    }: StartCallParams) => {
      if (activeCallRef.current || incomingCallRef.current) {
        showToast('Call in Progress', 'Finish the current call before starting a new one.', 'info');
        return false;
      }
      if (!conversationId && !thoughtId) {
        showToast(
          'Cannot Start Call',
          'Open an accepted consultation room before placing a call.',
          'error'
        );
        return false;
      }

      cancelledCallAttemptRef.current = false;
      isEndingRef.current = false;

      const webrtc = getWebRtcModule();
      if (!webrtc) {
        showToast(
          'Calling Unavailable',
          'Live calls require the latest OverThink mobile app with calling support.',
          'error'
        );
        return false;
      }

      try {
        const stream = await requestNativeCallMedia(webrtc, callType, 'user');
        if (cancelledCallAttemptRef.current) {
          stopNativeMediaStream(stream);
          return false;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
      } catch (err: any) {
        showToast(
          callType === 'video' ? 'Camera / Mic Permission Needed' : 'Microphone Permission Needed',
          classifyNativeMediaError(err, callType),
          'error'
        );
        return false;
      }

      isMutedRef.current = false;
      isVideoOffRef.current = callType !== 'video';
      facingModeRef.current = 'user';
      setIsMuted(false);
      setIsVideoOff(callType !== 'video');
      setIsSpeakerOn(callType === 'video');
      setFacingMode('user');
      setIsMinimized(false);
      setConnectionStatus('calling');
      setPeerMediaState({ audioEnabled: true, videoEnabled: callType === 'video' });
      setUpgradeState(null);
      setE2eeState(INITIAL_E2EE_STATE);
      fetchIceServersCached();

      setActiveCallSync({
        callId: null,
        conversationId,
        thoughtId,
        calleeId,
        callType,
        status: 'calling',
        statusText: 'Calling...',
        participantId: calleeId,
        participantName: participantName || 'Participant',
        participantAvatar,
        participantRole: participantRole || 'participant',
        isCaller: true,
        startedAt: Date.now(),
      });

      const payload = {
        ...(conversationId ? { conversationId } : {}),
        ...(thoughtId ? { thoughtId } : {}),
        ...(calleeId ? { calleeId } : {}),
        callType,
      };

      const runRestInitiateFallback = async () => {
        if (!activeCallRef.current || activeCallRef.current.callId || cancelledCallAttemptRef.current) {
          return;
        }
        try {
          const data = await apiInitiateCall(payload);
          if (data?.busy || data?.status === 'busy') {
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
            return;
          }
          const callId = extractCallId(data);
          if (callId) {
            setActiveCallSync((prev) =>
              prev ? { ...prev, callId, status: 'ringing', statusText: 'Ringing...' } : prev
            );
          }
        } catch (err: any) {
          showToast('Call Failed', err?.message || 'Could not start call.', 'error');
          resetCallState();
        }
      };

      const socket = socketRef.current;
      if (socket?.connected) {
        let settledBySocket = false;
        socket.emit('call:initiate', payload, async (ack: any) => {
          settledBySocket = true;
          if (initiateFallbackTimerRef.current) {
            clearTimeout(initiateFallbackTimerRef.current);
            initiateFallbackTimerRef.current = null;
          }
          if (!ack) return;
          if (ack?.busy || ack?.code === 'USER_BUSY') {
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
            return;
          }
          if (ack?.error || ack?.success === false) {
            await runRestInitiateFallback();
            return;
          }
          const callId = extractCallId(ack?.data || ack);
          if (callId) {
            setActiveCallSync((prev) =>
              prev ? { ...prev, callId, status: 'ringing', statusText: 'Ringing...' } : prev
            );
          }
        });

        initiateFallbackTimerRef.current = setTimeout(() => {
          initiateFallbackTimerRef.current = null;
          if (!settledBySocket && activeCallRef.current && !activeCallRef.current.callId) {
            runRestInitiateFallback();
          }
        }, 3500);
      } else {
        await runRestInitiateFallback();
      }
      return true;
    },
    [fetchIceServersCached, resetCallState, scheduleAutoClose, setActiveCallSync, showToast]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCallRef.current;
    if (!inc?.callId || isAcceptingRef.current) return;
    cancelledCallAttemptRef.current = false;
    isEndingRef.current = false;
    const webrtc = getWebRtcModule();
    if (!webrtc) {
      showToast(
        'Calling Unavailable',
        'Live calls require the latest OverThink mobile app with calling support.',
        'error'
      );
      setIncomingCallSync(null);
      if (socketRef.current?.connected) {
        socketRef.current.emit('call:reject', {
          callId: inc.callId,
          reason: 'unsupported_device',
        });
      } else {
        try {
          await apiRejectCall(inc.callId, { reason: 'unsupported_device' });
        } catch (err: any) {
          showToast(
            'Could Not Decline Call',
            err?.message || 'The call may continue ringing until it times out.',
            'error'
          );
        }
      }
      return;
    }

    isAcceptingRef.current = true;
    try {
      setIncomingCallSync(null);
      setIsMinimized(false);
      setPeerMediaState({ audioEnabled: true, videoEnabled: inc.callType === 'video' });
      setUpgradeState(null);
      setE2eeState(INITIAL_E2EE_STATE);

      const now = Date.now();
      setActiveCallSync({
        ...inc,
        status: 'connecting',
        statusText: 'Connecting...',
        isCaller: false,
        acceptedAt: now,
        connectedAt: null,
      });
      setConnectionStatus('connecting');

      let stream: any;
      let resolvedVideoFallback = false;
      try {
        stream = await requestNativeCallMedia(webrtc, inc.callType, 'user');
      } catch (err: any) {
        if (inc.callType === 'video') {
          try {
            stream = await requestNativeCallMedia(webrtc, 'audio', 'user');
            resolvedVideoFallback = true;
          } catch (audioErr: any) {
            err = audioErr;
          }
        }
        if (!stream) {
          showToast(
            inc.callType === 'video' ? 'Camera / Mic Permission Needed' : 'Microphone Permission Needed',
            classifyNativeMediaError(err, inc.callType),
            'error'
          );
          if (socketRef.current?.connected) {
            socketRef.current.emit('call:reject', {
              callId: inc.callId,
              reason: 'media_permission_denied',
            });
          } else {
            await apiRejectCall(inc.callId, { reason: 'media_permission_denied' }).catch(() => {});
          }
          resetCallState();
          return;
        }
      }

      if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(inc.callId)) {
        stopNativeMediaStream(stream);
        return;
      }
      localStreamRef.current = stream;
      setLocalStream(stream);
      isMutedRef.current = false;
      isVideoOffRef.current = inc.callType !== 'video' || resolvedVideoFallback;
      facingModeRef.current = 'user';
      setIsMuted(false);
      setIsVideoOff(inc.callType !== 'video' || resolvedVideoFallback);
      setIsSpeakerOn(inc.callType === 'video');
      setFacingMode('user');
      try {
        getInCallManager()?.stopRingtone?.();
      } catch {
        // Ignore
      }

      try {
        await createConfiguredPeerConnection(inc.callId, stream);
      } catch (pcErr: any) {
        console.warn('[WebRTC] PeerConnection init warning during accept:', pcErr?.message);
      }

      let acceptedConfirmed = false;
      if (socketRef.current?.connected) {
        const acceptAck: any = await new Promise((resolve) => {
          const timer = setTimeout(() => resolve({ success: true, timedOut: true }), 3000);
          socketRef.current?.emit('call:accept', { callId: inc.callId }, (ack: any) => {
            clearTimeout(timer);
            resolve(ack);
          });
        });
        if (!acceptAck || (!acceptAck.error && acceptAck.success !== false)) {
          acceptedConfirmed = true;
        }
        if (acceptAck?.timedOut) {
          apiAcceptCall(inc.callId).catch(() => {});
        }
      }

      if (!acceptedConfirmed) {
        try {
          await apiAcceptCall(inc.callId);
          acceptedConfirmed = true;
        } catch (err: any) {
          showToast('Call Error', err?.message || 'Could not accept call.', 'error');
          resetCallState();
          return;
        }
      }

      if (
        acceptedConfirmed &&
        pendingOfferRef.current &&
        String(extractCallId(pendingOfferRef.current)) === String(inc.callId)
      ) {
        const bufferedOffer = pendingOfferRef.current;
        pendingOfferRef.current = null;
        if (!pcRef.current) {
          await createConfiguredPeerConnection(inc.callId, localStreamRef.current);
        }
        await processIncomingOffer(bufferedOffer);
      }
    } finally {
      isAcceptingRef.current = false;
    }
  }, [
    createConfiguredPeerConnection,
    getInCallManager,
    processIncomingOffer,
    resetCallState,
    setActiveCallSync,
    setIncomingCallSync,
    showToast,
  ]);

  const rejectIncomingCall = useCallback(
    async (reason = 'declined') => {
      const inc = incomingCallRef.current;
      try {
        getInCallManager()?.stopRingtone?.();
      } catch {
        // Ignore
      }
      setIncomingCallSync(null);
      if (!inc?.callId) return;
      if (socketRef.current?.connected) {
        socketRef.current.emit('call:reject', { callId: inc.callId, reason });
      } else {
        await apiRejectCall(inc.callId, { reason }).catch(() => {});
      }
    },
    [getInCallManager, setIncomingCallSync]
  );

  const endCall = useCallback(
    async (reason = 'hangup') => {
      if (isEndingRef.current) return;
      isEndingRef.current = true;
      cancelledCallAttemptRef.current = true;

      const curr = activeCallRef.current;
      const durationSeconds = curr?.connectedAt
        ? Math.max(0, Math.floor((Date.now() - curr.connectedAt) / 1000))
        : 0;
      resetCallState();
      if (!curr?.callId) return;
      if (socketRef.current?.connected) {
        socketRef.current.emit('call:end', { callId: curr.callId, durationSeconds, reason });
      } else {
        await apiEndCall(curr.callId, { durationSeconds, reason }).catch(() => {});
      }
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CALLS });
    },
    [resetCallState]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    const stream = localStreamRef.current;
    if (stream && typeof stream.getAudioTracks === 'function') {
      stream.getAudioTracks().forEach((track: any) => {
        track.enabled = !nextMuted;
      });
    }

    const curr = activeCallRef.current;
    if (curr?.callId && socketRef.current?.connected) {
      socketRef.current.emit('call:media-state', {
        callId: curr.callId,
        audioEnabled: !nextMuted,
        videoEnabled: !isVideoOffRef.current,
      });
    }
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream || typeof stream.getVideoTracks !== 'function') return;
    const videoTracks = stream.getVideoTracks();
    if (!videoTracks.length) return;

    const nextOff = !isVideoOffRef.current;
    isVideoOffRef.current = nextOff;
    setIsVideoOff(nextOff);

    videoTracks.forEach((track: any) => {
      track.enabled = !nextOff;
    });

    const curr = activeCallRef.current;
    if (curr?.callId && socketRef.current?.connected) {
      socketRef.current.emit('call:media-state', {
        callId: curr.callId,
        audioEnabled: !isMutedRef.current,
        videoEnabled: !nextOff,
      });
    }
  }, []);

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || typeof stream.getVideoTracks !== 'function') return;
    const videoTracks = stream.getVideoTracks();
    const firstTrack = videoTracks?.[0];
    if (!firstTrack) return;

    const nextFacing: 'user' | 'environment' =
      facingModeRef.current === 'user' ? 'environment' : 'user';

    if (typeof firstTrack._switchCamera === 'function') {
      firstTrack._switchCamera();
      facingModeRef.current = nextFacing;
      setFacingMode(nextFacing);
      return;
    }

    const webrtc = getWebRtcModule();
    const pc = pcRef.current;
    if (!webrtc || !pc) return;

    try {
      const { stream: camStream, track: newTrack } = await requestNativeCameraTrack(webrtc, nextFacing);
      if (!newTrack) {
        stopNativeMediaStream(camStream);
        return;
      }
      const sender = pc.getSenders?.().find((s: any) => s.track?.kind === 'video' || !s.track);
      if (sender) await sender.replaceTrack(newTrack);
      else pc.addTrack(newTrack, stream);

      videoTracks.forEach((t: any) => {
        try {
          t.stop();
        } catch {
          // Ignore
        }
        stream.removeTrack(t);
      });
      stream.addTrack(newTrack);
      const updated = new webrtc.MediaStream(stream.getTracks());
      localStreamRef.current = updated;
      setLocalStream(updated);
      facingModeRef.current = nextFacing;
      setFacingMode(nextFacing);
    } catch {
      showToast('Camera Switch', 'Could not switch camera right now.', 'info');
    }
  }, [showToast]);

  const requestUpgradeToVideo = useCallback(async () => {
    const webrtc = getWebRtcModule();
    const curr = activeCallRef.current;
    if (!curr || curr.callType === 'video') return;
    if (!webrtc) {
      showToast(
        'Update APK Required',
        'Install the latest OverThink APK release to use live video calling.',
        'info'
      );
      return;
    }
    if (upgradeState === 'outgoing_pending') return;

    try {
      const { stream: camStream, track } = await requestNativeCameraTrack(webrtc, 'user');
      if (!track) {
        stopNativeMediaStream(camStream);
        return;
      }

      if (!pcRef.current || curr.status !== 'connected') {
        const currStream = localStreamRef.current || new webrtc.MediaStream();
        currStream.getVideoTracks?.().forEach((oldTrack: any) => {
          try {
            oldTrack.stop();
          } catch {
          }
          currStream.removeTrack?.(oldTrack);
        });
        currStream.addTrack(track);
        const updatedStream = new webrtc.MediaStream(currStream.getTracks());
        localStreamRef.current = updatedStream;
        setLocalStream(updatedStream);
        isVideoOffRef.current = false;
        setIsVideoOff(false);
        facingModeRef.current = 'user';
        setFacingMode('user');
        setPeerMediaState((prev) => ({ ...prev, videoEnabled: true }));
        setActiveCallSync((prev) => (prev ? { ...prev, callType: 'video' } : prev));
        return;
      }

      if (!curr.callId) {
        stopNativeMediaStream(camStream);
        return;
      }
      pendingUpgradeTrackRef.current = track;
      setUpgradeState('outgoing_pending');
      socketRef.current?.emit('call:upgrade-request', {
        callId: curr.callId,
        toCallType: 'video',
      });
    } catch (err: any) {
      showToast('Camera Needed', classifyNativeMediaError(err, 'video'), 'error');
    }
  }, [setActiveCallSync, showToast, upgradeState]);

  const respondToVideoUpgrade = useCallback(
    async (accepted: boolean) => {
      const webrtc = getWebRtcModule();
      const curr = activeCallRef.current;
      if (!curr?.callId) return;
      setUpgradeState(null);

      if (!accepted || !webrtc) {
        socketRef.current?.emit('call:upgrade-response', {
          callId: curr.callId,
          accepted: false,
        });
        return;
      }

      try {
        const { stream: camStream, track } = await requestNativeCameraTrack(webrtc, 'user');
        if (!track) {
          stopNativeMediaStream(camStream);
          socketRef.current?.emit('call:upgrade-response', { callId: curr.callId, accepted: false });
          return;
        }
        const currStream = localStreamRef.current || new webrtc.MediaStream();
        currStream.addTrack(track);
        const updatedStream = new webrtc.MediaStream(currStream.getTracks());
        localStreamRef.current = updatedStream;
        setLocalStream(updatedStream);
        isVideoOffRef.current = false;
        setIsVideoOff(false);
        setIsSpeakerOn(true);
        setActiveCallSync((prev) =>
          prev && String(prev.callId) === String(curr.callId) ? { ...prev, callType: 'video' } : prev
        );
        pcRef.current?.addTrack(track, updatedStream);
        socketRef.current?.emit('call:media-state', {
          callId: curr.callId,
          audioEnabled: !isMutedRef.current,
          videoEnabled: true,
        });
        socketRef.current?.emit('call:upgrade-response', { callId: curr.callId, accepted: true });
      } catch (err: any) {
        showToast('Camera Needed', classifyNativeMediaError(err, 'video'), 'error');
        socketRef.current?.emit('call:upgrade-response', { callId: curr.callId, accepted: false });
      }
    },
    [setActiveCallSync, showToast]
  );

  const value = useMemo(
    () => ({
      isSocketConnected,
      onlineUserIds,
      isUserOnline,
      checkUserPresence,
      typingByConv,
      joinConversation,
      emitTypingStart,
      emitTypingStop,
      activeCall,
      incomingCall,
      localStream,
      remoteStream,
      remoteMediaTick,
      callSeconds,
      isMuted,
      isVideoOff,
      facingMode,
      isMinimized,
      setIsMinimized,
      isSpeakerOn,
      connectionStatus,
      peerMediaState,
      upgradeState,
      e2eeState,
      webrtcSupported,
      toggleMute,
      toggleCamera,
      switchCamera,
      toggleSpeaker,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCall,
      requestUpgradeToVideo,
      respondToVideoUpgrade,
    }),
    [
      isSocketConnected,
      onlineUserIds,
      isUserOnline,
      checkUserPresence,
      typingByConv,
      joinConversation,
      emitTypingStart,
      emitTypingStop,
      activeCall,
      incomingCall,
      localStream,
      remoteStream,
      remoteMediaTick,
      callSeconds,
      isMuted,
      isVideoOff,
      facingMode,
      isMinimized,
      isSpeakerOn,
      connectionStatus,
      peerMediaState,
      upgradeState,
      e2eeState,
      webrtcSupported,
      toggleMute,
      toggleCamera,
      switchCamera,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCall,
      requestUpgradeToVideo,
      respondToVideoUpgrade,
      toggleSpeaker,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
