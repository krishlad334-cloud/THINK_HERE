import React, { useMemo, useState } from 'react';
import { Check, Forward, Search, Send, X } from 'lucide-react';
import UserAvatar from '../common/UserAvatar';

export default function ForwardMessageModal({
  isOpen,
  message,
  conversations = [],
  activeUser,
  onForward,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [isSending, setIsSending] = useState(false);

  const isClient = activeUser?.role === 'client';

  const filteredConvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (conversations || []).filter((c) => {
      if (!activeUser) return false;
      if (activeUser.role !== 'admin') {
        const owns = isClient
          ? String(c.clientId) === String(activeUser.id)
          : String(c.consultantId) === String(activeUser.id);
        if (!owns) return false;
      }
      if (!q) return true;
      const partnerName = isClient ? c.consultantName : c.clientName;
      return (
        partnerName?.toLowerCase().includes(q) ||
        String(c.thinkId || '').toLowerCase().includes(q)
      );
    });
  }, [activeUser, conversations, isClient, search]);

  const handleClose = () => {
    setSelectedIds([]);
    setSearch('');
    onClose();
  };

  if (!isOpen || !message) return null;

  const toggleSelect = (convId) => {
    setSelectedIds((prev) =>
      prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId]
    );
  };

  const handleConfirm = async () => {
    if (selectedIds.length === 0 || isSending) return;
    setIsSending(true);
    try {
      await onForward(selectedIds, message);
      handleClose();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85dvh]"
      >
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#ecfeff] text-[#0891b2] flex items-center justify-center">
              <Forward className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Forward Message</h3>
              <p className="text-[11px] text-slate-500">Select one or more conversations</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            aria-label="Close forward modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100">
          <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2 line-clamp-2">
            <span className="font-bold text-slate-800 mr-1">{message.senderName}:</span>
            {message.text || (message.attachments?.length ? `${message.attachments.length} attachment(s)` : '')}
          </div>
        </div>

        <div className="p-3 border-b border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people or OverThink ID..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0891b2]/25 focus:border-[#0891b2]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredConvs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No matching conversations available.
            </div>
          ) : (
            filteredConvs.map((conv) => {
              const partnerName = isClient ? conv.consultantName : conv.clientName;
              const partnerAvatar = isClient ? conv.consultantAvatar : conv.clientAvatar;
              const isSelected = selectedIds.includes(conv.id);

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => toggleSelect(conv.id)}
                  className={`w-full p-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#ecfeff] border border-[#0891b2]/35'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar src={partnerAvatar} name={partnerName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{partnerName}</p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">#{conv.thinkId}</p>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                      isSelected
                        ? 'bg-[#0891b2] border-[#0891b2] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            {selectedIds.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || isSending}
              onClick={handleConfirm}
              className="px-4 py-2 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span>{isSending ? 'Forwarding...' : 'Forward'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
