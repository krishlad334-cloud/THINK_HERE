import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { io, Socket } from 'socket.io-client';
import { getSocketConfig } from '@/services/apiClient';
import {
  acceptCall as apiAcceptCall,
  endCall as apiEndCall,
  getActiveCall as apiGetActiveCall,
  getCallPresence as apiGetCallPresence,
  initiateCall as apiInitiateCall,
  rejectCall as apiRejectCall,
} from '@/services/callsService';
import { QUERY_KEYS, queryClient } from '@/services/queryClient';
import { ActiveCallState, Conversation } from '@/types';
import { normalizeConversation, normalizeMessage, normalizeNotification } from '@/utils/normalizers';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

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
  callSeconds: number;
  isMuted: boolean;
  isSpeakerOn: boolean;
  toggleMute: () => void;
  toggleSpeaker: () => void;
  startCall: (params: StartCallParams) => Promise<boolean>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: (reason?: string) => Promise<void>;
  endCall: (reason?: string) => Promise<void>;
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
  callSeconds: 0,
  isMuted: false,
  isSpeakerOn: false,
  toggleMute: () => {},
  toggleSpeaker: () => {},
  startCall: async () => false,
  acceptIncomingCall: async () => {},
  rejectIncomingCall: async () => {},
  endCall: async () => {},
});

function extractCallId(payload: any): string | null {
  const id = payload?.callId || payload?.call?._id || payload?.call?.id || payload?._id || payload?.id;
  return id ? String(id) : null;
}

