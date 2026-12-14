import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, CheckCircle, MessageSquare } from 'lucide-react';
import { useApp } from '../../context/useApp';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import { useConversationReadReceipt } from '../../hooks/useConversationReadReceipt';
import { useChatTyping } from '../../hooks/useChatTyping';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { formatCallTimer } from '../../utils/callMediaHelpers';
import { useWhatsAppChatExtras } from '../../hooks/useWhatsAppChatExtras';
import { useChatThreadActions } from '../../hooks/useChatThreadActions';
import ConversationList from './ConversationList';
import ChatHeader from './ChatHeader';
import ChatComposer from './ChatComposer';
import ChatEmptyState from './ChatEmptyState';
import ChatMessageList from './ChatMessageList';
import ChatModals from './ChatModals';

export default function ChatWorkspace() {
  const {
    conversations,
    thinks,
    thoughts,
    sendChatMessage,
    deleteMessage,
    updateThinkStatus,
    activeUser,
    activeConversationId,
    setActiveConversationId,
    activeChatThoughtId,
    setActiveChatThoughtId,
    selectedThoughtId,
    setSelectedThoughtId,
    markConversationRead,
    setActiveTab,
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

  const myConversations = useMemo(
    () =>
      conversations.filter((c) => {
        if (!activeUser) return false;
        if (activeUser.role === 'admin') return true;
        return activeUser.role === 'client'
          ? c.clientId === activeUser.id
          : c.consultantId === activeUser.id;
      }),
    [activeUser, conversations]
  );

  const currentConversation =
    myConversations.find((c) => c.id === activeConversationId) ||
    (activeChatThoughtId ? myConversations.find((c) => c.thinkId === activeChatThoughtId) : null) ||
    (selectedThoughtId ? myConversations.find((c) => c.thinkId === selectedThoughtId) : null) ||
    (myConversations.length > 0 ? myConversations[0] : null);

  const activeConvId = currentConversation?.id || null;
  const activeThought = allThinks.find((t) => t.id === currentConversation?.thinkId) || null;
  const isClientRole = activeUser?.role === 'client';
  const partnerId = currentConversation
    ? isClientRole
      ? currentConversation.consultantId
      : currentConversation.clientId
    : null;
  const isPartnerOnline = isUserOnline(partnerId);
  const isPartnerTyping = Boolean(activeConvId && typingByConv?.[String(activeConvId)]);

  const { handleTypingChange, stopTyping } = useChatTyping({
    conversationId: activeConvId,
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
  } = useWhatsAppChatExtras(activeUser?.id);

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
    unavailableJumpText: 'Original message is filtered or removed.',
  });

  useEffect(() => {
    if (activeConvId) joinConversation(activeConvId);
  }, [activeConvId, joinConversation]);

  useEffect(() => {
    if (partnerId) checkUserPresence(partnerId);
  }, [partnerId, checkUserPresence]);

  const [inputMessage, setInputMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showContextDrawer, setShowContextDrawer] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [prevConvId, setPrevConvId] = useState(activeConvId);
  const [mobileView, setMobileView] = useState(currentConversation ? 'chat' : 'list');
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [showStarredOnly, setShowStarredOnly] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );

  if (activeConvId !== prevConvId) {
    setPrevConvId(activeConvId);
    setMobileView(activeConvId && currentConversation ? 'chat' : 'list');
    setReplyingTo(null);
    setShowMessageSearch(false);
    setMessageSearchQuery('');
    setShowStarredOnly(false);
    setActiveMsgMenuId(null);
  }

  const messagesScrollRef = useRef(null);
  const messagesEndRef = useRef(null);
  const moreMenuRef = useRef(null);
  const statusMenuRef = useRef(null);

  const {
    isRecording,
    recordingSeconds,
    isUploadingVoice,
    toggleRecording,
    cancelRecording,
    stopAndSendRecording,
  } = useVoiceRecorder({
    onVoiceUploaded: async (voiceAtt, durationSec) => {
      if (!activeConvId) return;
      const label = `Voice message (${formatCallTimer(durationSec)})`;
      const sent = await sendChatMessage(activeConvId, label, [voiceAtt]);
      if (!sent) {
        setAttachments((prev) => [...prev, voiceAtt]);
      }
    },
    onError: (msg) => {
      showToast('Voice Message', msg, 'error');
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const syncViewport = () => setIsDesktopViewport(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener('change', syncViewport);
    return () => mediaQuery.removeEventListener('change', syncViewport);
  }, []);

  useConversationReadReceipt({
    conversation: currentConversation,
    activeUserId: activeUser?.id,
    isViewVisible: isDesktopViewport || mobileView === 'chat',
    markConversationRead,
  });

  useEffect(() => {
    if (!showMoreMenu && !showStatusMenu) return undefined;
    const handleClickOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target)) {
        setShowStatusMenu(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showMoreMenu, showStatusMenu]);

  const threadMessages = useMemo(() => {
    if (!currentConversation) return [];
    const baseMessages = currentConversation.messages || [];
    const hasProblemBubble = baseMessages.some((m) => m.isProblemPost);
    const rawList =
      activeThought && !hasProblemBubble
        ? [
            {
              id: `msg_problem_${activeThought.id}`,
              conversationId: currentConversation.id,
              senderId: activeThought.clientId,
              senderName: activeThought.clientName || currentConversation.clientName,
              senderAvatar: activeThought.clientAvatar || currentConversation.clientAvatar,
              senderRole: 'client',
              isProblemPost: true,
              problemTitle: activeThought.title,
              problemDescription: activeThought.description || '',
              problemCategory: activeThought.category || 'General Consultation',
              text: activeThought.description
                ? `${activeThought.title}\n\n${activeThought.description}`
                : activeThought.title,
              attachments: activeThought.attachments || [],
              createdAt: activeThought.createdAt,
              isRead: true,
            },
            ...baseMessages,
          ]
        : baseMessages;

    return rawList
      .filter((m) => !isMessageHidden(m.id))
      .map((m) => getMessageWithExtras(m));
  }, [activeThought, currentConversation, getMessageWithExtras, isMessageHidden]);

  const starredCount = useMemo(
    () => threadMessages.filter((m) => m.isStarred).length,
    [threadMessages]
  );

  const visibleMessages = useMemo(() => {
    const q = messageSearchQuery.trim().toLowerCase();
    return threadMessages.filter((m) => {
      if (showStarredOnly && !m.isStarred) return false;
      if (q) {
        const textMatch = String(m.text || '').toLowerCase().includes(q);
        const senderMatch = String(m.senderName || '').toLowerCase().includes(q);
        const attMatch = (m.attachments || []).some((a) =>
          String(a.name || '').toLowerCase().includes(q)
        );
        return textMatch || senderMatch || attMatch;
      }
      return true;
    });
  }, [messageSearchQuery, showStarredOnly, threadMessages]);

  const lastMessageId = visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1]?.id : null;
  useEffect(() => {
    if (activeConvId && !showStarredOnly && !messageSearchQuery) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConvId, lastMessageId, showStarredOnly, messageSearchQuery]);

  const sharedAttachments = useMemo(
    () =>
      threadMessages
        .filter((m) => !m.isProblemPost && Array.isArray(m.attachments) && m.attachments.length > 0)
        .flatMap((m) => m.attachments),
    [threadMessages]
  );

  if (myConversations.length === 0) {
    return (
      <ChatEmptyState
        activeUser={activeUser}
        onAction={() =>
          setActiveTab(activeUser?.role === 'consultant' ? 'browse_thoughts' : 'chat')
        }
      />
    );
  }

  const partnerName = isClientRole
    ? currentConversation.consultantName
    : currentConversation.clientName;
  const partnerAvatar = isClientRole
    ? currentConversation.consultantAvatar
    : currentConversation.clientAvatar;
  const partnerRoleLabel = isClientRole ? 'Verified Consultant' : 'Client';
  const currentStatus = activeThought?.status || currentConversation.status || 'accepted';

  const filteredConversations = searchQuery
    ? myConversations.filter((c) => {
        const q = searchQuery.toLowerCase();
        const name = isClientRole ? c.consultantName : c.clientName;
        const think = allThinks.find((t) => t.id === c.thinkId);
        return (
          name?.toLowerCase().includes(q) ||
          c.thinkId?.toLowerCase().includes(q) ||
          think?.title?.toLowerCase().includes(q) ||
          think?.category?.toLowerCase().includes(q)
        );
      })
    : myConversations;

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmedText = inputMessage.trim();
    const pendingAttachments = attachments;
    const replySource = replyingTo;
    const pendingReply = buildPendingReply(replySource);

    if ((!trimmedText && pendingAttachments.length === 0) || !currentConversation) return;
    if (!tryAcquireSendLock()) return;

    stopTyping();
    setInputMessage('');
    setAttachments([]);
    setReplyingTo(null);

    const sent = await sendChatMessage(
      currentConversation.id,
      trimmedText,
      pendingAttachments,
      pendingReply ? { replyTo: pendingReply } : {}
    );
    if (sent?.id && pendingReply) {
      rememberReplyMeta(sent.id, pendingReply);
    }
    if (!sent) {
      setInputMessage((prev) => prev || trimmedText);
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
      if (replySource) setReplyingTo(replySource);
    }
  };

  const handleStartCall = (callType) => {
    if (!currentConversation) return;
    startCall({
      conversationId: currentConversation.id,
      thoughtId: currentConversation.thinkId,
      calleeId: partnerId,
      participantName: partnerName,
      participantAvatar: partnerAvatar,
      participantRole: isClientRole ? 'consultant' : 'client',
      callType,
    });
  };

  const handleStatusChange = async (newStatus) => {
    if (activeThought) {
      await updateThinkStatus(activeThought.id, newStatus);
    }
    setShowStatusMenu(false);
  };

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-white overflow-hidden">
      <ConversationList
        conversations={filteredConversations}
        activeConvId={activeConvId}
        activeUserId={activeUser?.id}
        isClientRole={isClientRole}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectConversation={(conv) => {
          setActiveConversationId(conv.id);
          if (conv.thinkId) setActiveChatThoughtId(conv.thinkId);
          setSelectedThoughtId(null);
          setMobileView('chat');
        }}
        mobileView={mobileView}
        isUserOnline={isUserOnline}
        typingByConv={typingByConv}
      />

      <div
        className={`flex-1 flex flex-col h-full bg-[#f8fafc] min-w-0 overflow-hidden relative ${
          mobileView === 'list' ? 'hidden md:flex' : 'flex'
        }`}
      >
        <ChatHeader
          partnerName={partnerName}
          partnerAvatar={partnerAvatar}
          partnerRoleLabel={partnerRoleLabel}
          activeThought={activeThought}
          currentStatus={currentStatus}
          thinkId={currentConversation.thinkId}
          showContextDrawer={showContextDrawer}
          onToggleContextDrawer={() => setShowContextDrawer((prev) => !prev)}
          onCloseContextDrawer={() => setShowContextDrawer(false)}
          showStatusMenu={showStatusMenu}
          onToggleStatusMenu={() => {
            setShowMoreMenu(false);
            setActiveMsgMenuId(null);
            setShowStatusMenu((prev) => !prev);
          }}
          showMoreMenu={showMoreMenu}
          onToggleMoreMenu={() => {
            setShowStatusMenu(false);
            setActiveMsgMenuId(null);
            setShowMoreMenu((prev) => !prev);
          }}
          onCloseMenus={() => {
            setShowMoreMenu(false);
            setShowStatusMenu(false);
          }}
          statusMenuRef={statusMenuRef}
          moreMenuRef={moreMenuRef}
          onBackToList={() => setMobileView('list')}
          onStartCall={handleStartCall}
          onStatusChange={handleStatusChange}
          canChangeStatus={activeUser?.role === 'consultant' || activeUser?.role === 'admin'}
          isPartnerOnline={isPartnerOnline}
          isPartnerTyping={isPartnerTyping}
          hasActiveCall={Boolean(activeCall)}
          showMessageSearch={showMessageSearch}
          messageSearchQuery={messageSearchQuery}
          onToggleMessageSearch={() => {
            setShowMessageSearch((prev) => {
              if (prev) setMessageSearchQuery('');
              return !prev;
            });
          }}
          onMessageSearchChange={setMessageSearchQuery}
          showStarredOnly={showStarredOnly}
          starredCount={starredCount}
          onToggleStarredOnly={() => setShowStarredOnly((prev) => !prev)}
          sharedAttachments={sharedAttachments}
          onPreviewImage={setLightboxImage}
        />

        <div className="flex-1 min-h-0 relative flex flex-col">
          <div
            ref={messagesScrollRef}
            onScroll={handleThreadScroll}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 sm:px-5 lg:px-6 py-4 sm:py-5 bg-[#f8fafc]/90 relative"
          >
            <div className="max-w-3xl sm:max-w-4xl mx-auto space-y-1">
              <div className="flex justify-center pt-0.5 pb-2">
                <div className="inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-3.5 py-1.5 sm:py-1 rounded-2xl sm:rounded-full bg-white border border-slate-200/80 shadow-2xs text-[11px] font-medium text-slate-500 max-w-full text-center">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <CheckCircle className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
                    <span>1-on-1 Consultation Connected</span>
                  </span>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <span className="text-[10px] sm:text-[11px] text-slate-500 truncate max-w-full">
                    {currentConversation.clientName} &amp; {currentConversation.consultantName}
                  </span>
                </div>
              </div>

              {visibleMessages.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-2.5 shadow-xs">
                    <MessageSquare className="w-6 h-6 text-[#020617]" />
                  </div>
                  <p className="font-bold text-slate-700 text-sm">
                    {showStarredOnly
                      ? 'No Starred Messages Yet'
                      : messageSearchQuery
                        ? 'No Matching Messages'
                        : 'Consultation Room Active'}
                  </p>
                  <p className="mt-1 text-slate-500 max-w-sm mx-auto">
                    {showStarredOnly
                      ? 'Long-press or click any message menu and choose Star to bookmark important advice here.'
                      : messageSearchQuery
                        ? `Nothing matched "${messageSearchQuery}".`
                        : `Send a message below to begin real-time consultation with ${partnerName}.`}
                  </p>
                </div>
              ) : (
                <ChatMessageList
                  messages={visibleMessages}
                  activeUser={activeUser}
                  partnerAvatar={partnerAvatar}
                  activeMsgMenuId={activeMsgMenuId}
                  copiedMsgId={copiedMsgId}
                  highlightedMsgId={highlightedMsgId}
                  stickyDatePills={true}
                  onToggleMsgMenu={setActiveMsgMenuId}
                  onReply={setReplyingTo}
                  onCopyText={handleCopyText}
                  onToggleStar={(msgId) => handleToggleStar(msgId)}
                  onForward={setForwardingMsg}
                  onInfo={setInfoMsg}
                  onReact={toggleReaction}
                  onDeleteForMe={handleDeleteForMe}
                  onDeleteMessage={handleDeleteMessage}
                  onJumpToMessage={handleJumpToMessage}
                  onPreviewImage={setLightboxImage}
                />
              )}

              {isPartnerTyping && (
                <div className="flex items-center gap-2 text-xs text-slate-500 pl-2 pt-2">
                  <span className="inline-flex gap-1 items-center bg-white border border-slate-200 px-3 py-1.5 rounded-full shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce" />
                    <span className="ml-1 font-medium text-slate-600">{partnerName} is typing...</span>
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {showScrollBottom && (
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

        <ChatComposer
          inputMessage={inputMessage}
          onInputChange={(val) => {
            setInputMessage(val);
            handleTypingChange(val);
          }}
          attachments={attachments}
          onAddAttachments={handleFileUpload}
          onRemoveAttachment={(attId) =>
            setAttachments((prev) => prev.filter((a) => a.id !== attId))
          }
          onInsertEmoji={(emoji) => setInputMessage((prev) => prev + emoji)}
          onInsertQuickPrompt={() =>
            setInputMessage(
              (prev) => (prev ? prev + ' ' : '') + 'Can we schedule a quick call to review?'
            )
          }
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          isUploadingVoice={isUploadingVoice}
          onToggleVoice={toggleRecording}
          onCancelVoice={cancelRecording}
          onSendVoice={stopAndSendRecording}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
          onSubmit={handleSend}
          partnerName={partnerName}
        />
      </div>

      <ChatModals
        forwardingMsg={forwardingMsg}
        conversations={myConversations}
        activeUser={activeUser}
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
