import { useRouter } from 'expo-router';
import {
  ArrowRight,
  FolderKanban,
  Lightbulb,
  MessageSquare,
  PhoneCall,
  Search,
  Video,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { SkeletonCardList } from '@/components/SkeletonCard';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useConversationsQuery, useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { Thought } from '@/types';
import { timeAgo } from '@/utils/formatters';
import { isClientThought, isConsultantThought } from '@/utils/thoughtFilters';

export default function ThoughtsOrConsultsTab() {
  const { role } = useAuth();
  const isStaff = role === 'consultant' || role === 'admin';
  return isStaff ? <MyConsultationsView /> : <MyThoughtsView />;
}

function MyThoughtsView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();

  const [filterMode, setFilterMode] = useState<'all' | 'consultant_responses' | 'ai_responses'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const myThoughts = useMemo(
    () => thoughts.filter((item) => isClientThought(item, user)),
    [thoughts, user]
  );

  const filtered = useMemo(() => {
    return myThoughts.filter((item) => {
      if (filterMode === 'consultant_responses') {
        const hasHuman =
          (item.solutions || []).some((s) => !s.isAIGenerated) ||
          item.status === 'answered' ||
          item.status === 'resolved';
        if (!hasHuman) return false;
      } else if (filterMode === 'ai_responses') {
        const hasAI =
          (item.solutions || []).some((s) => s.isAIGenerated) || item.status === 'ai_fallback';
        if (!hasAI) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hit =
          item.id?.toLowerCase().includes(q) ||
          item.title?.toLowerCase().includes(q) ||
          item.description?.toLowerCase().includes(q) ||
          item.category?.toLowerCase().includes(q) ||
          item.status?.toLowerCase().includes(q) ||
          item.assignedConsultantName?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [myThoughts, filterMode, searchQuery]);

  const openChat = (thought: Thought) => {
    const conv = conversations.find((c) => c.thinkId === thought.id);
    if (conv) router.push(`/chat/${conv.id}`);
    else router.push(`/thought/${thought.id}`);
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title={t('myThoughtsTitle')} />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              {[
                { key: 'all', label: t('allTab') },
                { key: 'consultant_responses', label: t('consultantTab') },
                { key: 'ai_responses', label: t('aiTab') },
              ].map((tab) => {
                const active = filterMode === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setFilterMode(tab.key as any)}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: palette.surface },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: active ? '700' : '500',
                        color: active ? palette.text : palette.textMuted,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.searchBar,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Search size={17} color={palette.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('searchThoughts')}
                placeholderTextColor={palette.textMuted}
                style={[styles.searchInput, { color: palette.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonCardList variant="thought" count={3} />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load thoughts"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<Lightbulb size={22} color={palette.accent} />}
              title={t('noThoughtsYet')}
              description={t('noFilteredThoughtsDesc')}
              actionLabel={t('startConsultationCta')}
              onAction={() => router.push('/thought/new')}
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/thought/${item.id}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                opacity: pressed ? 0.92 : 1,
              },
            ]}
          >
            <View style={styles.cardTop}>
              <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '500' }}>
                {item.category ? `${item.category} · ` : ''}{timeAgo(item.createdAt)}
              </Text>
              <StatusBadge status={item.status} pendingLabel={t('waitingExpert')} />
            </View>

            <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
            <Text style={[styles.cardDesc, { color: palette.textSecondary }]} numberOfLines={2}>
              {item.description}
            </Text>

            <View style={[styles.cardFooter, { borderTopColor: palette.borderSubtle }]}>
              {item.assignedConsultantName ? (
                <View style={styles.consRow}>
                  <UserAvatar
                    src={item.assignedConsultantAvatar}
                    name={item.assignedConsultantName}
                    role="consultant"
                    size="xs"
                  />
                  <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                    {item.assignedConsultantName}
                  </Text>
                </View>
              ) : (
                <Text style={{ color: palette.textMuted, fontSize: 12, flex: 1 }}>
                  {t('waitingDesc')}
                </Text>
              )}

              {item.assignedConsultantName ? (
                <AppButton
                  title={t('openChatBtn')}
                  size="sm"
                  onPress={() => openChat(item)}
                  leftIcon={<MessageSquare size={14} color={palette.primaryText} />}
                />
              ) : (
                <ArrowRight size={16} color={palette.textMuted} />
              )}
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

function MyConsultationsView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { startCall, activeCall } = useSocket();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();

  const myConsultations = useMemo(
    () => thoughts.filter((item) => isConsultantThought(item, user)),
    [thoughts, user]
  );

  const handleOpenChat = (thoughtId: string) => {
    const conv = conversations.find((c) => c.thinkId === thoughtId);
    if (conv) router.push(`/chat/${conv.id}`);
    else router.push(`/thought/${thoughtId}`);
  };

  const handleCall = (thought: Thought, callType: 'audio' | 'video') => {
    const conv = conversations.find((c) => c.thinkId === thought.id);
    startCall({
      conversationId: conv?.id || null,
      thoughtId: thought.id,
      calleeId: thought.clientId || conv?.clientId || null,
      participantName: thought.clientName,
      participantAvatar: thought.clientAvatar,
      participantRole: 'client',
      callType,
    });
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title="Consultations" />

      <FlatList
        data={myConsultations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonCardList variant="thought" count={3} />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load consultations"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<FolderKanban size={22} color={palette.accent} />}
              title="No active consultations yet"
              description="Accept a request from the Feed tab to begin consulting."
              actionLabel="Browse Feed"
              onAction={() => router.push('/(tabs)')}
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/thought/${item.id}`)}
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.cardTop}>
              <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '500' }}>
                {item.category || 'General'} · {timeAgo(item.createdAt)}
              </Text>
              <StatusBadge status={item.status} />
            </View>

            <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>

            <View style={[styles.cardFooter, { borderTopColor: palette.borderSubtle }]}>
              <View style={styles.consRow}>
                <UserAvatar src={item.clientAvatar} name={item.clientName} role="client" size="xs" />
                <Text style={{ color: palette.textSecondary, fontSize: 12.5, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                  {item.clientName}
                </Text>
              </View>

              <View style={styles.callIconRow}>
                <Pressable
                  disabled={Boolean(activeCall)}
                  onPress={() => handleCall(item, 'audio')}
                  style={[styles.iconPillBtn, { backgroundColor: palette.surfaceSecondary, opacity: activeCall ? 0.45 : 1 }]}
                  accessibilityLabel="Audio call"
                >
                  <PhoneCall size={15} color={palette.textSecondary} />
                </Pressable>
                <Pressable
                  disabled={Boolean(activeCall)}
                  onPress={() => handleCall(item, 'video')}
                  style={[styles.iconPillBtn, { backgroundColor: palette.surfaceSecondary, opacity: activeCall ? 0.45 : 1 }]}
                  accessibilityLabel="Video call"
                >
                  <Video size={15} color={palette.textSecondary} />
                </Pressable>
                <AppButton
                  title="Chat"
                  size="sm"
                  onPress={() => handleOpenChat(item.id)}
                  leftIcon={<MessageSquare size={14} color={palette.primaryText} />}
                />
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  headerBlock: { gap: 10, marginBottom: 4 },
  segmentRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5 },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '700', lineHeight: 21, marginTop: 2 },
  cardDesc: { fontSize: 13, lineHeight: 19 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  consRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  callIconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconPillBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
