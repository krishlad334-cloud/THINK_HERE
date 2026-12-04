import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/useApp';
import { uploadAttachmentFiles } from '../../utils/thinkStorage';
import { useConversationReadReceipt } from '../../hooks/useConversationReadReceipt';
import ClientChatHeader from './ClientChatHeader';
import ClientTopicStarters from './ClientTopicStarters';
import ClientChatThread from './ClientChatThread';
import ClientChatComposer from './ClientChatComposer';
import ClearChatModal from './ClearChatModal';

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
    markConversationRead,
    showToast,
  } = useApp();

  const allThinks = thinks || thoughts || [];

  const [inputVal, setInputVal] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState(null);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceTimerRef = useRef(null);
  const sendLockRef = useRef(false);
  const sendLockTimerRef = useRef(null);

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
      if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
    };
  }, []);

  const activeThought = allThinks.find((t) => t.id === activeChatThoughtId) || null;
  const currentConversation = activeThought?.id
    ? conversations.find((c) => c.thinkId === activeThought.id || c.id === activeThought.id) || null
    : null;

  useConversationReadReceipt({
    conversation: currentConversation,
    activeUserId: currentUser?.id,
    isViewVisible: true,
    markConversationRead,
  });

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
  const activeThoughtIdKey = activeThought?.clientKey || activeThought?.id || null;
  useEffect(() => {
    if (activeThoughtIdKey || thoughtMsgCount > 0) {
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
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.onresult = (e) => {
          const text = e.results?.[0]?.[0]?.transcript || '';
          if (text) setInputVal((prev) => (prev ? `${prev} ` : '') + text);
          setIsRecording(false);
        };
        recognition.onerror = () => setIsRecording(false);
        recognition.onend = () => setIsRecording(false);
        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
      } catch {
        setIsRecording(false);
      }
    } else {
      setIsRecording(true);
      voiceTimerRef.current = setTimeout(() => {
        setInputVal(
          (prev) => (prev ? `${prev} ` : '') + "How can I improve my product's go-to-market strategy?"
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
    const trimmedText = inputVal.trim();
    const pendingAttachments = attachments;
    if ((!trimmedText && pendingAttachments.length === 0) || sendLockRef.current) return;

    sendLockRef.current = true;
    if (sendLockTimerRef.current) clearTimeout(sendLockTimerRef.current);
    sendLockTimerRef.current = setTimeout(() => {
      sendLockRef.current = false;
    }, 120);

    setInputVal('');
    setAttachments([]);

    const ok = !activeThought
      ? await submitThink({
          title: trimmedText,
          description: trimmedText,
          category: null,
          attachments: pendingAttachments,
        })
      : await sendMessage(activeThought.id, trimmedText, pendingAttachments);

    if (!ok) {
      setInputVal((prev) => (prev ? prev : trimmedText));
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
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
          <ClientChatThread
            activeThought={activeThought}
            currentConversation={currentConversation}
            currentUser={currentUser}
            thoughtMessages={thoughtMessages}
            assignedConsName={assignedConsName}
            assignedConsAvatar={assignedConsAvatar}
            activeMsgMenuId={activeMsgMenuId}
            copiedMsgId={copiedMsgId}
            onOpenChatRoom={openFullChatRoom}
            onToggleMsgMenu={setActiveMsgMenuId}
            onCopyText={handleCopyText}
            onDeleteMessage={(msgId) => {
              deleteMessage(msgId);
              setActiveMsgMenuId(null);
            }}
            messagesEndRef={messagesEndRef}
          />
        )}
      </div>

      <ClientChatComposer
        activeThought={activeThought}
        inputVal={inputVal}
        onInputChange={setInputVal}
        attachments={attachments}
        onRemoveAttachment={(idx) =>
          setAttachments((prev) => prev.filter((_, i) => i !== idx))
        }
        onFileUpload={handleFileUpload}
        isRecording={isRecording}
        onToggleVoice={toggleVoice}
        onSubmit={handleSend}
        textareaRef={textareaRef}
        fileInputRef={fileInputRef}
      />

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
