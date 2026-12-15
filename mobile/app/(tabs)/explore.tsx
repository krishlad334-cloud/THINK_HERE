import { useRouter } from 'expo-router';
import {
  BarChart3,
  Bookmark,
  Briefcase,
  CheckCircle,
  Clock,
  FileText,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  TrendingUp,
  Upload,
  Users,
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
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { WORK_MODE_FILTERS } from '@/constants/jobsCatalog';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import {
  useConsultantsQuery,
  useConversationsQuery,
  useSyncedJobs,
  useThoughtsQuery,
  useToggleSaveJobMutation,
} from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { User } from '@/types';
import { formatDate } from '@/utils/formatters';
import { rankJobsByResume } from '@/utils/resumeAnalyzer';
import { isConsultantThought } from '@/utils/thoughtFilters';

export default function ExploreOrAnalyticsTab() {
  const { role } = useAuth();
  const isStaff = role === 'consultant' || role === 'admin';
  return isStaff ? <ConsultantAnalyticsView /> : <ClientExploreHub />;
}

function ClientExploreHub() {
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user, setPreferredConsultant } = useAuth();
  const { showToast } = useToast();
  const { data: consultants = [], isLoading, isError, error, refetch } = useConsultantsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: thoughts = [] } = useThoughtsQuery();
  const { data: conversations = [] } = useConversationsQuery();
  const syncedJobs = useSyncedJobs();
  const toggleSaveJob = useToggleSaveJobMutation();

  const [section, setSection] = useState<'consultants' | 'jobs'>('consultants');
  const [consQuery, setConsQuery] = useState('');

  const [selectedWorkMode, setSelectedWorkMode] = useState<string>('All');
  const [jobQuery, setJobQuery] = useState('');
  const [jobPageLimit, setJobPageLimit] = useState(15);

  const resumeProfile = user?.resumeProfile || null;
  const rankedJobs = useMemo(
    () => rankJobsByResume(syncedJobs, resumeProfile),
    [syncedJobs, resumeProfile]
  );
  const recommendedCount = useMemo(
    () => rankedJobs.filter((j) => j.isRecommended).length,
    [rankedJobs]
  );

  const filteredConsultants = useMemo(() => {
    const q = consQuery.trim().toLowerCase();
    if (!q) return consultants;
    return consultants.filter((c) => {
      return (
        c.name?.toLowerCase().includes(q) ||
        (c.title || c.headline || '').toLowerCase().includes(q) ||
        (c.skills || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [consultants, consQuery]);

  const filteredJobs = useMemo(() => {
    const q = jobQuery.trim().toLowerCase();
    return rankedJobs.filter((job) => {
      if (selectedWorkMode === 'Recommended' && !job.isRecommended) return false;
      if (selectedWorkMode === 'Remote' && !job.location.toLowerCase().includes('remote')) return false;
      if (selectedWorkMode === 'Hybrid' && !job.location.toLowerCase().includes('hybrid')) return false;
      if (selectedWorkMode === 'Full-time' && !job.type.toLowerCase().includes('full-time')) return false;
      if (selectedWorkMode === 'Saved' && !job.isSaved) return false;
      if (selectedWorkMode === 'Applied' && !job.isApplied) return false;

      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.industry.toLowerCase().includes(q) ||
        (job.skills || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [rankedJobs, selectedWorkMode, jobQuery]);

  const handleBookConsultant = (consultant: User) => {
    const existingConv = conversations.find(
      (c) => String(c.consultantId) === String(consultant.id)
    );
    if (existingConv) {
      router.push(`/chat/${existingConv.id}`);
      return;
    }
    const matchingThought = thoughts.find(
      (item) =>
        String(item.assignedConsultantId) === String(consultant.id) ||
        item.assignedConsultantName === consultant.name
    );
    if (matchingThought) {
      router.push(`/thought/${matchingThought.id}`);
      return;
    }
    setPreferredConsultant(consultant);
    showToast(
      'Consultant Selected',
      `Tap the + button to start a consultation with ${consultant.name}.`,
      'info'
    );
    router.push('/thought/new');
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title={t('exploreTitle')} />

      <View style={styles.topControls}>
        <View
          style={[
            styles.segmentRow,
            { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
          ]}
        >
          <Pressable
            onPress={() => setSection('consultants')}
            style={[styles.segmentBtn, section === 'consultants' && { backgroundColor: palette.surface }]}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: section === 'consultants' ? '700' : '500',
                color: section === 'consultants' ? palette.text : palette.textMuted,
              }}
            >
              Specialists
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSection('jobs')}
            style={[styles.segmentBtn, section === 'jobs' && { backgroundColor: palette.surface }]}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: section === 'jobs' ? '700' : '500',
                color: section === 'jobs' ? palette.text : palette.textMuted,
              }}
            >
              Jobs
            </Text>
          </Pressable>
        </View>
      </View>

      {section === 'consultants' ? (
        <FlatList
          data={filteredConsultants}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
          }
          ListHeaderComponent={
            <View style={styles.searchRow}>
              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Search size={17} color={palette.textMuted} />
                <TextInput
                  value={consQuery}
                  onChangeText={setConsQuery}
                  placeholder="Search specialists..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                />
                {consQuery ? (
                  <Pressable onPress={() => setConsQuery('')}>
                    <X size={16} color={palette.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={() => router.push('/saved-solutions')}
                style={[
                  styles.savedIconBtn,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
                accessibilityLabel="Saved Solutions"
              >
                <Bookmark size={18} color={palette.textSecondary} />
              </Pressable>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <SkeletonCardList variant="consultant" count={3} />
            ) : isError ? (
              <QueryStateCard
                mode="error"
                title="Unable to load specialists"
                message={(error as Error)?.message}
                onRetry={() => { refetch(); }}
              />
            ) : (
              <EmptyState
                icon={<ShieldCheck size={22} color={palette.accent} />}
                title="No specialists found"
                description="Try another name or specialty."
                actionLabel="Clear Search"
                onAction={() => setConsQuery('')}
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
              <View style={styles.consHeader}>
                <UserAvatar
                  src={item.avatar}
                  name={item.name}
                  role="consultant"
                  size="md"
                  rounded="xl"
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.consNameRow}>
                    <Text style={[styles.consName, { color: palette.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.isVerified ? <VerifiedBadge size="xs" /> : null}
                  </View>
                  <Text style={{ color: palette.textSecondary, fontSize: 12.5, fontWeight: '500' }} numberOfLines={1}>
                    {item.title || item.headline || 'Specialist'}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {item.location || 'Remote'} · Replies {item.responseTime || '< 2h'}
                  </Text>
                </View>
              </View>

              <View style={[styles.consFooter, { borderTopColor: palette.borderSubtle }]}>
                <Text style={[styles.rateVal, { color: palette.text }]}>
                  ${item.hourlyRate || 150}
                  <Text style={{ fontSize: 12, fontWeight: '500', color: palette.textMuted }}>
                    /hr
                  </Text>
                </Text>
                <AppButton
                  title="Consult"
                  size="sm"
                  onPress={() => handleBookConsultant(item)}
                  leftIcon={<MessageSquare size={14} color={palette.primaryText} />}
                />
              </View>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={filteredJobs.slice(0, jobPageLimit)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 4 }}>
              <Pressable
                onPress={() => router.push('/jobs/resume')}
                style={[
                  styles.resumeRow,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={[styles.resumeIcon, { backgroundColor: palette.surfaceSecondary }]}>
                  <Upload size={17} color={palette.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '700' }}>
                    {resumeProfile ? 'Resume Active' : 'Upload Resume'}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {resumeProfile
                      ? `${resumeProfile.skills.length} skills · ${recommendedCount} matches`
                      : 'Match skills to open jobs'}
                  </Text>
                </View>
                <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '700' }}>
                  {resumeProfile ? 'Edit' : 'Upload'}
                </Text>
              </Pressable>

              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Search size={17} color={palette.textMuted} />
                <TextInput
                  value={jobQuery}
                  onChangeText={setJobQuery}
                  placeholder="Search jobs, companies, skills..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                />
                {jobQuery ? (
                  <Pressable onPress={() => setJobQuery('')}>
                    <X size={16} color={palette.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {WORK_MODE_FILTERS.map((mode) => {
                  const active = selectedWorkMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => setSelectedWorkMode(mode)}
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
                        {mode}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Briefcase size={22} color={palette.accent} />}
              title="No matching jobs"
              description="Reset your filter or search query to see more roles."
              actionLabel="Reset Filters"
              onAction={() => {
                setSelectedWorkMode('All');
                setJobQuery('');
              }}
            />
          }
          ListFooterComponent={
            filteredJobs.length > jobPageLimit ? (
              <AppButton
                title={`Load More (${filteredJobs.length - jobPageLimit} more)`}
                variant="outline"
                onPress={() => setJobPageLimit((p) => p + 15)}
                fullWidth
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={styles.jobTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.jobTitle, { color: palette.text }]}>{item.title}</Text>
                  <Text style={{ color: palette.textSecondary, fontSize: 12.5, fontWeight: '600' }}>
                    {item.company} · {item.industry}
                  </Text>
                </View>
                <Pressable
                  onPress={() => toggleSaveJob.mutate(item.id)}
                  hitSlop={8}
                  style={styles.bookmarkBtn}
                >
                  <Bookmark
                    size={17}
                    color={item.isSaved ? palette.accent : palette.textMuted}
                    fill={item.isSaved ? palette.accent : 'none'}
                  />
                </Pressable>
              </View>

              <View style={styles.jobMeta}>
                <MapPin size={12} color={palette.textMuted} />
                <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
                  {item.location} · {item.salary} · {item.matchPercentage} match
                </Text>
              </View>

              <AppButton
                title={item.isApplied ? 'Applied' : 'Apply'}
                variant={item.isApplied ? 'outline' : 'primary'}
                disabled={Boolean(item.isApplied)}
                size="sm"
                onPress={() => router.push(`/jobs/apply/${item.id}`)}
                leftIcon={
                  <FileText
                    size={14}
                    color={item.isApplied ? palette.textSecondary : palette.primaryText}
                  />
                }
              />
            </View>
          )}
        />
      )}
    </View>
  );
}

function ConsultantAnalyticsView() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { data: thoughts = [], refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const [referenceDate] = useState(() => new Date());

  const myConsultations = useMemo(
    () => thoughts.filter((item) => isConsultantThought(item, user)),
    [thoughts, user]
  );

  const completedConsultations = useMemo(
    () =>
      myConsultations.filter(
        (item) => item.status === 'resolved' || item.status === 'answered' || item.status === 'closed'
      ),
    [myConsultations]
  );

  const hourlyRate = Number(user?.hourlyRate) || 150;
  const estimatedRevenue = completedConsultations.length * hourlyRate;

  const domainBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    myConsultations.forEach((item) => {
      const cat = item.category || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const total = myConsultations.length || 1;
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / total) * 100),
      }));
  }, [myConsultations]);

  const monthlyData = useMemo(() => {
    const months: { key: string; month: string; earnings: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        month: d.toLocaleString('en-US', { month: 'short' }),
        earnings: 0,
      });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    completedConsultations.forEach((item) => {
      const src = item.updatedAt || item.createdAt;
      if (!src) return;
      const dt = new Date(src);
      const bucket = byKey.get(`${dt.getFullYear()}-${dt.getMonth()}`);
      if (bucket) bucket.earnings += hourlyRate;
    });
    return months;
  }, [completedConsultations, hourlyRate, referenceDate]);

  const maxEarnings = Math.max(hourlyRate, ...monthlyData.map((d) => d.earnings));

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title="Analytics" />

      <ScrollView
        contentContainerStyle={styles.analyticsScroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
      >
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Revenue</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>
              ${estimatedRevenue.toLocaleString()}
            </Text>
            <View style={styles.kpiMeta}>
              <TrendingUp size={13} color={palette.accent} />
              <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                {completedConsultations.length} completed
              </Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Sessions</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>{myConsultations.length}</Text>
            <View style={styles.kpiMeta}>
              <Clock size={13} color={palette.textMuted} />
              <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                Response {user?.responseTime || '< 2h'}
              </Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Rating</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>
              {user?.rating || 5.0}
              <Text style={{ fontSize: 13, color: palette.textMuted }}> / 5</Text>
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '600', marginTop: 2 }}>
              {user?.reviewsCount || 0} reviews
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Hourly Rate</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>${hourlyRate}</Text>
            <View style={styles.kpiMeta}>
              <Users size={13} color={palette.textMuted} />
              <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                Standard tier
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={[styles.chartTitle, { color: palette.text }]}>
                Monthly Earnings
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Last 6 months
              </Text>
            </View>
            <BarChart3 size={19} color={palette.textMuted} />
          </View>

          <View style={styles.barsContainer}>
            {monthlyData.map((d) => {
              const pct = d.earnings > 0 ? Math.max(14, Math.round((d.earnings / maxEarnings) * 100)) : 8;
              return (
                <View key={d.key} style={styles.barCol}>
                  <Text style={{ color: palette.textMuted, fontSize: 10, fontWeight: '600' }}>
                    ${d.earnings}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: palette.surfaceSecondary }]}>
                    <View
                      style={[
                        styles.barFill,
                        { height: `${pct}%`, backgroundColor: palette.accent },
                      ]}
                    />
                  </View>
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: '700' }}>
                    {d.month}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.chartTitle, { color: palette.text }]}>By Domain</Text>
          {domainBreakdown.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, paddingVertical: 10 }}>
              Accept client requests to populate domain breakdown.
            </Text>
          ) : (
            <View style={{ gap: 12, marginTop: 6 }}>
              {domainBreakdown.map((item) => (
                <View key={item.name} style={{ gap: 5 }}>
                  <View style={styles.domainRow}>
                    <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                      {item.percentage}% ({item.count})
                    </Text>
                  </View>
                  <View style={[styles.domainTrack, { backgroundColor: palette.surfaceSecondary }]}>
                    <View
                      style={[
                        styles.domainFill,
                        { width: `${item.percentage}%`, backgroundColor: palette.primary },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.chartTitle, { color: palette.text }]}>
            Completed ({completedConsultations.length})
          </Text>
          {completedConsultations.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, paddingVertical: 8 }}>
              No completed consultations yet.
            </Text>
          ) : (
            <View style={{ gap: 10, marginTop: 6 }}>
              {completedConsultations.map((row) => (
                <View
                  key={row.id}
                  style={[styles.completedRow, { borderTopColor: palette.borderSubtle }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                      {row.clientName} · {formatDate(row.updatedAt || row.createdAt)}
                    </Text>
                  </View>
                  <View style={styles.completedRight}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '800' }}>
                      ${hourlyRate}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <CheckCircle size={11} color={palette.accent} />
                      <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {row.status}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  segmentRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5 },
  savedIconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 13,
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
  consHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  consNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  consName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  consFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  rateVal: { fontSize: 15.5, fontWeight: '800' },
  resumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  resumeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  bookmarkBtn: {
    padding: 4,
  },
  jobTitle: { fontSize: 15.5, fontWeight: '700', lineHeight: 21 },
  jobMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  analyticsScroll: { padding: 16, gap: 12, paddingBottom: 28 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.5%',
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  kpiVal: { fontSize: 22, fontWeight: '800' },
  kpiMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartTitle: { fontSize: 15.5, fontWeight: '700' },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    paddingTop: 14,
    gap: 8,
  },
  barCol: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  barTrack: {
    flex: 1,
    width: '72%',
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: 10,
  },
  domainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  domainTrack: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
  },
  domainFill: {
    height: '100%',
    borderRadius: 99,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  completedRight: {
    alignItems: 'flex-end',
  },
});
