import React from 'react';
import { Reply, X } from 'lucide-react';

export default function ReplyPreviewBar({ replyingTo, onCancel }) {
  if (!replyingTo) return null;

  const snippet =
    replyingTo.text ||
    (replyingTo.attachments?.length
      ? `${replyingTo.attachments.length} attachment(s)`
      : 'Message');

  return (
    <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#ecfeff]/90 border-l-4 border-[#0891b2] border border-[#0891b2]/20 animate-in slide-in-from-bottom-1 duration-150">
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <Reply className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#0891b2] truncate">
            Replying to {replyingTo.senderName || 'Message'}
          </p>
          <p className="text-xs text-slate-600 truncate">{snippet}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/70 cursor-pointer flex-shrink-0"
        title="Cancel reply"
        aria-label="Cancel reply"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
