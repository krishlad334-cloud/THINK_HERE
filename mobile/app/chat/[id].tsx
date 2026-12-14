import { File } from 'expo-file-system';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Image as ImageIcon,
  Info,
  MessageSquare,
  Mic,
  Paperclip,
  PhoneCall,
  Send,
  Video,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { AttachmentPreviewStrip } from '@/components/chat/AttachmentPreviewStrip';
import { ChatMessageBubble } from '@/components/chat/ChatMessageBubble';
import { ChatRoomModals } from '@/components/chat/ChatRoomModals';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useChatExtras } from '@/hooks/useChatExtras';
import {
  useCallsQuery,
  useConversationsQuery,
  useDeleteMessageMutation,
  useMarkConversationReadMutation,
  useSendMessageMutation,
  useThoughtsQuery,
  useUpdateThoughtStatusMutation,
} from '@/hooks/useWorkspaceData';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { BRAND_COLORS } from '@/theme/tokens';
import { Attachment, CallRecord, ChatMessage, Conversation, ReplyPreviewMeta } from '@/types';
import {
  pickAndUploadDocument,
  pickAndUploadPhoto,
  promptPhotoSource,
} from '@/utils/attachmentPicker';
import { triggerLightHaptic } from '@/utils/haptics';
import {
  ensureVoiceRecordingPermission,
  formatAudioSeconds,
  isExpoAudioAvailable,
  loadExpoAudio,
  setVoiceRecordingMode,
} from '@/utils/voiceAudio';

