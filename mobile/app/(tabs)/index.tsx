import { useRouter } from 'expo-router';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lightbulb,
  Lock,
  MessageSquare,
  Plus,
  Search,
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
import { SkeletonCardList } from '@/components/SkeletonCard';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import {
  useAcceptThoughtMutation,
  useConversationsQuery,
  useThoughtsQuery,
} from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { Thought } from '@/types';
import { formatDate, timeAgo } from '@/utils/formatters';
import { triggerLightHaptic } from '@/utils/haptics';
import { isClientThought, isConsultantThought } from '@/utils/thoughtFilters';

const CONSULTANT_STATUS_TABS = [
  'Pending',
  'All',
  'My Accepted',
  'In Progress',
  'Answered',
  'Resolved',
] as const;

export default function HomeOrFeedTab() {
  const { role } = useAuth();
  const isStaff = role === 'consultant' || role === 'admin';
  return isStaff ? <ConsultantFeedView /> : <ClientHomeDashboard />;
}

function ClientHomeDashboard() {
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();

  const myThoughts = useMemo(
    () => thoughts.filter((item) => isClientThought(item, user)),
    [thoughts, user]
  );

  const firstName = (user?.name || 'there').split(' ')[0];

  const openChatOrDetail = (thought: Thought) => {
    const conv = conversations.find((c) => c.thinkId === thought.id);
    if (conv) {
      router.push(`/chat/${conv.id}`);
    } else {
      router.push(`/thought/${thought.id}`);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader />

      <ScrollView
        contentContainerStyle={styles.clientScroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
      >
        <View style={styles.greetingBlock}>
          <View style={[styles.heroPanel, { backgroundColor: palette.primary }]}>
            <View style={styles.heroOrb} />
            <Text style={styles.heroEyebrow}>MAKE SPACE TO THINK</Text>
            <Text style={styles.heroHeading}>What’s on your mind?</Text>
            <Text style={styles.heroSubcopy}>
              Turn a difficult question into a clear next step with a trusted specialist.
            </Text>
          </View>
          <Text style={[styles.heroTitle, { color: palette.text }]}>
            {t('homeGreetingPrefix')} {firstName}
          </Text>

          <Pressable
            onPress={() => {
              triggerLightHaptic();
              router.push('/thought/new');
            }}
            style={({ pressed }) => [
              styles.promptCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <Text style={[styles.promptPlaceholder, { color: palette.textMuted }]}>
              {t('askSpecialistCta')}...
            </Text>
            <View style={[styles.promptPlus, { backgroundColor: palette.primary }]}>
              <Plus size={18} color={palette.primaryText} />
            </View>
          </Pressable>
        </View>

        {myThoughts.length > 0 ? (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              {t('recentActivity')}
            </Text>
            <Pressable onPress={() => router.push('/(tabs)/thoughts')} hitSlop={8}>
              <Text style={{ color: palette.accent, fontSize: 13, fontWeight: '700' }}>
                {t('viewAll')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading && thoughts.length === 0 ? (
          <SkeletonCardList variant="thought" count={3} />
        ) : isError && thoughts.length === 0 ? (
          <QueryStateCard
            mode="error"
            title="Unable to load thoughts"
            message={(error as Error)?.message}
            onRetry={() => { refetch(); }}
          />
        ) : myThoughts.length === 0 ? (
          <EmptyState
            icon={<Lightbulb size={22} color={palette.accent} />}
            title={t('noThoughtsYet')}
            description={t('noThoughtsHint')}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {myThoughts.slice(0, 6).map((thought) => (
              <Pressable
                key={thought.id}
                onPress={() => openChatOrDetail(thought)}
                style={({ pressed }) => [
                  styles.recentCard,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View style={styles.recentTop}>
                  <StatusBadge status={thought.status} pendingLabel={t('matchingSpecialist')} />
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {timeAgo(thought.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.recentTitle, { color: palette.text }]} numberOfLines={2}>
                  {thought.title}
                </Text>
                <View style={styles.recentBottom}>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
                    {thought.assignedConsultantName
                      ? thought.assignedConsultantName
                      : t('waitingDesc')}
                  </Text>
                  <ArrowRight size={15} color={palette.textMuted} />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <Pressable
        onPress={() => {
          triggerLightHaptic();
          router.push('/thought/new');
        }}
        accessibilityRole="button"
        accessibilityLabel="New Thought and Chat"
        style={[styles.homeFab, { backgroundColor: palette.primary }]}
      >
        <Plus size={24} color={palette.primaryText} />
      </Pressable>
    </View>
  );
}

function ConsultantFeedView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();
  const acceptMutation = useAcceptThoughtMutation();

  const [filterStatus, setFilterStatus] = useState<string>('Pending');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'urgent'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const availableCount = thoughts.filter(
    (item) => item.status === 'pending' || item.status === 'pending_human'
  ).length;

  const filtered = useMemo(() => {
    return thoughts
      .filter((item) => {
        if (filterStatus === 'My Accepted') {
          if (!isConsultantThought(item, user)) return false;
        } else if (filterStatus === 'Pending') {
          if (item.status !== 'pending' && item.status !== 'pending_human') return false;
        } else if (filterStatus === 'In Progress') {
          if (item.status !== 'in_progress') return false;
        } else if (filterStatus === 'Answered') {
          if (item.status !== 'answered') return false;
        } else if (filterStatus === 'Resolved') {
          if (item.status !== 'resolved') return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const hit =
            item.id?.toLowerCase().includes(q) ||
            item.title?.toLowerCase().includes(q) ||
            item.description?.toLowerCase().includes(q) ||
            item.category?.toLowerCase().includes(q) ||
            item.clientName?.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt || 0).getTime() || 0;
        const timeB = new Date(b.createdAt || 0).getTime() || 0;
        if (sortBy === 'oldest') return timeA - timeB;
        if (sortBy === 'urgent') {
          const isUrg = (val?: string) =>
            String(val || '').toLowerCase().includes('urgent') ||
              String(val || '').toLowerCase().includes('high')
              ? 1
              : 0;
          const diff = isUrg(b.urgency) - isUrg(a.urgency);
          if (diff !== 0) return diff;
        }
        return timeB - timeA;
      });
  }, [thoughts, filterStatus, searchQuery, sortBy, user]);

  const handleAccept = async (thought: Thought) => {
    if (acceptingId) return;
    setAcceptingId(thought.id);
    try {
      const res = await acceptMutation.mutateAsync(thought.id);
      if (res?.conversation?.id) {
        router.push(`/chat/${res.conversation.id}`);
      }
    } finally {
      setAcceptingId(null);
    }
  };

  const handleOpenChat = (thought: Thought) => {
    const conv = conversations.find((c) => c.thinkId === thought.id);
    if (conv) router.push(`/chat/${conv.id}`);
    else router.push(`/thought/${thought.id}`);
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title="Feed" />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.feedList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListHeaderComponent={
          <View style={styles.feedHeader}>
            <View style={styles.feedSummaryRow}>
              <Text style={{ color: palette.textSecondary, fontSize: 13, fontWeight: '600' }}>
                {availableCount} open · {thoughts.length} total
              </Text>
              <Pressable
                onPress={() =>
                  setSortBy((prev) =>
                    prev === 'latest' ? 'urgent' : prev === 'urgent' ? 'oldest' : 'latest'
                  )
                }
                style={[
                  styles.sortPill,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  Sort: {sortBy === 'latest' ? 'Latest' : sortBy === 'urgent' ? 'Urgent' : 'Oldest'}
                </Text>
              </Pressable>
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
                placeholder="Search requests or categories..."
                placeholderTextColor={palette.textMuted}
                style={[styles.searchInput, { color: palette.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {CONSULTANT_STATUS_TABS.map((status) => {
                const active = filterStatus === status;
                return (
                  <Pressable
                    key={status}
                    onPress={() => setFilterStatus(status)}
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
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? palette.primaryText : palette.textSecondary,
                      }}
                    >
                      {status}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonCardList variant="thought" count={3} />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load client feed"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<FileSearch size={22} color={palette.accent} />}
              title="No matching requests"
              description="Try another filter or search term."
              actionLabel="Show All"
              onAction={() => {
                setFilterStatus('All');
                setSearchQuery('');
              }}
            />
          )
        }
        renderItem={({ item }) => {
          const isClaimedByMe = isConsultantThought(item, user);
          const isPending = item.status === 'pending' || item.status === 'pending_human';

          return (
            <Pressable
              onPress={() => router.push(`/thought/${item.id}`)}
              style={[
                styles.feedCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={styles.feedCardTop}>
                <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '600' }}>
                  {item.category || 'General'} · {formatDate(item.createdAt)}
                </Text>
                <StatusBadge status={item.status} pendingLabel="Open" />
              </View>

              <Text style={[styles.feedTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.feedDesc, { color: palette.textSecondary }]} numberOfLines={2}>
                {item.description}
              </Text>

              <View style={[styles.feedFooter, { borderTopColor: palette.borderSubtle }]}>
                <View style={styles.clientMetaRow}>
                  <UserAvatar src={item.clientAvatar} name={item.clientName} role="client" size="xs" />
                  <Text style={{ color: palette.textSecondary, fontSize: 12.5, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                    {item.clientName}
                  </Text>
                </View>

                {isPending ? (
                  <AppButton
                    title={acceptingId === item.id ? 'Accepting...' : 'Accept'}
                    size="sm"
                    loading={acceptingId === item.id}
                    onPress={() => handleAccept(item)}
                    leftIcon={<CheckCircle2 size={14} color={palette.primaryText} />}
                  />
                ) : isClaimedByMe ? (
                  <AppButton
                    title="Open Chat"
                    variant="outline"
                    size="sm"
                    onPress={() => handleOpenChat(item)}
                    leftIcon={<MessageSquare size={14} color={palette.text} />}
                  />
                ) : (
                  <View style={styles.claimedRow}>
                    <Lock size={12} color={palette.textMuted} />
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                      {item.assignedConsultantName || 'Claimed'}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clientScroll: {
    paddingHorizontal: 18,
    paddingTop: 22,
    gap: 18,
    paddingBottom: 96,
  },
  greetingBlock: {
    gap: 14,
  },
  heroPanel: {
    minHeight: 172,
    borderRadius: 28,
    padding: 22,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -45,
    top: -55,
    backgroundColor: 'rgba(94,234,212,0.18)',
  },
  heroEyebrow: { color: '#5eead4', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  heroHeading: { color: '#ffffff', fontSize: 27, fontWeight: '900', marginTop: 7, letterSpacing: -0.6 },
  heroSubcopy: { color: '#cbd5e1', fontSize: 13, lineHeight: 19, marginTop: 7, maxWidth: 290 },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  promptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.xl,
    borderWidth: 1,
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: 12,
    gap: 12,
  },
  promptPlaceholder: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
  },
  promptPlus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeFab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  recentCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  recentTitle: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  recentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedList: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  feedHeader: {
    gap: 10,
    marginBottom: 4,
  },
  feedSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sortPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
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
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  feedCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  feedCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedTitle: { fontSize: 15.5, fontWeight: '700', lineHeight: 21, marginTop: 2 },
  feedDesc: { fontSize: 13, lineHeight: 19 },
  feedFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  clientMetaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  claimedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
