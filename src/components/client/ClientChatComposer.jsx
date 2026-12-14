import React, { useEffect } from 'react';
import { FileText, Mic, Paperclip, Send } from 'lucide-react';
import EmojiPickerButton from '../common/EmojiPickerButton';
import WhatsAppVoiceBar from '../common/WhatsAppVoiceBar';
import ReplyPreviewBar from '../chat/ReplyPreviewBar';

export default function ClientChatComposer({
  activeThought,
  inputVal,
  onInputChange,
  attachments,
  onRemoveAttachment,
  onFileUpload,
  voiceMode = 'dictation', // 'whatsapp' | 'dictation'
  isRecording = false,
  recordingSeconds = 0,
  isUploadingVoice = false,
  onToggleVoice,
  onCancelVoice,
  onSendVoice,
  replyingTo = null,
  onCancelReply,
  onSubmit,
  textareaRef,
  fileInputRef,
}) {
  const canSend = Boolean(inputVal.trim() || attachments.length > 0);
  const isWhatsAppChat = voiceMode === 'whatsapp';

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

        <div className="flex items-end gap-2 w-full">
          {isRecording || isUploadingVoice ? (
            <div className="flex-1 bg-slate-50/95 rounded-3xl border border-slate-200/90 px-2 py-1.5 shadow-2xs">
              <WhatsAppVoiceBar
                variant={isWhatsAppChat ? 'whatsapp' : 'dictation'}
                recordingSeconds={recordingSeconds}
                isBusy={isUploadingVoice}
                onCancel={onCancelVoice}
                onConfirm={onSendVoice}
              />
            </div>
          ) : (
            <>
              <div className="flex-1 flex items-end gap-1 bg-slate-50/95 rounded-3xl border border-slate-200/90 focus-within:border-[#020617] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#020617]/10 px-2 py-1.5 transition-all min-w-0 shadow-2xs">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={onFileUpload}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-full transition-colors cursor-pointer flex-shrink-0"
                  title="Attach media or files"
                  aria-label="Attach media or files"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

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
                        ? 'Message your assigned consultant...'
                        : 'Type or tap mic to speak your problem...'
                  }
                  className="flex-1 min-w-0 resize-none bg-transparent px-1.5 py-1.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
                />

                {!isWhatsAppChat && (
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    className="p-2 rounded-full transition-colors cursor-pointer text-slate-500 hover:text-[#0891b2] hover:bg-slate-200/60 flex-shrink-0"
                    title="Dictate your problem with voice (ChatGPT style)"
                    aria-label="Dictate with voice"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}

                <EmojiPickerButton
                  onSelect={(emoji) => onInputChange((prev) => prev + emoji)}
                  buttonTone="light"
                />
              </div>

              {isWhatsAppChat && !canSend ? (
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
                  disabled={!canSend}
                  onMouseDown={(e) => e.preventDefault()}
                  aria-label="Send message"
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all select-none touch-manipulation flex-shrink-0 ${
                    canSend
                      ? 'bg-[#0891b2] hover:bg-[#0e7490] text-white shadow-md shadow-[#0891b2]/25 cursor-pointer active:scale-95'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Send className="w-4 h-4 pointer-events-none" />
                </button>
              )}
            </>
          )}
        </div>

        {/* <p className="text-[10px] sm:text-[11px] text-center text-slate-400 mt-1.5 sm:mt-2 leading-snug px-1">
          OverThink guarantees meaningful human solutions within 24 hours. Keep communications inside OverThink for safety.
        </p> */}
      </form>
    </div>
  );
}
