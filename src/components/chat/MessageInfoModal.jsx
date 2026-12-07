import React from 'react';
import { CheckCheck, Clock, Info, Star, X } from 'lucide-react';
import { formatDate } from '../../utils/formatters';

export default function MessageInfoModal({ message, isMine, onClose }) {
  if (!message) return null;

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([, users]) => Array.isArray(users) && users.length > 0
  );

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#0891b2]" />
            <h3 className="text-sm font-bold text-slate-900">Message Info</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            aria-label="Close message info"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 leading-relaxed max-h-36 overflow-y-auto whitespace-pre-wrap">
            {message.text || (message.attachments?.length ? `${message.attachments.length} attachment(s)` : 'Message')}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Sender</span>
              <span className="font-bold text-slate-900">{message.senderName}</span>
            </div>

            <div className="flex items-center justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Sent</span>
              <span className="font-semibold text-slate-800">{formatDate(message.createdAt) || 'Just now'}</span>
            </div>

            {isMine && (
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Delivery &amp; Read</span>
                <span className="inline-flex items-center gap-1 font-bold">
                  {message.isPendingAcceptance ? (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-amber-600">Queued</span>
                    </>
                  ) : message.isRead ? (
                    <>
                      <CheckCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span className="text-blue-600">Seen</span>
                    </>
                  ) : (
                    <>
                      <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-600">Delivered</span>
                    </>
                  )}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Starred</span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                {message.isStarred ? (
                  <>
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                    <span>Yes</span>
                  </>
                ) : (
                  <span className="text-slate-400">No</span>
                )}
              </span>
            </div>

            {reactionEntries.length > 0 && (
              <div className="pt-1">
                <span className="text-slate-500 font-medium block mb-1.5">Reactions</span>
                <div className="flex flex-wrap gap-1.5">
                  {reactionEntries.map(([emoji, users]) => (
                    <span
                      key={emoji}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold"
                    >
                      <span>{emoji}</span>
                      <span className="text-slate-600">{users.length}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
