import { useCallback, useState } from 'react';

const STORAGE_PREFIX = 'overthink_chat_extras_v1_';
const EMPTY_EXTRAS = { starred: {}, reactions: {}, hidden: {}, replies: {} };

function readExtras(userId) {
  if (!userId || typeof localStorage === 'undefined') {
    return EMPTY_EXTRAS;
  }
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return EMPTY_EXTRAS;
    const parsed = JSON.parse(raw);
    return {
      starred: parsed?.starred || {},
      reactions: parsed?.reactions || {},
      hidden: parsed?.hidden || {},
      replies: parsed?.replies || {},
    };
  } catch {
    return EMPTY_EXTRAS;
  }
}

function writeExtras(userId, next) {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Manages WhatsApp-style client-side chat extras (starred messages, emoji reactions,
 * delete-for-me hiding, reply-quote fallback persistence) per authenticated user.
 */
export function useWhatsAppChatExtras(userId) {
  const [state, setState] = useState(() => ({
    ownerId: userId || null,
    data: readExtras(userId),
  }));

  const extras =
    state.ownerId === (userId || null) ? state.data : readExtras(userId);

  const updateExtras = useCallback(
    (updater) => {
      setState((prev) => {
        const base =
          prev.ownerId === (userId || null) ? prev.data : readExtras(userId);
        const next = updater(base);
        writeExtras(userId, next);
        return { ownerId: userId || null, data: next };
      });
    },
    [userId]
  );

  const toggleStar = useCallback(
    (msgId) => {
      if (!msgId) return false;
      const key = String(msgId);
      let nextStarred = false;
      updateExtras((prev) => {
        const starred = { ...prev.starred };
        if (starred[key]) {
          delete starred[key];
          nextStarred = false;
        } else {
          starred[key] = true;
          nextStarred = true;
        }
        return { ...prev, starred };
      });
      return nextStarred;
    },
    [updateExtras]
  );

  const toggleReaction = useCallback(
    (msgId, emoji) => {
      if (!msgId || !emoji || !userId) return;
      const key = String(msgId);
      const uid = String(userId);
      updateExtras((prev) => {
        const currentMap = { ...(prev.reactions[key] || {}) };
        let hadSame = false;
        Object.keys(currentMap).forEach((em) => {
          const list = Array.isArray(currentMap[em]) ? currentMap[em] : [];
          if (list.includes(uid)) {
            if (em === emoji) hadSame = true;
            const filtered = list.filter((id) => id !== uid);
            if (filtered.length > 0) {
              currentMap[em] = filtered;
            } else {
              delete currentMap[em];
            }
          }
        });
        if (!hadSame) {
          const prevList = Array.isArray(currentMap[emoji]) ? currentMap[emoji] : [];
          currentMap[emoji] = [...prevList, uid];
        }
        const nextReactions = { ...prev.reactions };
        if (Object.keys(currentMap).length > 0) {
          nextReactions[key] = currentMap;
        } else {
          delete nextReactions[key];
        }
        return { ...prev, reactions: nextReactions };
      });
    },
    [updateExtras, userId]
  );

  const hideMessageForMe = useCallback(
    (msgId) => {
      if (!msgId) return;
      const key = String(msgId);
      updateExtras((prev) => ({
        ...prev,
        hidden: { ...prev.hidden, [key]: true },
      }));
    },
    [updateExtras]
  );

  const rememberReplyMeta = useCallback(
    (msgId, replyTo, forwardedFrom = null) => {
      if (!msgId || (!replyTo && !forwardedFrom)) return;
      const key = String(msgId);
      updateExtras((prev) => ({
        ...prev,
        replies: {
          ...prev.replies,
          [key]: {
            ...(replyTo ? { replyTo } : {}),
            ...(forwardedFrom ? { forwardedFrom } : {}),
          },
        },
      }));
    },
    [updateExtras]
  );

  const getMessageWithExtras = useCallback(
    (msg) => {
      if (!msg) return msg;
      const key = String(msg.id);
      const savedMeta = extras.replies[key] || {};
      const localReactions = extras.reactions[key] || null;
      const mergedReactions = localReactions || msg.reactions || null;
      return {
        ...msg,
        isStarred: Boolean(msg.isStarred || extras.starred[key]),
        reactions: mergedReactions,
        replyTo: msg.replyTo || savedMeta.replyTo || null,
        forwardedFrom: msg.forwardedFrom || savedMeta.forwardedFrom || null,
      };
    },
    [extras]
  );

  const isMessageHidden = useCallback(
    (msgId) => Boolean(msgId && extras.hidden[String(msgId)]),
    [extras.hidden]
  );

  return {
    toggleStar,
    toggleReaction,
    hideMessageForMe,
    rememberReplyMeta,
    getMessageWithExtras,
    isMessageHidden,
  };
}
