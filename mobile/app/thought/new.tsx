import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  Clock,
  FileText,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Send,
  X,
} from 'lucide-react-native';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { AttachmentPreviewStrip } from '@/components/chat/AttachmentPreviewStrip';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useChatGptDictation } from '@/hooks/useChatGptDictation';
import {
  useConversationsQuery,
  useSendMessageMutation,
  useSubmitThoughtMutation,
} from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Attachment, Thought } from '@/types';
import {
  pickAndUploadDocument,
  pickAndUploadPhoto,
  promptPhotoSource,
} from '@/utils/attachmentPicker';
import { triggerLightHaptic } from '@/utils/haptics';
import { formatAudioSeconds } from '@/utils/voiceAudio';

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
  const { t } = useLanguage();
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
      triggerLightHaptic();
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
    triggerLightHaptic();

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
  const composerDisabled = Boolean(submittedThought && !matchedConversation);

  const {
    isListening,
    isTranscribing,
    seconds: dictationSeconds,
    startDictation,
    cancelDictation,
    finishDictation,
  } = useChatGptDictation({
    disabled: composerDisabled || isUploading || isSending,
    showToast,
    onTranscribed: (spokenText) => {
      setInputText((prev) => (prev.trim() ? `${prev.trim()} ${spokenText}` : spokenText));
    },
  });

  const canSend =
    (Boolean(inputText.trim()) || attachments.length > 0) &&
    !isUploading &&
    !isSending &&
    !isListening &&
    !isTranscribing &&
    (!submittedThought || Boolean(matchedConversation));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      {/* Clean Header */}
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

        <Text style={[styles.headerTitle, { color: palette.text, flex: 1 }]}>
          {t('newChatTitle')}
        </Text>
      </View>

      {preferredConsultant ? (
        <View
          style={[
            styles.prefBanner,
            { backgroundColor: palette.surfaceSecondary, borderBottomColor: palette.border },
          ]}
        >
          <Text style={{ flex: 1, color: palette.text, fontSize: 12.5, fontWeight: '500' }}>
            Consultant:{' '}
            <Text style={{ fontWeight: '700' }}>{preferredConsultant.name}</Text>
          </Text>
          <Pressable onPress={() => setPreferredConsultant(null)}>
            <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '700' }}>Clear</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Clean Chat Canvas */}
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[
          styles.chatBody,
          sentBubbles.length === 0 && styles.emptyCenterBody,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {sentBubbles.length === 0 ? (
          <View style={styles.emptyPromptWrap}>
            <Text style={[styles.emptyPromptTitle, { color: palette.text }]}>
              {t('shareProblemTitle')}
            </Text>
            <Text style={[styles.emptyPromptHint, { color: palette.textMuted }]}>
              {t('newChatSub')}
            </Text>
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
                      {item.attachments.map((att) =>
                        att.type === 'image' && att.url ? (
                          <Image
                            key={att.id}
                            source={{ uri: att.url }}
                            style={styles.sentImage}
                            resizeMode="cover"
                          />
                        ) : (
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
                        )
                      )}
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

      <AttachmentPreviewStrip
        attachments={attachments}
        onRemove={(attId) => setAttachments((prev) => prev.filter((a) => a.id !== attId))}
      />

      {/* Spacious Full-Width ChatGPT-Style Problem Composer */}
      <View
        style={[
          styles.composerOuter,
          {
            paddingBottom: Math.max(12, insets.bottom),
            backgroundColor: palette.background,
          },
        ]}
      >
        <View
          style={[
            styles.composerCard,
            {
              backgroundColor: palette.card,
              borderColor: isListening || isTranscribing ? palette.accent : palette.border,
            },
          ]}
        >
          {isListening || isTranscribing ? (
            <View style={styles.dictationRow}>
              <Pressable
                onPress={cancelDictation}
                disabled={isTranscribing}
                style={[
                  styles.toolbarBtn,
                  { backgroundColor: palette.surfaceSecondary, opacity: isTranscribing ? 0.5 : 1 },
                ]}
                accessibilityLabel="Cancel voice dictation"
              >
                <X size={18} color={palette.textSecondary} />
              </Pressable>

              <View style={styles.dictationInfo}>
                <View style={[styles.dictationDot, { backgroundColor: palette.accent }]} />
                <Text style={{ color: palette.text, fontSize: 14, fontWeight: '600', flex: 1 }}>
                  {isTranscribing
                    ? 'Converting speech to text...'
                    : `Listening... ${formatAudioSeconds(dictationSeconds)}`}
                </Text>
              </View>

              <Pressable
                onPress={finishDictation}
                disabled={isTranscribing}
                style={[
                  styles.sendCircle,
                  { backgroundColor: palette.primary, opacity: isTranscribing ? 0.65 : 1 },
                ]}
                accessibilityLabel="Finish dictation and insert text"
              >
                {isTranscribing ? (
                  <ActivityIndicator size="small" color={palette.primaryText} />
                ) : (
                  <Check size={18} color={palette.primaryText} />
                )}
              </Pressable>
            </View>
          ) : (
            <>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                editable={!composerDisabled && !isSending}
                placeholder={
                  isUploading
                    ? 'Uploading attachment...'
                    : composerDisabled
                      ? 'Sent! Tap "New Message" above to ask another...'
                      : t('composerPlaceholder')
                }
                placeholderTextColor={palette.textMuted}
                multiline
                style={[styles.fullWidthInput, { color: palette.text }]}
              />

              <View style={styles.toolbarRow}>
                <View style={styles.toolbarLeft}>
                  <Pressable
                    onPress={handlePickImage}
                    disabled={isUploading || isSending || composerDisabled}
                    style={[styles.toolbarBtn, { backgroundColor: palette.surfaceSecondary }]}
                    accessibilityLabel="Attach image"
                  >
                    <ImageIcon
                      size={18}
                      color={composerDisabled ? palette.textMuted : palette.textSecondary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={handlePickDocument}
                    disabled={isUploading || isSending || composerDisabled}
                    style={[styles.toolbarBtn, { backgroundColor: palette.surfaceSecondary }]}
                    accessibilityLabel="Attach document"
                  >
                    <Paperclip
                      size={18}
                      color={composerDisabled ? palette.textMuted : palette.textSecondary}
                    />
                  </Pressable>
                </View>

                <View style={styles.toolbarRight}>
                  <Pressable
                    onPress={startDictation}
                    disabled={isUploading || isSending || composerDisabled}
                    style={[
                      styles.toolbarBtn,
                      {
                        backgroundColor: palette.surfaceSecondary,
                        opacity: composerDisabled ? 0.45 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Speak your problem"
                  >
                    <Mic size={18} color={composerDisabled ? palette.textMuted : palette.text} />
                  </Pressable>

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
                      <ActivityIndicator
                        size="small"
                        color={canSend ? palette.primaryText : palette.accent}
                      />
                    ) : (
                      <Send
                        size={17}
                        color={canSend ? palette.primaryText : palette.textMuted}
                      />
                    )}
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </View>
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
    padding: 18,
    justifyContent: 'flex-end',
  },
  emptyCenterBody: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPromptWrap: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyPromptTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  emptyPromptHint: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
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
  sentImage: {
    width: 190,
    height: 140,
    borderRadius: 10,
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
  composerOuter: {
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  composerCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  fullWidthInput: {
    width: '100%',
    minHeight: 48,
    maxHeight: 150,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolbarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dictationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  dictationInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dictationDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
