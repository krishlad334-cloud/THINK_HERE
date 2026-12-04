import { useCallback, useEffect, useRef } from 'react';

const TYPING_EMIT_THROTTLE_MS = 1800;
const TYPING_STOP_DELAY_MS = 2400;

/**
 * Manage throttled `typing:start` and debounced `typing:stop` socket events for a conversation.
 */
export function useChatTyping({ conversationId, emitTypingStart, emitTypingStop }) {
  const isTypingActiveRef = useRef(false);
  const lastStartSentAtRef = useRef(0);
  const stopTimerRef = useRef(null);
  const activeConvRef = useRef(conversationId);

  const stopTyping = useCallback(
    (targetConvId = activeConvRef.current) => {
      if (stopTimerRef.current) {
        clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      if (isTypingActiveRef.current && targetConvId) {
        isTypingActiveRef.current = false;
        emitTypingStop?.(targetConvId);
      }
    },
    [emitTypingStop]
  );

  useEffect(() => {
    const prevConvId = activeConvRef.current;
    if (prevConvId && prevConvId !== conversationId) {
      stopTyping(prevConvId);
    }
    activeConvRef.current = conversationId;
    return () => {
      stopTyping(conversationId);
    };
  }, [conversationId, stopTyping]);

  const handleTypingChange = useCallback(
    (nextValue) => {
      const convId = activeConvRef.current;
      if (!convId) return;

      const hasText = Boolean(String(nextValue || '').trim());
      if (!hasText) {
        stopTyping(convId);
        return;
      }

      const now = Date.now();
      if (!isTypingActiveRef.current || now - lastStartSentAtRef.current >= TYPING_EMIT_THROTTLE_MS) {
        isTypingActiveRef.current = true;
        lastStartSentAtRef.current = now;
        emitTypingStart?.(convId);
      }

      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      stopTimerRef.current = setTimeout(() => {
        stopTyping(convId);
      }, TYPING_STOP_DELAY_MS);
    },
    [emitTypingStart, stopTyping]
  );

  return { handleTypingChange, stopTyping };
}
