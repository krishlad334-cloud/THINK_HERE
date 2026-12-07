import React, { useEffect, useRef } from 'react';
import { FileText, Lock, Mic, MicOff, Paperclip, Send, Sparkles } from 'lucide-react';
import EmojiPickerButton from '../common/EmojiPickerButton';
import ReplyPreviewBar from './ReplyPreviewBar';

export default function ChatComposer({
  inputMessage,
  onInputChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  onInsertEmoji,
  onInsertQuickPrompt,
  isRecording = false,
  onToggleVoice,
  replyingTo = null,
  onCancelReply,
  onSubmit,
  partnerName,
}) {
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [inputMessage]);

  useEffect(() => {
    if (replyingTo && textareaRef.current) {
      textareaRef.current.focus({ preventScroll: true });
    }
  }, [replyingTo]);

  return (
    <div className="relative z-10 px-2.5 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-4 bg-white border-t border-slate-200/90 flex-shrink-0 shadow-xs">
      <div className="max-w-3xl sm:max-w-4xl mx-auto w-full space-y-1.5 sm:space-y-2">
        <ReplyPreviewBar replyingTo={replyingTo} onCancel={onCancelReply} />

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-slate-700 border border-slate-200"
              >
                <FileText className="w-3 h-3 text-[#0891b2] flex-shrink-0" />
                <span className="font-medium truncate max-w-[140px] sm:max-w-[200px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="text-slate-400 hover:text-rose-600 ml-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={onSubmit}
          className="bg-slate-50 border border-slate-200/90 rounded-2xl p-2 sm:p-2.5 flex flex-col focus-within:border-[#020617] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#020617]/15 transition-all shadow-xs"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={onAddAttachments}
            multiple
            className="hidden"
          />

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputMessage}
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
                ? `Reply to ${replyingTo.senderName || partnerName}...`
                : `Message ${partnerName}...`
            }
            className="w-full resize-none px-2 py-1 bg-transparent text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none font-medium leading-relaxed max-h-32 overflow-y-auto"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200/60">
            <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-slate-500 hover:text-[#020617] hover:bg-slate-200/60 rounded-xl cursor-pointer transition-colors"
                title="Attach Files or Images"
                aria-label="Attach Files"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              {onToggleVoice && (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className={`p-2 rounded-xl cursor-pointer transition-colors flex items-center gap-1 ${
                    isRecording
                      ? 'text-rose-600 bg-rose-50 animate-pulse'
                      : 'text-slate-500 hover:text-[#020617] hover:bg-slate-200/60'
                  }`}
                  title={isRecording ? 'Stop Voice Dictation' : 'Voice Input (Speech-to-Text)'}
                  aria-label="Voice Input"
                >
                  {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {isRecording && <span className="text-[11px] font-bold">Listening</span>}
                </button>
              )}

              {onInsertQuickPrompt && (
                <button
                  type="button"
                  onClick={onInsertQuickPrompt}
                  className="p-2 text-slate-500 hover:text-[#0891b2] hover:bg-slate-200/60 rounded-xl cursor-pointer transition-colors"
                  title="Insert Quick Call Prompt"
                  aria-label="Insert Quick Prompt"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              )}

              <EmojiPickerButton onSelect={onInsertEmoji} buttonTone="dark" />
            </div>

            <button
              type="submit"
              disabled={!inputMessage.trim() && attachments.length === 0}
              onMouseDown={(e) => e.preventDefault()}
              aria-label="Send message"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[44px] sm:min-h-[38px] sm:min-w-[40px] px-4 py-2 sm:px-3.5 sm:py-2 rounded-xl transition-all select-none touch-manipulation flex-shrink-0 relative z-10 ${
                inputMessage.trim() || attachments.length > 0
                  ? 'bg-[#020617] hover:bg-[#091528] text-white shadow-xs transform active:scale-95 cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4 text-[#0891b2] pointer-events-none" />
              <span className="text-xs font-bold sm:hidden pointer-events-none">Send</span>
            </button>
          </div>
        </form>

        <div className="hidden sm:flex items-center justify-between px-2 text-[10px] text-slate-400">
          <span>
            Double-tap a message to reply • Hold or right-click for reactions &amp; options
          </span>
          <span className="flex items-center gap-1">
            <Lock className="w-2.5 h-2.5 text-[#0891b2]" />
            <span>Protected by OverThink Verified Consultation</span>
          </span>
        </div>
      </div>
    </div>
  );
}
