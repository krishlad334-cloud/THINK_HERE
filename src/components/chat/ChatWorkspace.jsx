import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, CheckCircle, MessageSquare } from 'lucide-react';
import { useApp } from '../../context/useApp';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import { uploadAttachmentFiles } from '../../utils/thinkStorage';
import { useConversationReadReceipt } from '../../hooks/useConversationReadReceipt';
import { useChatTyping } from '../../hooks/useChatTyping';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { useWhatsAppChatExtras } from '../../hooks/useWhatsAppChatExtras';
import {
  getMessageDateLabel,
  getMessageDayKey,
  isMessageGroupedWithPrev,
} from '../../utils/chatFormatters';
import ConversationList from './ConversationList';
import ChatHeader from './ChatHeader';
import MessageBubble from './MessageBubble';
import ChatComposer from './ChatComposer';
import ForwardMessageModal from './ForwardMessageModal';
import MessageInfoModal from './MessageInfoModal';
import ImageLightboxModal from './ImageLightboxModal';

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

  const myConversations = conversations.filter((c) => {
    if (!activeUser) return false;
    if (activeUser.role === 'admin') return true;
    return activeUser.role === 'client'
      ? c.clientId === activeUser.id
      : c.consultantId === activeUser.id;
  });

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

  useEffect(() => {
    if (activeConvId) {
      joinConversation(activeConvId);
    }
  }, [activeConvId, joinConversation]);

  useEffect(() => {
    if (partnerId) {
      checkUserPresence(partnerId);
    }
  }, [partnerId, checkUserPresence]);

  const [inputMessage, setInputMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showContextDrawer, setShowContextDrawer] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [prevConvId, setPrevConvId] = useState(activeConvId);
  const [mobileView, setMobileView] = useState(currentConversation ? 'chat' : 'list');
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [forwardingMsg, setForwardingMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [showStarredOnly, setShowStarredOnly] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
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
  const sendLockRef = useRef(false);
  const sendLockTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);

  const { isRecording, toggleRecording } = useSpeechToText({
    onTranscript: (text) => {
      setInputMessage((prev) => {
        const next = (prev ? `${prev} ` : '') + text;
        handleTypingChange(next);
        return next;
      });
    },
    fallbackSample: 'Could we review the next action steps on a quick call?',
  });

  useEffect(() => {
    return () => {
      if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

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

  const messageCount = currentConversation?.messages?.length || 0;
  useEffect(() => {
    if (messageCount >= 0 && !showStarredOnly && !messageSearchQuery) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messageCount, showStarredOnly, messageSearchQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target)) {
        setShowStatusMenu(false);
      }
      setActiveMsgMenuId(null);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const threadMessages = (() => {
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
  })();

  const starredCount = threadMessages.filter((m) => m.isStarred).length;

  const visibleMessages = (() => {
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
  })();

  const sharedAttachments = threadMessages
    .filter((m) => !m.isProblemPost && Array.isArray(m.attachments) && m.attachments.length > 0)
    .flatMap((m) => m.attachments);

  if (myConversations.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-white p-6 sm:p-12">
        <div className="text-center max-w-md space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-[#ecfeff] text-[#020617] flex items-center justify-center mx-auto shadow-xs">
            <MessageSquare className="w-8 h-8 text-[#0891b2]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {activeUser?.role === 'consultant'
                ? 'No Active Consultations Yet'
                : 'No Consultation Conversations'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              {activeUser?.role === 'consultant'
                ? `You are signed in as ${activeUser?.name || 'Consultant'}. Head to Available OverThinks to accept client submissions and start consultation rooms.`
                : 'Submit an OverThink to start. Once a verified consultant accepts your OverThink, your private 1-on-1 consultation chat will appear here.'}
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={() =>
                setActiveTab(activeUser?.role === 'consultant' ? 'browse_thoughts' : 'chat')
              }
              className="px-5 py-2.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {activeUser?.role === 'consultant'
                ? 'Browse Available OverThinks'
                : 'Go to Client Workspace'}
            </button>
          </div>
        </div>
      </div>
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
    if (!currentConversation) return;

    sendLockRef.current = true;
    if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
    sendLockTimerRef.current = setTimeout(() => {
      sendLockRef.current = false;
    }, 120);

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
      setInputMessage((prev) => (prev ? prev : trimmedText));
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
      if (pendingReply) setReplyingTo(replyingTo);
    }
  };

  const handleCopyText = (msgId, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    setTimeout(() => {
      setCopiedMsgId(null);
      setActiveMsgMenuId(null);
    }, 1200);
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
      showToast?.('Message Unavailable', 'Original message is filtered or removed.', 'info');
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(targetMsgId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1600);
  };

  const handleThreadScroll = (e) => {
    const el = e.currentTarget;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 180);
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

        <div
          ref={messagesScrollRef}
          onScroll={handleThreadScroll}
          className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 bg-[#f8fafc]/90 relative"
        >
          <div className="max-w-3xl sm:max-w-4xl mx-auto space-y-2.5">
            <div className="flex justify-center pt-0.5 pb-1">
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
              visibleMessages.map((msg, idx) => {
                const prevMsg = idx > 0 ? visibleMessages[idx - 1] : null;
                const showDatePill =
                  !prevMsg || getMessageDayKey(prevMsg.createdAt) !== getMessageDayKey(msg.createdAt);
                const dateLabel = showDatePill ? getMessageDateLabel(msg.createdAt) : '';
                const isGrouped = !showDatePill && isMessageGroupedWithPrev(prevMsg, msg);

                return (
                  <React.Fragment key={msg.clientKey || msg.id}>
                    {showDatePill && dateLabel && (
                      <div className="flex justify-center py-2 sticky top-1 z-10 pointer-events-none">
                        <span className="px-3 py-0.5 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-2xs text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {dateLabel}
                        </span>
                      </div>
                    )}
                    <MessageBubble
                      msg={msg}
                      isMine={Boolean(
                        msg.senderId && activeUser?.id && String(msg.senderId) === String(activeUser.id)
                      )}
                      activeUser={activeUser}
                      partnerAvatar={partnerAvatar}
                      isMenuOpen={activeMsgMenuId === msg.id}
                      copiedMsgId={copiedMsgId}
                      isGroupedWithPrev={isGrouped}
                      isHighlighted={highlightedMsgId === msg.id}
                      onToggleMenu={() =>
                        setActiveMsgMenuId(activeMsgMenuId === msg.id ? null : msg.id)
                      }
                      onOpenMenu={(id) => setActiveMsgMenuId(id)}
                      onReply={(targetMsg) => setReplyingTo(targetMsg)}
                      onCopyText={handleCopyText}
                      onToggleStar={(msgId) => {
                        const starred = toggleStar(msgId);
                        showToast?.(
                          starred ? 'Message Starred' : 'Star Removed',
                          starred ? 'Saved to Starred Messages in this chat.' : 'Removed from Starred Messages.',
                          'info'
                        );
                      }}
                      onForward={(targetMsg) => setForwardingMsg(targetMsg)}
                      onInfo={(targetMsg) => setInfoMsg(targetMsg)}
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
                    />
                  </React.Fragment>
                );
              })
            )}
            {isPartnerTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-500 pl-2 pt-1">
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

          {showScrollBottom && (
            <button
              type="button"
              onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="fixed bottom-28 right-5 sm:right-8 z-20 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-lg text-slate-700 hover:text-[#0891b2] hover:border-[#0891b2] flex items-center justify-center cursor-pointer transition-all"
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
          onToggleVoice={toggleRecording}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
          onSubmit={handleSend}
          partnerName={partnerName}
        />
      </div>

      <ForwardMessageModal
        isOpen={Boolean(forwardingMsg)}
        message={forwardingMsg}
        conversations={myConversations}
        activeUser={activeUser}
        onForward={handleForwardToConversations}
        onClose={() => setForwardingMsg(null)}
      />

      <MessageInfoModal
        message={infoMsg}
        isMine={Boolean(
          infoMsg?.senderId && activeUser?.id && String(infoMsg.senderId) === String(activeUser.id)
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
