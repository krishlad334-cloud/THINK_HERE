import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  Forward,
  Info,
  MoreVertical,
  Reply,
  SmilePlus,
  Star,
  Trash2,
} from 'lucide-react';
import MessageReadTick from './MessageReadTick';
import CallStatusPill from './CallStatusPill';
import UserAvatar from '../common/UserAvatar';
import AttachmentLink from '../common/AttachmentLink';
import VerifiedBadge from '../common/VerifiedBadge';
import { timeAgo } from '../../utils/formatters';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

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
  const [swipeX, setSwipeX] = useState(0);
  const longPressTimerRef = useRef(null);
  const lastTapAtRef = useRef(0);
  const touchStartRef = useRef(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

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

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, moved: false };
    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      suppressNextClickRef.current = true;
      onOpenMenu?.(msg.id);
    }, 430);
  };

  const handleTouchMove = (e) => {
    const touch = e.touches?.[0];
    if (!touch || !touchStartRef.current) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      touchStartRef.current.moved = true;
      clearLongPress();
    }
    if (dx > 8 && Math.abs(dy) < 28 && !msg.isProblemPost) {
      setSwipeX(Math.min(dx, 56));
    }
  };

  const handleTouchEnd = () => {
    clearLongPress();
    if (swipeX >= 42) {
      onReply?.(msg);
      setSwipeX(0);
      touchStartRef.current = null;
      return;
    }
    setSwipeX(0);

    if (touchStartRef.current && !touchStartRef.current.moved && !suppressNextClickRef.current) {
      const now = Date.now();
      if (now - lastTapAtRef.current < 280) {
        lastTapAtRef.current = 0;
        onReply?.(msg);
      } else {
        lastTapAtRef.current = now;
      }
    }
    touchStartRef.current = null;
    setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 60);
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenMenu?.(msg.id);
  };

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    onReply?.(msg);
  };

  return (
    <div
      id={`chat-msg-${msg.id}`}
      className={`flex items-start gap-2.5 sm:gap-3 max-w-md sm:max-w-lg lg:max-w-xl group relative transition-all duration-300 ${
        isMine ? 'ml-auto flex-row-reverse' : 'mr-auto'
      } ${isHighlighted ? 'scale-[1.01]' : ''}`}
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
          className="ring-2 ring-white shadow-xs mt-0.5"
        />
      ) : (
        <div className="w-8 flex-shrink-0" aria-hidden="true" />
      )}

      <div
        className={`flex flex-col max-w-[calc(100%-2.5rem)] min-w-0 ${
          isMine ? 'items-end' : 'items-start'
        }`}
        style={
          swipeX > 0
            ? { transform: `translateX(${swipeX}px)`, transition: 'none' }
            : { transform: 'translateX(0px)', transition: 'transform 180ms ease-out' }
        }
      >
        {!isGroupedWithPrev && (
          <div
            className={`flex items-center px-1 mb-1 ${
              isMine ? 'justify-end gap-1.5' : 'gap-1.5'
            }`}
          >
            {isMine ? (
              <span className="text-xs font-bold text-slate-900">{msg.senderName}</span>
            ) : (
              <>
                <span className="text-xs font-bold text-slate-900">{msg.senderName}</span>
                {msg.senderRole === 'consultant' && <VerifiedBadge size="xs" />}
              </>
            )}
          </div>
        )}

        <div
          className={`relative group/bubble w-fit max-w-full ${
            isMine ? 'flex flex-col items-end' : ''
          }`}
        >
          <div
            onDoubleClick={handleDoubleClick}
            onContextMenu={handleContextMenu}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={clearLongPress}
            title="Double-tap to reply • Hold or right-click for options"
            className={`w-fit max-w-full rounded-2xl shadow-xs leading-relaxed select-text transition-all ${
              isMine
                ? 'rounded-tr-xs bg-[#e8f7fb] text-slate-900 border border-[#0891b2]/25 text-left'
                : 'rounded-tl-xs bg-white border border-slate-200/90 text-slate-800'
            } ${
              isHighlighted
                ? 'ring-2 ring-[#0891b2] ring-offset-2 bg-[#cffafe]/70'
                : ''
            } ${
              emojiOnly && !msg.isProblemPost && !msg.replyTo
                ? 'px-3.5 py-2 text-2xl sm:text-3xl'
                : 'px-3.5 py-2.5 sm:px-4 sm:py-2.5 text-xs sm:text-[13.5px]'
            }`}
          >
            {msg.forwardedFrom && (
              <div className="flex items-center gap-1 text-[10px] italic font-semibold text-slate-500 mb-1">
                <Forward className="w-3 h-3 text-[#0891b2]" />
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
                className={`w-full text-left mb-2 px-2.5 py-1.5 rounded-xl border-l-[3px] border-[#0891b2] transition-colors cursor-pointer block ${
                  isMine
                    ? 'bg-white/75 hover:bg-white'
                    : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <span className="block text-[10px] font-bold text-[#0891b2] truncate">
                  {msg.replyTo.senderName || 'Participant'}
                </span>
                <span className="block text-[11px] text-slate-600 line-clamp-2 break-words">
                  {msg.replyTo.text || (msg.replyTo.hasAttachments ? 'Attachment' : 'Message')}
                </span>
              </button>
            )}

            {msg.isProblemPost ? (
              <div className="space-y-1">
                <p className="font-bold text-sm sm:text-[15px] leading-snug whitespace-pre-wrap break-words text-slate-900">
                  {msg.problemTitle || msg.text}
                </p>
                {msg.problemDescription &&
                  msg.problemDescription.trim() !== (msg.problemTitle || msg.text || '').trim() && (
                    <p className="text-xs sm:text-[13px] whitespace-pre-wrap break-words text-slate-600">
                      {msg.problemDescription}
                    </p>
                  )}
              </div>
            ) : (
              msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>
            )}

            {msg.attachments && msg.attachments.length > 0 && (
              <div
                className={`mt-2 pt-2 border-t flex flex-wrap gap-1.5 ${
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

          {reactionEntries.length > 0 && (
            <div
              className={`flex flex-wrap gap-1 mt-1 ${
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

          {/* Desktop Quick Hover Actions (Reply, React, Menu) */}
          <div
            className={`absolute top-1.5 ${
              isMine ? '-left-[4.5rem]' : '-right-[4.5rem]'
            } hidden sm:flex items-center gap-0.5 opacity-0 group-hover/bubble:opacity-100 focus-within:opacity-100 transition-opacity`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReply?.(msg);
              }}
              className="p-1 rounded-full text-slate-400 hover:text-[#0891b2] hover:bg-slate-200/80 cursor-pointer"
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
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 cursor-pointer"
              title="React or more options"
              aria-label="Message options"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMenu?.();
            }}
            className={`sm:hidden absolute top-2 ${
              isMine ? '-left-6' : '-right-6'
            } p-1 rounded-full text-slate-400 hover:text-slate-700 opacity-75 cursor-pointer`}
            title="Message options"
            aria-label="Message options"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>

          {isMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute ${
                isMine ? 'right-0' : 'left-0'
              } top-full mt-1.5 z-40 w-52 bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
            >
              <div className="flex items-center justify-between px-2.5 py-2 bg-slate-50 border-b border-slate-100">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact?.(msg.id, emoji);
                      onToggleMenu?.();
                    }}
                    className="w-7 h-7 rounded-full hover:bg-white hover:scale-125 transition-transform flex items-center justify-center text-base cursor-pointer"
                    title={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    onReply?.(msg);
                    onToggleMenu?.();
                  }}
                  className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Reply className="w-3.5 h-3.5 text-[#0891b2]" />
                  <span>Reply</span>
                </button>

                {msg.text && (
                  <button
                    type="button"
                    onClick={() => onCopyText?.(msg.id, msg.text)}
                    className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    {copiedMsgId === msg.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0891b2]" />
                        <span className="text-[#0891b2] font-semibold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onToggleStar?.(msg.id);
                    onToggleMenu?.();
                  }}
                  className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      msg.isStarred ? 'text-amber-500 fill-amber-400' : 'text-slate-400'
                    }`}
                  />
                  <span>{msg.isStarred ? 'Unstar' : 'Star'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onForward?.(msg);
                    onToggleMenu?.();
                  }}
                  className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Forward className="w-3.5 h-3.5 text-slate-400" />
                  <span>Forward</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onInfo?.(msg);
                    onToggleMenu?.();
                  }}
                  className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                  <span>Info</span>
                </button>

                {!msg.isProblemPost && (
                  <div className="mt-1 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteForMe?.(msg.id);
                        onToggleMenu?.();
                      }}
                      className="w-full px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      <span>Delete for me</span>
                    </button>

                    {isMine && (
                      <button
                        type="button"
                        onClick={() => onDeleteMessage?.(msg.id)}
                        className="w-full px-3.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete for everyone</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
