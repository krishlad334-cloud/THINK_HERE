import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Image as ImageIcon,
  Info,
  MessageSquare,
  Paperclip,
  PhoneCall,
  Search,
  Send,
  Star,
  Video,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { ChatMessageBubble } from '@/components/chat/ChatMessageBubble';
import { ChatRoomModals } from '@/components/chat/ChatRoomModals';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { MAX_UPLOAD_BYTES } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useChatExtras } from '@/hooks/useChatExtras';
import {
  useConversationsQuery,
  useDeleteMessageMutation,
  useMarkConversationReadMutation,
  useSendMessageMutation,
  useThoughtsQuery,
  useUpdateThoughtStatusMutation,
} from '@/hooks/useWorkspaceData';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { BRAND_COLORS } from '@/theme/tokens';
import { Attachment, ChatMessage, Conversation, ReplyPreviewMeta } from '@/types';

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
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [showStarredOnly, setShowStarredOnly] = useState(false);

  const listRef = useRef<FlatList>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSendingRef = useRef(false);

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
    };
  }, []);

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

  const visibleMessages = useMemo(() => {
    const q = msgSearchQuery.trim().toLowerCase();
    return threadMessages.filter((m) => {
      if (showStarredOnly && !m.isStarred) return false;
      if (q) {
        return (
          String(m.text || '').toLowerCase().includes(q) ||
          String(m.senderName || '').toLowerCase().includes(q) ||
          (m.attachments || []).some((a) => String(a.name || '').toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [threadMessages, showStarredOnly, msgSearchQuery]);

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

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Permission Needed', 'Allow photo library access to send images.', 'warning');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const asset = res.assets[0];
    setIsUploading(true);
    try {
      const uploaded = await uploadBase64Attachment({
        name: asset.fileName || `chat_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        sizeBytes: asset.fileSize,
        base64: asset.base64!,
      });
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err: any) {
      showToast('Upload Failed', err?.message || 'Could not upload image.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handlePickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['*/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const doc = res.assets[0];
    if (doc.size && doc.size > MAX_UPLOAD_BYTES) {
      showToast('File Too Large', `"${doc.name}" exceeds the 5 MB limit.`, 'error');
      return;
    }
    setIsUploading(true);
    try {
      const base64 = await new File(doc.uri).base64();
      const uploaded = await uploadBase64Attachment({
        name: doc.name,
        mimeType: doc.mimeType || 'application/octet-stream',
        sizeBytes: doc.size,
        base64,
      });
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err: any) {
      showToast('Upload Failed', err?.message || 'Could not upload file.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartCall = (callType: 'audio' | 'video') => {
    if (!conversation) return;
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
        <AppButton title="Go Back" onPress={() => router.back()} style={{ marginTop: 14 }} />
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
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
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
          >
            <PhoneCall size={18} color={palette.accent} />
          </Pressable>
          <Pressable
            onPress={() => handleStartCall('video')}
            disabled={Boolean(activeCall)}
            style={styles.headerIcon}
          >
            <Video size={18} color={palette.accent} />
          </Pressable>
          <Pressable
            onPress={() => setShowSearchBar((p) => !p)}
            style={[styles.headerIcon, showSearchBar && { backgroundColor: palette.accentSoft }]}
          >
            <Search size={18} color={showSearchBar ? palette.accent : palette.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => setShowStarredOnly((p) => !p)}
            style={[styles.headerIcon, showStarredOnly && { backgroundColor: palette.warningSoft }]}
          >
            <Star
              size={18}
              color={showStarredOnly ? '#d97706' : palette.textSecondary}
              fill={showStarredOnly ? '#d97706' : 'none'}
            />
          </Pressable>
          <Pressable onPress={() => setShowContextModal(true)} style={styles.headerIcon}>
            <Info size={18} color={palette.textSecondary} />
          </Pressable>
        </View>
      </View>

      {showSearchBar ? (
        <View
          style={[
            styles.msgSearchRow,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <Search size={15} color={palette.textMuted} />
          <TextInput
            value={msgSearchQuery}
            onChangeText={setMsgSearchQuery}
            placeholder="Search messages in this chat..."
            placeholderTextColor={palette.textMuted}
            style={{ flex: 1, fontSize: 13, color: palette.text }}
          />
          <Pressable
            onPress={() => {
              setMsgSearchQuery('');
              setShowSearchBar(false);
            }}
          >
            <X size={16} color={palette.textMuted} />
          </Pressable>
        </View>
      ) : null}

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
        data={visibleMessages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.threadList}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => {
          if (!msgSearchQuery && !showStarredOnly) {
            listRef.current?.scrollToEnd({ animated: false });
          }
        }}
        renderItem={({ item }) => {
          const isMine =
            Boolean(user?.id && item.senderId) && String(item.senderId) === String(user?.id);
          return (
            <ChatMessageBubble
              item={item}
              isMine={isMine}
              onLongPress={setSelectedMsg}
              onPreviewImage={setLightboxImageUrl}
            />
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

      {attachments.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.attStrip, { backgroundColor: palette.surface, borderTopColor: palette.border }]}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}
        >
          {attachments.map((att) => (
            <View
              key={att.id}
              style={[
                styles.attChip,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 11.5, maxWidth: 130 }} numberOfLines={1}>
                {att.name}
              </Text>
              <Pressable
                onPress={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
              >
                <X size={14} color={palette.danger} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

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
        <Pressable onPress={handlePickImage} disabled={isUploading} style={styles.compBtn}>
          <ImageIcon size={20} color={palette.accent} />
        </Pressable>
        <Pressable onPress={handlePickDocument} disabled={isUploading} style={styles.compBtn}>
          <Paperclip size={20} color={palette.textSecondary} />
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
  msgSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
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
    gap: 10,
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
  attStrip: { borderTopWidth: 1, maxHeight: 54 },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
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
});
