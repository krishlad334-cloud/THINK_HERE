import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { CallAndSocketContext } from './useCallAndSocket';
import { useApp } from './useApp';
import {
  acceptCall as apiAcceptCall,
  endCall as apiEndCall,
  getActiveCall as apiGetActiveCall,
  getCallPresence as apiGetCallPresence,
  getIceServers as apiGetIceServers,
  getSocketConfig,
  initiateCall as apiInitiateCall,
  rejectCall as apiRejectCall,
} from '../lib/api';
import {
  classifyMediaError,
  computeCallSafetyCode,
  extractCallId,
  extractDtlsFingerprintFromSdp,
  normalizeCallPayload,
  requestCameraTrack,
  requestUserMediaForCall,
  stopMediaStream,
} from '../utils/callMediaHelpers';
import {
  playCallEndTone,
  startIncomingRingtone,
  startOutgoingRingback,
  stopAllCallTones,
} from '../utils/callSounds';

const FALLBACK_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const IDLE_CALL_SOCKET_VALUE = {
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
  isMuted: false,
  isVideoOff: false,
  facingMode: 'user',
  isMinimized: false,
  setIsMinimized: () => {},
  callSeconds: 0,
  connectionStatus: 'idle',
  peerMediaState: { audioEnabled: true, videoEnabled: true },
  upgradeState: null,
  e2eeState: { active: false, protocol: 'DTLS-SRTP', safetyCode: null, fingerprintTag: null },
  mediaPermissionError: null,
  clearMediaPermissionError: () => {},
  startCall: async () => false,
  acceptIncomingCall: async () => {},
  rejectIncomingCall: () => {},
  endCall: () => {},
  toggleMute: () => {},
  toggleCamera: () => {},
  switchCamera: async () => {},
  requestUpgradeToVideo: async () => {},
  respondToVideoUpgrade: async () => {},
};

export function CallAndSocketProvider({ children }) {
  const {
    activeUser,
    isAuthenticated,
    sessionSid,
    conversations,
    thinks,
    logoutUser,
    showToast,
    realtimeHandlers,
  } = useApp();

  if (!isAuthenticated || !activeUser?.id) {
    return (
      <CallAndSocketContext.Provider value={IDLE_CALL_SOCKET_VALUE}>
        {children}
      </CallAndSocketContext.Provider>
    );
  }

  return (
    <AuthenticatedCallAndSocketManager
      key={activeUser.id}
      activeUser={activeUser}
      sessionSid={sessionSid}
      conversations={conversations}
      thinks={thinks}
      logoutUser={logoutUser}
      showToast={showToast}
      realtimeHandlers={realtimeHandlers}
    >
      {children}
    </AuthenticatedCallAndSocketManager>
  );
}

