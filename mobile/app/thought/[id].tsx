import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  useAcceptThoughtMutation,
  useConversationsQuery,
  useSubmitReplyMutation,
  useThoughtDetailQuery,
  useThoughtsQuery,
  useToggleSaveThoughtMutation,
  useTriggerAIFallbackMutation,
  useUpdateThoughtStatusMutation,
} from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { shareOrDownloadAttachment } from '@/utils/fileActions';
import { formatDate, timeAgo } from '@/utils/formatters';

export default function ThoughtDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { role } = useAuth();

  const { data: listThoughts = [] } = useThoughtsQuery();
  const { data: detailThought, isLoading } = useThoughtDetailQuery(id);
  const { data: conversations = [] } = useConversationsQuery();

  const toggleSave = useToggleSaveThoughtMutation();
  const acceptThink = useAcceptThoughtMutation();
  const submitReply = useSubmitReplyMutation();
  const triggerAI = useTriggerAIFallbackMutation();
  const updateStatus = useUpdateThoughtStatusMutation();

  const [replyMessage, setReplyMessage] = useState('');
  const [checklistText, setChecklistText] = useState('');

  const thought = detailThought || listThoughts.find((t) => t.id === id) || null;
  const matchedConv = conversations.find((c) => c.thinkId === id) || null;

  const isConsultantOrAdmin = role === 'consultant' || role === 'admin';
  const isPending = thought?.status === 'pending' || thought?.status === 'pending_human';

  const handleOpenChat = () => {
    if (matchedConv) {
      router.push(`/chat/${matchedConv.id}`);
    }
  };

  const handleAccept = async () => {
    if (!thought) return;
    const res = await acceptThink.mutateAsync(thought.id);
    if (res?.conversation?.id) {
      router.replace(`/chat/${res.conversation.id}`);
    }
  };

  const handleDeliverReply = async () => {
    if (!thought || replyMessage.trim().length < 2) return;
    const actionChecklist = checklistText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const res = await submitReply.mutateAsync({
      thoughtId: thought.id,
      message: replyMessage.trim(),
      responderType: role === 'admin' ? 'admin' : 'consultant',
      actionChecklist,
    });
    if (res) {
      setReplyMessage('');
      setChecklistText('');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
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
          <ArrowLeft size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
          Thought #{String(id || '').slice(-6)}
        </Text>
        {thought ? (
          <Pressable
            onPress={() => toggleSave.mutate(thought.id)}
            style={[
              styles.saveBtn,
              {
                backgroundColor: thought.isSaved ? palette.warningSoft : palette.surfaceSecondary,
              },
            ]}
          >
            <Bookmark
              size={18}
              color={thought.isSaved ? '#d97706' : palette.textMuted}
              fill={thought.isSaved ? '#d97706' : 'none'}
            />
          </Pressable>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      {isLoading && !thought ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : !thought ? (
        <View style={styles.loaderWrap}>
          <Text style={{ color: palette.textMuted, fontSize: 14 }}>Thought not found.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* 4-Step Consultation Progress Tracker */}
          {(() => {
            const hasExpert = Boolean(thought.assignedConsultantName) || !isPending;
            const hasSolutions = (thought.solutions?.length || 0) > 0;
            const isResolved =
              thought.status === 'resolved' || thought.status === 'answered' || hasSolutions;
            const steps = [
              { label: 'Submitted', done: true },
              { label: 'Expert Matched', done: hasExpert },
              { label: 'Active Chat', done: hasExpert },
              { label: 'Solution Ready', done: isResolved },
            ];
            return (
              <View
                style={[
                  styles.trackerCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={styles.trackerRow}>
                  {steps.map((step, idx) => (
                    <View key={step.label} style={styles.trackerStep}>
                      <View style={styles.trackerLineRow}>
                        <View
                          style={[
                            styles.trackerLine,
                            {
                              backgroundColor:
                                idx === 0
                                  ? 'transparent'
                                  : step.done
                                    ? palette.accent
                                    : palette.border,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.trackerDot,
                            {
                              backgroundColor: step.done ? palette.accent : palette.surface,
                              borderColor: step.done ? palette.accent : palette.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '900',
                              color: step.done ? '#020617' : palette.textMuted,
                            }}
                          >
                            {step.done ? '✓' : idx + 1}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.trackerLine,
                            {
                              backgroundColor:
                                idx === steps.length - 1
                                  ? 'transparent'
                                  : steps[idx + 1]?.done
                                    ? palette.accent
                                    : palette.border,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.trackerLabel,
                          { color: step.done ? palette.text : palette.textMuted },
                        ]}
                        numberOfLines={2}
                      >
                        {step.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })()}

          {/* Status Banner */}
          {isPending ? (
            <View
              style={[
                styles.statusCard,
                { backgroundColor: palette.warningSoft, borderColor: palette.warning },
              ]}
            >
              <Clock size={20} color={palette.warning} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800' }}>
                  Matching with a Verified Specialist
                </Text>
                <Text style={{ color: palette.textSecondary, fontSize: 12, marginTop: 2 }}>
                  Your consultation is live — verified experts are reviewing it now (24h guarantee).
                </Text>
              </View>
              {isConsultantOrAdmin ? (
                <AppButton
                  title="Accept"
                  size="sm"
                  loading={acceptThink.isPending}
                  onPress={handleAccept}
                />
              ) : null}
            </View>
          ) : (
            <View
              style={[
                styles.statusCard,
                { backgroundColor: palette.accentSoft, borderColor: palette.accent },
              ]}
            >
              <UserAvatar
                src={thought.assignedConsultantAvatar}
                name={thought.assignedConsultantName || 'Consultant'}
                role="consultant"
                size="md"
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800' }}>
                  {thought.assignedConsultantName
                    ? `Consultant: ${thought.assignedConsultantName}`
                    : 'OverThink Solution Active'}
                </Text>
                <Text style={{ color: palette.textSecondary, fontSize: 11.5, marginTop: 2 }}>
                  {matchedConv
                    ? 'Direct 1-on-1 consultation chat is active.'
                    : 'Review delivered solutions below.'}
                </Text>
              </View>
              {matchedConv ? (
                <AppButton
                  title="Chat"
                  size="sm"
                  onPress={handleOpenChat}
                  leftIcon={<MessageSquare size={14} color={BRAND_COLORS.brandSecondary} />}
                />
              ) : null}
            </View>
          )}

          {/* Problem Card */}
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.metaTop}>
              <View style={[styles.catBadge, { backgroundColor: palette.accentSoft }]}>
                <Text style={{ color: palette.accentText, fontSize: 11, fontWeight: '800' }}>
                  {thought.category}
                </Text>
              </View>
              <StatusBadge status={thought.status} />
            </View>

            <View style={styles.authorRow}>
              <UserAvatar src={thought.clientAvatar} name={thought.clientName} role="client" size="sm" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                  {thought.clientName}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                  {formatDate(thought.createdAt)} • Priority: {thought.urgency || 'Standard'}
                </Text>
              </View>
            </View>

            <Text style={[styles.title, { color: palette.text }]}>{thought.title}</Text>
            <Text style={[styles.desc, { color: palette.textSecondary }]}>{thought.description}</Text>

            {thought.attachments?.length > 0 ? (
              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '800' }}>
                  ATTACHMENTS ({thought.attachments.length})
                </Text>
                {thought.attachments.map((att, idx) => (
                  <Pressable
                    key={att.id || idx}
                    onPress={() => att.url && Linking.openURL(att.url).catch(() => {})}
                    style={[
                      styles.attRow,
                      { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
                    ]}
                  >
                    <FileText size={15} color={palette.accent} />
                    <Text style={{ flex: 1, color: palette.text, fontSize: 12, fontWeight: '700' }}>
                      {att.name}
                    </Text>
                    <Pressable
                      onPress={() => shareOrDownloadAttachment(att.url, att.name)}
                      hitSlop={6}
                      style={{ paddingHorizontal: 6 }}
                    >
                      <Share2 size={14} color={palette.accent} />
                    </Pressable>
                    <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '700' }}>
                      Open
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {!isConsultantOrAdmin && thought.status !== 'closed' && thought.status !== 'resolved' ? (
              <View style={styles.clientStatusActions}>
                {(thought.status === 'answered' || thought.status === 'accepted' || thought.status === 'in_progress') ? (
                  <AppButton
                    title="Mark Resolved"
                    size="sm"
                    loading={updateStatus.isPending}
                    onPress={() => {
                      Alert.alert(
                        'Mark as Resolved?',
                        'Confirm that your consultation question has been answered.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Mark Resolved',
                            onPress: () => updateStatus.mutate({ thinkId: thought.id, status: 'resolved' }),
                          },
                        ]
                      );
                    }}
                  />
                ) : (
                  <AppButton
                    title="Close Request"
                    variant="outline"
                    size="sm"
                    loading={updateStatus.isPending}
                    onPress={() => {
                      Alert.alert(
                        'Close Request?',
                        'This will close your pending consultation request.',
                        [
                          { text: 'Keep Open', style: 'cancel' },
                          {
                            text: 'Close Request',
                            style: 'destructive',
                            onPress: () => updateStatus.mutate({ thinkId: thought.id, status: 'closed' }),
                          },
                        ]
                      );
                    }}
                  />
                )}
              </View>
            ) : null}
          </View>

          {/* Delivered Solutions */}
          {thought.solutions?.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.success }]}>
              <View style={styles.solHeader}>
                <CheckCircle2 size={18} color={palette.success} />
                <Text style={[styles.solHeading, { color: palette.text }]}>
                  Delivered Solutions &amp; Roadmaps ({thought.solutions.length})
                </Text>
              </View>

              {thought.solutions.map((sol, idx) => (
                <View
                  key={sol.id || idx}
                  style={[
                    styles.solBox,
                    {
                      backgroundColor: sol.isAIGenerated
                        ? 'rgba(168, 85, 247, 0.08)'
                        : palette.successSoft,
                      borderColor: sol.isAIGenerated ? BRAND_COLORS.brandPrimary : palette.success,
                    },
                  ]}
                >
                  <View style={styles.solTop}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '800' }}>
                      {sol.author?.name || thought.assignedConsultantName || 'OverThink Specialist'}
                    </Text>
                    <View
                      style={[
                        styles.solTag,
                        {
                          backgroundColor: sol.isAIGenerated
                            ? BRAND_COLORS.brandPrimary
                            : palette.success,
                        },
                      ]}
                    >
                      <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>
                        {sol.isAIGenerated ? 'AI Fallback' : 'Consultant Solution'}
                      </Text>
                    </View>
                  </View>

                  <Text style={{ color: palette.text, fontSize: 13, lineHeight: 20 }}>
                    {sol.executiveSummary || sol.message}
                  </Text>

                  {sol.actionPlan?.length > 0 ? (
                    <View style={{ gap: 6, marginTop: 6 }}>
                      <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '800' }}>
                        ACTION CHECKLIST
                      </Text>
                      {sol.actionPlan.map((step, sIdx) => (
                        <View key={sIdx} style={{ flexDirection: 'row', gap: 6 }}>
                          <Text style={{ color: palette.accent, fontWeight: '800', fontSize: 12 }}>
                            {step.step || sIdx + 1}.
                          </Text>
                          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                            <Text style={{ fontWeight: '800', color: palette.text }}>
                              {step.title}
                            </Text>
                            {step.details ? ` — ${step.details}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {sol.createdAt ? (
                    <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                      Delivered {timeAgo(sol.createdAt)}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {/* Consultant Official Reply & AI Fallback Controls */}
          {isConsultantOrAdmin ? (
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.solHeader}>
                <Text style={[styles.solHeading, { color: palette.text, flex: 1 }]}>
                  Deliver Official Solution Reply
                </Text>
                {thought.status !== 'ai_fallback' ? (
                  <Pressable
                    onPress={() => triggerAI.mutate(thought)}
                    disabled={triggerAI.isPending}
                    style={[
                      styles.aiBtn,
                      { backgroundColor: 'rgba(168, 85, 247, 0.14)', borderColor: BRAND_COLORS.brandPrimary },
                    ]}
                  >
                    <Sparkles size={13} color={BRAND_COLORS.brandPrimary} />
                    <Text style={{ color: BRAND_COLORS.brandPrimary, fontSize: 11, fontWeight: '800' }}>
                      {triggerAI.isPending ? 'Running...' : 'AI Fallback'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <AppInput
                placeholder="Write a clear, actionable solution (marks thought Answered & notifies client)..."
                multiline
                value={replyMessage}
                onChangeText={setReplyMessage}
              />

              <AppInput
                placeholder="Optional action checklist (one step per line)..."
                multiline
                value={checklistText}
                onChangeText={setChecklistText}
              />

              <AppButton
                title="Submit Solution Reply"
                loading={submitReply.isPending}
                disabled={replyMessage.trim().length < 2}
                onPress={handleDeliverReply}
                fullWidth
                leftIcon={<Send size={15} color={BRAND_COLORS.brandSecondary} />}
              />
            </View>
          ) : null}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: { padding: 6 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '900' },
  saveBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 14 },
  trackerCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  trackerStep: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  trackerLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  trackerLine: {
    flex: 1,
    height: 2,
  },
  trackerDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerLabel: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 13,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.xl,
    borderWidth: 1,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  metaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 18, fontWeight: '900', lineHeight: 24 },
  desc: { fontSize: 14, lineHeight: 21 },
  attRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  clientStatusActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  solHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  solHeading: { fontSize: 15, fontWeight: '800' },
  solBox: {
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 8,
  },
  solTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  solTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
});
