import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Clock,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Send,
  X,
} from 'lucide-react-native';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { MAX_UPLOAD_BYTES } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import {
  useConversationsQuery,
  useSendMessageMutation,
  useSubmitThoughtMutation,
} from '@/hooks/useWorkspaceData';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Attachment, Thought } from '@/types';

interface DraftChatBubble {
  id: string;
  text: string;
  attachments: Attachment[];
  timeLabel: string;
}

export default function NewThoughtScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { showToast } = useToast();
  const {
    preferredConsultant,
    setPreferredConsultant,
    pendingDraftThought,
    setPendingDraftThought,
  } = useAuth();

  const submitThought = useSubmitThoughtMutation();
  const sendMessage = useSendMessageMutation();
  const { data: conversations = [] } = useConversationsQuery();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [inputText, setInputText] = useState(() => pendingDraftThought || '');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [submittedThought, setSubmittedThought] = useState<Thought | null>(null);
  const [sentBubbles, setSentBubbles] = useState<DraftChatBubble[]>([]);

  useEffect(() => {
    if (pendingDraftThought) {
      setPendingDraftThought('');
    }
  }, [pendingDraftThought, setPendingDraftThought]);

  const matchedConversation = useMemo(
    () =>
      submittedThought
        ? conversations.find((c) => c.thinkId === submittedThought.id) || null
        : null,
    [conversations, submittedThought]
  );

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Permission Needed', 'Please allow photo access to attach images.', 'warning');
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
        name: asset.fileName || `image_${Date.now()}.jpg`,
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
      type: ['application/pdf', 'text/plain', 'application/msword', '*/*'],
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
      showToast('Upload Failed', err?.message || 'Could not upload document.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSend = async () => {
    if (isUploading || submitThought.isPending || sendMessage.isPending) return;

    const trimmed = inputText.trim();
    const pendingAttachments = [...attachments];

    if (!trimmed && pendingAttachments.length === 0) {
      showToast('Message Required', 'Please describe your problem or attach a file.', 'warning');
      return;
    }

    if (trimmed.length > 0 && trimmed.length < 4 && pendingAttachments.length === 0) {
      showToast('More Detail Needed', 'Please enter at least 4 characters.', 'warning');
      return;
    }

    // If a specialist has already accepted this thought, continue directly in the live conversation.
    if (matchedConversation) {
      setInputText('');
      setAttachments([]);
      try {
        await sendMessage.mutateAsync({
          conversationId: matchedConversation.id,
          text: trimmed,
          attachments: pendingAttachments,
        });
        setSentBubbles((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            text: trimmed,
            attachments: pendingAttachments,
            timeLabel: 'Just now',
          },
        ]);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      } catch {
        setInputText((prev) => prev || trimmed);
        setAttachments((prev) => (prev.length ? prev : pendingAttachments));
      }
      return;
    }

    const firstLine = trimmed.split('\n')[0]?.trim() || '';
    const derivedTitle =
      firstLine.length >= 4
        ? firstLine.slice(0, 80)
        : trimmed
          ? trimmed.slice(0, 80)
          : `Attachment: ${pendingAttachments[0]?.name || 'Consultation Request'}`;

    const descriptionText =
      trimmed || 'Shared attachment(s) for specialist consultation.';

    setInputText('');
    setAttachments([]);

    const tempBubbleId = `temp-bubble-${Date.now()}`;
    setSentBubbles((prev) => [
      ...prev,
      {
        id: tempBubbleId,
        text: descriptionText,
        attachments: pendingAttachments,
        timeLabel: 'Sending...',
      },
    ]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);

    try {
      const created = await submitThought.mutateAsync({
        title: derivedTitle,
        description: descriptionText,
        category: null,
        urgency: 'Standard',
        attachments: pendingAttachments,
        tags: preferredConsultant?.name
          ? ['General Consultation', `Requested: ${preferredConsultant.name}`]
          : undefined,
      });

      if (created) {
        setSubmittedThought(created);
        setPreferredConsultant(null);
        setSentBubbles((prev) =>
          prev.map((b) =>
            b.id === tempBubbleId ? { ...b, id: created.id || b.id, timeLabel: 'Just now' } : b
          )
        );
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch {
      setSentBubbles((prev) => prev.filter((b) => b.id !== tempBubbleId));
      setInputText((prev) => prev || trimmed);
      setAttachments((prev) => (prev.length ? prev : pendingAttachments));
    }
  };

  const isSending = submitThought.isPending || sendMessage.isPending;
  const canSend =
    (Boolean(inputText.trim()) || attachments.length > 0) &&
    !isUploading &&
    !isSending &&
    (!submittedThought || Boolean(matchedConversation));

  const composerDisabled = Boolean(submittedThought && !matchedConversation);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      {/* Clean Chat Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            setPreferredConsultant(null);
            router.back();
          }}
          style={styles.backBtn}
          hitSlop={8}
        >
          <ArrowLeft size={21} color={palette.text} />
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            New Thought &amp; Chat
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
            Describe your problem &amp; details below
          </Text>
        </View>
      </View>

      {preferredConsultant ? (
        <View
          style={[
            styles.prefBanner,
            { backgroundColor: palette.accentSoft, borderBottomColor: palette.border },
          ]}
        >
          <Text style={{ flex: 1, color: palette.text, fontSize: 12, fontWeight: '600' }}>
            Preferred specialist:{' '}
            <Text style={{ fontWeight: '800' }}>{preferredConsultant.name}</Text>
          </Text>
          <Pressable onPress={() => setPreferredConsultant(null)}>
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>Clear</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Simple Chat Body */}
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.chatBody}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {sentBubbles.length === 0 ? (
          <View
            style={[
              styles.welcomeBubble,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={[styles.welcomeIcon, { backgroundColor: palette.accentSoft }]}>
              <MessageSquare size={18} color={palette.accent} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800' }}>
                Share your problem
              </Text>
              <Text style={{ color: palette.textSecondary, fontSize: 13, lineHeight: 19 }}>
                Write your question or problem details below and tap Send. You can also attach an image or file.
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {sentBubbles.map((item) => (
              <View key={item.id} style={styles.sentRow}>
                <View style={[styles.sentBubble, { backgroundColor: palette.primary }]}>
                  {item.text ? (
                    <Text style={{ color: palette.primaryText, fontSize: 14, lineHeight: 20 }}>
                      {item.text}
                    </Text>
                  ) : null}

                  {item.attachments.length > 0 ? (
                    <View style={{ gap: 6, marginTop: item.text ? 8 : 0 }}>
                      {item.attachments.map((att) => (
                        <View
                          key={att.id}
                          style={[
                            styles.sentAttChip,
                            { backgroundColor: 'rgba(255,255,255,0.12)' },
                          ]}
                        >
                          <FileText size={13} color={BRAND_COLORS.brandSecondary} />
                          <Text
                            style={{ color: palette.primaryText, fontSize: 11.5, flex: 1 }}
                            numberOfLines={1}
                          >
                            {att.name}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <Text
                    style={{
                      color: 'rgba(255,255,255,0.72)',
                      fontSize: 10.5,
                      marginTop: 6,
                      textAlign: 'right',
                    }}
                  >
                    {item.timeLabel}
                  </Text>
                </View>
              </View>
            ))}

            {submittedThought ? (
              <View
                style={[
                  styles.statusBubble,
                  {
                    backgroundColor: matchedConversation
                      ? palette.accentSoft
                      : palette.card,
                    borderColor: matchedConversation
                      ? palette.accent
                      : palette.border,
                  },
                ]}
              >
                <Clock
                  size={16}
                  color={matchedConversation ? palette.accent : palette.warning}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: '800' }}>
                    {matchedConversation
                      ? `Connected with ${matchedConversation.consultantName || 'Specialist'}`
                      : 'Sent! Awaiting consultant acceptance'}
                  </Text>
                  <Text style={{ color: palette.textSecondary, fontSize: 12, lineHeight: 17 }}>
                    {matchedConversation
                      ? 'Your 1-on-1 chat room is live. You can reply below or open the full chat room.'
                      : 'Specialists can now see your request. You can view status or start another message.'}
                  </Text>
                  <View style={styles.statusActions}>
                    {matchedConversation ? (
                      <Pressable
                        onPress={() => router.replace(`/chat/${matchedConversation.id}`)}
                        style={[styles.statusBtn, { backgroundColor: palette.primary }]}
                      >
                        <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: '700' }}>
                          Open Live Chat
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => router.replace(`/thought/${submittedThought.id}`)}
                        style={[styles.statusBtn, { backgroundColor: palette.primary }]}
                      >
                        <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: '700' }}>
                          View Status
                        </Text>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => {
                        setSubmittedThought(null);
                        setSentBubbles([]);
                        setInputText('');
                        setAttachments([]);
                      }}
                      style={[
                        styles.statusBtn,
                        {
                          backgroundColor: palette.surfaceSecondary,
                          borderColor: palette.border,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                        New Message
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Pending Attachments Strip */}
      {attachments.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[
            styles.attStrip,
            { backgroundColor: palette.surface, borderTopColor: palette.border },
          ]}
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
              <FileText size={13} color={palette.accent} />
              <Text style={{ color: palette.text, fontSize: 11.5, maxWidth: 150 }} numberOfLines={1}>
                {att.name}
              </Text>
              <Pressable
                onPress={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                hitSlop={6}
              >
                <X size={14} color={palette.danger} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {/* Simple Bottom Chat Composer */}
      <View
        style={[
          styles.composer,
          {
            paddingBottom: Math.max(12, insets.bottom),
            backgroundColor: palette.surface,
            borderTopColor: palette.border,
          },
        ]}
      >
        <Pressable
          onPress={handlePickImage}
          disabled={isUploading || isSending || composerDisabled}
          style={styles.compBtn}
          accessibilityLabel="Attach image"
        >
          <ImageIcon
            size={20}
            color={composerDisabled ? palette.textMuted : palette.accent}
          />
        </Pressable>
        <Pressable
          onPress={handlePickDocument}
          disabled={isUploading || isSending || composerDisabled}
          style={styles.compBtn}
          accessibilityLabel="Attach document"
        >
          <Paperclip
            size={20}
            color={composerDisabled ? palette.textMuted : palette.textSecondary}
          />
        </Pressable>

        <TextInput
          value={inputText}
          onChangeText={setInputText}
          editable={!composerDisabled && !isSending}
          placeholder={
            isUploading
              ? 'Uploading attachment...'
              : composerDisabled
                ? 'Sent! Tap "New Message" above to ask another...'
                : 'Describe your problem & details...'
          }
          placeholderTextColor={palette.textMuted}
          multiline
          style={[
            styles.compInput,
            {
              backgroundColor: palette.inputBg,
              borderColor: palette.border,
              color: palette.text,
            },
          ]}
        />

        <Pressable
          onPress={handleSend}
          disabled={!canSend}
          accessibilityLabel="Send message"
          style={[
            styles.sendCircle,
            {
              backgroundColor: canSend ? palette.primary : palette.surfaceSecondary,
            },
          ]}
        >
          {isSending || isUploading ? (
            <ActivityIndicator size="small" color={canSend ? palette.primaryText : palette.accent} />
          ) : (
            <Send
              size={18}
              color={canSend ? palette.primaryText : palette.textMuted}
            />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  prefBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 8,
  },
  chatBody: {
    flexGrow: 1,
    padding: 16,
    justifyContent: 'flex-end',
  },
  welcomeBubble: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  welcomeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentRow: {
    alignItems: 'flex-end',
  },
  sentBubble: {
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.lg,
    borderBottomRightRadius: 4,
  },
  sentAttChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusBubble: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  statusActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  statusBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  attStrip: {
    maxHeight: 52,
    borderTopWidth: 1,
  },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 6,
  },
  compBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
  },
  sendCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