function normalizeCallPayload(payload: any, activeUserId?: string): ActiveCallState | null {
  const rawCall = payload?.call || payload;
  const callId = extractCallId(rawCall);
  if (!callId) return null;

  const callerId = rawCall?.callerId || rawCall?.caller?._id || rawCall?.caller?.id || null;
  const calleeId = rawCall?.calleeId || rawCall?.callee?._id || rawCall?.callee?.id || null;
  const isIncoming = callerId && activeUserId && String(callerId) !== String(activeUserId);

  const participantName = isIncoming
    ? rawCall?.callerName || rawCall?.caller?.name || payload?.participantName || 'Participant'
    : rawCall?.calleeName || rawCall?.callee?.name || payload?.participantName || 'Participant';

  const participantAvatar = isIncoming
    ? rawCall?.callerAvatar || rawCall?.caller?.avatar || null
    : rawCall?.calleeAvatar || rawCall?.callee?.avatar || null;

  return {
    callId,
    conversationId: rawCall?.conversationId ? String(rawCall.conversationId) : null,
    thoughtId: rawCall?.thoughtId ? String(rawCall.thoughtId) : null,
    calleeId: calleeId ? String(calleeId) : null,
    callType: rawCall?.callType === 'audio' ? 'audio' : 'video',
    status: rawCall?.status || 'ringing',
    statusText: rawCall?.status === 'connected' ? '' : 'Incoming call...',
    participantId: isIncoming
      ? callerId
        ? String(callerId)
        : null
      : calleeId
        ? String(calleeId)
        : null,
    participantName,
    participantAvatar,
    participantRole: isIncoming ? rawCall?.callerRole || 'participant' : rawCall?.calleeRole || 'participant',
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
  callSeconds: 0,
  isMuted: false,
  isSpeakerOn: false,
  toggleMute: () => {},
  toggleSpeaker: () => {},
  startCall: async () => false,
  acceptIncomingCall: async () => {},
  rejectIncomingCall: async () => {},
  endCall: async () => {},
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
  const [callElapsedSeconds, setCallElapsedSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const joinedConvIdRef = useRef<string | null>(null);
  const activeCallRef = useRef<ActiveCallState | null>(null);
  const incomingCallRef = useRef<ActiveCallState | null>(null);
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeUserRef = useRef(user);
  useEffect(() => {
    activeUserRef.current = user;
  }, [user]);

  const setActiveCallSync = useCallback(
    (updater: ActiveCallState | null | ((prev: ActiveCallState | null) => ActiveCallState | null)) => {
      setActiveCall((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        activeCallRef.current = next;
        return next;
      });
    },
    []
  );

  const setIncomingCallSync = useCallback(
    (updater: ActiveCallState | null | ((prev: ActiveCallState | null) => ActiveCallState | null)) => {
      setIncomingCall((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        incomingCallRef.current = next;
        return next;
      });
    },
    []
  );

  const clearAutoClose = useCallback(() => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  }, []);

  const resetCallState = useCallback(() => {
    clearAutoClose();
    setActiveCallSync(null);
    setIncomingCallSync(null);
    setCallElapsedSeconds(0);
    setIsMuted(false);
    setIsSpeakerOn(false);
  }, [clearAutoClose, setActiveCallSync, setIncomingCallSync]);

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

    socket.on('call:accepted', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      setActiveCallSync((prev) =>
        prev
          ? {
              ...prev,
              callId: prev.callId || callId,
              status: 'connected',
              statusText: 'Call Connected (Signaling Active)',
              acceptedAt: prev.acceptedAt || Date.now(),
              connectedAt: prev.connectedAt || Date.now(),
            }
          : prev
      );
    });

    socket.on('call:incoming', (payload: any) => {
      if (isDisposed) return;
      const normalized = normalizeCallPayload(payload, activeUserRef.current?.id);
      if (!normalized?.callId || activeCallRef.current) return;
      setIncomingCallSync(normalized);
      socket.emit('call:ring-ack', { callId: normalized.callId });
    });

    socket.on('call:answered-elsewhere', () => {
      if (isDisposed) return;
      setIncomingCallSync(null);
    });

    socket.on('call:rejected', (payload: any) => {
      if (isDisposed) return;
      const callId = extractCallId(payload);
      if (incomingCallRef.current && (!callId || incomingCallRef.current.callId === callId)) {
        setIncomingCallSync(null);
        return;
      }
      if (activeCallRef.current && (!callId || activeCallRef.current.callId === callId)) {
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

    socket.on('call:missed', () => {
      if (isDisposed) return;
      if (incomingCallRef.current) {
        showToast(
          'Missed Call',
          `Missed ${incomingCallRef.current.callType} call from ${incomingCallRef.current.participantName}`,
          'info'
        );
        setIncomingCallSync(null);
        return;
      }
      if (activeCallRef.current) {
        setActiveCallSync((prev) => (prev ? { ...prev, status: 'missed', statusText: 'No answer' } : prev));
        scheduleAutoClose(1800);
      }
    });

    socket.on('call:ended', () => {
      if (isDisposed) return;
      resetCallState();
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
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [user.id, logout, resetCallState, scheduleAutoClose, setActiveCallSync, setIncomingCallSync, showToast, syncActiveCalls]);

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

      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit('call:initiate', payload, async (ack: any) => {
          if (ack?.busy || ack?.code === 'USER_BUSY') {
            setActiveCallSync((prev) =>
              prev ? { ...prev, status: 'busy', statusText: 'User is on another call' } : prev
            );
            scheduleAutoClose(2000);
            return;
          }
          if (ack?.error || ack?.success === false) {
            showToast('Call Failed', ack?.message || ack?.error || 'Could not start call.', 'error');
            resetCallState();
            return;
          }
          const callId = extractCallId(ack?.data || ack);
          if (callId) {
            setActiveCallSync((prev) =>
              prev ? { ...prev, callId, status: 'ringing', statusText: 'Ringing...' } : prev
            );
          }
        });
      } else {
        try {
          const data = await apiInitiateCall(payload);
          const callId = extractCallId(data);
          setActiveCallSync((prev) =>
            prev ? { ...prev, callId, status: 'ringing', statusText: 'Ringing...' } : prev
          );
        } catch (err: any) {
          showToast('Call Failed', err?.message || 'Could not start call.', 'error');
          resetCallState();
          return false;
        }
      }
      return true;
    },
    [resetCallState, scheduleAutoClose, setActiveCallSync, showToast]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCallRef.current;
    if (!inc?.callId) return;
    setIncomingCallSync(null);
    const now = Date.now();
    setActiveCallSync({
      ...inc,
      status: 'connected',
      statusText: 'Call Connected',
      acceptedAt: now,
      connectedAt: now,
    });

    if (socketRef.current?.connected) {
      socketRef.current.emit('call:accept', { callId: inc.callId });
    } else {
      await apiAcceptCall(inc.callId).catch(() => {});
    }
  }, [setActiveCallSync, setIncomingCallSync]);

  const rejectIncomingCall = useCallback(
    async (reason = 'declined') => {
      const inc = incomingCallRef.current;
      setIncomingCallSync(null);
      if (!inc?.callId) return;
      if (socketRef.current?.connected) {
        socketRef.current.emit('call:reject', { callId: inc.callId, reason });
      } else {
        await apiRejectCall(inc.callId, { reason }).catch(() => {});
      }
    },
    [setIncomingCallSync]
  );

  const endCall = useCallback(
    async (reason = 'hangup') => {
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
      callSeconds,
      isMuted,
      isSpeakerOn,
      toggleMute: () => setIsMuted((p) => !p),
      toggleSpeaker: () => setIsSpeakerOn((p) => !p),
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCall,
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
      callSeconds,
      isMuted,
      isSpeakerOn,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endCall,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
