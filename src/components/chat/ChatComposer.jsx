import React, { useEffect, useRef } from 'react';
import { FileText, Lock, Mic, Paperclip, Send, Sparkles } from 'lucide-react';
import EmojiPickerButton from '../common/EmojiPickerButton';
import WhatsAppVoiceBar from '../common/WhatsAppVoiceBar';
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
  recordingSeconds = 0,
  isUploadingVoice = false,
  onToggleVoice,
  onCancelVoice,
  onSendVoice,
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

        <form onSubmit={onSubmit} className="flex items-end gap-2 w-full">
          {isRecording || isUploadingVoice ? (
            <div className="flex-1 bg-slate-50 border border-slate-200/90 rounded-3xl px-2 py-1.5 shadow-xs">
              <WhatsAppVoiceBar
                variant="whatsapp"
                recordingSeconds={recordingSeconds}
                isBusy={isUploadingVoice}
                onCancel={onCancelVoice}
                onConfirm={onSendVoice}
              />
            </div>
          ) : (
            <>
              <div className="flex-1 flex items-end gap-1 bg-slate-50 border border-slate-200/90 rounded-3xl px-2 py-1.5 focus-within:border-[#020617] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#020617]/15 transition-all min-w-0 shadow-xs">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={onAddAttachments}
                  multiple
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-slate-500 hover:text-[#020617] hover:bg-slate-200/60 rounded-full cursor-pointer transition-colors flex-shrink-0"
                  title="Attach Files or Images"
                  aria-label="Attach Files"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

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
                  className="flex-1 min-w-0 resize-none px-1.5 py-1.5 bg-transparent text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none font-medium leading-relaxed max-h-32 overflow-y-auto"
                />

                {onInsertQuickPrompt && (
                  <button
                    type="button"
                    onClick={onInsertQuickPrompt}
                    className="p-2 text-slate-500 hover:text-[#0891b2] hover:bg-slate-200/60 rounded-full cursor-pointer transition-colors flex-shrink-0"
                    title="Insert Quick Call Prompt"
                    aria-label="Insert Quick Prompt"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}

                <EmojiPickerButton onSelect={onInsertEmoji} buttonTone="dark" />
              </div>

              {onToggleVoice && !inputMessage.trim() && attachments.length === 0 ? (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label="Record Voice Message"
                  title="Record Voice Message"
                  className="w-11 h-11 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer flex-shrink-0"
                >
                  <Mic className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputMessage.trim() && attachments.length === 0}
                  onMouseDown={(e) => e.preventDefault()}
                  aria-label="Send message"
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all select-none touch-manipulation flex-shrink-0 ${
                    inputMessage.trim() || attachments.length > 0
                      ? 'bg-[#020617] hover:bg-[#091528] text-white shadow-md active:scale-95 cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Send className="w-4 h-4 text-[#0891b2] pointer-events-none" />
                </button>
              )}
            </>
          )}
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
