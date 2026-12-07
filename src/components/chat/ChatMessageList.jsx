import React from 'react';
import MessageBubble from './MessageBubble';
import {
  getMessageDateLabel,
  getMessageDayKey,
  isMessageGroupedWithPrev,
} from '../../utils/chatFormatters';

/**
 * Renders a chronological list of messages with day separator pills and grouped bubble headers.
 */
export default function ChatMessageList({
  messages = [],
  activeUser,
  partnerAvatar,
  activeMsgMenuId,
  copiedMsgId,
  highlightedMsgId = null,
  stickyDatePills = false,
  onToggleMsgMenu,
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
  return messages.map((msg, idx) => {
    const prevMsg = idx > 0 ? messages[idx - 1] : null;
    const showDatePill =
      !prevMsg || getMessageDayKey(prevMsg.createdAt) !== getMessageDayKey(msg.createdAt);
    const dateLabel = showDatePill ? getMessageDateLabel(msg.createdAt) : '';
    const isGrouped = !showDatePill && isMessageGroupedWithPrev(prevMsg, msg);

    return (
      <React.Fragment key={msg.clientKey || msg.id}>
        {showDatePill && dateLabel && (
          <div
            className={
              stickyDatePills
                ? 'flex justify-center py-2 sticky top-1 z-10 pointer-events-none'
                : 'flex justify-center py-1.5'
            }
          >
            <span
              className={
                stickyDatePills
                  ? 'px-3 py-0.5 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-2xs text-[10px] font-bold uppercase tracking-wider text-slate-500'
                  : 'px-3 py-0.5 rounded-full bg-slate-100 border border-slate-200/90 text-[10px] font-bold uppercase tracking-wider text-slate-500'
              }
            >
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
            onToggleMsgMenu(activeMsgMenuId === msg.id ? null : msg.id)
          }
          onOpenMenu={(id) => onToggleMsgMenu(id)}
          onReply={onReply}
          onCopyText={onCopyText}
          onToggleStar={onToggleStar}
          onForward={onForward}
          onInfo={onInfo}
          onReact={onReact}
          onDeleteForMe={onDeleteForMe}
          onDeleteMessage={onDeleteMessage}
          onJumpToMessage={onJumpToMessage}
          onPreviewImage={onPreviewImage}
        />
      </React.Fragment>
    );
  });
}
