import { useCallback, useEffect, useRef, useState } from 'react';
import {
  endCallOnServer as apiEndCall,
  startCallOnServer as apiStartCall,
} from '../utils/thinkStorage';

/** Manage active 1-on-1 audio/video call state and server call logging. */
export function useCallSession() {
  const [activeCall, setActiveCall] = useState(null);
  const activeCallRef = useRef(activeCall);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  const startCall = useCallback(
    async ({ thoughtId, participantName, participantAvatar, callType = 'video' }) => {
      const startedAt = Date.now();
      setActiveCall({
        thoughtId,
        participantName,
        participantAvatar,
        callType,
        startTime: startedAt,
        callLogId: null,
      });

      try {
        const call = await apiStartCall({
          thoughtId,
          participantName,
          participantAvatar,
          callType,
        });
        if (call?._id) {
          setActiveCall((prev) =>
            prev && prev.startTime === startedAt ? { ...prev, callLogId: call._id } : prev
          );
        }
      } catch (err) {
        console.warn('[useCallSession] startCall log failed:', err.message);
      }
    },
    []
  );

  const endCall = useCallback(async () => {
    const currentCall = activeCallRef.current;
    setActiveCall(null);
    if (!currentCall?.callLogId) return;

    const durationSeconds = Math.max(
      0,
      Math.round((Date.now() - (currentCall.startTime || Date.now())) / 1000)
    );
    try {
      await apiEndCall(currentCall.callLogId, durationSeconds);
    } catch (err) {
      console.warn('[useCallSession] endCall log failed:', err.message);
    }
  }, []);

  const clearCallState = useCallback(() => {
    setActiveCall(null);
  }, []);

  return { activeCall, startCall, endCall, clearCallState };
}
