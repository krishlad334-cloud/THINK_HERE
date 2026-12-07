import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { ASYNC_STORE_KEYS } from '@/constants/config';
import { ChatMessage } from '@/types';

interface StoredChatExtras {
  starredIds: string[];
  hiddenIds: string[];
  reactions: Record<string, Record<string, string[]>>;
}

const DEFAULT_EXTRAS: StoredChatExtras = {
  starredIds: [],
  hiddenIds: [],
  reactions: {},
};

export function useChatExtras(userId?: string | null) {
  const storageKey = `${ASYNC_STORE_KEYS.CHAT_EXTRAS_PREFIX}${userId || 'guest'}`;
  const [extras, setExtras] = useState<StoredChatExtras>(DEFAULT_EXTRAS);

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (raw) {
          setExtras({ ...DEFAULT_EXTRAS, ...JSON.parse(raw) });
        } else {
          setExtras(DEFAULT_EXTRAS);
        }
      })
      .catch(() => setExtras(DEFAULT_EXTRAS));
  }, [storageKey]);

  const persist = useCallback(
    (updater: (prev: StoredChatExtras) => StoredChatExtras) => {
      setExtras((prev) => {
        const next = updater(prev);
        AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [storageKey]
  );

  const toggleStar = useCallback(
    (messageId: string): boolean => {
      const nextStarred = !extras.starredIds.includes(messageId);
      persist((prev) => {
        const exists = prev.starredIds.includes(messageId);
        return {
          ...prev,
          starredIds: exists
            ? prev.starredIds.filter((id) => id !== messageId)
            : [...prev.starredIds, messageId],
        };
      });
      return nextStarred;
    },
    [extras.starredIds, persist]
  );

  const toggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      const uid = String(userId || 'me');
      persist((prev) => {
        const msgReactions = { ...(prev.reactions[messageId] || {}) };
        const users = msgReactions[emoji] || [];
        const hasReacted = users.includes(uid);
        const nextUsers = hasReacted ? users.filter((u) => u !== uid) : [...users, uid];
        if (nextUsers.length === 0) {
          delete msgReactions[emoji];
        } else {
          msgReactions[emoji] = nextUsers;
        }
        return {
          ...prev,
          reactions: {
            ...prev.reactions,
            [messageId]: msgReactions,
          },
        };
      });
    },
    [persist, userId]
  );

  const hideMessageForMe = useCallback(
    (messageId: string) => {
      persist((prev) => ({
        ...prev,
        hiddenIds: prev.hiddenIds.includes(messageId)
          ? prev.hiddenIds
          : [...prev.hiddenIds, messageId],
      }));
    },
    [persist]
  );

  const isMessageHidden = useCallback(
    (messageId: string) => extras.hiddenIds.includes(messageId),
    [extras.hiddenIds]
  );

  const getMessageWithExtras = useCallback(
    (msg: ChatMessage): ChatMessage => {
      const localReactions = extras.reactions[msg.id];
      return {
        ...msg,
        isStarred: Boolean(msg.isStarred || extras.starredIds.includes(msg.id)),
        reactions: localReactions || msg.reactions || null,
      };
    },
    [extras.reactions, extras.starredIds]
  );

  return {
    toggleStar,
    toggleReaction,
    hideMessageForMe,
    isMessageHidden,
    getMessageWithExtras,
  };
}
