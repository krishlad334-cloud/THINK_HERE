import React from 'react';
import AttachmentLink from '../common/AttachmentLink';
import StatusBadge from '../common/StatusBadge';

/**
 * Expandable header drawer displaying the original OverThink details and shared chat media/files.
 */
export default function ChatContextDrawer({
  activeThought,
  currentStatus,
  sharedAttachments = [],
  onClose,
  onPreviewImage,
}) {
  if (!activeThought) return null;

  return (
    <div className="bg-white border-b border-slate-200 p-4 sm:p-5 max-h-[45dvh] overflow-y-auto animate-in slide-in-from-top-2 duration-150 space-y-3 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#020617]">
              Original OverThink #{activeThought.id}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#ecfeff] text-[#020617]">
              {activeThought.category}
            </span>
            <StatusBadge
              status={currentStatus}
              variant="compact"
              pendingLabel="Pending"
              resolvedLabel="Completed"
            />
          </div>
          <h4 className="text-sm font-bold text-slate-900 mt-1 break-words">
            {activeThought.title}
          </h4>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed whitespace-pre-wrap break-words max-w-4xl">
            {activeThought.description}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-bold text-slate-400 hover:text-slate-700 p-1 cursor-pointer flex-shrink-0"
        >
          ✕ Close
        </button>
      </div>

      {activeThought.attachments?.length > 0 && (
        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-slate-500">Original Attachments:</span>
          {activeThought.attachments.map((att, i) => (
            <AttachmentLink
              key={att.id || i}
              attachment={att}
              onPreviewImage={onPreviewImage}
              className="bg-slate-50 border border-slate-200 text-slate-700 rounded-xl"
            />
          ))}
        </div>
      )}

      {sharedAttachments.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <span className="text-[11px] font-bold text-slate-500 block">
            Shared Media &amp; Files in Chat ({sharedAttachments.length})
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {sharedAttachments.map((att, i) => (
              <AttachmentLink
                key={att.id || `shared-${i}`}
                attachment={att}
                onPreviewImage={onPreviewImage}
                className="bg-slate-50 border border-slate-200 text-slate-700 rounded-xl"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