function AuthenticatedCallAndSocketManager({
  children,
  activeUser,
  sessionSid,
  conversations,
  thinks,
  logoutUser,
  showToast,
  realtimeHandlers,
}) {

  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [typingByConv, setTypingByConv] = useState({});

  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [remoteMediaTick, setRemoteMediaTick] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [isMinimized, setIsMinimized] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState('idle');
  const [peerMediaState, setPeerMediaState] = useState({
    audioEnabled: true,
    videoEnabled: true,
  });
  const [upgradeState, setUpgradeState] = useState(null); // null | 'outgoing_pending' | 'incoming_request'
  const [e2eeState, setE2eeState] = useState({
    active: false,
    protocol: 'DTLS-SRTP',
    safetyCode: null,
    fingerprintTag: null,
  });
  const [mediaPermissionError, setMediaPermissionError] = useState(null);

  // Operational refs so socket/WebRTC callbacks never suffer stale closures
  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const pcCreationPromiseRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const activeCallRef = useRef(null);
  const incomingCallRef = useRef(null);
  const pendingIceCandidatesRef = useRef([]);
  const pendingOfferRef = useRef(null);
  const iceServersPromiseRef = useRef(null);
  const pendingUpgradeTrackRef = useRef(null);

  const isMutedRef = useRef(false);
  const isVideoOffRef = useRef(false);
  const facingModeRef = useRef('user');
  const currentDeviceIdRef = useRef(null);
  const joinedConvIdRef = useRef(null);

  const ringTimeoutTimerRef = useRef(null);
  const initiateFallbackTimerRef = useRef(null);
  const autoCloseTimerRef = useRef(null);
  const disconnectRestartTimerRef = useRef(null);
  const connectionTimeoutTimerRef = useRef(null);
  const lastIceRestartAtRef = useRef(0);
  const isAcceptingRef = useRef(false);
  const isEndingRef = useRef(false);
  const cancelledCallAttemptRef = useRef(false);
  const typingExpireTimersRef = useRef(new Map());

  const activeUserRef = useRef(activeUser);
  const conversationsRef = useRef(conversations);
  const thinksRef = useRef(thinks);
  const realtimeHandlersRef = useRef(realtimeHandlers);
  const logoutUserRef = useRef(logoutUser);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    activeUserRef.current = activeUser;
    conversationsRef.current = conversations;
    thinksRef.current = thinks;
    realtimeHandlersRef.current = realtimeHandlers;
    logoutUserRef.current = logoutUser;
    showToastRef.current = showToast;
  }, [activeUser, conversations, thinks, realtimeHandlers, logoutUser, showToast]);

  const setActiveCallSync = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(activeCallRef.current) : updater;
    activeCallRef.current = next;
    realtimeHandlersRef.current?.setActiveCallSnapshot?.(next);
    setActiveCall(next);
  }, []);

  const setIncomingCallSync = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(incomingCallRef.current) : updater;
    incomingCallRef.current = next;
    setIncomingCall(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (ringTimeoutTimerRef.current) {
      clearTimeout(ringTimeoutTimerRef.current);
      ringTimeoutTimerRef.current = null;
    }
    if (initiateFallbackTimerRef.current) {
      clearTimeout(initiateFallbackTimerRef.current);
      initiateFallbackTimerRef.current = null;
    }
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    if (disconnectRestartTimerRef.current) {
      clearTimeout(disconnectRestartTimerRef.current);
      disconnectRestartTimerRef.current = null;
    }
    if (connectionTimeoutTimerRef.current) {
      clearTimeout(connectionTimeoutTimerRef.current);
      connectionTimeoutTimerRef.current = null;
    }
  }, []);

  const teardownMediaAndWebRTC = useCallback(() => {
    clearTimers();
    stopAllCallTones();

    if (pendingUpgradeTrackRef.current) {
      try {
        pendingUpgradeTrackRef.current.stop();
      } catch {
        // Ignore stopped track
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
      stopMediaStream(localStreamRef.current);
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      stopMediaStream(remoteStreamRef.current);
      remoteStreamRef.current = null;
    }

    pendingIceCandidatesRef.current = [];
    pendingOfferRef.current = null;
    iceServersPromiseRef.current = null;
    pcCreationPromiseRef.current = null;
    isAcceptingRef.current = false;
    isMutedRef.current = false;
    isVideoOffRef.current = false;
    facingModeRef.current = 'user';
    currentDeviceIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setRemoteMediaTick(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setFacingMode('user');
    setIsMinimized(false);
    setCallSeconds(0);
    setConnectionStatus('idle');
    setPeerMediaState({ audioEnabled: true, videoEnabled: true });
    setUpgradeState(null);
    setE2eeState({ active: false, protocol: 'DTLS-SRTP', safetyCode: null, fingerprintTag: null });
  }, [clearTimers]);

  const syncE2eeFromPeerConnection = useCallback((pc, callId) => {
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

  const resetAllCallState = useCallback(() => {
    teardownMediaAndWebRTC();
    setActiveCallSync(null);
    setIncomingCallSync(null);
    isEndingRef.current = false;
  }, [setActiveCallSync, setIncomingCallSync, teardownMediaAndWebRTC]);

  // Live MM:SS duration counter only while call is connected
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      return undefined;
    }
    const baseTime = activeCall.connectedAt || activeCall.acceptedAt || Date.now();
    const syncSeconds = () => {
      setCallSeconds(Math.max(0, Math.floor((Date.now() - baseTime) / 1000)));
    };
    syncSeconds();
    const interval = setInterval(syncSeconds, 1000);
    return () => clearInterval(interval);
  }, [activeCall]);

  const flushPendingIceCandidates = useCallback(async (pc) => {
    if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
    const queued = [...pendingIceCandidatesRef.current];
    pendingIceCandidatesRef.current = [];
    for (const candidate of queued) {
      if (!candidate || !candidate.candidate) continue;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn('[WebRTC] Failed to add queued ICE candidate:', err.message);
      }
    }
  }, []);

  const attemptIceRestart = useCallback(async (callId) => {
    const pc = pcRef.current;
    const socket = socketRef.current;
    if (!pc || !socket?.connected || !callId) return;

    const now = Date.now();
    if (now - lastIceRestartAtRef.current < 4000) return;
    lastIceRestartAtRef.current = now;

    try {
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      socket.emit('call:offer', {
        callId,
        sdp: pc.localDescription,
        iceRestart: true,
      });
    } catch (err) {
      console.warn('[WebRTC] ICE restart failed:', err.message);
    }
  }, []);

  const fetchIceServersCached = useCallback(() => {
    if (!iceServersPromiseRef.current) {
      const timeoutFallback = new Promise((resolve) => {
        setTimeout(() => resolve(FALLBACK_ICE_SERVERS), 2500);
      });
      const fetchTask = apiGetIceServers()
        .then((res) =>
          Array.isArray(res?.iceServers) && res.iceServers.length > 0
            ? res.iceServers
            : FALLBACK_ICE_SERVERS
        )
        .catch(() => FALLBACK_ICE_SERVERS);
      iceServersPromiseRef.current = Promise.race([fetchTask, timeoutFallback]);
    }
    return iceServersPromiseRef.current;
  }, []);

  const createConfiguredPeerConnection = useCallback(
    async (callId, stream) => {
      if (pcCreationPromiseRef.current) {
        await pcCreationPromiseRef.current.catch(() => {});
        if (pcRef.current) return pcRef.current;
      }

      const task = (async () => {
        const rawIceServers = await fetchIceServersCached();
        const iceServers = (Array.isArray(rawIceServers) ? rawIceServers : FALLBACK_ICE_SERVERS)
          .filter(Boolean)
          .map((server) => {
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

        let pc;
        try {
          pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4 });
        } catch {
          pc = new RTCPeerConnection({ iceServers });
        }
        pcRef.current = pc;

        if (connectionTimeoutTimerRef.current) {
          clearTimeout(connectionTimeoutTimerRef.current);
          connectionTimeoutTimerRef.current = null;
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
        setTimeout(() => {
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

        if (stream) {
          stream.getTracks().forEach((track) => {
            pc.addTrack(track, stream);
          });
        }

        pc.onicecandidate = (event) => {
          if (event.candidate?.candidate && socketRef.current?.connected) {
            socketRef.current.emit('call:ice-candidate', {
              callId,
              candidate: {
                candidate: String(event.candidate.candidate),
                sdpMid: event.candidate.sdpMid ?? null,
                sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
              },
            });
          }
        };

        pc.ontrack = (event) => {
          if (connectionTimeoutTimerRef.current) {
            clearTimeout(connectionTimeoutTimerRef.current);
            connectionTimeoutTimerRef.current = null;
          }
          const incomingStream = event.streams?.[0];
          const prevTracks = remoteStreamRef.current ? remoteStreamRef.current.getTracks() : [];
          const mergedTracks = incomingStream
            ? incomingStream.getTracks()
            : [...prevTracks.filter((t) => t.id !== event.track.id), event.track];

          const nextRemoteStream = new MediaStream(mergedTracks);
          remoteStreamRef.current = nextRemoteStream;
          setRemoteStream(nextRemoteStream);
          setRemoteMediaTick((t) => t + 1);

          if (event.track) {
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
            if (disconnectRestartTimerRef.current) {
              clearTimeout(disconnectRestartTimerRef.current);
              disconnectRestartTimerRef.current = null;
            }
            setConnectionStatus('connected');
            if (connectionTimeoutTimerRef.current) {
              clearTimeout(connectionTimeoutTimerRef.current);
              connectionTimeoutTimerRef.current = null;
            }
            setActiveCallSync((prev) => {
              if (!prev || String(prev.callId) !== String(callId)) return prev;
              const connectedAt = prev.connectedAt || prev.acceptedAt || Date.now();
              return {
                ...prev,
                status: 'connected',
                statusText: '',
                connectedAt,
              };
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
            setConnectionStatus('connected');
            setActiveCallSync((prev) => {
              if (!prev || String(prev.callId) !== String(callId)) return prev;
              const connectedAt = prev.connectedAt || prev.acceptedAt || Date.now();
              return {
                ...prev,
                status: 'connected',
                statusText: '',
                connectedAt,
              };
            });
          } else if (state === 'failed') {
            setConnectionStatus('reconnecting');
            setActiveCallSync((prev) =>
              prev && String(prev.callId) === String(callId)
                ? { ...prev, status: 'reconnecting', statusText: 'Reconnecting...' }
                : prev
            );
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
    async ({ callId, sdp, isRenegotiation = false }) => {
      const pc = pcRef.current;
      const curr = activeCallRef.current;
      if (!pc || !curr || String(curr.callId) !== String(callId) || !sdp) {
        return;
      }

      try {
        if (pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Ignore rollback if not needed
          }
        }

        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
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

        socketRef.current?.emit('call:answer', {
          callId,
          sdp: pc.localDescription,
        });

        // Do not infer connection from SDP signaling. ICE/DTLS must complete
        // first; createConfiguredPeerConnection owns the connected transition.
        setConnectionStatus('connecting');
      } catch (err) {
        console.warn('[WebRTC] Failed handling call:offer:', err.message);
      }
    },
    [flushPendingIceCandidates, setActiveCallSync, syncE2eeFromPeerConnection]
  );

  const scheduleAutoClose = useCallback(
    (delayMs = 2000) => {
      if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = setTimeout(() => {
        resetAllCallState();
      }, delayMs);
    },
    [resetAllCallState]
  );

  const startCall = useCallback(
    async ({
      conversationId = null,
      thoughtId = null,
      calleeId = null,
      participantName = null,
      participantAvatar = null,
      participantRole = null,
      callType = 'video',
    } = {}) => {
      if (activeCallRef.current || incomingCallRef.current) {
        showToastRef.current?.(
          'Call in Progress',
          'Finish or decline the current call before starting a new one.',
          'info'
        );
        return false;
      }

      const user = activeUserRef.current;
      const convList = conversationsRef.current || [];
      const matchedConv =
        (conversationId && convList.find((c) => String(c.id) === String(conversationId))) ||
        (thoughtId && convList.find((c) => String(c.thinkId) === String(thoughtId))) ||
        null;

      const resolvedConvId = matchedConv?.id || conversationId || null;
      const resolvedThoughtId = matchedConv?.thinkId || thoughtId || null;
      const isClient = user?.role === 'client';
      const resolvedCalleeId =
        calleeId ||
        (matchedConv ? (isClient ? matchedConv.consultantId : matchedConv.clientId) : null) ||
        null;
      const resolvedName =
        participantName ||
        (matchedConv ? (isClient ? matchedConv.consultantName : matchedConv.clientName) : null) ||
        'Participant';
      const resolvedAvatar =
        participantAvatar ||
        (matchedConv ? (isClient ? matchedConv.consultantAvatar : matchedConv.clientAvatar) : null) ||
        null;
      const resolvedRole =
        participantRole || (isClient ? 'consultant' : 'client');

      if (!resolvedConvId && !resolvedThoughtId) {
        showToastRef.current?.(
          'Cannot Start Call',
          'Open an accepted consultation room before placing a call.',
          'error'
        );
        return false;
      }

      cancelledCallAttemptRef.current = false;
      isEndingRef.current = false;

      let stream;
      try {
        stream = await requestUserMediaForCall(callType);
      } catch (err) {
        setMediaPermissionError(err.mediaError || classifyMediaError(err, callType));
        return false;
      }

      if (cancelledCallAttemptRef.current) {
        stopMediaStream(stream);
        return false;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      isMutedRef.current = false;
      isVideoOffRef.current = callType !== 'video';
      facingModeRef.current = 'user';
      setIsMuted(false);
      setIsVideoOff(callType !== 'video');
      setFacingMode('user');
      setIsMinimized(false);
      setConnectionStatus('calling');
      setPeerMediaState({ audioEnabled: true, videoEnabled: callType === 'video' });
      setUpgradeState(null);

      const startedAt = Date.now();
      setActiveCallSync({
        callId: null,
        conversationId: resolvedConvId,
        thoughtId: resolvedThoughtId,
        calleeId: resolvedCalleeId,
        callType,
        status: 'calling',
        statusText: 'Calling...',
        participantId: resolvedCalleeId,
        participantName: resolvedName,
        participantAvatar: resolvedAvatar,
        participantRole: resolvedRole,
        isCaller: true,
        startedAt,
        acceptedAt: null,
        connectedAt: null,
      });

      fetchIceServersCached();

      const initiatePayload = {
        ...(resolvedConvId ? { conversationId: resolvedConvId } : {}),
        ...(resolvedThoughtId ? { thoughtId: resolvedThoughtId } : {}),
        ...(resolvedCalleeId ? { calleeId: resolvedCalleeId } : {}),
        callType,
      };

      const applyInitiatedCall = (resData) => {
        const callId = extractCallId(resData);
        if (!callId) return;
        if (!activeCallRef.current || cancelledCallAttemptRef.current) {
          if (socketRef.current?.connected) {
            socketRef.current.emit('call:end', { callId, durationSeconds: 0, reason: 'cancelled' });
          } else {
            apiEndCall(callId, { durationSeconds: 0, reason: 'cancelled' }).catch(() => {});
          }
          return;
        }
        const ringMs = Number(resData?.ringTimeoutMs || resData?.call?.ringTimeoutMs) || 45000;
        setActiveCallSync((prev) =>
          prev
            ? {
                ...prev,
                callId,
                status: prev.status === 'calling' ? 'ringing' : prev.status,
                statusText: prev.status === 'calling' ? 'Ringing...' : prev.statusText,
                ringTimeoutMs: ringMs,
              }
            : prev
        );
        startOutgoingRingback();
        if (ringTimeoutTimerRef.current) clearTimeout(ringTimeoutTimerRef.current);
        ringTimeoutTimerRef.current = setTimeout(() => {
          if (activeCallRef.current && activeCallRef.current.status === 'ringing') {
            stopAllCallTones();
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'missed', statusText: 'No answer' } : prev
            );
            teardownMediaAndWebRTC();
            scheduleAutoClose(1800);
          }
        }, ringMs + 3000);
      };

      const runRestInitiateFallback = async () => {
        if (!activeCallRef.current || activeCallRef.current.callId || cancelledCallAttemptRef.current) {
          return;
        }
        try {
          const data = await apiInitiateCall(initiatePayload);
          if (data?.busy || data?.status === 'busy') {
            stopAllCallTones();
            teardownMediaAndWebRTC();
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
            return;
          }
          applyInitiatedCall(data);
        } catch (err) {
          if (err?.status === 409 || /busy|another call/i.test(err?.message || '')) {
            stopAllCallTones();
            teardownMediaAndWebRTC();
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
          } else {
            showToastRef.current?.('Call Failed', err?.message || 'Could not start call.', 'error');
            resetAllCallState();
          }
        }
      };

      const socket = socketRef.current;
      if (socket?.connected) {
        let settledBySocket = false;
        socket.emit('call:initiate', initiatePayload, (ack) => {
          settledBySocket = true;
          if (initiateFallbackTimerRef.current) {
            clearTimeout(initiateFallbackTimerRef.current);
            initiateFallbackTimerRef.current = null;
          }
          if (!ack) return;
          if (ack.busy || ack.code === 'USER_BUSY') {
            stopAllCallTones();
            teardownMediaAndWebRTC();
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: ack.message || 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
            return;
          }
          if (ack.error || ack.success === false) {
            showToastRef.current?.('Call Failed', ack.message || ack.error || 'Could not start call.', 'error');
            resetAllCallState();
            return;
          }
          applyInitiatedCall(ack.data || ack);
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
    [
      fetchIceServersCached,
      resetAllCallState,
      scheduleAutoClose,
      setActiveCallSync,
      teardownMediaAndWebRTC,
    ]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCallRef.current;
    if (!inc || isAcceptingRef.current) return;
    isAcceptingRef.current = true;
    cancelledCallAttemptRef.current = false;
    isEndingRef.current = false;

    try {
      stopAllCallTones();
      if (ringTimeoutTimerRef.current) {
        clearTimeout(ringTimeoutTimerRef.current);
        ringTimeoutTimerRef.current = null;
      }

      setIncomingCallSync(null);
      setIsMinimized(false);
      setConnectionStatus('connecting');
      setPeerMediaState({ audioEnabled: true, videoEnabled: inc.callType === 'video' });
      setUpgradeState(null);

      const acceptedAt = Date.now();
      setActiveCallSync({
        ...inc,
        status: 'connecting',
        statusText: 'Connecting...',
        isCaller: false,
        acceptedAt,
        connectedAt: null,
      });

      let stream;
      let resolvedVideoFallback = false;
      try {
        stream = await requestUserMediaForCall(inc.callType);
      } catch (err) {
        let finalMediaErr = err;
        if (inc.callType === 'video') {
          try {
            stream = await requestUserMediaForCall('audio');
            resolvedVideoFallback = true;
          } catch (audioErr) {
            finalMediaErr = audioErr;
          }
        }
        if (!stream) {
          setMediaPermissionError(finalMediaErr.mediaError || classifyMediaError(finalMediaErr, inc.callType));
          if (socketRef.current?.connected) {
            socketRef.current.emit('call:reject', {
              callId: inc.callId,
              reason: 'media_permission_denied',
            });
          } else {
            apiRejectCall(inc.callId, { reason: 'media_permission_denied' }).catch(() => {});
          }
          resetAllCallState();
          return;
        }
      }

      if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(inc.callId)) {
        stopMediaStream(stream);
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      isMutedRef.current = false;
      isVideoOffRef.current = inc.callType !== 'video' || resolvedVideoFallback;
      facingModeRef.current = 'user';
      setIsMuted(false);
      setIsVideoOff(inc.callType !== 'video' || resolvedVideoFallback);
      setFacingMode('user');

      try {
        await createConfiguredPeerConnection(inc.callId, stream);
      } catch (pcErr) {
        console.warn('[WebRTC] PeerConnection init warning during accept:', pcErr?.message);
      }

      let acceptedConfirmed = false;
      if (socketRef.current?.connected) {
        const acceptAck = await new Promise((resolve) => {
          const timer = setTimeout(() => resolve({ success: true, timedOut: true }), 3000);
          socketRef.current.emit('call:accept', { callId: inc.callId }, (ack) => {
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
        } catch (err) {
          showToastRef.current?.('Call Error', err?.message || 'Could not accept call.', 'error');
          resetAllCallState();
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
          await createConfiguredPeerConnection(inc.callId, stream);
        }
        await processIncomingOffer(bufferedOffer);
      }
    } finally {
      isAcceptingRef.current = false;
    }
  }, [
    createConfiguredPeerConnection,
    processIncomingOffer,
    resetAllCallState,
    setActiveCallSync,
    setIncomingCallSync,
  ]);

  const rejectIncomingCall = useCallback(
    (reason = 'declined') => {
      const inc = incomingCallRef.current;
      if (!inc) return;
      stopAllCallTones();
      if (ringTimeoutTimerRef.current) {
        clearTimeout(ringTimeoutTimerRef.current);
        ringTimeoutTimerRef.current = null;
      }
      setIncomingCallSync(null);

      if (socketRef.current?.connected) {
        socketRef.current.emit('call:reject', { callId: inc.callId, reason });
      } else {
        apiRejectCall(inc.callId, { reason }).catch(() => {});
      }
    },
    [setIncomingCallSync]
  );

  const endCurrentCall = useCallback(
    (reason = 'hangup') => {
      if (isEndingRef.current) return;
      isEndingRef.current = true;
      cancelledCallAttemptRef.current = true;

      const curr = activeCallRef.current;
      const wasConnected = Boolean(curr?.connectedAt || curr?.acceptedAt);
      const durationSeconds = wasConnected
        ? Math.max(0, Math.round((Date.now() - (curr.connectedAt || curr.acceptedAt)) / 1000))
        : 0;

      if (curr?.callId) {
        if (socketRef.current?.connected) {
          socketRef.current.emit('call:end', {
            callId: curr.callId,
            durationSeconds,
            reason,
          });
        } else {
          apiEndCall(curr.callId, { durationSeconds, reason }).catch(() => {});
        }
      }

      if (curr) {
        playCallEndTone();
      }
      resetAllCallState();
    },
    [resetAllCallState]
  );

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);

    const callId = activeCallRef.current?.callId;
    if (callId && socketRef.current?.connected) {
      socketRef.current.emit('call:media-state', {
        callId,
        audioEnabled: !nextMuted,
        videoEnabled: !isVideoOffRef.current,
      });
    }
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) return;

    const nextVideoOff = !isVideoOffRef.current;
    isVideoOffRef.current = nextVideoOff;
    videoTracks.forEach((track) => {
      track.enabled = !nextVideoOff;
    });
    setIsVideoOff(nextVideoOff);

    const callId = activeCallRef.current?.callId;
    if (callId && socketRef.current?.connected) {
      socketRef.current.emit('call:media-state', {
        callId,
        audioEnabled: !isMutedRef.current,
        videoEnabled: !nextVideoOff,
      });
    }
  }, []);

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    if (!stream || !pc) return;

    const nextFacing = facingModeRef.current === 'user' ? 'environment' : 'user';
    let nextDeviceId = null;

    try {
      const devices = await navigator.mediaDevices?.enumerateDevices?.();
      const videoInputs = (devices || []).filter((d) => d.kind === 'videoinput');
      if (videoInputs.length > 1) {
        const currentTrack = stream.getVideoTracks()[0];
        const currentId =
          currentDeviceIdRef.current || currentTrack?.getSettings?.().deviceId || null;
        const idx = videoInputs.findIndex((d) => d.deviceId === currentId);
        const nextDevice = videoInputs[(idx + 1) % videoInputs.length];
        if (nextDevice?.deviceId && nextDevice.deviceId !== currentId) {
          nextDeviceId = nextDevice.deviceId;
        }
      }
    } catch {
      // Fallback to facingMode toggle
    }

    const oldVideoTracks = stream.getVideoTracks();
    oldVideoTracks.forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore stop error
      }
      stream.removeTrack(track);
    });

    try {
      const { stream: camStream, track: newTrack } = await requestCameraTrack(nextFacing, nextDeviceId);
      if (!newTrack) {
        stopMediaStream(camStream);
        return;
      }

      const sender = pc.getSenders().find((s) => s.track?.kind === 'video' || !s.track);
      if (sender) {
        await sender.replaceTrack(newTrack);
      } else {
        pc.addTrack(newTrack, stream);
      }

      stream.addTrack(newTrack);
      const updatedStream = new MediaStream(stream.getTracks());
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);

      facingModeRef.current = nextFacing;
      currentDeviceIdRef.current = newTrack.getSettings?.().deviceId || nextDeviceId || null;
      isVideoOffRef.current = false;
      setFacingMode(nextFacing);
      setIsVideoOff(false);
    } catch (err) {
      showToastRef.current?.(
        'Camera Switch Unavailable',
        err?.mediaError?.description || 'Could not switch camera on this device.',
        'info'
      );
      // Re-acquire default camera if possible so video isn't lost
      try {
        const { track: fallbackTrack } = await requestCameraTrack(facingModeRef.current);
        if (fallbackTrack) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video' || !s.track);
          if (sender) await sender.replaceTrack(fallbackTrack);
          stream.addTrack(fallbackTrack);
          const updatedStream = new MediaStream(stream.getTracks());
          localStreamRef.current = updatedStream;
          setLocalStream(updatedStream);
        }
      } catch {
        // Ignore fallback failure
      }
    }
  }, []);

  const requestUpgradeToVideo = useCallback(async () => {
    const curr = activeCallRef.current;
    if (!curr || curr.callType === 'video') return;
    if (upgradeState === 'outgoing_pending') return;

    try {
      const { stream: camStream, track } = await requestCameraTrack('user');
      if (!track) {
        stopMediaStream(camStream);
        return;
      }

      if (!pcRef.current || curr.status !== 'connected') {
        const currStream = localStreamRef.current || new MediaStream();
        currStream.getVideoTracks().forEach((oldTrack) => {
          try {
            oldTrack.stop();
          } catch {
          }
          currStream.removeTrack(oldTrack);
        });
        currStream.addTrack(track);
        const updatedStream = new MediaStream(currStream.getTracks());
        localStreamRef.current = updatedStream;
        setLocalStream(updatedStream);
        isVideoOffRef.current = false;
        setIsVideoOff(false);
        setPeerMediaState((prev) => ({ ...prev, videoEnabled: true }));
        setActiveCallSync((prev) => (prev ? { ...prev, callType: 'video' } : prev));
        return;
      }

      if (!curr.callId) {
        stopMediaStream(camStream);
        return;
      }
      pendingUpgradeTrackRef.current = track;
      setUpgradeState('outgoing_pending');
      socketRef.current?.emit('call:upgrade-request', {
        callId: curr.callId,
        toCallType: 'video',
      });
    } catch (err) {
      setMediaPermissionError(err.mediaError || classifyMediaError(err, 'video'));
    }
  }, [setActiveCallSync, upgradeState]);

  const respondToVideoUpgrade = useCallback(
    async (accepted) => {
      const curr = activeCallRef.current;
      if (!curr?.callId) return;
      setUpgradeState(null);

      if (!accepted) {
        socketRef.current?.emit('call:upgrade-response', {
          callId: curr.callId,
          accepted: false,
        });
        return;
      }

      try {
        const { stream: camStream, track } = await requestCameraTrack('user');
        if (!track) {
          stopMediaStream(camStream);
          socketRef.current?.emit('call:upgrade-response', {
            callId: curr.callId,
            accepted: false,
          });
          return;
        }

        const baseStream = localStreamRef.current || new MediaStream();
        baseStream.addTrack(track);
        const updatedStream = new MediaStream(baseStream.getTracks());
        localStreamRef.current = updatedStream;
        setLocalStream(updatedStream);

        isVideoOffRef.current = false;
        setIsVideoOff(false);
        setActiveCallSync((prev) => (prev ? { ...prev, callType: 'video' } : prev));

        if (pcRef.current) {
          pcRef.current.addTrack(track, updatedStream);
        }

        socketRef.current?.emit('call:upgrade-response', {
          callId: curr.callId,
          accepted: true,
        });
        socketRef.current?.emit('call:media-state', {
          callId: curr.callId,
          audioEnabled: !isMutedRef.current,
          videoEnabled: true,
        });
      } catch (err) {
        setMediaPermissionError(err.mediaError || classifyMediaError(err, 'video'));
        socketRef.current?.emit('call:upgrade-response', {
          callId: curr.callId,
          accepted: false,
          reason: 'camera_unavailable',
        });
      }
    },
    [setActiveCallSync]
  );

  const syncActiveCallsFromServer = useCallback(async () => {
    if (!activeUserRef.current?.id) return;
    try {
      const { activeCall: srvActive, incomingCall: srvIncoming, outgoingCall: srvOutgoing } =
        await apiGetActiveCall();

      if (srvIncoming) {
        const normalizedInc = normalizeCallPayload(srvIncoming, activeUserRef.current?.id);
        if (
          normalizedInc?.callId &&
          !activeCallRef.current &&
          (!incomingCallRef.current ||
            String(incomingCallRef.current.callId) !== String(normalizedInc.callId))
        ) {
          setIncomingCallSync(normalizedInc);
          socketRef.current?.emit('call:ring-ack', { callId: normalizedInc.callId });
          startIncomingRingtone();
        }
        return;
      }

      if (!srvIncoming && incomingCallRef.current) {
        stopAllCallTones();
        setIncomingCallSync(null);
      }

      if (srvActive && !activeCallRef.current) {
        const normalizedAct = normalizeCallPayload(srvActive, activeUserRef.current?.id);
        if (normalizedAct?.callId) {
          setActiveCallSync({
            ...normalizedAct,
            status: 'reconnecting',
            statusText: 'Reconnecting...',
          });
          setPeerMediaState({
            audioEnabled: true,
            videoEnabled: normalizedAct.callType === 'video',
          });
          try {
            const stream = await requestUserMediaForCall(normalizedAct.callType);
            if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(normalizedAct.callId)) {
              stopMediaStream(stream);
              return;
            }
            localStreamRef.current = stream;
            setLocalStream(stream);
            isVideoOffRef.current = normalizedAct.callType !== 'video';
            setIsVideoOff(normalizedAct.callType !== 'video');
            const pc = await createConfiguredPeerConnection(normalizedAct.callId, stream);
            const offer = await pc.createOffer({ iceRestart: true });
            await pc.setLocalDescription(offer);
            socketRef.current?.emit('call:offer', {
              callId: normalizedAct.callId,
              sdp: pc.localDescription,
              iceRestart: true,
              isRenegotiation: true,
            });
          } catch {
            setActiveCallSync((prev) =>
              prev ? { ...prev, statusText: 'Tap End Call to exit stale session' } : prev
            );
          }
        }
        return;
      }

      if (srvOutgoing && !activeCallRef.current) {
        const normalizedOut = normalizeCallPayload(srvOutgoing, activeUserRef.current?.id);
        if (normalizedOut?.callId) {
          setActiveCallSync({
            ...normalizedOut,
            status: 'ringing',
            statusText: 'Ringing...',
            isCaller: true,
          });
        }
        return;
      }

      if (!srvActive && !srvOutgoing && activeCallRef.current?.callId) {
        const curr = activeCallRef.current;
        const callAgeMs = Date.now() - (curr.acceptedAt || curr.startedAt || 0);
        const iceConnected =
          pcRef.current?.iceConnectionState === 'connected' ||
          pcRef.current?.iceConnectionState === 'completed';
        if (!isAcceptingRef.current && !iceConnected && callAgeMs > 15000) {
          resetAllCallState();
        }
      }
    } catch (err) {
      console.warn('[CallAndSocket] syncActiveCallsFromServer skipped:', err.message);
    }
  }, [createConfiguredPeerConnection, resetAllCallState, setActiveCallSync, setIncomingCallSync]);

  // Register imperative controller & logout cleanup with AppContext
  useEffect(() => {
    const cleanupOnLogout = () => {
      const curr = activeCallRef.current;
      if (curr?.callId && socketRef.current?.connected) {
        const durationSeconds = curr.connectedAt || curr.acceptedAt
          ? Math.max(0, Math.round((Date.now() - (curr.connectedAt || curr.acceptedAt)) / 1000))
          : 0;
        socketRef.current.emit('call:end', {
          callId: curr.callId,
          durationSeconds,
          reason: 'logout',
        });
      } else if (incomingCallRef.current?.callId && socketRef.current?.connected) {
        socketRef.current.emit('call:reject', {
          callId: incomingCallRef.current.callId,
          reason: 'logout',
        });
      }

      resetAllCallState();
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setIsSocketConnected(false);
      setOnlineUserIds(new Set());
      setTypingByConv({});
    };

    realtimeHandlersRef.current?.registerCallController?.({
      startCall,
      endCall: endCurrentCall,
      cleanupOnLogout,
    });
  }, [endCurrentCall, resetAllCallState, startCall]);

  // Global always-active Socket.IO lifecycle while user is authenticated
  useEffect(() => {
    let isDisposed = false;
    const socketConfig = getSocketConfig();
    if (!socketConfig.url || !socketConfig.auth?.token) {
      return undefined;
    }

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
      realtimeHandlersRef.current?.setIsSocketConnected?.(true);

      if (joinedConvIdRef.current) {
        socket.emit('conversation:join', { conversationId: joinedConvIdRef.current });
      }
      syncActiveCallsFromServer();
    });

    socket.on('disconnect', () => {
      if (isDisposed) return;
      setIsSocketConnected(false);
      realtimeHandlersRef.current?.setIsSocketConnected?.(false);
    });

    socket.io.on('reconnect_attempt', () => {
      socket.auth = getSocketConfig().auth;
    });

    socket.on('session:revoked', (payload) => {
      if (isDisposed) return;
      resetAllCallState();
      socket.disconnect();
      socketRef.current = null;
      setIsSocketConnected(false);
      realtimeHandlersRef.current?.setIsSocketConnected?.(false);
      logoutUserRef.current?.('session_revoked', { useKeepalive: true });
      showToastRef.current?.(
        'Session Ended',
        payload?.message || 'Your session was revoked or signed in elsewhere.',
        'warning'
      );
    });

    // Real-time chat & presence events
    socket.on('message:new', (payload) => {
      if (isDisposed) return;
      realtimeHandlersRef.current?.onMessageNew?.(payload);
    });

    socket.on('message:deleted', (payload) => {
      if (isDisposed) return;
      realtimeHandlersRef.current?.onMessageDeleted?.(payload);
    });

    socket.on('conversation:read', (payload) => {
      if (isDisposed) return;
      realtimeHandlersRef.current?.onConversationRead?.(payload);
    });

    socket.on('conversation:created', (payload) => {
      if (isDisposed) return;
      realtimeHandlersRef.current?.onConversationCreated?.(payload);
    });

    socket.on('notification:new', (payload) => {
      if (isDisposed) return;
      realtimeHandlersRef.current?.onNotificationNew?.(payload);
    });

    socket.on('presence:snapshot', (payload) => {
      if (isDisposed) return;
      const list = Array.isArray(payload?.onlineUserIds) ? payload.onlineUserIds : [];
      setOnlineUserIds(new Set(list.map(String)));
    });

    socket.on('presence:update', (payload) => {
      if (isDisposed || !payload?.userId) return;
      const uid = String(payload.userId);
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (payload.online) next.add(uid);
        else next.delete(uid);
        return next;
      });
    });

    socket.on('typing:start', (payload) => {
      if (isDisposed) return;
      const convId = payload?.conversationId;
      const uid = payload?.userId || payload?.senderId;
      if (!convId || (uid && String(uid) === String(activeUserRef.current?.id))) return;

      const convKey = String(convId);
      const existingTimer = typingExpireTimersRef.current.get(convKey);
      if (existingTimer) clearTimeout(existingTimer);

      setTypingByConv((prev) => ({
        ...prev,
        [convKey]: {
          userId: uid ? String(uid) : null,
          userName: payload?.userName || payload?.name || 'Typing',
        },
      }));

      const expireTimer = setTimeout(() => {
        typingExpireTimersRef.current.delete(convKey);
        setTypingByConv((prev) => {
          if (!prev[convKey]) return prev;
          const next = { ...prev };
          delete next[convKey];
          return next;
        });
      }, 5000);
      typingExpireTimersRef.current.set(convKey, expireTimer);
    });

    socket.on('typing:stop', (payload) => {
      if (isDisposed) return;
      const convId = payload?.conversationId;
      if (!convId) return;
      const convKey = String(convId);
      const existingTimer = typingExpireTimersRef.current.get(convKey);
      if (existingTimer) {
        clearTimeout(existingTimer);
        typingExpireTimersRef.current.delete(convKey);
      }
      setTypingByConv((prev) => {
        if (!prev[convKey]) return prev;
        const next = { ...prev };
        delete next[convKey];
        return next;
      });
    });

    // WebRTC & Call signaling events
    socket.on('call:ringing', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (initiateFallbackTimerRef.current) {
        clearTimeout(initiateFallbackTimerRef.current);
        initiateFallbackTimerRef.current = null;
      }
      if (!activeCallRef.current || cancelledCallAttemptRef.current) {
        socket.emit('call:end', { callId, durationSeconds: 0, reason: 'cancelled' });
        return;
      }

      const ringMs = Number(payload?.ringTimeoutMs || payload?.call?.ringTimeoutMs) || 45000;
      setActiveCallSync((prev) =>
        prev
          ? {
              ...prev,
              callId,
              status: prev.status === 'calling' ? 'ringing' : prev.status,
              statusText: prev.status === 'calling' ? 'Ringing...' : prev.statusText,
              ringTimeoutMs: ringMs,
            }
          : prev
      );
      startOutgoingRingback();

      if (ringTimeoutTimerRef.current) clearTimeout(ringTimeoutTimerRef.current);
      ringTimeoutTimerRef.current = setTimeout(() => {
        if (activeCallRef.current && activeCallRef.current.status === 'ringing') {
          stopAllCallTones();
          teardownMediaAndWebRTC();
          setActiveCallSync((prev) =>
            prev ? { ...prev, status: 'missed', statusText: 'No answer' } : prev
          );
          scheduleAutoClose(1800);
        }
      }, ringMs + 3000);
    });

    socket.on('call:busy', (payload) => {
      if (isDisposed) return;
      if (initiateFallbackTimerRef.current) {
        clearTimeout(initiateFallbackTimerRef.current);
        initiateFallbackTimerRef.current = null;
      }
      stopAllCallTones();
      teardownMediaAndWebRTC();
      setActiveCallSync((prev) =>
        prev
          ? {
              ...prev,
              status: 'busy',
              statusText: payload?.message || 'User is on another call',
            }
          : prev
      );
      scheduleAutoClose(2000);
    });

    socket.on('call:accepted', async (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || cancelledCallAttemptRef.current) return;
      // The callee may also receive the broadcast acceptance event. Only the
      // original caller creates the offer; the callee waits for call:offer.
      if (!curr.isCaller) return;
      if (curr.callId && callId && String(curr.callId) !== String(callId)) return;

      const resolvedCallId = curr.callId || callId;
      if (ringTimeoutTimerRef.current) {
        clearTimeout(ringTimeoutTimerRef.current);
        ringTimeoutTimerRef.current = null;
      }
      stopAllCallTones();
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
        socket.emit('call:offer', {
          callId: resolvedCallId,
          sdp: pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            : offer,
        });
      } catch (err) {
        console.warn('[WebRTC] Failed creating offer after call:accepted:', err.message);
      }
    });

    socket.on('call:incoming', (payload) => {
      if (isDisposed) return;
      const normalized = normalizeCallPayload(payload, activeUserRef.current?.id);
      if (!normalized?.callId) return;

      if (activeCallRef.current) {
        // Already in a call on this tab
        return;
      }
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(normalized.callId)
      ) {
        return;
      }

      fetchIceServersCached();
      setIncomingCallSync(normalized);
      socket.emit('call:ring-ack', { callId: normalized.callId });
      startIncomingRingtone();

      if (ringTimeoutTimerRef.current) clearTimeout(ringTimeoutTimerRef.current);
      ringTimeoutTimerRef.current = setTimeout(() => {
        if (
          incomingCallRef.current &&
          String(incomingCallRef.current.callId) === String(normalized.callId)
        ) {
          stopAllCallTones();
          setIncomingCallSync(null);
        }
      }, (normalized.ringTimeoutMs || 45000) + 3000);
    });

    socket.on('call:offer', async (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId || !payload?.sdp) return;

      if (!activeCallRef.current || String(activeCallRef.current.callId) !== String(callId)) {
        return;
      }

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

    socket.on('call:answer', async (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const pc = pcRef.current;
      const curr = activeCallRef.current;
      if (!pc || !curr || !payload?.sdp || String(curr.callId) !== String(callId)) return;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingIceCandidates(pc);
        syncE2eeFromPeerConnection(pc, callId);
        // The answer only completes signaling. The peer connection state
        // handler changes the UI to connected after ICE/DTLS succeeds.
        setConnectionStatus('connecting');
      } catch (err) {
        console.warn('[WebRTC] Failed handling call:answer:', err.message);
      }
    });

    socket.on('call:ice-candidate', async (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const candidate = payload?.candidate;
      if (!callId || !candidate) return;

      const activeMatches =
        activeCallRef.current && String(activeCallRef.current.callId) === String(callId);
      const incomingMatches =
        incomingCallRef.current && String(incomingCallRef.current.callId) === String(callId);
      if (!activeMatches && !incomingMatches) return;

      const pc = pcRef.current;
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.warn('[WebRTC] Failed to add ICE candidate:', err.message);
        }
      } else {
        pendingIceCandidatesRef.current.push(candidate);
      }
    });

    socket.on('call:media-state', (payload) => {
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

    socket.on('call:upgrade-request', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || (callId && String(curr.callId) !== String(callId))) return;
      setUpgradeState('incoming_request');
    });

    socket.on('call:upgrade-response', async (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      const curr = activeCallRef.current;
      if (!curr || (callId && String(curr.callId) !== String(callId))) return;

      setUpgradeState(null);
      if (!payload?.accepted) {
        if (pendingUpgradeTrackRef.current) {
          try {
            pendingUpgradeTrackRef.current.stop();
          } catch {
            // Ignore stop error
          }
          pendingUpgradeTrackRef.current = null;
        }
        showToastRef.current?.(
          'Video Upgrade Declined',
          'Peer chose to stay on audio call.',
          'info'
        );
        return;
      }

      let track = pendingUpgradeTrackRef.current;
      pendingUpgradeTrackRef.current = null;
      if (!track) {
        try {
          const cam = await requestCameraTrack('user');
          track = cam.track;
        } catch (err) {
          setMediaPermissionError(err.mediaError || classifyMediaError(err, 'video'));
          return;
        }
      }
      if (!track || !pcRef.current) return;

      const baseStream = localStreamRef.current || new MediaStream();
      baseStream.addTrack(track);
      const updatedStream = new MediaStream(baseStream.getTracks());
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);

      isVideoOffRef.current = false;
      setIsVideoOff(false);
      setActiveCallSync((prev) => (prev ? { ...prev, callType: 'video' } : prev));
      setPeerMediaState((prev) => ({ ...prev, videoEnabled: true }));

      pcRef.current.addTrack(track, updatedStream);

      socket.emit('call:media-state', {
        callId: curr.callId,
        audioEnabled: !isMutedRef.current,
        videoEnabled: true,
      });

      try {
        const offer = await pcRef.current.createOffer();
        await pcRef.current.setLocalDescription(offer);
        socket.emit('call:offer', {
          callId: curr.callId,
          sdp: pcRef.current.localDescription,
          isRenegotiation: true,
        });
      } catch (err) {
        console.warn('[WebRTC] Video upgrade renegotiation failed:', err.message);
      }
    });

    socket.on('call:answered-elsewhere', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(callId)
      ) {
        stopAllCallTones();
        setIncomingCallSync(null);
      }
    });

    socket.on('call:rejected', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(callId)
      ) {
        stopAllCallTones();
        setIncomingCallSync(null);
        return;
      }
      const curr = activeCallRef.current;
      if (curr && String(curr.callId) === String(callId)) {
        stopAllCallTones();
        teardownMediaAndWebRTC();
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

    socket.on('call:missed', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(callId)
      ) {
        stopAllCallTones();
        setIncomingCallSync(null);
        showToastRef.current?.(
          'Missed Call',
          `Missed ${incomingCallRef.current.callType} call from ${incomingCallRef.current.participantName}`,
          'info'
        );
        return;
      }
      const curr = activeCallRef.current;
      if (curr && String(curr.callId) === String(callId)) {
        stopAllCallTones();
        teardownMediaAndWebRTC();
        setActiveCallSync((prev) =>
          prev ? { ...prev, status: 'missed', statusText: 'No answer' } : prev
        );
        scheduleAutoClose(1800);
      }
    });

    socket.on('call:ended', (payload) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (!callId) return;
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current.callId) === String(callId)
      ) {
        stopAllCallTones();
        setIncomingCallSync(null);
      }
      const curr = activeCallRef.current;
      if (curr && String(curr.callId) === String(callId)) {
        if (!curr.connectedAt && payload?.reason && !['hangup', 'cancelled', 'completed'].includes(String(payload.reason))) {
          showToastRef.current?.('Call Ended', payload?.message || `Call disconnected (${payload.reason}).`, 'info');
        }
        playCallEndTone();
        resetAllCallState();
      }
    });

    socket.on('call:error', (payload) => {
      if (isDisposed) return;
      const message = payload?.message || 'A call connection error occurred.';
      showToastRef.current?.('Call Error', message, 'error');
      resetAllCallState();
    });

    const handleVisibilityChange = () => {
      if (isDisposed || document.visibilityState !== 'visible') return;
      if (socketRef.current && !socketRef.current.connected) {
        socketRef.current.auth = getSocketConfig().auth;
        socketRef.current.connect();
      }
      syncActiveCallsFromServer();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleBeforeUnload = () => {
      const curr = activeCallRef.current;
      if (curr?.callId && socket.connected) {
        socket.emit('call:end', {
          callId: curr.callId,
          durationSeconds: curr.connectedAt
            ? Math.max(0, Math.round((Date.now() - curr.connectedAt) / 1000))
            : 0,
          reason: 'page_unload',
        });
      }
      teardownMediaAndWebRTC();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    const expireTimersMap = typingExpireTimersRef.current;
    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      expireTimersMap.forEach((timer) => clearTimeout(timer));
      expireTimersMap.clear();
      clearTimers();
      stopAllCallTones();
      if (pendingUpgradeTrackRef.current) {
        try {
          pendingUpgradeTrackRef.current.stop();
        } catch {
          // Ignore track stop error
        }
        pendingUpgradeTrackRef.current = null;
      }
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // Ignore close error
        }
        pcRef.current = null;
      }
      if (localStreamRef.current) {
        stopMediaStream(localStreamRef.current);
        localStreamRef.current = null;
      }
      if (remoteStreamRef.current) {
        stopMediaStream(remoteStreamRef.current);
        remoteStreamRef.current = null;
      }
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
      realtimeHandlersRef.current?.registerCallController?.(null);
    };
  }, [
    activeUser?.id,
    sessionSid,
    clearTimers,
    createConfiguredPeerConnection,
    fetchIceServersCached,
    flushPendingIceCandidates,
    processIncomingOffer,
    resetAllCallState,
    scheduleAutoClose,
    setActiveCallSync,
    setIncomingCallSync,
    syncActiveCallsFromServer,
    syncE2eeFromPeerConnection,
    teardownMediaAndWebRTC,
  ]);

  // Chat helper emitters & presence lookup
  const joinConversation = useCallback((conversationId) => {
    const convId = conversationId ? String(conversationId) : null;
    joinedConvIdRef.current = convId;
    if (convId && socketRef.current?.connected) {
      socketRef.current.emit('conversation:join', { conversationId: convId });
    }
  }, []);

  const emitTypingStart = useCallback((conversationId) => {
    if (!conversationId || !socketRef.current?.connected) return;
    socketRef.current.emit('typing:start', { conversationId: String(conversationId) });
  }, []);

  const emitTypingStop = useCallback((conversationId) => {
    if (!conversationId || !socketRef.current?.connected) return;
    socketRef.current.emit('typing:stop', { conversationId: String(conversationId) });
  }, []);

  const checkUserPresence = useCallback(async (userId) => {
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
    (userId) => Boolean(userId && onlineUserIds.has(String(userId))),
    [onlineUserIds]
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
      isMuted,
      isVideoOff,
      facingMode,
      isMinimized,
      setIsMinimized,
      callSeconds,
      connectionStatus,
      peerMediaState,
      upgradeState,
      e2eeState,
      mediaPermissionError,
      clearMediaPermissionError: () => setMediaPermissionError(null),

      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCall: endCurrentCall,
      toggleMute,
      toggleCamera,
      switchCamera,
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
      isMuted,
      isVideoOff,
      facingMode,
      isMinimized,
      callSeconds,
      connectionStatus,
      peerMediaState,
      upgradeState,
      e2eeState,
      mediaPermissionError,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCurrentCall,
      toggleMute,
      toggleCamera,
      switchCamera,
      requestUpgradeToVideo,
      respondToVideoUpgrade,
    ]
  );

  return (
    <CallAndSocketContext.Provider value={value}>
      {children}
    </CallAndSocketContext.Provider>
  );
}
