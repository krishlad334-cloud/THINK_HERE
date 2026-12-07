import React from 'react';
import {
  Bookmark,
  MessageSquare,
  PhoneCall,
  Trash2,
  Video,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import UserAvatar from '../common/UserAvatar';
import VerifiedBadge from '../common/VerifiedBadge';

export default function ClientChatHeader({
  activeThought,
  hasConversation,
  hasMessages = false,
  isPartnerOnline = false,
  isPartnerTyping = false,
  hasActiveCall = false,
  onClearChat,
  onOpenChatRoom,
  onStartCall,
  onToggleSave,
}) {
  const assignedConsName = activeThought.assignedConsultantName;
  const assignedConsAvatar = activeThought.assignedConsultantAvatar;

  return (
    <div className="px-3 sm:px-6 py-2 sm:py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-white flex-shrink-0 z-10 w-full">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 min-w-0 max-w-full flex-1">
        <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
          {activeThought.isOptimistic ? 'Sending...' : `#${activeThought.id}`}
        </span>

        <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#ecfeff] text-[#020617] flex-shrink-0">
          {activeThought.category}
        </span>

        <StatusBadge
          status={activeThought.status}
          variant="card"
          pendingLabel="Pending (Available)"
        />

        {assignedConsName && (
          <span className="text-xs text-slate-600 font-semibold flex items-center gap-1.5 truncate">
            <UserAvatar
              src={assignedConsAvatar}
              name={assignedConsName}
              role="consultant"
              size="xs"
              showOnline={isPartnerOnline}
            />
            <span className="truncate flex items-center gap-1">
              <span className="hidden sm:inline text-slate-400">Consultant: </span>
              <span className="font-bold text-slate-800 truncate">{assignedConsName}</span>
              <VerifiedBadge size="xs" />
              <span className="hidden md:inline-flex items-center gap-1 ml-1 text-[10px]">
                {isPartnerTyping ? (
                  <span className="text-[#0891b2] font-semibold animate-pulse">Typing...</span>
                ) : isPartnerOnline ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                    Offline
                  </span>
                )}
              </span>
            </span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap">
        {hasConversation && (
          <button
            type="button"
            onClick={onOpenChatRoom}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
            title="Open full consultation chat room"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#020617]" />
            <span className="sm:hidden">Chat</span>
            <span className="hidden sm:inline">Open Chat Room</span>
          </button>
        )}

        {assignedConsName && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={hasActiveCall}
              onClick={() => onStartCall('audio')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-40"
              title={hasActiveCall ? 'Call already in progress' : 'Start Audio Call'}
              aria-label="Start Audio Call"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#0891b2]" />
              <span className="hidden sm:inline">Audio</span>
            </button>

            <button
              type="button"
              disabled={hasActiveCall}
              onClick={() => onStartCall('video')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-40"
              title={hasActiveCall ? 'Call already in progress' : 'Start Video Call'}
              aria-label="Start Video Call"
            >
              <Video className="w-3.5 h-3.5 text-[#0891b2]" />
              <span className="hidden sm:inline">Video</span>
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={Boolean(activeThought.isOptimistic)}
          onClick={() => {
            if (!activeThought.isOptimistic) onToggleSave();
          }}
          className={`p-2 rounded-xl border transition-colors ${
            activeThought.isOptimistic
              ? 'text-slate-300 border-slate-200 cursor-not-allowed'
              : activeThought.isSaved
                ? 'bg-amber-50 text-amber-600 border-amber-200 cursor-pointer'
                : 'text-slate-400 hover:text-slate-700 border-slate-200 cursor-pointer'
          }`}
          title={activeThought.isSaved ? 'Saved' : 'Save OverThink'}
        >
          <Bookmark className="w-3.5 h-3.5 fill-current" />
        </button>

        {hasMessages && onClearChat && (
          <button
            type="button"
            onClick={onClearChat}
            className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Clear chat messages"
            aria-label="Clear chat messages"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
