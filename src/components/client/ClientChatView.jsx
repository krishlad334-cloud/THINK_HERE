import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { useApp } from '../../context/useApp';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import { useConversationReadReceipt } from '../../hooks/useConversationReadReceipt';
import { useChatTyping } from '../../hooks/useChatTyping';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { formatCallTimer } from '../../utils/callMediaHelpers';
import { useWhatsAppChatExtras } from '../../hooks/useWhatsAppChatExtras';
import { useChatThreadActions } from '../../hooks/useChatThreadActions';
import ClientChatHeader from './ClientChatHeader';
import ClientTopicStarters from './ClientTopicStarters';
import ClientChatThread from './ClientChatThread';
import ClientChatComposer from './ClientChatComposer';
import ClearChatModal from './ClearChatModal';
import ChatModals from '../chat/ChatModals';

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

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [inputVal]);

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

  const {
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
  } = useChatThreadActions({
    sendChatMessage,
    deleteMessage,
    toggleStar,
    hideMessageForMe,
    rememberReplyMeta,
    showToast,
    unavailableJumpText: 'Original message is not in this thread.',
  });

  const {
    isRecording: isVoiceNoteRecording,
    recordingSeconds: voiceNoteSeconds,
    isUploadingVoice,
    toggleRecording: toggleVoiceNote,
    cancelRecording: cancelVoiceNote,
    stopAndSendRecording: sendVoiceNote,
  } = useVoiceRecorder({
    onVoiceUploaded: async (voiceAtt, durationSec) => {
      if (!activeThought) return;
      const label = `Voice message (${formatCallTimer(durationSec)})`;
      const ok = await sendMessage(activeThought.id, label, [voiceAtt]);
      if (!ok) {
        setAttachments((prev) => [...prev, voiceAtt]);
      }
    },
    onError: (msg) => {
      showToast('Voice Message', msg, 'error');
    },
  });

  const {
    isRecording: isDictating,
    isTranscribing: isDictationTranscribing,
    recordingSeconds: dictationSeconds,
    toggleRecording: toggleDictation,
    stopRecording: stopDictation,
    cancelRecording: cancelDictation,
  } = useSpeechToText({
    getCurrentValue: () => inputValRef.current,
    onLiveValue: (nextVal) => {
      inputValRef.current = nextVal;
      setInputVal(nextVal);
      handleTypingChange(nextVal);
    },
    onTranscript: (text) => {
      setInputVal((prev) => {
        const next = (prev ? `${prev} ` : '') + text;
        inputValRef.current = next;
        handleTypingChange(next);
        return next;
      });
    },
    onError: (msg) => {
      showToast('Voice Dictation', msg, 'error');
    },
  });

  const isWhatsAppVoiceMode = Boolean(activeThought);

  useEffect(() => {
    if (currentConvId) joinConversation(currentConvId);
  }, [currentConvId, joinConversation]);

  useEffect(() => {
    if (consultantId) checkUserPresence(consultantId);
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

  const activeThoughtIdKey = activeThought?.clientKey || activeThought?.id || null;
  const lastThoughtMsgId =
    thoughtMessages.length > 0 ? thoughtMessages[thoughtMessages.length - 1]?.id : null;
  useEffect(() => {
    if (activeThoughtIdKey || lastThoughtMsgId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThoughtIdKey, lastThoughtMsgId]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmedText = inputVal.trim();
    const pendingAttachments = attachments;
    const replySource = replyingTo;
    const pendingReply = buildPendingReply(replySource);

    if (!trimmedText && pendingAttachments.length === 0) return;
    if (!tryAcquireSendLock()) return;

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
      setInputVal((prev) => prev || trimmedText);
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
      if (replySource) setReplyingTo(replySource);
    }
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
          onStartCall={(callType) => {
            if (!isPartnerOnline && assignedConsName) {
              showToast(
                'Recipient Appears Offline',
                `${assignedConsName} is currently offline — still ringing in case they are active.`,
                'info'
              );
            }
            startCall({
              conversationId: currentConversation?.id || null,
              thoughtId: activeThought.id,
              calleeId: consultantId,
              participantName: assignedConsName,
              participantAvatar: assignedConsAvatar,
              participantRole: 'consultant',
              callType,
            });
          }}
          onToggleSave={() => toggleSaveThought(activeThought.id)}
        />
      )}

      <div className="flex-1 min-h-0 relative flex flex-col w-full">
        <div
          onScroll={handleThreadScroll}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain w-full relative"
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
              onReply={setReplyingTo}
              onCopyText={handleCopyText}
              onToggleStar={(msgId) =>
                handleToggleStar(msgId, {
                  onStarredMessage: 'Message bookmarked in this thread.',
                  onUnstarredMessage: 'Removed star from message.',
                })
              }
              onForward={setForwardingMsg}
              onInfo={setInfoMsg}
              onReact={toggleReaction}
              onDeleteForMe={handleDeleteForMe}
              onDeleteMessage={handleDeleteMessage}
              onJumpToMessage={handleJumpToMessage}
              onPreviewImage={setLightboxImage}
              messagesEndRef={messagesEndRef}
            />
          )}
        </div>

        {activeThought && showScrollBottom && (
          <button
            type="button"
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-6 z-20 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-lg text-slate-700 hover:text-[#0891b2] hover:border-[#0891b2] flex items-center justify-center cursor-pointer transition-all"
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
        voiceMode={isWhatsAppVoiceMode ? 'whatsapp' : 'dictation'}
        isRecording={isWhatsAppVoiceMode ? isVoiceNoteRecording : isDictating}
        recordingSeconds={isWhatsAppVoiceMode ? voiceNoteSeconds : dictationSeconds}
        isUploadingVoice={isWhatsAppVoiceMode ? isUploadingVoice : isDictationTranscribing}
        onToggleVoice={isWhatsAppVoiceMode ? toggleVoiceNote : toggleDictation}
        onCancelVoice={isWhatsAppVoiceMode ? cancelVoiceNote : cancelDictation}
        onSendVoice={isWhatsAppVoiceMode ? sendVoiceNote : stopDictation}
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

      <ChatModals
        forwardingMsg={forwardingMsg}
        conversations={conversations}
        activeUser={currentUser}
        onForward={handleForwardToConversations}
        onCloseForward={() => setForwardingMsg(null)}
        infoMsg={infoMsg}
        onCloseInfo={() => setInfoMsg(null)}
        lightboxImage={lightboxImage}
        onCloseLightbox={() => setLightboxImage(null)}
      />
    </div>
  );
}
