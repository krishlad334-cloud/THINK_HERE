import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Info,
  MoreVertical,
  PhoneCall,
  Search,
  Star,
  Video,
  X,
} from 'lucide-react';
import UserAvatar from '../common/UserAvatar';
import StatusBadge from '../common/StatusBadge';
import VerifiedBadge from '../common/VerifiedBadge';
import ChatContextDrawer from './ChatContextDrawer';
import { CHAT_STATUS_OPTIONS, getChatStatusConfig } from '../../data/chatConstants';

export default function ChatHeader({
  partnerName,
  partnerAvatar,
  partnerRoleLabel,
  activeThought,
  currentStatus,
  thinkId,
  showContextDrawer,
  onToggleContextDrawer,
  onCloseContextDrawer,
  showStatusMenu,
  onToggleStatusMenu,
  showMoreMenu,
  onToggleMoreMenu,
  onCloseMenus,
  statusMenuRef,
  moreMenuRef,
  onBackToList,
  onStartCall,
  onStatusChange,
  canChangeStatus = true,
  isPartnerOnline = false,
  isPartnerTyping = false,
  hasActiveCall = false,
  showMessageSearch = false,
  messageSearchQuery = '',
  onToggleMessageSearch,
  onMessageSearchChange,
  showStarredOnly = false,
  starredCount = 0,
  onToggleStarredOnly,
  sharedAttachments = [],
  onPreviewImage,
}) {
  const [copiedThinkId, setCopiedThinkId] = useState(false);
  const copyTimerRef = useRef(null);
  const statusConfig = getChatStatusConfig(currentStatus);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showStatusMenu && !showMoreMenu) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMenus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCloseMenus, showMoreMenu, showStatusMenu]);

  const handleCopyThinkId = () => {
    navigator.clipboard?.writeText(`#${thinkId}`).catch(() => {});
    setCopiedThinkId(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedThinkId(false);
      onCloseMenus();
    }, 1200);
  };

  return (
    <>
      <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 border-b border-slate-200/90 flex items-center justify-between bg-white z-20 flex-shrink-0 shadow-2xs gap-1 sm:gap-3 h-14 sm:h-16">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBackToList}
            className="p-1.5 -ml-1 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 md:hidden cursor-pointer transition-colors flex-shrink-0"
            title="Back to conversations"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 text-slate-700" />
          </button>

          <div
            className="relative flex-shrink-0 cursor-pointer"
            onClick={onToggleContextDrawer}
          >
            <UserAvatar
              src={partnerAvatar}
              name={partnerName}
              role={partnerRoleLabel?.toLowerCase().includes('consultant') ? 'consultant' : 'client'}
              size="md"
              showOnline={isPartnerOnline}
            />
          </div>

          <div className="min-w-0 flex-1 cursor-pointer" onClick={onToggleContextDrawer}>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate leading-tight">
                {partnerName}
              </h3>
              {partnerRoleLabel?.toLowerCase().includes('consultant') && (
                <VerifiedBadge size="md" />
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
              {isPartnerTyping ? (
                <span className="text-[#0891b2] font-semibold leading-none animate-pulse">
                  Typing...
                </span>
              ) : isPartnerOnline ? (
                <>
                  <span className="relative flex h-2 w-2 flex-shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span className="text-emerald-600 font-semibold leading-none">Online</span>
                </>
              ) : (
                <>
                  <span className="inline-flex rounded-full h-2 w-2 bg-slate-300 flex-shrink-0" />
                  <span className="text-slate-400 font-medium leading-none">Offline</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 flex-shrink-0">
          {onToggleMessageSearch && (
            <button
              type="button"
              onClick={onToggleMessageSearch}
              className={`p-1.5 sm:p-2 rounded-full sm:rounded-xl transition-colors cursor-pointer ${
                showMessageSearch
                  ? 'bg-[#ecfeff] text-[#0891b2]'
                  : 'text-slate-600 hover:text-[#020617] hover:bg-slate-100'
              }`}
              title="Search messages in chat"
              aria-label="Search messages in chat"
            >
              <Search className="w-4.5 h-4.5" />
            </button>
          )}

          <button
            type="button"
            disabled={hasActiveCall}
            onClick={() => onStartCall('video')}
            className="p-1.5 sm:px-3 sm:py-2 rounded-full sm:rounded-xl text-slate-700 hover:text-[#020617] hover:bg-slate-100 active:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            title={hasActiveCall ? 'Call already in progress' : 'Start Live Video Call'}
            aria-label="Start Live Video Call"
          >
            <Video className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-slate-700 hover:text-[#020617]" />
            <span className="hidden lg:inline text-xs font-semibold text-slate-700">Video</span>
          </button>

          <button
            type="button"
            disabled={hasActiveCall}
            onClick={() => onStartCall('audio')}
            className="p-1.5 sm:px-3 sm:py-2 rounded-full sm:rounded-xl text-slate-700 hover:text-[#020617] hover:bg-slate-100 active:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            title={hasActiveCall ? 'Call already in progress' : 'Start Audio Call'}
            aria-label="Start Audio Call"
          >
            <PhoneCall className="w-4.5 h-4.5 text-slate-700 hover:text-[#020617]" />
            <span className="hidden lg:inline text-xs font-semibold text-slate-700">Audio</span>
          </button>

          <div className="relative hidden md:block" ref={statusMenuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (canChangeStatus) onToggleStatusMenu();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-xs ${
                canChangeStatus ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
              } ${statusConfig.badgeClass}`}
              title={
                canChangeStatus
                  ? 'Change Status (Pending, Accepted, In Progress, Answered, Completed, Closed)'
                  : 'Current Consultation Status'
              }
            >
              <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`} />
              <span>{statusConfig.label}</span>
              {canChangeStatus && <ChevronDown className="w-3.5 h-3.5 opacity-70" />}
            </button>

            {showStatusMenu && canChangeStatus && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 z-50 w-44 max-w-[calc(100vw-1rem)] bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  Change Status
                </div>
                {CHAT_STATUS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onStatusChange(option.value)}
                    className={`w-full px-3 py-2 text-xs font-semibold text-left flex items-center gap-2 cursor-pointer ${option.menuItemClass}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${option.dotClass}`} />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMoreMenu();
              }}
              className="p-1.5 sm:p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center"
              title="More Options"
              aria-label="More Options"
            >
              <MoreVertical className="w-5 h-5 text-slate-700" />
            </button>

            {showMoreMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 z-50 w-56 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-3.5 py-2 border-b border-slate-100">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Consultation Status
                  </span>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-600 font-medium">Current:</span>
                    <StatusBadge
                      status={currentStatus}
                      variant="compact"
                      pendingLabel="Pending"
                      resolvedLabel="Completed"
                    />
                  </div>
                  {canChangeStatus && (
                    <div className="grid grid-cols-2 gap-1 pt-1">
                      {CHAT_STATUS_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            onStatusChange(option.value);
                            onCloseMenus();
                          }}
                          className={`py-1 px-2 rounded-lg text-[11px] font-semibold text-center transition-colors ${option.pillClass}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-1.5 border-b border-slate-100 space-y-0.5">
                  {onToggleStarredOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleStarredOnly();
                        onCloseMenus();
                      }}
                      className={`w-full px-3 py-2 text-left text-xs font-semibold rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        showStarredOnly
                          ? 'bg-amber-50 text-amber-800'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                        <span>{showStarredOnly ? 'Show All Messages' : 'Starred Messages'}</span>
                      </span>
                      {starredCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {starredCount}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onToggleContextDrawer();
                      onCloseMenus();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Info className="w-4 h-4 text-[#020617]" />
                    <span>
                      {showContextDrawer ? 'Hide OverThink Details' : 'View OverThink Details'}
                    </span>
                  </button>
                </div>

                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={handleCopyThinkId}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-xl flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="truncate font-mono text-[11px]">#{thinkId}</span>
                    <span className="text-[10px] text-[#020617] font-bold flex items-center gap-1">
                      {copiedThinkId ? (
                        <Check className="w-3 h-3 text-[#0891b2]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedThinkId ? 'Copied' : 'Copy'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showMessageSearch && (
        <div className="px-3 sm:px-5 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 animate-in slide-in-from-top-1 duration-150">
          <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <input
            type="text"
            autoFocus
            value={messageSearchQuery}
            onChange={(e) => onMessageSearchChange?.(e.target.value)}
            placeholder="Search messages in this conversation..."
            className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {messageSearchQuery && (
            <button
              type="button"
              onClick={() => onMessageSearchChange?.('')}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-1.5 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMessageSearch}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
            aria-label="Close message search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showStarredOnly && (
        <div className="px-3 sm:px-5 py-1.5 bg-amber-50/90 border-b border-amber-200/80 flex items-center justify-between text-xs text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <span>Showing starred messages ({starredCount})</span>
          </span>
          <button
            type="button"
            onClick={onToggleStarredOnly}
            className="text-[11px] font-bold text-amber-800 hover:underline cursor-pointer"
          >
            Show all
          </button>
        </div>
      )}

      {showContextDrawer && (
        <ChatContextDrawer
          activeThought={activeThought}
          currentStatus={currentStatus}
          sharedAttachments={sharedAttachments}
          onClose={onCloseContextDrawer}
          onPreviewImage={onPreviewImage}
        />
      )}
    </>
  );
}
