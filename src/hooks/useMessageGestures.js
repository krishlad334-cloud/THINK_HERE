import { useCallback, useEffect, useRef, useState } from 'react';

const LONG_PRESS_DELAY_MS = 430;
const DOUBLE_TAP_WINDOW_MS = 280;
const SWIPE_REPLY_THRESHOLD_PX = 42;
const MAX_SWIPE_PX = 56;

/**
 * Handles WhatsApp-style touch & mouse gestures for a chat message bubble:
 * swipe-right to reply, double-tap/double-click to reply, and long-press/right-click menu.
 */
export function useMessageGestures({ msg, onOpenMenu, onReply }) {
  const [swipeX, setSwipeX] = useState(0);
  const longPressTimerRef = useRef(null);
  const suppressTimerRef = useRef(null);
  const lastTapAtRef = useRef(0);
  const touchStartRef = useRef(null);
  const suppressNextClickRef = useRef(false);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearLongPress();
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    };
  }, [clearLongPress]);

  const scheduleResetSuppressClick = useCallback(() => {
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 120);
  }, []);

  const handleTouchStart = useCallback(
    (e) => {
      const touch = e.touches?.[0];
      if (!touch) return;
      touchStartRef.current = { x: touch.clientX, y: touch.clientY, moved: false };
      clearLongPress();
      longPressTimerRef.current = setTimeout(() => {
        suppressNextClickRef.current = true;
        onOpenMenu?.(msg.id);
      }, LONG_PRESS_DELAY_MS);
    },
    [clearLongPress, msg.id, onOpenMenu]
  );

  const handleTouchMove = useCallback(
    (e) => {
      const touch = e.touches?.[0];
      if (!touch || !touchStartRef.current) return;
      const dx = touch.clientX - touchStartRef.current.x;
      const dy = touch.clientY - touchStartRef.current.y;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        touchStartRef.current.moved = true;
        clearLongPress();
      }
      if (dx > 8 && Math.abs(dy) < 28 && !msg.isProblemPost) {
        setSwipeX(Math.min(dx, MAX_SWIPE_PX));
      }
    },
    [clearLongPress, msg.isProblemPost]
  );

  const handleTouchEnd = useCallback(() => {
    clearLongPress();
    if (swipeX >= SWIPE_REPLY_THRESHOLD_PX) {
      onReply?.(msg);
      setSwipeX(0);
      touchStartRef.current = null;
      return;
    }
    setSwipeX(0);

    if (touchStartRef.current && !touchStartRef.current.moved && !suppressNextClickRef.current) {
      const now = Date.now();
      if (now - lastTapAtRef.current < DOUBLE_TAP_WINDOW_MS) {
        lastTapAtRef.current = 0;
        onReply?.(msg);
      } else {
        lastTapAtRef.current = now;
      }
    }
    touchStartRef.current = null;
    scheduleResetSuppressClick();
  }, [clearLongPress, msg, onReply, scheduleResetSuppressClick, swipeX]);

  const handleBubbleClick = useCallback((e) => {
    // Prevent synthetic click after mobile long-press from bubbling to document and closing the menu.
    if (suppressNextClickRef.current) {
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  }, []);

  const handleContextMenu = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenMenu?.(msg.id);
    },
    [msg.id, onOpenMenu]
  );

  const handleDoubleClick = useCallback(
    (e) => {
      e.stopPropagation();
      onReply?.(msg);
    },
    [msg, onReply]
  );

  return {
    swipeX,
    clearLongPress,
    bubbleEventProps: {
      onClick: handleBubbleClick,
      onDoubleClick: handleDoubleClick,
      onContextMenu: handleContextMenu,
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: clearLongPress,
    },
  };
}
