import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { useApp } from '../../context/useApp';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import { uploadAttachmentFiles } from '../../utils/thinkStorage';
import { useConversationReadReceipt } from '../../hooks/useConversationReadReceipt';
import { useChatTyping } from '../../hooks/useChatTyping';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { useWhatsAppChatExtras } from '../../hooks/useWhatsAppChatExtras';
import ClientChatHeader from './ClientChatHeader';
import ClientTopicStarters from './ClientTopicStarters';
import ClientChatThread from './ClientChatThread';
import ClientChatComposer from './ClientChatComposer';
import ClearChatModal from './ClearChatModal';
import ForwardMessageModal from '../chat/ForwardMessageModal';
import MessageInfoModal from '../chat/MessageInfoModal';
import ImageLightboxModal from '../chat/ImageLightboxModal';

export default function ClientChatView() {
  const {
    currentUser,
    thoughts,
    thinks,
    conversations,
    messages,
    sendMessage,
    sendChatMessage,
    deleteMessage,
    clearChat,
    submitThink,
    activeChatThoughtId,
    setActiveChatThoughtId,
    setSelectedThoughtId,
    setActiveConversationId,
    setActiveTab,
    toggleSaveThought,
    markConversationRead,
    pendingLandingThought,
    setPendingLandingThought,
    showToast,
  } = useApp();

  const {
    startCall,
    activeCall,
    isUserOnline,
    checkUserPresence,
    typingByConv,
    joinConversation,
    emitTypingStart,
    emitTypingStop,
  } = useCallAndSocket();

  const allThinks = thinks || thoughts || [];

  const [inputVal, setInputVal] = useState(() => pendingLandingThought || '');
  const inputValRef = useRef(inputVal);
  useEffect(() => {
    inputValRef.current = inputVal;
  }, [inputVal]);

  useEffect(() => {
    if (pendingLandingThought) {
      setPendingLandingThought('');
    }
  }, [pendingLandingThought, setPendingLandingThought]);

  const [attachments, setAttachments] = useState([]);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [forwardingMsg, setForwardingMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const sendLockRef = useRef(false);
  const sendLockTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [inputVal]);

  useEffect(() => {
    return () => {
      if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const activeThought = allThinks.find((t) => t.id === activeChatThoughtId) || null;
  const currentConversation = activeThought?.id
    ? conversations.find((c) => c.thinkId === activeThought.id || c.id === activeThought.id) || null
    : null;
  const currentConvId = currentConversation?.id || null;
  const consultantId = currentConversation?.consultantId || activeThought?.assignedConsultantId || null;
  const isPartnerOnline = isUserOnline(consultantId);
  const isPartnerTyping = Boolean(currentConvId && typingByConv?.[String(currentConvId)]);

  const { handleTypingChange, stopTyping } = useChatTyping({
    conversationId: currentConvId,
    emitTypingStart,
    emitTypingStop,
  });

  const {
    toggleStar,
    toggleReaction,
    hideMessageForMe,
    rememberReplyMeta,
    getMessageWithExtras,
    isMessageHidden,
  } = useWhatsAppChatExtras(currentUser?.id);

  const { isRecording, toggleRecording } = useSpeechToText({
    onTranscript: (text) => {
      setInputVal((prev) => {
        const next = (prev ? `${prev} ` : '') + text;
        inputValRef.current = next;
        handleTypingChange(next);
        return next;
      });
    },
    fallbackSample: "How can I improve my product's go-to-market strategy?",
  });

  useEffect(() => {
    if (currentConvId) {
      joinConversation(currentConvId);
    }
  }, [currentConvId, joinConversation]);

  useEffect(() => {
    if (consultantId) {
      checkUserPresence(consultantId);
    }
  }, [consultantId, checkUserPresence]);

  useConversationReadReceipt({
    conversation: currentConversation,
    activeUserId: currentUser?.id,
    isViewVisible: true,
    markConversationRead,
  });

  const rawThoughtMessages = useMemo(() => {
    if (currentConversation) {
      return (currentConversation.messages || []).filter((m) => !m.isProblemPost);
    }
    if (activeThought?.pendingMessages?.length) {
      return activeThought.pendingMessages;
    }
    return messages.filter(
      (m) => m.thoughtId === activeThought?.id || m.conversationId === activeThought?.id
    );
  }, [activeThought?.id, activeThought?.pendingMessages, currentConversation, messages]);

  const thoughtMessages = useMemo(
    () =>
      rawThoughtMessages
        .filter((m) => !isMessageHidden(m.id))
        .map((m) => getMessageWithExtras(m)),
    [getMessageWithExtras, isMessageHidden, rawThoughtMessages]
  );

  useEffect(() => {
    if (!activeMsgMenuId) return undefined;
    const handleClickOutside = () => setActiveMsgMenuId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [activeMsgMenuId]);

  const thoughtMsgCount = thoughtMessages.length;
  const activeThoughtIdKey = activeThought?.clientKey || activeThought?.id || null;
  useEffect(() => {
    if (activeThoughtIdKey || thoughtMsgCount > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thoughtMsgCount, activeThoughtIdKey]);

  const handleCopyText = (msgId, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    setTimeout(() => {
      setCopiedMsgId(null);
      setActiveMsgMenuId(null);
    }, 1200);
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const uploaded = await uploadAttachmentFiles(files);
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      showToast?.('Upload Failed', err.message || 'Could not upload file.', 'error');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmedText = inputVal.trim();
    const pendingAttachments = attachments;
    const pendingReply = replyingTo
      ? {
          id: replyingTo.id,
          senderId: replyingTo.senderId || null,
          senderName: replyingTo.senderName || 'Participant',
          text: replyingTo.text || '',
          hasAttachments: Boolean(replyingTo.attachments?.length),
        }
      : null;

    if ((!trimmedText && pendingAttachments.length === 0) || sendLockRef.current) return;

    sendLockRef.current = true;
    if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
    sendLockTimerRef.current = setTimeout(() => {
      sendLockRef.current = false;
    }, 120);

    stopTyping();
    setInputVal('');
    setAttachments([]);
    setReplyingTo(null);

    const ok = !activeThought
      ? await submitThink({
          title: trimmedText,
          description: trimmedText,
          category: null,
          attachments: pendingAttachments,
        })
      : await sendMessage(
          activeThought.id,
          trimmedText,
          pendingAttachments,
          pendingReply ? { replyTo: pendingReply } : {}
        );

    if (ok?.id && pendingReply) {
      rememberReplyMeta(ok.id, pendingReply);
    }

    if (!ok) {
      setInputVal((prev) => (prev ? prev : trimmedText));
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
      if (pendingReply) setReplyingTo(replyingTo);
    }
  };

  const handleForwardToConversations = async (targetConvIds, msg) => {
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
  };

  const handleJumpToMessage = (targetMsgId) => {
    const el = document.getElementById(`chat-msg-${targetMsgId}`);
    if (!el) {
      showToast?.('Message Unavailable', 'Original message is not in this thread.', 'info');
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(targetMsgId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1600);
  };

  const openFullChatRoom = () => {
    if (!activeThought || !currentConversation) return;
    setActiveChatThoughtId(activeThought.id);
    setSelectedThoughtId(null);
    setActiveConversationId(currentConversation.id);
    setActiveTab('messages');
  };

  const handleSelectStarter = (prompt) => {
    setInputVal(prompt);
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)')?.matches) {
      setTimeout(() => {
        textareaRef.current?.focus({ preventScroll: true });
      }, 0);
    }
  };

  const assignedConsName = activeThought?.assignedConsultantName;
  const assignedConsAvatar = activeThought?.assignedConsultantAvatar;

  return (
    <div className="flex flex-col h-full w-full bg-white flex-1 min-h-0 overflow-hidden relative">
      {activeThought && (
        <ClientChatHeader
          activeThought={activeThought}
          hasConversation={Boolean(currentConversation)}
          hasMessages={thoughtMessages.length > 0}
          isPartnerOnline={isPartnerOnline}
          isPartnerTyping={isPartnerTyping}
          hasActiveCall={Boolean(activeCall)}
          onClearChat={() => setShowClearConfirm(true)}
          onOpenChatRoom={openFullChatRoom}
          onStartCall={(callType) =>
            startCall({
              conversationId: currentConversation?.id || null,
              thoughtId: activeThought.id,
              calleeId: consultantId,
              participantName: assignedConsName,
              participantAvatar: assignedConsAvatar,
              participantRole: 'consultant',
              callType,
            })
          }
          onToggleSave={() => toggleSaveThought(activeThought.id)}
        />
      )}

      <div
        onScroll={(e) => {
          const el = e.currentTarget;
          setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 180);
        }}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain w-full relative"
      >
        {!activeThought ? (
          <ClientTopicStarters
            firstName={(currentUser?.name || 'there').split(' ')[0]}
            selectedPrompt={inputVal}
            onSelectPrompt={handleSelectStarter}
          />
        ) : (
          <ClientChatThread
            activeThought={activeThought}
            currentConversation={currentConversation}
            currentUser={currentUser}
            thoughtMessages={thoughtMessages}
            assignedConsName={assignedConsName}
            assignedConsAvatar={assignedConsAvatar}
            isPartnerTyping={isPartnerTyping}
            activeMsgMenuId={activeMsgMenuId}
            copiedMsgId={copiedMsgId}
            highlightedMsgId={highlightedMsgId}
            onOpenChatRoom={openFullChatRoom}
            onToggleMsgMenu={setActiveMsgMenuId}
            onReply={(msg) => setReplyingTo(msg)}
            onCopyText={handleCopyText}
            onToggleStar={(msgId) => {
              const starred = toggleStar(msgId);
              showToast?.(
                starred ? 'Message Starred' : 'Star Removed',
                starred ? 'Message bookmarked in this thread.' : 'Removed star from message.',
                'info'
              );
            }}
            onForward={(msg) => setForwardingMsg(msg)}
            onInfo={(msg) => setInfoMsg(msg)}
            onReact={toggleReaction}
            onDeleteForMe={(msgId) => {
              hideMessageForMe(msgId);
              showToast?.('Hidden for You', 'Message removed from your view.', 'info');
            }}
            onDeleteMessage={(msgId) => {
              deleteMessage(msgId);
              setActiveMsgMenuId(null);
            }}
            onJumpToMessage={handleJumpToMessage}
            onPreviewImage={setLightboxImage}
            messagesEndRef={messagesEndRef}
          />
        )}

        {activeThought && showScrollBottom && (
          <button
            type="button"
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="fixed bottom-32 right-5 sm:right-8 z-20 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-lg text-slate-700 hover:text-[#0891b2] hover:border-[#0891b2] flex items-center justify-center cursor-pointer transition-all"
            title="Jump to latest messages"
            aria-label="Jump to latest messages"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}
      </div>

      <ClientChatComposer
        activeThought={activeThought}
        inputVal={inputVal}
        onInputChange={(val) => {
          const next = typeof val === 'function' ? val(inputValRef.current) : val;
          inputValRef.current = next;
          setInputVal(next);
          handleTypingChange(next);
        }}
        attachments={attachments}
        onRemoveAttachment={(idx) =>
          setAttachments((prev) => prev.filter((_, i) => i !== idx))
        }
        onFileUpload={handleFileUpload}
        isRecording={isRecording}
        onToggleVoice={toggleRecording}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        onSubmit={handleSend}
        textareaRef={textareaRef}
        fileInputRef={fileInputRef}
      />

      <ClearChatModal
        isOpen={showClearConfirm}
        onCancel={() => setShowClearConfirm(false)}
        onConfirm={() => {
          if (activeThought) clearChat(activeThought.id);
          setShowClearConfirm(false);
        }}
      />

      <ForwardMessageModal
        isOpen={Boolean(forwardingMsg)}
        message={forwardingMsg}
        conversations={conversations}
        activeUser={currentUser}
        onForward={handleForwardToConversations}
        onClose={() => setForwardingMsg(null)}
      />

      <MessageInfoModal
        message={infoMsg}
        isMine={Boolean(
          infoMsg?.senderId && currentUser?.id && String(infoMsg.senderId) === String(currentUser.id)
        )}
        onClose={() => setInfoMsg(null)}
      />

      <ImageLightboxModal
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
