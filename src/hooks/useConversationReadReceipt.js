import { useEffect, useState } from 'react';

/**
 * Marks unread incoming messages in the active conversation as read
 * only when both the browser tab and chat pane are visible to the user.
 */
export function useConversationReadReceipt({
  conversation,
  activeUserId,
  isViewVisible = true,
  markConversationRead,
}) {
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    const syncVisibility = () => {
      setIsPageVisible(document.visibilityState === 'visible');
    };

    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('focus', syncVisibility);

    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('focus', syncVisibility);
    };
  }, []);

  const convId = conversation?.id || null;
  const unreadIncomingSignature = (conversation?.messages || [])
    .filter(
      (m) =>
        m.id &&
        !String(m.id).startsWith('temp_') &&
        m.senderId &&
        activeUserId &&
        String(m.senderId) !== String(activeUserId) &&
        !m.isRead
    )
    .map((m) => m.id)
    .join(',');

  useEffect(() => {
    if (!convId || !isViewVisible || !isPageVisible || !unreadIncomingSignature) {
      return;
    }
    markConversationRead?.(convId);
  }, [convId, isViewVisible, isPageVisible, unreadIncomingSignature, markConversationRead]);
}
