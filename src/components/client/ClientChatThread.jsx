import React from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  MessageSquare,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import MessageReadTick from '../chat/MessageReadTick';
import CallStatusPill from '../chat/CallStatusPill';
import UserAvatar from '../common/UserAvatar';
import AttachmentLink from '../common/AttachmentLink';
import { timeAgo } from '../../utils/formatters';

export default function ClientChatThread({
  activeThought,
  currentConversation,
  currentUser,
  thoughtMessages,
  assignedConsName,
  assignedConsAvatar,
  isPartnerTyping = false,
  activeMsgMenuId,
  copiedMsgId,
  onOpenChatRoom,
  onToggleMsgMenu,
  onCopyText,
  onDeleteMessage,
  messagesEndRef,
}) {
  return (
    <div className="space-y-5 sm:space-y-6 max-w-3xl sm:max-w-4xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6">
      {currentConversation && (
        <div className="bg-[#ecfeff]/90 border border-[#020617]/20 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#020617] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <MessageSquare className="w-5 h-5 text-[#0891b2]" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-900">
                1-on-1 Consultation Room Ready
              </h4>
              <p className="text-xs text-slate-600">
                Direct messaging, file sharing &amp; live video calling with{' '}
                {assignedConsName || 'your verified consultant'}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenChatRoom}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex-shrink-0"
          >
            <span>Enter Consultation Chat</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0891b2]" />
          </button>
        </div>
      )}

      <div className="flex gap-3 sm:gap-4 items-start flex-row-reverse">
        <UserAvatar
          src={activeThought.clientAvatar || currentUser?.profileImage || currentUser?.avatar}
          name={activeThought.clientName || currentUser?.name}
          role="client"
          size="md"
          className="ring-2 ring-white shadow-xs flex-shrink-0"
        />
        <div className="flex flex-col items-end space-y-1 max-w-[85%] sm:max-w-[75%]">
          <div className="flex items-center justify-end gap-2 px-1">
            <span className="text-[10px] text-slate-400">
              {timeAgo(activeThought.createdAt)}
            </span>
            <span className="text-xs font-bold text-slate-900">
              {activeThought.clientName || currentUser?.name}
            </span>
          </div>
          <div className="p-3.5 sm:p-4 rounded-2xl rounded-tr-none bg-[#e8f7fb] border border-[#0891b2]/25 text-slate-900 text-xs sm:text-sm leading-relaxed shadow-xs space-y-1">
            <h3 className="font-bold text-sm sm:text-[15px] leading-snug whitespace-pre-wrap break-words text-slate-900">
              {activeThought.title}
            </h3>
            {activeThought.description &&
              activeThought.description.trim() !== activeThought.title.trim() && (
                <p className="text-xs sm:text-[13px] text-slate-600 whitespace-pre-wrap break-words">
                  {activeThought.description}
                </p>
              )}

            {activeThought.attachments && activeThought.attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 mt-1 border-t border-cyan-200/70">
                {activeThought.attachments.map((att, i) => (
                  <AttachmentLink
                    key={att.id || i}
                    attachment={att}
                    className="bg-white/90 border border-cyan-200/70 text-slate-800"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {activeThought.solutions && activeThought.solutions.length > 0 && (
        <div className="space-y-3">
          {activeThought.solutions.map((sol, idx) => (
            <div
              key={sol.id || idx}
              className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                  {sol.isAIGenerated
                    ? 'AI Diagnostic Roadmap'
                    : `Official Solution by ${sol.author?.name || assignedConsName || 'Consultant'}`}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  {timeAgo(sol.createdAt)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {sol.executiveSummary || sol.message}
              </p>
              {sol.actionPlan && sol.actionPlan.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {sol.actionPlan.map((step, sIdx) => (
                    <li key={sIdx} className="text-xs text-slate-700 flex items-start gap-2">
                      <span className="font-bold text-emerald-700">{step.step || sIdx + 1}.</span>
                      <span>{step.title || step}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {thoughtMessages.map((msg) => {
        if (msg?.messageType === 'call') {
          return <CallStatusPill key={msg.clientKey || msg.id} msg={msg} />;
        }

        const isMine = Boolean(
          msg.senderId && currentUser?.id && String(msg.senderId) === String(currentUser.id)
        );
        const isMenuOpen = activeMsgMenuId === msg.id;

        return (
          <div
            key={msg.clientKey || msg.id}
            className={`flex gap-3 sm:gap-4 items-start group relative ${
              isMine ? 'flex-row-reverse' : ''
            }`}
          >
            <UserAvatar
              src={
                msg.senderAvatar ||
                (isMine ? currentUser?.profileImage || currentUser?.avatar : assignedConsAvatar || null)
              }
              name={msg.senderName}
              role={isMine ? 'client' : 'consultant'}
              size="sm"
              className="ring-2 ring-slate-100 flex-shrink-0"
            />

            <div
              className={`space-y-1 max-w-[78%] sm:max-w-[75%] ${
                isMine ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`flex items-center gap-2 text-[10px] text-slate-400 ${
                  isMine ? 'justify-end' : ''
                }`}
              >
                <span className="font-bold text-slate-700">{msg.senderName}</span>
                <span>{timeAgo(msg.createdAt)}</span>
                {isMine && (
                  <MessageReadTick
                    isPendingAcceptance={msg.isPendingAcceptance}
                    isOptimistic={msg.isOptimistic}
                    isRead={msg.isRead}
                  />
                )}
              </div>

              <div className="relative group/bubble">
                <div
                  className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    isMine
                      ? 'bg-[#e8f7fb] border border-[#0891b2]/25 text-slate-900 rounded-tr-none shadow-xs'
                      : 'bg-white border border-slate-200/90 text-slate-900 rounded-tl-none shadow-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 mt-2 border-t border-cyan-200/60">
                      {msg.attachments.map((att, aIdx) => (
                        <AttachmentLink
                          key={att.id || aIdx}
                          attachment={att}
                          className={
                            isMine
                              ? 'bg-white/90 border border-cyan-200/70 text-slate-800'
                              : 'bg-slate-100 border border-slate-200 text-slate-700'
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMsgMenu(isMenuOpen ? null : msg.id);
                  }}
                  className={`absolute top-2 ${
                    isMine ? '-left-6 sm:-left-7' : '-right-6 sm:-right-7'
                  } p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer`}
                  title="Message options"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>

                {isMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute z-30 mt-1.5 w-48 max-w-[80vw] bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-100 ${
                      isMine ? 'right-0' : 'left-0'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onCopyText(msg.id, msg.text)}
                      className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      {copiedMsgId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-[#0891b2]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>{copiedMsgId === msg.id ? 'Copied!' : 'Copy Text'}</span>
                    </button>

                    {isMine && (
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.id)}
                        className="w-full px-3 py-1.5 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {isPartnerTyping && (
        <div className="flex items-center gap-2 text-xs text-slate-500 pl-2">
          <span className="inline-flex gap-1 items-center bg-white border border-slate-200 px-3 py-1.5 rounded-full shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce [animation-delay:-0.3s]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce [animation-delay:-0.15s]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#0891b2] animate-bounce" />
            <span className="ml-1 font-medium text-slate-600">
              {assignedConsName || 'Consultant'} is typing...
            </span>
          </span>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
