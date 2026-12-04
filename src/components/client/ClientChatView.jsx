import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  MessageSquare,
  Mic,
  MoreVertical,
  Paperclip,
  Send,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/useApp';
import UserAvatar from '../common/UserAvatar';
import AttachmentLink from '../common/AttachmentLink';
import EmojiPickerButton from '../common/EmojiPickerButton';
import { uploadAttachmentFiles } from '../../utils/thinkStorage';
import ClientChatHeader from './ClientChatHeader';
import ClientTopicStarters from './ClientTopicStarters';
import ClearChatModal from './ClearChatModal';
import { timeAgo } from '../../utils/formatters';

export default function ClientChatView() {
  const {
    currentUser,
    thoughts,
    thinks,
    conversations,
    messages,
    sendMessage,
    deleteMessage,
    clearChat,
    submitThink,
    activeChatThoughtId,
    setActiveChatThoughtId,
    setSelectedThoughtId,
    setActiveConversationId,
    setActiveTab,
    toggleSaveThought,
    startCall,
    showToast,
  } = useApp();

  const allThinks = thinks || thoughts || [];

  const [inputVal, setInputVal] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceTimerRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [inputVal]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
    };
  }, []);

  const activeThought = allThinks.find((t) => t.id === activeChatThoughtId) || null;
  const currentConversation = conversations.find(
    (c) => c.thinkId === activeThought?.id || c.id === activeThought?.id
  );

  const thoughtMessages = currentConversation
    ? (currentConversation.messages || []).filter((m) => !m.isProblemPost)
    : activeThought?.pendingMessages?.length
      ? activeThought.pendingMessages
      : messages.filter(
          (m) => m.thoughtId === activeThought?.id || m.conversationId === activeThought?.id
        );

  useEffect(() => {
    if (!activeMsgMenuId) return undefined;
    const handleClickOutside = () => setActiveMsgMenuId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [activeMsgMenuId]);

  const thoughtMsgCount = thoughtMessages.length;
  const activeThoughtIdKey = activeThought?.id || null;
  useEffect(() => {
    if (thoughtMsgCount >= 0 || activeThoughtIdKey) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thoughtMsgCount, activeThoughtIdKey]);

  const handleCopyText = (msgId, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msgId);
    setTimeout(() => {
      setCopiedMsgId(null);
      setActiveMsgMenuId(null);
    }, 1200);
  };

  const toggleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (isRecording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
      setIsRecording(false);
      return;
    }

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        setInputVal((prev) => (prev ? prev + ' ' : '') + text);
        setIsRecording(false);
      };
      recognition.onerror = () => setIsRecording(false);
      recognition.onend = () => setIsRecording(false);
      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
    } else {
      setIsRecording(true);
      voiceTimerRef.current = setTimeout(() => {
        setInputVal(
          (prev) => (prev ? prev + ' ' : '') + "How can I improve my product's go-to-market strategy?"
        );
        setIsRecording(false);
      }, 1600);
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const uploaded = await uploadAttachmentFiles(files);
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      showToast?.('Upload Failed', err.message || 'Could not upload file.', 'error');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if ((!inputVal.trim() && attachments.length === 0) || isSending) return;

    setIsSending(true);
    try {
      let ok = null;
      if (!activeThought) {
        ok = await submitThink({
          title: inputVal.trim(),
          description: inputVal.trim(),
          category: null,
          attachments,
        });
      } else {
        ok = await sendMessage(activeThought.id, inputVal.trim(), attachments);
      }

      if (ok) {
        setInputVal('');
        setAttachments([]);
      }
    } finally {
      setIsSending(false);
    }
  };

  const openFullChatRoom = () => {
    if (!activeThought || !currentConversation) return;
    setActiveChatThoughtId(activeThought.id);
    setSelectedThoughtId(null);
    setActiveConversationId(currentConversation.id);
    setActiveTab('messages');
  };

  const handleSelectStarter = (prompt) => {
    setInputVal(prompt);
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)')?.matches) {
      setTimeout(() => {
        textareaRef.current?.focus({ preventScroll: true });
      }, 0);
    }
  };

  const assignedConsName = activeThought?.assignedConsultantName;
  const assignedConsAvatar = activeThought?.assignedConsultantAvatar;

  return (
    <div className="flex flex-col h-full w-full bg-white flex-1 min-h-0 overflow-hidden">
      {activeThought && (
        <ClientChatHeader
          activeThought={activeThought}
          hasConversation={Boolean(currentConversation)}
          hasMessages={thoughtMessages.length > 0}
          onClearChat={() => setShowClearConfirm(true)}
          onOpenChatRoom={openFullChatRoom}
          onStartCall={(callType) =>
            startCall({
              thoughtId: activeThought.id,
              participantName: assignedConsName,
              participantAvatar: assignedConsAvatar,
              callType,
            })
          }
          onToggleSave={() => toggleSaveThought(activeThought.id)}
        />
      )}

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain w-full">
        {!activeThought ? (
          <ClientTopicStarters
            firstName={(currentUser?.name || 'there').split(' ')[0]}
            selectedPrompt={inputVal}
            onSelectPrompt={handleSelectStarter}
          />
        ) : (
          <div className="space-y-5 sm:space-y-6 max-w-3xl sm:max-w-4xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6">
            {currentConversation ? (
              <div className="bg-[#ecfeff]/90 border border-[#020617]/20 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#020617] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                    <MessageSquare className="w-5 h-5 text-[#0891b2]" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900">
                      1-on-1 Consultation Room Ready
                    </h4>
                    <p className="text-xs text-slate-600">
                      Direct messaging, file sharing &amp; live video calling with{' '}
                      {assignedConsName || 'your verified consultant'}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openFullChatRoom}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex-shrink-0"
                >
                  <span>Enter Consultation Chat</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0891b2]" />
                </button>
              </div>
            ) : (
              <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-amber-950">
                      Awaiting Verified Consultant Acceptance
                    </h4>
                    <p className="text-xs text-amber-800">
                      Your OverThink is live in the Consultant Feed. You can add extra context below while waiting—or track all thoughts in All My Thoughts.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('my_thoughts')}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 text-xs font-bold shadow-xs transition-all cursor-pointer flex-shrink-0"
                >
                  <span>View My Thoughts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex gap-3 sm:gap-4 items-start flex-row-reverse">
              <UserAvatar
                src={activeThought.clientAvatar || currentUser?.profileImage || currentUser?.avatar}
                name={activeThought.clientName || currentUser?.name}
                role="client"
                size="md"
                className="ring-2 ring-white shadow-xs flex-shrink-0"
              />
              <div className="flex flex-col items-end space-y-1 max-w-[85%] sm:max-w-[75%]">
                <div className="flex items-center justify-end gap-2 px-1">
                  <span className="text-[10px] text-slate-400">
                    {timeAgo(activeThought.createdAt)}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {activeThought.clientName || currentUser?.name}
                  </span>
                </div>
                <div className="p-3.5 sm:p-4 rounded-2xl rounded-tr-none bg-[#e8f7fb] border border-[#0891b2]/25 text-slate-900 text-xs sm:text-sm leading-relaxed shadow-xs space-y-1">
                  <h3 className="font-bold text-sm sm:text-[15px] leading-snug whitespace-pre-wrap break-words text-slate-900">
                    {activeThought.title}
                  </h3>
                  {activeThought.description &&
                    activeThought.description.trim() !== activeThought.title.trim() && (
                      <p className="text-xs sm:text-[13px] text-slate-600 whitespace-pre-wrap break-words">
                        {activeThought.description}
                      </p>
                    )}

                  {activeThought.attachments && activeThought.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 mt-1 border-t border-cyan-200/70">
                      {activeThought.attachments.map((att, i) => (
                        <AttachmentLink
                          key={att.id || i}
                          attachment={att}
                          className="bg-white/90 border border-cyan-200/70 text-slate-800"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {activeThought.solutions && activeThought.solutions.length > 0 && (
              <div className="space-y-3">
                {activeThought.solutions.map((sol, idx) => (
                  <div
                    key={sol.id || idx}
                    className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                        {sol.isAIGenerated ? 'AI Diagnostic Roadmap' : `Official Solution by ${sol.author?.name || assignedConsName || 'Consultant'}`}
                      </span>
                      <span className="text-[10px] text-emerald-700 font-semibold">
                        {timeAgo(sol.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {sol.executiveSummary || sol.message}
                    </p>
                    {sol.actionPlan && sol.actionPlan.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {sol.actionPlan.map((step, sIdx) => (
                          <li key={sIdx} className="text-xs text-slate-700 flex items-start gap-2">
                            <span className="font-bold text-emerald-700">{step.step || sIdx + 1}.</span>
                            <span>{step.title || step}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {thoughtMessages.map((msg) => {
              const isMine = msg.senderId === currentUser?.id;
              const isMenuOpen = activeMsgMenuId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 sm:gap-4 items-start group relative ${
                    isMine ? 'flex-row-reverse' : ''
                  }`}
                >
                  <UserAvatar
                    src={
                      msg.senderAvatar ||
                      (isMine
                        ? currentUser?.profileImage || currentUser?.avatar
                        : assignedConsAvatar || null)
                    }
                    name={msg.senderName}
                    role={isMine ? 'client' : 'consultant'}
                    size="sm"
                    className="ring-2 ring-slate-100 flex-shrink-0"
                  />

                  <div
                    className={`space-y-1 max-w-[78%] sm:max-w-[75%] ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 text-[10px] text-slate-400 ${
                        isMine ? 'justify-end' : ''
                      }`}
                    >
                      <span className="font-bold text-slate-700">{msg.senderName}</span>
                      <span>{timeAgo(msg.createdAt)}</span>
                      {isMine && (
                        <CheckCheck
                          className={`w-3.5 h-3.5 ${
                            msg.isRead ? 'text-[#0891b2]' : 'text-slate-400'
                          }`}
                        />
                      )}
                    </div>

                    <div className="relative group/bubble">
                      <div
                        className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                          isMine
                            ? 'bg-[#e8f7fb] border border-[#0891b2]/25 text-slate-900 rounded-tr-none shadow-xs'
                            : 'bg-white border border-slate-200/90 text-slate-900 rounded-tl-none shadow-xs'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.text}</p>

                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-2 mt-2 border-t border-cyan-200/60">
                            {msg.attachments.map((att, aIdx) => (
                              <AttachmentLink
                                key={att.id || aIdx}
                                attachment={att}
                                className={
                                  isMine
                                    ? 'bg-white/90 border border-cyan-200/70 text-slate-800'
                                    : 'bg-slate-100 border border-slate-200 text-slate-700'
                                }
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMsgMenuId(isMenuOpen ? null : msg.id);
                        }}
                        className={`absolute top-2 ${
                          isMine ? '-left-6 sm:-left-7' : '-right-6 sm:-right-7'
                        } p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer`}
                        title="Message options"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {isMenuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute z-30 mt-1.5 w-48 max-w-[80vw] bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-100 ${
                            isMine ? 'right-0' : 'left-0'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.id, msg.text)}
                            className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[#0891b2]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span>{copiedMsgId === msg.id ? 'Copied!' : 'Copy Text'}</span>
                          </button>

                          {isMine && (
                            <button
                              type="button"
                              onClick={() => {
                                deleteMessage(msg.id);
                                setActiveMsgMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <div className="px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-4 bg-white border-t border-slate-200/80 flex-shrink-0 w-full">
        <form onSubmit={handleSend} className="max-w-3xl mx-auto w-full">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {attachments.map((att, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium text-slate-700 max-w-full"
                >
                  <FileText className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
                  <span className="truncate max-w-[160px] sm:max-w-[220px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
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
              onChange={handleFileUpload}
            />

            <textarea
              ref={textareaRef}
              rows={1}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder={
                activeThought
                  ? 'Message your assigned consultant or ask questions...'
                  : 'Share your thought, question, or business idea...'
              }
              className="w-full resize-none bg-transparent px-2 py-1 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
            />

            <div className="flex items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200/60">
              <div className="flex items-center gap-0.5 sm:gap-1">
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
                  onClick={toggleVoice}
                  className={`p-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1 ${
                    isRecording
                      ? 'text-rose-600 bg-rose-50 animate-pulse'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'
                  }`}
                  title="Voice Input (Speech-to-Text)"
                  aria-label="Voice Input"
                >
                  <Mic className="w-4 h-4" />
                  {isRecording && <span className="text-[11px] font-bold">Listening</span>}
                </button>

                <EmojiPickerButton
                  onSelect={(emoji) => setInputVal((prev) => prev + emoji)}
                  buttonTone="light"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <span className="hidden md:inline text-[11px] text-slate-400">
                  Enter to send
                </span>
                <button
                  type="submit"
                  disabled={(!inputVal.trim() && attachments.length === 0) || isSending}
                  aria-label="Send message"
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-2 rounded-xl transition-all ${
                    inputVal.trim() || attachments.length > 0
                      ? 'bg-[#0891b2] hover:bg-[#0e7490] text-white shadow-md shadow-[#0891b2]/25 cursor-pointer active:scale-95'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span className="text-xs font-bold sm:hidden">Send</span>
                </button>
              </div>
            </div>
          </div>

          <p className="text-[10px] sm:text-[11px] text-center text-slate-400 mt-1.5 sm:mt-2 leading-snug px-1">
            OverThink guarantees meaningful human solutions within 24 hours. Keep communications inside OverThink for safety.
          </p>
        </form>
      </div>

      <ClearChatModal
        isOpen={showClearConfirm}
        onCancel={() => setShowClearConfirm(false)}
        onConfirm={() => {
          if (activeThought) clearChat(activeThought.id);
          setShowClearConfirm(false);
        }}
      />
    </div>
  );
}
