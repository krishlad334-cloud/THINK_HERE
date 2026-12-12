import React, { useEffect } from 'react';
import { FileText, Mic, MicOff, Paperclip, Send } from 'lucide-react';
import EmojiPickerButton from '../common/EmojiPickerButton';
import ReplyPreviewBar from '../chat/ReplyPreviewBar';

export default function ClientChatComposer({
  activeThought,
  inputVal,
  onInputChange,
  attachments,
  onRemoveAttachment,
  onFileUpload,
  isRecording,
  onToggleVoice,
  replyingTo = null,
  onCancelReply,
  onSubmit,
  textareaRef,
  fileInputRef,
}) {
  const canSend = Boolean(inputVal.trim() || attachments.length > 0);

  useEffect(() => {
    if (replyingTo && textareaRef?.current) {
      textareaRef.current.focus({ preventScroll: true });
    }
  }, [replyingTo, textareaRef]);

  return (
    <div className="relative z-10 px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-4 bg-white border-t border-slate-200/80 flex-shrink-0 w-full">
      <form onSubmit={onSubmit} className="max-w-3xl mx-auto w-full space-y-2">
        <ReplyPreviewBar replyingTo={replyingTo} onCancel={onCancelReply} />
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {attachments.map((att, idx) => (
              <span
                key={att.id || idx}
                className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium text-slate-700 max-w-full"
              >
                <FileText className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
                <span className="truncate max-w-[160px] sm:max-w-[220px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(idx)}
                  className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer flex-shrink-0"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="relative flex flex-col bg-slate-50/90 rounded-2xl border border-slate-200/90 focus-within:border-[#020617] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#020617]/10 p-2 sm:p-2.5 transition-all w-full shadow-2xs">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={onFileUpload}
          />

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputVal}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && replyingTo) {
                onCancelReply?.();
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onSubmit(e);
              }
            }}
            placeholder={
              replyingTo
                ? `Reply to ${replyingTo.senderName || 'message'}...`
                : activeThought
                  ? 'Message your assigned consultant or ask questions...'
                  : 'Share your thought, question, or business idea...'
            }
            className="w-full resize-none bg-transparent px-2 py-1 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200/60">
            <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
                title="Attach media or files"
                aria-label="Attach media or files"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleVoice}
                className={`p-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1 ${
                  isRecording
                    ? 'text-rose-600 bg-rose-50 animate-pulse'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'
                }`}
                title="Voice Input (Speech-to-Text)"
                aria-label="Voice Input"
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {isRecording && <span className="text-[11px] font-bold">Listening</span>}
              </button>

              <EmojiPickerButton
                onSelect={(emoji) => onInputChange((prev) => prev + emoji)}
                buttonTone="light"
              />
            </div>

            <div className="flex items-center gap-2.5 flex-shrink-0">
              <span className="hidden md:inline text-[11px] text-slate-400 pointer-events-none select-none">
                Enter to send
              </span>
              <button
                type="submit"
                disabled={!canSend}
                onMouseDown={(e) => e.preventDefault()}
                aria-label="Send message"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-4 py-2 sm:px-3.5 sm:py-2 rounded-xl transition-all select-none touch-manipulation flex-shrink-0 relative z-10 ${
                  canSend
                    ? 'bg-[#0891b2] hover:bg-[#0e7490] text-white shadow-md shadow-[#0891b2]/25 cursor-pointer active:scale-95'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Send className="w-4 h-4 pointer-events-none" />
                <span className="text-xs font-bold sm:hidden pointer-events-none">Send</span>
              </button>
            </div>
          </div>
        </div>

        {/* <p className="text-[10px] sm:text-[11px] text-center text-slate-400 mt-1.5 sm:mt-2 leading-snug px-1">
          OverThink guarantees meaningful human solutions within 24 hours. Keep communications inside OverThink for safety.
        </p> */}
      </form>
    </div>
  );
}