function getDayKey(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayPill(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const {
    isUserOnline,
    checkUserPresence,
    typingByConv,
    joinConversation,
    emitTypingStart,
    emitTypingStop,
    startCall,
    activeCall,
  } = useSocket();

  const { data: conversations = [] } = useConversationsQuery();
  const { data: thoughts = [] } = useThoughtsQuery();
  const { data: callsData } = useCallsQuery();
  const sendMessage = useSendMessageMutation();
  const deleteMessage = useDeleteMessageMutation();
  const { mutate: markConversationRead } = useMarkConversationReadMutation();
  const updateStatus = useUpdateThoughtStatusMutation();

  const {
    toggleStar,
    toggleReaction,
    hideMessageForMe,
    isMessageHidden,
    getMessageWithExtras,
  } = useChatExtras(user?.id);

  const conversation = useMemo(
    () => conversations.find((c) => c.id === id || c.thinkId === id) || null,
    [conversations, id]
  );

  const activeThought = useMemo(
    () =>
      conversation?.thinkId
        ? thoughts.find((t) => t.id === conversation.thinkId) || null
        : null,
    [thoughts, conversation]
  );

  const convId = conversation?.id || null;
  const isClientRole = role === 'client';
  const partnerId = conversation
    ? isClientRole
      ? conversation.consultantId
      : conversation.clientId
    : null;
  const partnerName = conversation
    ? isClientRole
      ? conversation.consultantName
      : conversation.clientName
    : 'Consultation';
  const partnerAvatar = conversation
    ? isClientRole
      ? conversation.consultantAvatar
      : conversation.clientAvatar
    : null;
  const isPartnerOnline = isUserOnline(partnerId);
  const isPartnerTyping = Boolean(convId && typingByConv[convId]);
  const activeThoughtId = activeThought?.id;
  const roomCalls = useMemo(() => {
    const allCalls: CallRecord[] = callsData?.calls || [];
    return allCalls
      .filter((c: CallRecord) => {
        if (convId && c.conversationId && String(c.conversationId) === String(convId)) return true;
        if (activeThoughtId && c.thoughtId && String(c.thoughtId) === String(activeThoughtId)) {
          return true;
        }
        return false;
      })
      .slice(0, 5);
  }, [callsData, convId, activeThoughtId]);
  const canChangeStatus = role === 'consultant' || role === 'admin';
  const currentStatus = activeThought?.status || conversation?.status || 'accepted';

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const [infoMsg, setInfoMsg] = useState<ChatMessage | null>(null);
  const [forwardingMsg, setForwardingMsg] = useState<ChatMessage | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [showContextModal, setShowContextModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [isSendingVoice, setIsSendingVoice] = useState(false);

  const listRef = useRef<FlatList>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSendingRef = useRef(false);
  const voiceRecorderRef = useRef<any | null>(null);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceStartedAtRef = useRef(0);

  useEffect(() => {
    if (convId) joinConversation(convId);
  }, [convId, joinConversation]);

  useEffect(() => {
    if (partnerId) checkUserPresence(partnerId);
  }, [partnerId, checkUserPresence]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (voiceTimerRef.current) {
        clearInterval(voiceTimerRef.current);
      }
      if (voiceRecorderRef.current) {
        try {
          voiceRecorderRef.current.stop?.();
        } catch {
          // Ignore unmount stop error
        }
        voiceRecorderRef.current = null;
      }
      setVoiceRecordingMode(false);
    };
  }, []);

  const handleGoBack = useCallback(() => {
    if (lightboxImageUrl) {
      setLightboxImageUrl(null);
      return true;
    }
    if (selectedMsg) {
      setSelectedMsg(null);
      return true;
    }
    if (infoMsg) {
      setInfoMsg(null);
      return true;
    }
    if (forwardingMsg) {
      setForwardingMsg(null);
      return true;
    }
    if (showStatusModal) {
      setShowStatusModal(false);
      return true;
    }
    if (showContextModal) {
      setShowContextModal(false);
      return true;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/messages');
    }
    return true;
  }, [
    forwardingMsg,
    infoMsg,
    lightboxImageUrl,
    router,
    selectedMsg,
    showContextModal,
    showStatusModal,
  ]);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', handleGoBack);
    return () => sub.remove();
  }, [handleGoBack]);

  useEffect(() => {
    if (!convId || !user?.id || !conversation) return;
    const hasUnread = (conversation.messages || []).some(
      (m) =>
        m.id &&
        !String(m.id).startsWith('temp_') &&
        m.senderId &&
        String(m.senderId) !== String(user.id) &&
        !m.isRead
    );
    if (hasUnread) {
      markConversationRead(convId);
    }
  }, [convId, conversation, user?.id, markConversationRead]);

  const threadMessages = useMemo(() => {
    if (!conversation) return [];
    const base = conversation.messages || [];
    const hasProblem = base.some((m) => m.isProblemPost);
    const list: ChatMessage[] =
      activeThought && !hasProblem
        ? [
            {
              id: `msg_problem_${activeThought.id}`,
              conversationId: conversation.id,
              senderId: activeThought.clientId,
              senderName: activeThought.clientName || conversation.clientName,
              senderAvatar: activeThought.clientAvatar || conversation.clientAvatar,
              senderRole: 'client',
              messageType: 'text',
              isProblemPost: true,
              problemTitle: activeThought.title,
              problemDescription: activeThought.description || '',
              problemCategory: activeThought.category || 'General Consultation',
              text: activeThought.description
                ? `${activeThought.title}\n\n${activeThought.description}`
                : activeThought.title,
              attachments: activeThought.attachments || [],
              createdAt: activeThought.createdAt,
              isRead: true,
            },
            ...base,
          ]
        : base;

    return list
      .filter((m) => !isMessageHidden(m.id))
      .map((m) => getMessageWithExtras(m));
  }, [conversation, activeThought, isMessageHidden, getMessageWithExtras]);

  const sharedAttachments = useMemo(
    () =>
      threadMessages
        .filter((m) => !m.isProblemPost && Array.isArray(m.attachments) && m.attachments.length > 0)
        .flatMap((m) => m.attachments),
    [threadMessages]
  );

  const handleInputChange = (val: string) => {
    setInputText(val);
    if (!convId) return;
    if (val.trim()) {
      emitTypingStart(convId);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => emitTypingStop(convId), 2000);
    } else {
      emitTypingStop(convId);
    }
  };

  const handleSend = async () => {
    if (!convId || isSendingRef.current) return;
    const trimmed = inputText.trim();
    if (!trimmed && attachments.length === 0) return;

    isSendingRef.current = true;
    triggerLightHaptic();
    emitTypingStop(convId);

    const pendingReply: ReplyPreviewMeta | null = replyingTo
      ? {
          id: replyingTo.id,
          senderId: replyingTo.senderId,
          senderName: replyingTo.senderName,
          text: String(replyingTo.text || '').slice(0, 240),
          hasAttachments: Boolean(replyingTo.attachments?.length),
        }
      : null;

    const pendingAttachments = [...attachments];
    setInputText('');
    setAttachments([]);
    setReplyingTo(null);

    try {
      await sendMessage.mutateAsync({
        conversationId: convId,
        text: trimmed,
        attachments: pendingAttachments,
        replyTo: pendingReply,
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch {
      setInputText((prev) => prev || trimmed);
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
    } finally {
      isSendingRef.current = false;
    }
  };

  const handlePickImage = () => {
    promptPhotoSource(async (source) => {
      setIsUploading(true);
      try {
        const uploaded = await pickAndUploadPhoto(source, showToast);
        if (uploaded) setAttachments((prev) => [...prev, uploaded]);
      } catch (err: any) {
        showToast('Upload Failed', err?.message || 'Could not upload image.', 'error');
      } finally {
        setIsUploading(false);
      }
    });
  };

  const handlePickDocument = async () => {
    setIsUploading(true);
    try {
      const uploaded = await pickAndUploadDocument(showToast);
      if (uploaded) setAttachments((prev) => [...prev, uploaded]);
    } catch (err: any) {
      showToast('Upload Failed', err?.message || 'Could not upload file.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartVoice = async () => {
    if (isRecordingVoice || isSendingVoice || isUploading) return;
    if (!isExpoAudioAvailable()) {
      showToast(
        'Update APK Required',
        'Install the latest OverThink APK build to record voice messages.',
        'info'
      );
      return;
    }
    const audioMod = loadExpoAudio();
    if (!audioMod?.AudioModule?.AudioRecorder) {
      showToast('Voice Unavailable', 'Voice recording module is unavailable on this device.', 'error');
      return;
    }

    const granted = await ensureVoiceRecordingPermission();
    if (!granted) {
      showToast(
        'Microphone Permission Needed',
        'Please allow Microphone access in Android Settings to send voice messages.',
        'warning'
      );
      return;
    }

    try {
      triggerLightHaptic();
      await setVoiceRecordingMode(true);
      const recorder = new audioMod.AudioModule.AudioRecorder(audioMod.RecordingPresets.HIGH_QUALITY);
      await recorder.prepareToRecordAsync();
      recorder.record();
      voiceRecorderRef.current = recorder;
      voiceStartedAtRef.current = Date.now();
      setVoiceSeconds(0);
      setIsRecordingVoice(true);
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = setInterval(() => {
        setVoiceSeconds(Math.max(0, Math.floor((Date.now() - voiceStartedAtRef.current) / 1000)));
      }, 500);
    } catch (err: any) {
      await setVoiceRecordingMode(false);
      setIsRecordingVoice(false);
      showToast('Voice Error', err?.message || 'Could not start voice recording.', 'error');
    }
  };

  const handleCancelVoice = async () => {
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    const rec = voiceRecorderRef.current;
    voiceRecorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceSeconds(0);
    if (rec) {
      try {
        await rec.stop?.();
      } catch {
        // Ignore stop failure
      }
    }
    await setVoiceRecordingMode(false);
  };

  const handleSendVoice = async () => {
    const rec = voiceRecorderRef.current;
    if (!rec || !convId || isSendingVoice) return;
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    const durSec = Math.max(1, Math.round((Date.now() - voiceStartedAtRef.current) / 1000));
    voiceRecorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceSeconds(0);
    setIsSendingVoice(true);

    try {
      await rec.stop?.();
      const uri = rec.uri;
      if (!uri) {
        showToast('Voice Error', 'No audio recording was captured.', 'error');
        return;
      }
      const recordedFile = new File(uri);
      const base64 = await recordedFile.base64();
      const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
      const uploaded = await uploadBase64Attachment({
        name: `Voice-Note-${stamp}.m4a`,
        mimeType: 'audio/m4a',
        sizeBytes: recordedFile.size || undefined,
        base64,
      });
      await sendMessage.mutateAsync({
        conversationId: convId,
        text: `Voice message (${formatAudioSeconds(durSec)})`,
        attachments: [{ ...uploaded, type: 'audio' }],
      });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err: any) {
      showToast(
        'Voice Send Failed',
        err?.message || 'Could not upload voice message. Please retry.',
        'error'
      );
    } finally {
      setIsSendingVoice(false);
      await setVoiceRecordingMode(false);
    }
  };

  const handleStartCall = (callType: 'audio' | 'video') => {
    if (!conversation) return;
    if (!isPartnerOnline && partnerName) {
      showToast(
        'Recipient Appears Offline',
        `${partnerName} looks offline right now — still ringing in case they're active.`,
        'info'
      );
    }
    startCall({
      conversationId: conversation.id,
      thoughtId: conversation.thinkId,
      calleeId: partnerId,
      participantName: partnerName,
      participantAvatar: partnerAvatar,
      participantRole: isClientRole ? 'consultant' : 'client',
      callType,
    });
  };

  const handleForward = async (targetConv: Conversation) => {
    if (!forwardingMsg) return;
    try {
      await sendMessage.mutateAsync({
        conversationId: targetConv.id,
        text: forwardingMsg.text,
        attachments: forwardingMsg.attachments || [],
        forwardedFrom: { id: forwardingMsg.id, senderName: forwardingMsg.senderName },
      });
      setForwardingMsg(null);
      showToast('Forwarded', 'Message forwarded successfully.', 'success');
    } catch {
      // Error toast is handled by useSendMessageMutation
    }
  };

  if (!conversation) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <MessageSquare size={32} color={palette.textMuted} />
        <Text style={{ color: palette.text, fontWeight: '800', marginTop: 10 }}>
          Conversation not found
        </Text>
        <AppButton title="Go Back" onPress={handleGoBack} style={{ marginTop: 14 }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      {/* Chat Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <Pressable onPress={handleGoBack} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={21} color={palette.text} />
        </Pressable>

        <Pressable onPress={() => setShowContextModal(true)} style={styles.partnerInfo}>
          <UserAvatar
            src={partnerAvatar}
            name={partnerName}
            role={isClientRole ? 'consultant' : 'client'}
            size="sm"
            showOnline={isPartnerOnline}
          />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={[styles.partnerName, { color: palette.text }]} numberOfLines={1}>
                {partnerName}
              </Text>
              {isClientRole ? <VerifiedBadge size="xs" /> : null}
            </View>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '700',
                color: isPartnerTyping
                  ? palette.accent
                  : isPartnerOnline
                    ? '#10b981'
                    : palette.textMuted,
              }}
            >
              {isPartnerTyping ? 'Typing...' : isPartnerOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => handleStartCall('audio')}
            disabled={Boolean(activeCall)}
            style={styles.headerIcon}
            accessibilityLabel="Start audio call"
          >
            <PhoneCall size={18} color={palette.accent} />
          </Pressable>
          <Pressable
            onPress={() => handleStartCall('video')}
            disabled={Boolean(activeCall)}
            style={styles.headerIcon}
            accessibilityLabel="Start video call"
          >
            <Video size={18} color={palette.accent} />
          </Pressable>
          <Pressable
            onPress={() => setShowContextModal(true)}
            style={styles.headerIcon}
            accessibilityLabel="Consultation details"
          >
            <Info size={18} color={palette.textSecondary} />
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={() => (canChangeStatus ? setShowStatusModal(true) : setShowContextModal(true))}
        style={[
          styles.topicStrip,
          { backgroundColor: palette.surfaceSecondary, borderBottomColor: palette.border },
        ]}
      >
        <Text style={{ flex: 1, color: palette.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
          {activeThought?.title || '1-on-1 Consultation Room'}
        </Text>
        <StatusBadge status={currentStatus} />
      </Pressable>

      {/* Messages Thread */}
      <FlatList
        ref={listRef}
        data={threadMessages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.threadList}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => {
          listRef.current?.scrollToEnd({ animated: false });
        }}
        renderItem={({ item, index }) => {
          const isMine =
            Boolean(user?.id && item.senderId) && String(item.senderId) === String(user?.id);
          const prevItem = index > 0 ? threadMessages[index - 1] : null;
          const dayKey = getDayKey(item.createdAt);
          const showDatePill =
            !item.isProblemPost &&
            Boolean(dayKey) &&
            (prevItem?.isProblemPost || getDayKey(prevItem?.createdAt) !== dayKey);

          return (
            <>
              {showDatePill ? (
                <View style={styles.datePillWrap}>
                  <View
                    style={[
                      styles.datePill,
                      { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle },
                    ]}
                  >
                    <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '700' }}>
                      {formatDayPill(item.createdAt)}
                    </Text>
                  </View>
                </View>
              ) : null}
              <ChatMessageBubble
                item={item}
                isMine={isMine}
                onLongPress={setSelectedMsg}
                onSwipeReply={setReplyingTo}
                onPreviewImage={setLightboxImageUrl}
              />
            </>
          );
        }}
      />

      {replyingTo ? (
        <View
          style={[
            styles.replyBar,
            { backgroundColor: palette.surface, borderTopColor: palette.border },
          ]}
        >
          <View style={[styles.replyAccent, { backgroundColor: palette.accent }]} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>
              Replying to {replyingTo.senderName}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
              {replyingTo.text || 'Attachment'}
            </Text>
          </View>
          <Pressable onPress={() => setReplyingTo(null)}>
            <X size={17} color={palette.textMuted} />
          </Pressable>
        </View>
      ) : null}

      <AttachmentPreviewStrip
        attachments={attachments}
        onRemove={(attId) => setAttachments((prev) => prev.filter((a) => a.id !== attId))}
      />

      {/* Composer */}
      <View
        style={[
          styles.composer,
          {
            paddingBottom: Math.max(10, insets.bottom),
            backgroundColor: palette.surface,
            borderTopColor: palette.border,
          },
        ]}
      >
        {isRecordingVoice || isSendingVoice ? (
          <View style={styles.voiceBar}>
            <View style={styles.voiceInfo}>
              <View style={styles.voicePulseDot} />
              <Text style={{ color: palette.danger, fontSize: 13, fontWeight: '800' }} numberOfLines={1}>
                {isSendingVoice
                  ? 'Sending voice message...'
                  : `Recording Voice • ${formatAudioSeconds(voiceSeconds)}`}
              </Text>
            </View>
            <Pressable
              onPress={handleCancelVoice}
              disabled={isSendingVoice}
              style={[
                styles.voiceCancelBtn,
                { backgroundColor: palette.surfaceSecondary, opacity: isSendingVoice ? 0.5 : 1 },
              ]}
            >
              <X size={16} color={palette.textSecondary} />
              <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSendVoice}
              disabled={isSendingVoice}
              style={[
                styles.sendCircle,
                {
                  backgroundColor: palette.primary,
                  opacity: isSendingVoice ? 0.5 : 1,
                },
              ]}
            >
              <Send size={18} color={BRAND_COLORS.brandSecondary} />
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable onPress={handlePickImage} disabled={isUploading} style={styles.compBtn}>
              <ImageIcon size={20} color={palette.accent} />
            </Pressable>
            <Pressable onPress={handlePickDocument} disabled={isUploading} style={styles.compBtn}>
              <Paperclip size={20} color={palette.textSecondary} />
            </Pressable>
            <Pressable
              onPress={handleStartVoice}
              disabled={isUploading}
              style={styles.compBtn}
              accessibilityRole="button"
              accessibilityLabel="Record Voice Message"
            >
              <Mic size={20} color={palette.accent} />
            </Pressable>

            <TextInput
              value={inputText}
              onChangeText={handleInputChange}
              placeholder={isUploading ? 'Uploading attachment...' : 'Type a message...'}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[
                styles.compInput,
                { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
              ]}
            />

            <Pressable
              onPress={handleSend}
              disabled={(!inputText.trim() && attachments.length === 0) || isUploading}
              style={[
                styles.sendCircle,
                {
                  backgroundColor:
                    inputText.trim() || attachments.length > 0
                      ? palette.primary
                      : palette.surfaceSecondary,
                },
              ]}
            >
              <Send
                size={18}
                color={
                  inputText.trim() || attachments.length > 0
                    ? BRAND_COLORS.brandSecondary
                    : palette.textMuted
                }
              />
            </Pressable>
          </>
        )}
      </View>

      <ChatRoomModals
        selectedMsg={selectedMsg}
        onCloseSelected={() => setSelectedMsg(null)}
        infoMsg={infoMsg}
        onCloseInfo={() => setInfoMsg(null)}
        forwardingMsg={forwardingMsg}
        onCloseForward={() => setForwardingMsg(null)}
        showStatusModal={showStatusModal}
        onCloseStatusModal={() => setShowStatusModal(false)}
        showContextModal={showContextModal}
        onCloseContextModal={() => setShowContextModal(false)}
        lightboxImageUrl={lightboxImageUrl}
        onCloseLightbox={() => setLightboxImageUrl(null)}
        conversations={conversations}
        convId={convId}
        isClientRole={isClientRole}
        userId={user?.id}
        userRole={role}
        activeThought={activeThought}
        sharedAttachments={sharedAttachments}
        roomCalls={roomCalls}
        onReply={setReplyingTo}
        onOpenForward={setForwardingMsg}
        onOpenInfo={setInfoMsg}
        onToggleReaction={toggleReaction}
        onToggleStar={toggleStar}
        onHideForMe={hideMessageForMe}
        onDeleteForEveryone={(messageId) => {
          if (convId) deleteMessage.mutate({ conversationId: convId, messageId });
        }}
        onForwardToConv={handleForward}
        onUpdateStatus={(status) => {
          if (activeThought) {
            updateStatus.mutate({ thinkId: activeThought.id, status });
          }
        }}
        onOpenThoughtDetail={(thoughtId) => router.push(`/thought/${thoughtId}`)}
        onNotify={showToast}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  backBtn: { padding: 6 },
  partnerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
  },
  partnerName: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  threadList: {
    padding: 14,
    gap: 8,
  },
  datePillWrap: {
    alignItems: 'center',
    marginVertical: 6,
  },
  datePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  replyAccent: { width: 3, height: 32, borderRadius: 2 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  compBtn: { padding: 8, marginBottom: 2 },
  compInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
  },
  sendCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  voiceBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 42,
    paddingHorizontal: 4,
  },
  voiceInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  voicePulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
  },
  voiceCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
});
