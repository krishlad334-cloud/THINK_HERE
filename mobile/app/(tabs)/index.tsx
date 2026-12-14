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
import { THOUGHT_CATEGORIES } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import {
  useAcceptThoughtMutation,
  useConversationsQuery,
  useThoughtsQuery,
} from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Thought } from '@/types';
import { formatDate, timeAgo } from '@/utils/formatters';
import { triggerLightHaptic } from '@/utils/haptics';
import { doesCategoryMatchFilter } from '@/utils/normalizers';
import { isClientThought, isConsultantThought } from '@/utils/thoughtFilters';

const CONSULTANT_STATUS_TABS = [
  'Pending',
  'All',
  'My Accepted',
  'Accepted',
  'In Progress',
  'Answered',
  'Resolved',
  'AI Fallback',
  'Closed',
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
    () => thoughts.filter((t) => isClientThought(t, user)),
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
        <View
          style={[
            styles.heroCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.heroTitle, { color: palette.text }]}>
            {t('homeGreetingPrefix')} {firstName}?
          </Text>
          <Text style={[styles.heroSub, { color: palette.textMuted }]}>
            {t('homeTapPlus')}
          </Text>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              router.push('/thought/new');
            }}
            style={({ pressed }) => [
              styles.heroCta,
              { backgroundColor: BRAND_COLORS.brandPrimary, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <Plus size={16} color={BRAND_COLORS.brandSecondary} />
            <Text style={styles.heroCtaText}>{t('askSpecialistCta')}</Text>
            <ArrowRight size={15} color={BRAND_COLORS.brandSecondary} />
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{t('recentActivity')}</Text>
          {myThoughts.length > 0 ? (
            <Pressable onPress={() => router.push('/(tabs)/thoughts')}>
              <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '700' }}>
                {t('viewAll')}
              </Text>
            </Pressable>
          ) : null}
        </View>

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
            icon={<Lightbulb size={24} color={palette.accent} />}
            title={t('noThoughtsYet')}
            description={t('noThoughtsHint')}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {myThoughts.slice(0, 6).map((thought) => (
              <Pressable
                key={thought.id}
                onPress={() => openChatOrDetail(thought)}
                style={[
                  styles.recentCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={styles.recentTop}>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                    {timeAgo(thought.createdAt)}
                  </Text>
                  <StatusBadge status={thought.status} pendingLabel={t('matchingSpecialist')} />
                </View>
                <Text style={[styles.recentTitle, { color: palette.text }]} numberOfLines={2}>
                  {thought.title}
                </Text>
                <View style={styles.recentBottom}>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {thought.assignedConsultantName
                      ? `Consultant: ${thought.assignedConsultantName}`
                      : t('matchingDesc')}
                  </Text>
                  <ArrowRight size={15} color={palette.accent} />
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
        <Plus size={26} color={BRAND_COLORS.brandSecondary} />
      </Pressable>
    </View>
  );
}

function ConsultantFeedView() {
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();
  const acceptMutation = useAcceptThoughtMutation();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<string>('Pending');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'urgent'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const availableCount = thoughts.filter(
    (t) => t.status === 'pending' || t.status === 'pending_human'
  ).length;

  const filtered = useMemo(() => {
    return thoughts
      .filter((t) => {
        if (!doesCategoryMatchFilter(t, selectedCategory)) return false;

        if (filterStatus === 'My Accepted') {
          if (!isConsultantThought(t, user)) return false;
        } else if (filterStatus === 'Pending') {
          if (t.status !== 'pending' && t.status !== 'pending_human') return false;
        } else if (filterStatus === 'Accepted') {
          if (t.status !== 'accepted') return false;
        } else if (filterStatus === 'In Progress') {
          if (t.status !== 'in_progress') return false;
        } else if (filterStatus === 'Answered') {
          if (t.status !== 'answered') return false;
        } else if (filterStatus === 'Resolved') {
          if (t.status !== 'resolved') return false;
        } else if (filterStatus === 'AI Fallback') {
          if (t.status !== 'ai_fallback') return false;
        } else if (filterStatus === 'Closed') {
          if (t.status !== 'closed') return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const hit =
            t.id?.toLowerCase().includes(q) ||
            t.title?.toLowerCase().includes(q) ||
            t.description?.toLowerCase().includes(q) ||
            t.category?.toLowerCase().includes(q) ||
            t.clientName?.toLowerCase().includes(q);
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
  }, [thoughts, selectedCategory, filterStatus, searchQuery, sortBy, user]);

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
      <AppHeader title="Available OverThinks" />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.feedList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListHeaderComponent={
          <View style={styles.feedHeader}>
            {/* Stats Banner */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: palette.warningSoft, borderColor: palette.warning }]}>
                <Text style={[styles.statVal, { color: palette.warning }]}>{availableCount}</Text>
                <Text style={[styles.statLabel, { color: palette.textSecondary }]}>Available</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={[styles.statVal, { color: palette.text }]}>{thoughts.length}</Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>Total Queue</Text>
              </View>
              <Pressable
                onPress={() =>
                  setSortBy((prev) =>
                    prev === 'latest' ? 'urgent' : prev === 'urgent' ? 'oldest' : 'latest'
                  )
                }
                style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}
              >
                <Text style={[styles.sortVal, { color: palette.accent }]}>
                  {sortBy === 'latest' ? 'Latest' : sortBy === 'urgent' ? 'Urgent' : 'Oldest'}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>Tap Sort</Text>
              </Pressable>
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
                placeholder="Search by #ID, keyword, client name..."
                placeholderTextColor={palette.textMuted}
                style={[styles.searchInput, { color: palette.text }]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {/* Status Chips */}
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
                        fontWeight: '700',
                        color: active ? palette.primaryText : palette.textSecondary,
                      }}
                    >
                      {status}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Category Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {['All', ...THOUGHT_CATEGORIES].map((cat) => {
                const active = selectedCategory === cat;
                const count =
                  cat === 'All'
                    ? thoughts.length
                    : thoughts.filter((t) => doesCategoryMatchFilter(t, cat)).length;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.accentSoft : palette.surface,
                        borderColor: active ? palette.accent : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: active ? palette.accentText : palette.textMuted,
                      }}
                    >
                      {cat} ({count})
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
              icon={<FileSearch size={24} color={palette.accent} />}
              title="No client submissions match"
              description="Adjust your status or category filter to view more client OverThinks."
              actionLabel="Reset Filters"
              onAction={() => {
                setSelectedCategory('All');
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
            <View
              style={[
                styles.feedCard,
                {
                  backgroundColor: palette.card,
                  borderColor: isClaimedByMe ? palette.accent : palette.border,
                },
              ]}
            >
              <View style={styles.feedCardTop}>
                <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>
                  #{item.id.slice(-6)} • {item.category}
                </Text>
                <StatusBadge status={item.status} pendingLabel="Available" />
              </View>

              <Pressable onPress={() => router.push(`/thought/${item.id}`)}>
                <Text style={[styles.feedTitle, { color: palette.text }]}>{item.title}</Text>
                <Text style={[styles.feedDesc, { color: palette.textSecondary }]} numberOfLines={3}>
                  {item.description}
                </Text>
              </Pressable>

              <View style={styles.clientMetaRow}>
                <UserAvatar src={item.clientAvatar} name={item.clientName} role="client" size="xs" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                    {item.clientName}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                    {formatDate(item.createdAt)} • {item.urgency}
                  </Text>
                </View>
                {item.attachments?.length > 0 ? (
                  <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '700' }}>
                    {item.attachments.length} file(s)
                  </Text>
                ) : null}
              </View>

              <View style={styles.feedActions}>
                <AppButton
                  title="Details"
                  variant="outline"
                  size="sm"
                  onPress={() => router.push(`/thought/${item.id}`)}
                />
                {isPending ? (
                  <AppButton
                    title={acceptingId === item.id ? 'Accepting...' : 'Accept OverThink'}
                    size="sm"
                    loading={acceptingId === item.id}
                    onPress={() => handleAccept(item)}
                    leftIcon={<CheckCircle2 size={15} color={BRAND_COLORS.brandSecondary} />}
                    style={{ flex: 1 }}
                  />
                ) : isClaimedByMe ? (
                  <AppButton
                    title="Consultation Chat"
                    variant="accent"
                    size="sm"
                    onPress={() => handleOpenChat(item)}
                    leftIcon={<MessageSquare size={15} color="#020617" />}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <View style={[styles.claimedPill, { backgroundColor: palette.surfaceSecondary }]}>
                    <Lock size={13} color={palette.textMuted} />
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                      Claimed by {item.assignedConsultantName || 'Consultant'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clientScroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 96,
  },
  homeFab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  heroCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  heroPill: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroPillText: { fontSize: 11, fontWeight: '800' },
  heroTitle: { fontSize: 22, fontWeight: '900', lineHeight: 28 },
  heroSub: { fontSize: 13, lineHeight: 19 },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: RADII.lg,
    alignSelf: 'flex-start',
  },
  heroCtaText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: BRAND_COLORS.brandSecondary,
  },
  quickBox: {
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: 12,
    marginTop: 4,
    gap: 10,
  },
  quickInput: {
    fontSize: 14,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  quickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 2,
  },
  statVal: { fontSize: 20, fontWeight: '900' },
  sortVal: { fontSize: 15, fontWeight: '900', paddingVertical: 3 },
  statLabel: { fontSize: 11, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 16, fontWeight: '900' },
  startersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  starterCard: {
    width: '48.5%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  starterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  starterIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starterTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
  },
  starterPrompt: {
    fontSize: 11,
    lineHeight: 15,
  },
  recentCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  recentTitle: { fontSize: 14.5, fontWeight: '800', lineHeight: 20 },
  recentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  feedCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  feedCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 21, marginBottom: 4 },
  feedDesc: { fontSize: 13, lineHeight: 19 },
  clientMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
  },
  feedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
  },
  claimedPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADII.md,
  },
});
