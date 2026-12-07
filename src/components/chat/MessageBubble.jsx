import React, { useCallback, useRef } from 'react';
import { Forward, MoreVertical, Reply, SmilePlus, Star } from 'lucide-react';
import MessageReadTick from './MessageReadTick';
import CallStatusPill from './CallStatusPill';
import MessageContextMenu from './MessageContextMenu';
import UserAvatar from '../common/UserAvatar';
import AttachmentLink from '../common/AttachmentLink';
import VerifiedBadge from '../common/VerifiedBadge';
import { useMessageGestures } from '../../hooks/useMessageGestures';
import { timeAgo } from '../../utils/formatters';

function isOnlyEmojis(text) {
  if (!text || typeof text !== 'string') return false;
  const clean = text.trim();
  if (!clean) return false;
  try {
    const emojiRegex = /^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\s)+$/u;
    return emojiRegex.test(clean) && Array.from(clean).length <= 4;
  } catch {
    return false;
  }
}

export default function MessageBubble({
  msg,
  isMine,
  activeUser,
  partnerAvatar,
  isMenuOpen,
  copiedMsgId,
  isGroupedWithPrev = false,
  isHighlighted = false,
  onToggleMenu,
  onOpenMenu,
  onReply,
  onCopyText,
  onToggleStar,
  onForward,
  onInfo,
  onReact,
  onDeleteForMe,
  onDeleteMessage,
  onJumpToMessage,
  onPreviewImage,
}) {
  const bubbleRef = useRef(null);
  const { swipeX, bubbleEventProps } = useMessageGestures({ msg, onOpenMenu, onReply });

  const closeMenu = useCallback(() => {
    if (onOpenMenu) {
      onOpenMenu(null);
    } else if (isMenuOpen) {
      onToggleMenu?.();
    }
  }, [isMenuOpen, onOpenMenu, onToggleMenu]);

  if (msg?.messageType === 'call') {
    return <CallStatusPill msg={msg} />;
  }

  const emojiOnly = isOnlyEmojis(msg.text);
  const avatarSrc = isMine
    ? msg.senderAvatar || activeUser?.profileImage || activeUser?.avatar
    : msg.senderAvatar || partnerAvatar;

  const reactionEntries = Object.entries(msg.reactions || {}).filter(
    ([, users]) => Array.isArray(users) && users.length > 0
  );
  const currentUserId = activeUser?.id ? String(activeUser.id) : null;

  const bubbleRingClass = isHighlighted
    ? 'ring-2 ring-[#0891b2] ring-offset-2 bg-[#cffafe]/70'
    : isMenuOpen
      ? 'ring-2 ring-[#0891b2]/45 shadow-md'
      : '';

  return (
    <div
      id={`chat-msg-${msg.id}`}
      className={`flex items-start gap-2 sm:gap-2.5 w-full group relative ${
        isMine ? 'flex-row-reverse' : ''
      } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-2.5 first:mt-0'}`}
    >
      {swipeX > 10 && (
        <div
          className="absolute left-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#ecfeff] border border-[#0891b2]/30 text-[#0891b2] flex items-center justify-center shadow-xs pointer-events-none"
          style={{ opacity: Math.min(1, swipeX / 42) }}
        >
          <Reply className="w-3.5 h-3.5" />
        </div>
      )}

      {!isGroupedWithPrev ? (
        <UserAvatar
          src={avatarSrc}
          name={msg.senderName || activeUser?.name}
          role={isMine ? activeUser?.role : msg.senderRole}
          size="sm"
          className="ring-2 ring-white shadow-xs mt-0.5 flex-shrink-0"
        />
      ) : (
        <div className="w-8 flex-shrink-0" aria-hidden="true" />
      )}

      <div
        className={`flex flex-col min-w-0 max-w-[calc(100%-2.75rem)] sm:max-w-[82%] lg:max-w-[75%] xl:max-w-[min(72%,38rem)] ${
          isMine ? 'items-end' : 'items-start'
        }`}
        style={swipeX > 0 ? { transform: `translateX(${swipeX}px)`, transition: 'none' } : undefined}
      >
        {!isGroupedWithPrev && (
          <div
            className={`flex items-center px-1 mb-1 max-w-full ${
              isMine ? 'justify-end gap-1.5' : 'gap-1.5'
            }`}
          >
            <span className="text-xs font-bold text-slate-900 truncate">{msg.senderName}</span>
            {!isMine && msg.senderRole === 'consultant' && <VerifiedBadge size="xs" />}
          </div>
        )}

        <div
          className={`flex items-center gap-1 sm:gap-1.5 max-w-full ${
            isMine ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <div
            ref={bubbleRef}
            {...bubbleEventProps}
            title="Double-tap to reply • Hold or right-click for options"
            className={`min-w-0 w-fit max-w-full rounded-2xl shadow-xs leading-relaxed select-text transition-all ${
              isMine
                ? 'rounded-tr-xs bg-[#e8f7fb] text-slate-900 border border-[#0891b2]/25 text-left'
                : 'rounded-tl-xs bg-white border border-slate-200/90 text-slate-800'
            } ${bubbleRingClass} ${
              emojiOnly && !msg.isProblemPost && !msg.replyTo
                ? 'px-3.5 py-2 text-2xl sm:text-3xl leading-tight'
                : 'px-3.5 py-2 sm:px-4 sm:py-2.5 text-[13px] sm:text-[13.5px]'
            }`}
          >
            {msg.forwardedFrom && (
              <div className="flex items-center gap-1 text-[10px] italic font-semibold text-slate-500 mb-1">
                <Forward className="w-3 h-3 text-[#0891b2] flex-shrink-0" />
                <span>Forwarded</span>
              </div>
            )}

            {msg.replyTo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (msg.replyTo?.id) onJumpToMessage?.(msg.replyTo.id);
                }}
                className={`w-full text-left mb-2 px-2.5 py-1.5 rounded-xl border-l-[3px] border-[#0891b2] transition-colors cursor-pointer block min-w-0 ${
                  isMine ? 'bg-white/75 hover:bg-white' : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <span className="block text-[10px] font-bold text-[#0891b2] truncate">
                  {msg.replyTo.senderName || 'Participant'}
                </span>
                <span className="block text-[11px] text-slate-600 line-clamp-2 break-words [overflow-wrap:anywhere]">
                  {msg.replyTo.text || (msg.replyTo.hasAttachments ? 'Attachment' : 'Message')}
                </span>
              </button>
            )}

            {msg.isProblemPost ? (
              <div className="space-y-1 min-w-0">
                <p className="font-bold text-sm sm:text-[15px] leading-snug whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-slate-900">
                  {msg.problemTitle || msg.text}
                </p>
                {msg.problemDescription &&
                  msg.problemDescription.trim() !== (msg.problemTitle || msg.text || '').trim() && (
                    <p className="text-xs sm:text-[13px] whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-slate-600">
                      {msg.problemDescription}
                    </p>
                  )}
              </div>
            ) : (
              msg.text && (
                <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{msg.text}</p>
              )
            )}

            {msg.attachments && msg.attachments.length > 0 && (
              <div
                className={`mt-2 pt-2 border-t flex flex-wrap gap-1.5 max-w-full ${
                  isMine ? 'border-cyan-200/70' : 'border-slate-100'
                }`}
              >
                {msg.attachments.map((att, idx) => (
                  <AttachmentLink
                    key={att.id || idx}
                    attachment={att}
                    showSize={!isMine}
                    onPreviewImage={onPreviewImage}
                    className={
                      isMine
                        ? 'bg-white/90 border border-cyan-200/70 text-slate-800'
                        : 'bg-slate-50 border border-slate-200 text-slate-700'
                    }
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-slate-400 select-none">
              {msg.isStarred && (
                <Star
                  className="w-2.5 h-2.5 text-amber-500 fill-amber-400 flex-shrink-0"
                  title="Starred message"
                />
              )}
              <span>{timeAgo(msg.createdAt)}</span>
              {isMine && (
                <MessageReadTick
                  isPendingAcceptance={msg.isPendingAcceptance}
                  isOptimistic={msg.isOptimistic}
                  isRead={msg.isRead}
                />
              )}
            </div>
          </div>

          <div
            className={`flex items-center gap-0.5 flex-shrink-0 transition-opacity ${
              isMenuOpen
                ? 'opacity-100'
                : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReply?.(msg);
              }}
              className="hidden sm:inline-flex p-1.5 rounded-full text-slate-400 hover:text-[#0891b2] hover:bg-slate-200/80 cursor-pointer transition-colors"
              title="Reply (Double-click)"
              aria-label="Reply to message"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMenu?.();
              }}
              className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                isMenuOpen
                  ? 'text-[#0891b2] bg-[#ecfeff]'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80'
              }`}
              title="React or more options"
              aria-label="Message options"
              aria-expanded={isMenuOpen}
            >
              <SmilePlus className="hidden sm:block w-3.5 h-3.5" />
              <MoreVertical className="sm:hidden w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {reactionEntries.length > 0 && (
          <div
            className={`flex flex-wrap gap-1 mt-1 max-w-full ${
              isMine ? 'justify-end' : 'justify-start'
            }`}
          >
            {reactionEntries.map(([emoji, users]) => {
              const iReacted = currentUserId && users.includes(currentUserId);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact?.(msg.id, emoji);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border shadow-2xs transition-all cursor-pointer ${
                    iReacted
                      ? 'bg-[#ecfeff] border-[#0891b2]/50 text-[#020617]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{emoji}</span>
                  {users.length > 1 && <span className="text-[10px]">{users.length}</span>}
                </button>
              );
            })}
          </div>
        )}

        {isMenuOpen && (
          <MessageContextMenu
            anchorRef={bubbleRef}
            msg={msg}
            isMine={isMine}
            copiedMsgId={copiedMsgId}
            onClose={closeMenu}
            onReply={onReply}
            onCopyText={onCopyText}
            onToggleStar={onToggleStar}
            onForward={onForward}
            onInfo={onInfo}
            onReact={onReact}
            onDeleteForMe={onDeleteForMe}
            onDeleteMessage={onDeleteMessage}
          />
        )}
      </div>
    </div>
  );
}
