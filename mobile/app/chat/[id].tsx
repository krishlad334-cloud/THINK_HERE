import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  FileText,
  Forward,
  Image as ImageIcon,
  Info,
  MessageSquare,
  Paperclip,
  PhoneCall,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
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
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { CHAT_STATUS_OPTIONS, QUICK_REACTIONS } from '@/constants/chat';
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
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Attachment, ChatMessage, Conversation, ReplyPreviewMeta } from '@/types';
import { formatDate, formatShortTime } from '@/utils/formatters';

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, isDark } = useTheme();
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
  const markRead = useMarkConversationReadMutation();
  const updateStatus = useUpdateThoughtStatusMutation();

  const {
    toggleStar,
    toggleReaction,
    hideMessageForMe,
    isMessageHidden,
    getMessageWithExtras,
  } = useChatExtras(user?.id);

  const conversation = useMemo(
    () =>
      conversations.find((c) => c.id === id || c.thinkId === id) || null,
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
      markRead.mutate(convId);
    }
  }, [convId, conversation, user?.id, markRead]);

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
    await sendMessage.mutateAsync({
      conversationId: targetConv.id,
      text: forwardingMsg.text,
      attachments: forwardingMsg.attachments || [],
      forwardedFrom: { id: forwardingMsg.id, senderName: forwardingMsg.senderName },
    });
    setForwardingMsg(null);
    showToast('Forwarded', 'Message forwarded successfully.', 'success');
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

      {/* Search Bar & Status Bar */}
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
        onContentSizeChange={() => {
          if (!msgSearchQuery && !showStarredOnly) {
            listRef.current?.scrollToEnd({ animated: false });
          }
        }}
        renderItem={({ item }) => {
          const isMine =
            Boolean(user?.id && item.senderId) && String(item.senderId) === String(user?.id);
          const reactionsList = item.reactions
            ? (Object.entries(item.reactions) as [string, string[]][])
            : [];

          if (item.isProblemPost) {
            return (
              <View
                style={[
                  styles.problemCard,
                  { backgroundColor: palette.card, borderColor: palette.accent },
                ]}
              >
                <Text style={{ color: palette.accent, fontSize: 10.5, fontWeight: '900' }}>
                  ORIGINAL OVERTHINK BRIEF • {item.problemCategory || 'General'}
                </Text>
                <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '800' }}>
                  {item.problemTitle || item.text}
                </Text>
                {item.problemDescription ? (
                  <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                    {item.problemDescription}
                  </Text>
                ) : null}
              </View>
            );
          }

          return (
            <Pressable
              onLongPress={() => setSelectedMsg(item)}
              style={[styles.msgRow, isMine ? styles.msgRowRight : styles.msgRowLeft]}
            >
              <View
                style={[
                  styles.bubble,
                  isMine
                    ? {
                        backgroundColor: isDark ? BRAND_COLORS.brandPrimary : '#020617',
                        borderBottomRightRadius: 4,
                      }
                    : {
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                        borderWidth: 1,
                        borderBottomLeftRadius: 4,
                      },
                ]}
              >
                {item.forwardedFrom ? (
                  <Text
                    style={{
                      fontSize: 10,
                      fontStyle: 'italic',
                      color: isMine ? '#cbd5e1' : palette.textMuted,
                      marginBottom: 3,
                    }}
                  >
                    Forwarded
                  </Text>
                ) : null}

                {item.replyTo ? (
                  <View
                    style={[
                      styles.replyQuote,
                      {
                        backgroundColor: isMine ? 'rgba(255,255,255,0.12)' : palette.surfaceSecondary,
                        borderLeftColor: palette.accent,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '800',
                        color: isMine ? BRAND_COLORS.brandSecondary : palette.accent,
                      }}
                    >
                      {item.replyTo.senderName}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        color: isMine ? '#e2e8f0' : palette.textSecondary,
                      }}
                      numberOfLines={2}
                    >
                      {item.replyTo.text || 'Attachment'}
                    </Text>
                  </View>
                ) : null}

                {item.attachments?.map((att: Attachment, idx: number) =>
                  att.type === 'image' && att.url ? (
                    <Pressable key={att.id || idx} onPress={() => setLightboxImageUrl(att.url)}>
                      <Image source={{ uri: att.url }} style={styles.msgImg} resizeMode="cover" />
                    </Pressable>
                  ) : (
                    <Pressable
                      key={att.id || idx}
                      onPress={() => att.url && Linking.openURL(att.url).catch(() => {})}
                      style={[
                        styles.msgDoc,
                        {
                          backgroundColor: isMine
                            ? 'rgba(255,255,255,0.14)'
                            : palette.surfaceSecondary,
                        },
                      ]}
                    >
                      <FileText size={14} color={isMine ? '#fff' : palette.accent} />
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: isMine ? '#fff' : palette.text,
                        }}
                        numberOfLines={1}
                      >
                        {att.name}
                      </Text>
                    </Pressable>
                  )
                )}

                {item.text ? (
                  <Text
                    style={{
                      fontSize: 14,
                      lineHeight: 20,
                      color: isMine ? '#ffffff' : palette.text,
                    }}
                  >
                    {item.text}
                  </Text>
                ) : null}

                <View style={styles.msgFooter}>
                  {item.isStarred ? <Star size={11} color="#facc15" fill="#facc15" /> : null}
                  <Text
                    style={{
                      fontSize: 10,
                      color: isMine ? 'rgba(255,255,255,0.72)' : palette.textMuted,
                    }}
                  >
                    {formatShortTime(item.createdAt)}
                  </Text>
                  {isMine ? (
                    item.isOptimistic ? (
                      <Check size={12} color="rgba(255,255,255,0.6)" />
                    ) : item.isRead ? (
                      <CheckCheck size={13} color={BRAND_COLORS.brandSecondary} />
                    ) : (
                      <CheckCheck size={13} color="rgba(255,255,255,0.7)" />
                    )
                  ) : null}
                </View>

                {reactionsList.length > 0 ? (
                  <View style={styles.reactionsRow}>
                    {reactionsList.map(([emoji, users]) => (
                      <View
                        key={emoji}
                        style={[
                          styles.reactionPill,
                          { backgroundColor: palette.surface, borderColor: palette.border },
                        ]}
                      >
                        <Text style={{ fontSize: 11 }}>
                          {emoji} {users.length > 1 ? users.length : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        }}
      />

      {/* Reply Bar */}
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

      {/* Queued Attachments */}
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

      {/* Message Long-Press Menu */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMsg(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedMsg(null)}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.emojiBar}>
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => {
                    if (selectedMsg) toggleReaction(selectedMsg.id, emoji);
                    setSelectedMsg(null);
                  }}
                  style={styles.emojiBtn}
                >
                  <Text style={{ fontSize: 22 }}>{emoji}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={() => {
                setReplyingTo(selectedMsg);
                setSelectedMsg(null);
              }}
              style={styles.sheetRow}
            >
              <Reply size={18} color={palette.text} />
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Reply</Text>
            </Pressable>

            {selectedMsg?.text ? (
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(selectedMsg.text);
                  showToast('Copied', 'Message copied to clipboard.', 'info');
                  setSelectedMsg(null);
                }}
                style={styles.sheetRow}
              >
                <Copy size={18} color={palette.text} />
                <Text style={[styles.sheetLabel, { color: palette.text }]}>Copy Text</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                if (selectedMsg) {
                  const starred = toggleStar(selectedMsg.id);
                  showToast(starred ? 'Starred' : 'Unstarred', 'Updated message bookmark.', 'info');
                }
                setSelectedMsg(null);
              }}
              style={styles.sheetRow}
            >
              <Star size={18} color="#f59e0b" />
              <Text style={[styles.sheetLabel, { color: palette.text }]}>
                {selectedMsg?.isStarred ? 'Unstar Message' : 'Star Message'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setForwardingMsg(selectedMsg);
                setSelectedMsg(null);
              }}
              style={styles.sheetRow}
            >
              <Forward size={18} color={palette.text} />
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Forward</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setInfoMsg(selectedMsg);
                setSelectedMsg(null);
              }}
              style={styles.sheetRow}
            >
              <Info size={18} color={palette.text} />
              <Text style={[styles.sheetLabel, { color: palette.text }]}>Message Info</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (selectedMsg) hideMessageForMe(selectedMsg.id);
                setSelectedMsg(null);
              }}
              style={styles.sheetRow}
            >
              <Trash2 size={18} color={palette.textMuted} />
              <Text style={[styles.sheetLabel, { color: palette.textSecondary }]}>Delete for Me</Text>
            </Pressable>

            {selectedMsg &&
            (String(selectedMsg.senderId) === String(user?.id) || role === 'admin') ? (
              <Pressable
                onPress={() => {
                  if (convId && selectedMsg) {
                    deleteMessage.mutate({ conversationId: convId, messageId: selectedMsg.id });
                  }
                  setSelectedMsg(null);
                }}
                style={styles.sheetRow}
              >
                <Trash2 size={18} color={palette.danger} />
                <Text style={[styles.sheetLabel, { color: palette.danger }]}>
                  Delete for Everyone
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Modal>

      {/* Message Info Modal */}
      <Modal
        visible={Boolean(infoMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoMsg(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Message Details</Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Sender: {infoMsg?.senderName}
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Sent: {formatDate(infoMsg?.createdAt)}
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Status: {infoMsg?.isRead ? 'Read by recipient' : 'Delivered'}
            </Text>
            <AppButton title="Close" onPress={() => setInfoMsg(null)} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>

      {/* Forward Message Modal */}
      <Modal
        visible={Boolean(forwardingMsg)}
        transparent
        animationType="slide"
        onRequestClose={() => setForwardingMsg(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Forward Message To</Text>
            <ScrollView style={{ maxHeight: 260 }}>
              {conversations
                .filter((c) => c.id !== convId)
                .map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => handleForward(c)}
                    style={styles.sheetRow}
                  >
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                      {isClientRole ? c.consultantName : c.clientName}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
            <AppButton title="Cancel" variant="outline" onPress={() => setForwardingMsg(null)} />
          </View>
        </View>
      </Modal>

      {/* Status Changer Modal (Consultants) */}
      <Modal
        visible={showStatusModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowStatusModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowStatusModal(false)}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              Update Consultation Status
            </Text>
            {CHAT_STATUS_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                onPress={() => {
                  if (activeThought) {
                    updateStatus.mutate({ thinkId: activeThought.id, status: opt.value });
                  }
                  setShowStatusModal(false);
                }}
                style={styles.sheetRow}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: opt.dotColor }} />
                <Text style={[styles.sheetLabel, { color: palette.text }]}>{opt.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Context Info Drawer Modal */}
      <Modal
        visible={showContextModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowContextModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Consultation Context</Text>
            {activeThought ? (
              <>
                <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '800' }}>
                  {activeThought.title}
                </Text>
                <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  {activeThought.description}
                </Text>
                <AppButton
                  title="Open Full Thought & Solutions"
                  size="sm"
                  onPress={() => {
                    setShowContextModal(false);
                    router.push(`/thought/${activeThought.id}`);
                  }}
                />
              </>
            ) : null}

            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '800', marginTop: 6 }}>
              SHARED FILES ({sharedAttachments.length})
            </Text>
            {sharedAttachments.map((att, idx) => (
              <Pressable
                key={att.id || idx}
                onPress={() => att.url && Linking.openURL(att.url).catch(() => {})}
                style={styles.sheetRow}
              >
                <FileText size={15} color={palette.accent} />
                <Text style={{ color: palette.text, fontSize: 12.5, flex: 1 }} numberOfLines={1}>
                  {att.name}
                </Text>
              </Pressable>
            ))}

            <AppButton title="Close" variant="outline" onPress={() => setShowContextModal(false)} />
          </View>
        </View>
      </Modal>

      {/* Image Lightbox */}
      <Modal
        visible={Boolean(lightboxImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxImageUrl(null)}
      >
        <Pressable style={styles.lightbox} onPress={() => setLightboxImageUrl(null)}>
          {lightboxImageUrl ? (
            <Image
              source={{ uri: lightboxImageUrl }}
              style={{ width: '92%', height: '75%' }}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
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
  problemCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 5,
    marginBottom: 6,
  },
  msgRow: {
    flexDirection: 'row',
    marginVertical: 2,
  },
  msgRowRight: { justifyContent: 'flex-end' },
  msgRowLeft: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 4,
  },
  replyQuote: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 3,
  },
  msgImg: {
    width: 210,
    height: 160,
    borderRadius: 12,
    marginBottom: 4,
  },
  msgDoc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  msgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  reactionPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  actionSheet: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  sheetTitle: { fontSize: 16, fontWeight: '900', marginBottom: 4 },
  emojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 10,
  },
  emojiBtn: { padding: 4 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  sheetLabel: { fontSize: 14, fontWeight: '700' },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
