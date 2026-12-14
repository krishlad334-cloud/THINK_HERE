import React from 'react';
import { Check, Loader2, Mic, Send, Trash2, X } from 'lucide-react';

function formatTimer(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const WAVE_BAR_HEIGHTS = [8, 16, 12, 22, 14, 24, 10, 18, 22, 12, 16, 9];

/**
 * Shared recording/dictation bar matching WhatsApp voice notes in chat
 * and ChatGPT-style live dictation in thought submission forms.
 */
export default function WhatsAppVoiceBar({
  variant = 'whatsapp', // 'whatsapp' | 'dictation'
  recordingSeconds = 0,
  isBusy = false,
  onCancel,
  onConfirm,
}) {
  const isDictation = variant === 'dictation';

  return (
    <div className="flex items-center justify-between gap-2.5 w-full px-1.5 py-1">
      <button
        type="button"
        onClick={onCancel}
        disabled={isBusy}
        className="w-9 h-9 rounded-full bg-slate-200/80 hover:bg-rose-100 text-slate-600 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 flex-shrink-0"
        title={isDictation ? 'Cancel dictation' : 'Discard voice message'}
        aria-label={isDictation ? 'Cancel dictation' : 'Discard voice message'}
      >
        {isDictation ? <X className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
      </button>

      <div className="flex-1 flex items-center gap-2.5 min-w-0 bg-slate-100/90 rounded-full px-3.5 py-1.5 border border-slate-200/80">
        <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
        </span>

        <span className="text-xs font-bold tabular-nums text-slate-800 flex-shrink-0">
          {formatTimer(recordingSeconds)}
        </span>

        <div className="flex items-center gap-[3px] flex-1 overflow-hidden h-6 justify-center">
          {WAVE_BAR_HEIGHTS.map((h, idx) => (
            <span
              key={idx}
              style={{ height: `${h}px` }}
              className={`w-[3px] rounded-full transition-all ${
                isBusy
                  ? 'bg-slate-400'
                  : isDictation
                    ? 'bg-[#0891b2] animate-pulse'
                    : 'bg-[#00a884] animate-pulse'
              }`}
            />
          ))}
        </div>

        <span className="hidden sm:inline text-[11px] font-medium text-slate-500 flex-shrink-0">
          {isBusy
            ? isDictation
              ? 'Transcribing...'
              : 'Sending...'
            : isDictation
              ? 'Speak your problem'
              : 'Recording'}
        </span>
      </div>

      <button
        type="button"
        onClick={onConfirm}
        disabled={isBusy}
        className={`w-10 h-10 rounded-full text-white flex items-center justify-center shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50 flex-shrink-0 ${
          isDictation
            ? 'bg-[#020617] hover:bg-[#091528]'
            : 'bg-[#00a884] hover:bg-[#008f6f]'
        }`}
        title={isDictation ? 'Finish dictation' : 'Send voice message'}
        aria-label={isDictation ? 'Finish dictation' : 'Send voice message'}
      >
        {isBusy ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isDictation ? (
          <Check className="w-4 h-4 text-[#5eead4]" />
        ) : (
          <Send className="w-4 h-4" />
        )}
      </button>
    </div>
  );
}

export { Mic };
