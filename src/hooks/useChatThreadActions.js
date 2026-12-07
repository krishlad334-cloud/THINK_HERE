import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadAttachmentFiles } from '../utils/thinkStorage';

/**
 * Shared message-thread UI state & handlers used by both ChatWorkspace and ClientChatView:
 * context menu, copy, star, forward, reply, info, lightbox, jump-to-message, attachments, and scroll.
 */
export function useChatThreadActions({
  sendChatMessage,
  deleteMessage,
  toggleStar,
  hideMessageForMe,
  rememberReplyMeta,
  showToast,
  unavailableJumpText = 'Original message is filtered or removed.',
}) {
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [forwardingMsg, setForwardingMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const sendLockRef = useRef(false);
  const sendLockTimerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeMsgMenuId) return undefined;
    const handleClickOutside = () => setActiveMsgMenuId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [activeMsgMenuId]);

  const tryAcquireSendLock = useCallback(() => {
    if (sendLockRef.current) return false;
    sendLockRef.current = true;
    if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
    sendLockTimerRef.current = setTimeout(() => {
      sendLockRef.current = false;
    }, 120);
    return true;
  }, []);

  const buildPendingReply = useCallback((target) => {
    if (!target) return null;
    return {
      id: target.id,
      senderId: target.senderId || null,
      senderName: target.senderName || 'Participant',
      text: target.text || '',
      hasAttachments: Boolean(target.attachments?.length),
    };
  }, []);

  const handleCopyText = useCallback((msgId, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedMsgId(null);
      setActiveMsgMenuId((curr) => (curr === msgId ? null : curr));
    }, 1200);
  }, []);

  const handleToggleStar = useCallback(
    (msgId, { onStarredMessage = 'Saved to Starred Messages in this chat.', onUnstarredMessage = 'Removed from Starred Messages.' } = {}) => {
      const starred = toggleStar(msgId);
      showToast?.(
        starred ? 'Message Starred' : 'Star Removed',
        starred ? onStarredMessage : onUnstarredMessage,
        'info'
      );
    },
    [showToast, toggleStar]
  );

  const handleDeleteForMe = useCallback(
    (msgId) => {
      hideMessageForMe(msgId);
      showToast?.('Hidden for You', 'Message removed from your view.', 'info');
    },
    [hideMessageForMe, showToast]
  );

  const handleDeleteMessage = useCallback(
    (msgId) => {
      deleteMessage?.(msgId);
      setActiveMsgMenuId(null);
    },
    [deleteMessage]
  );

  const handleForwardToConversations = useCallback(
    async (targetConvIds, msg) => {
      const fwdLabel = msg.senderName || 'Consultation Message';
      let sentCount = 0;
      for (const convId of targetConvIds) {
        const res = await sendChatMessage(
          convId,
          msg.text || '',
          msg.attachments || [],
          { forwardedFrom: fwdLabel }
        );
        if (res?.id) {
          rememberReplyMeta(res.id, null, fwdLabel);
          sentCount += 1;
        }
      }
      if (sentCount > 0) {
        showToast?.(
          'Message Forwarded',
          `Forwarded to ${sentCount} conversation${sentCount > 1 ? 's' : ''}.`,
          'success'
        );
      }
    },
    [rememberReplyMeta, sendChatMessage, showToast]
  );

  const handleJumpToMessage = useCallback(
    (targetMsgId) => {
      const el = document.getElementById(`chat-msg-${targetMsgId}`);
      if (!el) {
        showToast?.('Message Unavailable', unavailableJumpText, 'info');
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(targetMsgId);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1600);
    },
    [showToast, unavailableJumpText]
  );

  const handleThreadScroll = useCallback((e) => {
    const el = e.currentTarget;
    setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 180);
  }, []);

  const handleFileUpload = useCallback(
    async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;

      try {
        const uploaded = await uploadAttachmentFiles(files);
        setAttachments((prev) => [...prev, ...uploaded]);
      } catch (err) {
        showToast?.('Upload Failed', err.message || 'Could not upload file.', 'error');
      }
    },
    [showToast]
  );

  const resetThreadOverlays = useCallback(() => {
    setReplyingTo(null);
    setActiveMsgMenuId(null);
  }, []);

  return {
    activeMsgMenuId,
    setActiveMsgMenuId,
    copiedMsgId,
    attachments,
    setAttachments,
    replyingTo,
    setReplyingTo,
    forwardingMsg,
    setForwardingMsg,
    infoMsg,
    setInfoMsg,
    lightboxImage,
    setLightboxImage,
    highlightedMsgId,
    showScrollBottom,
    tryAcquireSendLock,
    buildPendingReply,
    handleCopyText,
    handleToggleStar,
    handleDeleteForMe,
    handleDeleteMessage,
    handleForwardToConversations,
    handleJumpToMessage,
    handleThreadScroll,
    handleFileUpload,
    resetThreadOverlays,
  };
}
