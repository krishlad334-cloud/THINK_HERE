import { useRouter } from 'expo-router';
import {
  FolderKanban,
  Lightbulb,
  MessageSquare,
  PhoneCall,
  Plus,
  Search,
  Video,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { THOUGHT_CATEGORIES } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useConversationsQuery, useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Thought } from '@/types';
import { timeAgo } from '@/utils/formatters';
import { doesCategoryMatchFilter } from '@/utils/normalizers';
import { isClientThought, isConsultantThought } from '@/utils/thoughtFilters';

export default function ThoughtsOrConsultsTab() {
  const { role } = useAuth();
  const isStaff = role === 'consultant' || role === 'admin';
  return isStaff ? <MyConsultationsView /> : <MyThoughtsView />;
}

function MyThoughtsView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, isRefetching, refetch } = useThoughtsQuery();
  const { data: conversations = [] } = useConversationsQuery();

  const [filterMode, setFilterMode] = useState<'all' | 'consultant_responses' | 'ai_responses'>('all');
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const myThoughts = useMemo(
    () => thoughts.filter((t) => isClientThought(t, user)),
    [thoughts, user]
  );

  const filtered = useMemo(() => {
    return myThoughts.filter((t) => {
      if (filterMode === 'consultant_responses') {
        const hasHuman =
          (t.solutions || []).some((s) => !s.isAIGenerated) ||
          t.status === 'answered' ||
          t.status === 'resolved';
        if (!hasHuman) return false;
      } else if (filterMode === 'ai_responses') {
        const hasAI =
          (t.solutions || []).some((s) => s.isAIGenerated) || t.status === 'ai_fallback';
        if (!hasAI) return false;
      }

      if (!doesCategoryMatchFilter(t, activeCategory)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hit =
          t.id?.toLowerCase().includes(q) ||
          t.title?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q) ||
          t.category?.toLowerCase().includes(q) ||
          t.status?.toLowerCase().includes(q) ||
          t.assignedConsultantName?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [myThoughts, filterMode, activeCategory, searchQuery]);

  const openChat = (thought: Thought) => {
    const conv = conversations.find((c) => c.thinkId === thought.id);
    if (conv) router.push(`/chat/${conv.id}`);
    else router.push(`/thought/${thought.id}`);
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title="My Thoughts" />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={palette.accent} />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {/* Mode Tabs */}
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              {[
                { key: 'all', label: 'All' },
                { key: 'consultant_responses', label: 'Consultant' },
                { key: 'ai_responses', label: 'AI Solutions' },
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
                        fontSize: 12,
                        fontWeight: active ? '800' : '600',
                        color: active ? palette.text : palette.textMuted,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Search */}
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
                placeholder="Search by title, keyword, category, or #ID..."
                placeholderTextColor={palette.textMuted}
                style={[styles.searchInput, { color: palette.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {/* Categories */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {['All', ...THOUGHT_CATEGORIES].map((cat) => {
                const active = activeCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setActiveCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: active ? palette.primaryText : palette.textSecondary,
                      }}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <QueryStateCard mode="loading" title="Loading your thoughts..." />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load thoughts"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<Lightbulb size={24} color={palette.accent} />}
              title="No thoughts match your filters"
              description="Submit a new OverThink or clear your search filters to see your consultations."
              actionLabel="Submit New Thought"
              onAction={() => router.push('/thought/new')}
            />
          )
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.cardTop}>
              <View style={styles.chipGroup}>
                <View style={[styles.catChip, { backgroundColor: palette.accentSoft }]}>
                  <Text style={{ color: palette.accentText, fontSize: 10.5, fontWeight: '700' }}>
                    {item.category}
                  </Text>
                </View>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>{timeAgo(item.createdAt)}</Text>
              </View>
              <StatusBadge status={item.status} pendingLabel="Pending Review" />
            </View>

            <Pressable onPress={() => router.push(`/thought/${item.id}`)}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.cardDesc, { color: palette.textSecondary }]} numberOfLines={2}>
                {item.description}
              </Text>
            </Pressable>

            <View style={styles.metaLine}>
              {item.assignedConsultantName ? (
                <View style={styles.consRow}>
                  <UserAvatar
                    src={item.assignedConsultantAvatar}
                    name={item.assignedConsultantName}
                    role="consultant"
                    size="xs"
                  />
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                    Accepted by {item.assignedConsultantName}
                  </Text>
                </View>
              ) : (
                <Text style={{ color: palette.warning, fontSize: 12, fontWeight: '600' }}>
                  Waiting for consultant acceptance...
                </Text>
              )}
            </View>

            <View style={styles.cardActions}>
              <AppButton
                title="Details"
                variant="outline"
                size="sm"
                onPress={() => router.push(`/thought/${item.id}`)}
              />
              {item.assignedConsultantName ? (
                <AppButton
                  title="Consultation Chat"
                  size="sm"
                  onPress={() => openChat(item)}
                  leftIcon={<MessageSquare size={15} color={BRAND_COLORS.brandSecondary} />}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          </View>
        )}
      />

      <Pressable
        onPress={() => router.push('/thought/new')}
        style={[styles.fab, { backgroundColor: palette.primary }]}
      >
        <Plus size={24} color={BRAND_COLORS.brandSecondary} />
      </Pressable>
    </View>
  );
}

function MyConsultationsView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { startCall, activeCall } = useSocket();
  const { data: thoughts = [], isLoading, isError, error, isRefetching, refetch } = useThoughtsQuery();
  const { data: conversations = [] } = useConversationsQuery();

  const myConsultations = useMemo(
    () => thoughts.filter((t) => isConsultantThought(t, user)),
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
      <AppHeader title="My Consultations" />

      <FlatList
        data={myConsultations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <QueryStateCard mode="loading" title="Loading your consultations..." />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load consultations"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<FolderKanban size={24} color={palette.accent} />}
              title="No active consultations yet"
              description="Browse the client submission feed to accept an OverThink and start consulting."
              actionLabel="Browse Available OverThinks"
              onAction={() => router.push('/(tabs)')}
            />
          )
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.cardTop}>
              <View style={[styles.catChip, { backgroundColor: palette.accentSoft }]}>
                <Text style={{ color: palette.accentText, fontSize: 10.5, fontWeight: '700' }}>
                  {item.category}
                </Text>
              </View>
              <StatusBadge status={item.status} />
            </View>

            <Pressable onPress={() => router.push(`/thought/${item.id}`)}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
            </Pressable>

            <View style={styles.consRow}>
              <UserAvatar src={item.clientAvatar} name={item.clientName} role="client" size="xs" />
              <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                {item.clientName} • Started {timeAgo(item.createdAt)}
              </Text>
            </View>

            <View style={styles.cardActions}>
              <AppButton
                title="Open Chat"
                size="sm"
                onPress={() => handleOpenChat(item.id)}
                leftIcon={<MessageSquare size={14} color={BRAND_COLORS.brandSecondary} />}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Audio"
                variant="outline"
                size="sm"
                disabled={Boolean(activeCall)}
                onPress={() => handleCall(item, 'audio')}
                leftIcon={<PhoneCall size={14} color={palette.accent} />}
              />
              <AppButton
                title="Video"
                variant="accent"
                size="sm"
                disabled={Boolean(activeCall)}
                onPress={() => handleCall(item, 'video')}
                leftIcon={<Video size={14} color="#020617" />}
              />
            </View>
          </View>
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
    paddingBottom: 92,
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
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 21, marginBottom: 3 },
  cardDesc: { fontSize: 13, lineHeight: 19 },
  metaLine: { paddingTop: 2 },
  consRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
});
