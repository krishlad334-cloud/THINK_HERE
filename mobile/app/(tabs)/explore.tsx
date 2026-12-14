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
  Sparkles,
  Star,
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
import { JOB_INDUSTRIES, WORK_MODE_FILTERS } from '@/constants/jobsCatalog';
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
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { User } from '@/types';
import { formatDate } from '@/utils/formatters';
import { rankJobsByResume } from '@/utils/resumeAnalyzer';
import { isConsultantThought } from '@/utils/thoughtFilters';

const SKILL_CHIPS = [
  'All',
  'System Architecture',
  'Career Transition',
  'Go-To-Market',
  'UI/UX Design',
  'Resume ATS Overhaul',
];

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
  const [filterSkill, setFilterSkill] = useState('All');
  const [consQuery, setConsQuery] = useState('');

  const [selectedIndustry, setSelectedIndustry] = useState<string>('All Industries');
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
    return consultants.filter((c) => {
      if (filterSkill !== 'All' && !(c.skills || []).includes(filterSkill)) return false;
      if (consQuery.trim()) {
        const q = consQuery.toLowerCase();
        const hit =
          c.name?.toLowerCase().includes(q) ||
          (c.title || c.headline || '').toLowerCase().includes(q) ||
          (c.skills || []).some((s) => s.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [consultants, filterSkill, consQuery]);

  const filteredJobs = useMemo(() => {
    const q = jobQuery.trim().toLowerCase();
    return rankedJobs.filter((job) => {
      if (selectedIndustry !== 'All Industries' && job.industry !== selectedIndustry) return false;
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
  }, [rankedJobs, selectedIndustry, selectedWorkMode, jobQuery]);

  const handleBookConsultant = (consultant: User) => {
    const existingConv = conversations.find(
      (c) => String(c.consultantId) === String(consultant.id)
    );
    if (existingConv) {
      router.push(`/chat/${existingConv.id}`);
      return;
    }
    const matchingThought = thoughts.find(
      (t) =>
        String(t.assignedConsultantId) === String(consultant.id) ||
        t.assignedConsultantName === consultant.name
    );
    if (matchingThought) {
      router.push(`/thought/${matchingThought.id}`);
      return;
    }
    setPreferredConsultant(consultant);
    showToast(
      'Consultant Selected',
      `Tap the + button on Home to start a consultation with ${consultant.name}.`,
      'info'
    );
    router.push('/(tabs)');
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title={t('exploreTitle')} />

      <View style={styles.topControls}>
        <Text style={[styles.exploreIntro, { color: palette.textMuted }]} numberOfLines={2}>
          {t('exploreBannerText')}
        </Text>
        {/* Sub-navigation between Specialists & Jobs + Saved Solutions */}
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
                fontSize: 12.5,
                fontWeight: section === 'consultants' ? '800' : '600',
                color: section === 'consultants' ? palette.text : palette.textMuted,
              }}
            >
              {t('findSpecialists')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSection('jobs')}
            style={[styles.segmentBtn, section === 'jobs' && { backgroundColor: palette.surface }]}
          >
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: section === 'jobs' ? '800' : '600',
                color: section === 'jobs' ? palette.text : palette.textMuted,
              }}
            >
              {t('jobCareerHub')}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/saved-solutions')}
          style={[
            styles.savedBanner,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Bookmark size={16} color={BRAND_COLORS.accentYellow} />
          <Text style={{ flex: 1, color: palette.text, fontSize: 12, fontWeight: '700' }}>
            Saved solutions &amp; roadmaps
          </Text>
          <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>Open →</Text>
        </Pressable>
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
            <View style={{ gap: 10, marginBottom: 4 }}>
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
                  placeholder="Search consultants by skill or name..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.searchInput, { color: palette.text }]}
                />
                {consQuery ? (
                  <Pressable onPress={() => setConsQuery('')}>
                    <X size={16} color={palette.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {SKILL_CHIPS.map((skill) => {
                  const active = filterSkill === skill;
                  return (
                    <Pressable
                      key={skill}
                      onPress={() => setFilterSkill(skill)}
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
                        {skill}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <SkeletonCardList variant="consultant" count={3} />
            ) : isError ? (
              <QueryStateCard
                mode="error"
                title="Unable to load consultants"
                message={(error as Error)?.message}
                onRetry={() => { refetch(); }}
              />
            ) : (
              <EmptyState
                icon={<ShieldCheck size={24} color={palette.accent} />}
                title="No consultants match your filters"
                description="Try clearing your skill filter or tap + on Home to share your thought."
                actionLabel="Go to Home"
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
              <View style={styles.consHeader}>
                <UserAvatar
                  src={item.avatar}
                  name={item.name}
                  role="consultant"
                  size="lg"
                  rounded="xl"
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.consNameRow}>
                    <Text style={[styles.consName, { color: palette.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.isVerified ? <VerifiedBadge size="xs" /> : null}
                  </View>
                  <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={styles.ratingRow}>
                    <Star size={13} color="#f59e0b" fill="#f59e0b" />
                    <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '800' }}>
                      {item.rating || '5.0'}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      ({item.reviewsCount || 0}) • {item.location || 'Remote'}
                    </Text>
                  </View>
                </View>
              </View>

              {item.bio ? (
                <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }} numberOfLines={2}>
                  {item.bio}
                </Text>
              ) : null}

              <View style={styles.skillsWrap}>
                {(item.skills || []).slice(0, 3).map((skill, idx) => (
                  <View key={idx} style={[styles.skillBadge, { backgroundColor: palette.surfaceSecondary }]}>
                    <Text style={{ color: palette.textSecondary, fontSize: 10.5, fontWeight: '700' }}>
                      {skill}
                    </Text>
                  </View>
                ))}
                {(item.skills || []).length > 3 ? (
                  <View style={[styles.skillBadge, styles.skillMore, { borderColor: palette.border }]}>
                    <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '700' }}>
                      +{item.skills.length - 3}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={[styles.consFooter, { borderTopColor: palette.borderSubtle }]}>
                <View>
                  <Text style={[styles.rateVal, { color: palette.text }]}>
                    ${item.hourlyRate || 150}
                    <Text style={{ fontSize: 11, fontWeight: '500', color: palette.textMuted }}>
                      /hr • {item.responseTime || '< 2h'}
                    </Text>
                  </Text>
                </View>
                <AppButton
                  title="Book / Consult"
                  size="sm"
                  onPress={() => handleBookConsultant(item)}
                  leftIcon={<MessageSquare size={14} color={BRAND_COLORS.brandSecondary} />}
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
              {/* Resume Analyzer Banner */}
              <Pressable
                onPress={() => router.push('/jobs/resume')}
                style={[
                  styles.resumeBanner,
                  { backgroundColor: palette.primary },
                ]}
              >
                <View style={styles.resumeBannerIcon}>
                  <Upload size={20} color={BRAND_COLORS.brandSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>
                    {resumeProfile ? 'Resume Matched & Active' : 'Upload & Analyze Resume'}
                  </Text>
                  <Text style={{ color: '#cbd5e1', fontSize: 11.5, marginTop: 2 }}>
                    {resumeProfile
                      ? `${resumeProfile.skills.length} skills • ${recommendedCount} recommended jobs`
                      : 'Match across 21 industries with AI skill scoring'}
                  </Text>
                </View>
                <Sparkles size={18} color={BRAND_COLORS.brandSecondary} />
              </Pressable>

              {/* Search */}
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

              {/* Work Mode Chips */}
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
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: active ? palette.primaryText : palette.textSecondary,
                        }}
                      >
                        {mode}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Industry Chips */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {JOB_INDUSTRIES.map((ind) => {
                  const active = selectedIndustry === ind;
                  return (
                    <Pressable
                      key={ind}
                      onPress={() => setSelectedIndustry(ind)}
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
                          fontSize: 11,
                          fontWeight: '700',
                          color: active ? palette.accentText : palette.textMuted,
                        }}
                      >
                        {ind}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                Showing {Math.min(jobPageLimit, filteredJobs.length)} of {filteredJobs.length} roles
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Briefcase size={24} color={palette.accent} />}
              title="No jobs matched those filters"
              description="Reset your industry or work mode filter to explore all 21 sectors."
              actionLabel="Reset Filters"
              onAction={() => {
                setSelectedIndustry('All Industries');
                setSelectedWorkMode('All');
                setJobQuery('');
              }}
            />
          }
          ListFooterComponent={
            filteredJobs.length > jobPageLimit ? (
              <AppButton
                title={`Load More Jobs (${filteredJobs.length - jobPageLimit} remaining)`}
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
                <View style={[styles.catChip, { backgroundColor: palette.accentSoft }]}>
                  <Text style={{ color: palette.accentText, fontSize: 10.5, fontWeight: '700' }}>
                    {item.industry}
                  </Text>
                </View>
                <View style={[styles.matchBadge, { backgroundColor: palette.successSoft }]}>
                  <Text style={{ color: palette.success, fontSize: 10.5, fontWeight: '800' }}>
                    {item.matchPercentage} Match
                  </Text>
                </View>
              </View>

              <Text style={[styles.jobTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '700' }}>
                {item.company}
              </Text>

              <View style={styles.jobMeta}>
                <MapPin size={12} color={palette.textMuted} />
                <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                  {item.location} • {item.type} • {item.salary}
                </Text>
              </View>

              <Text style={{ color: palette.textSecondary, fontSize: 12, lineHeight: 17 }} numberOfLines={2}>
                {item.description}
              </Text>

              <View style={styles.skillsWrap}>
                {(item.skills || []).slice(0, 3).map((s, idx) => (
                  <View key={idx} style={[styles.skillBadge, { backgroundColor: palette.surfaceSecondary }]}>
                    <Text style={{ color: palette.textSecondary, fontSize: 10.5, fontWeight: '600' }}>
                      {s}
                    </Text>
                  </View>
                ))}
                {(item.skills || []).length > 3 ? (
                  <View style={[styles.skillBadge, styles.skillMore, { borderColor: palette.border }]}>
                    <Text style={{ color: palette.textMuted, fontSize: 10.5, fontWeight: '700' }}>
                      +{item.skills.length - 3}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.jobActions}>
                <Pressable
                  onPress={() => toggleSaveJob.mutate(item.id)}
                  style={[
                    styles.saveJobBtn,
                    {
                      borderColor: item.isSaved ? BRAND_COLORS.accentYellow : palette.border,
                      backgroundColor: item.isSaved ? palette.warningSoft : palette.surface,
                    },
                  ]}
                >
                  <Bookmark
                    size={16}
                    color={item.isSaved ? '#d97706' : palette.textMuted}
                    fill={item.isSaved ? '#d97706' : 'none'}
                  />
                </Pressable>

                <AppButton
                  title={item.isApplied ? 'Applied ✓' : 'Easy Apply'}
                  variant={item.isApplied ? 'outline' : 'primary'}
                  disabled={Boolean(item.isApplied)}
                  size="sm"
                  onPress={() => router.push(`/jobs/apply/${item.id}`)}
                  leftIcon={<FileText size={14} color={item.isApplied ? palette.success : BRAND_COLORS.brandSecondary} />}
                  style={{ flex: 1 }}
                />
              </View>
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
    () => thoughts.filter((t) => isConsultantThought(t, user)),
    [thoughts, user]
  );

  const completedConsultations = useMemo(
    () =>
      myConsultations.filter(
        (t) => t.status === 'resolved' || t.status === 'answered' || t.status === 'closed'
      ),
    [myConsultations]
  );

  const hourlyRate = Number(user?.hourlyRate) || 150;
  const estimatedRevenue = completedConsultations.length * hourlyRate;

  const domainBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    myConsultations.forEach((t) => {
      const cat = t.category || 'General Consultation';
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
    completedConsultations.forEach((t) => {
      const src = t.updatedAt || t.createdAt;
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
      <AppHeader title="Earnings & Analytics" />

      <ScrollView
        contentContainerStyle={styles.analyticsScroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
      >
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>EST. REVENUE</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>
              ${estimatedRevenue.toLocaleString()}
            </Text>
            <View style={styles.kpiMeta}>
              <TrendingUp size={13} color={palette.accent} />
              <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '700' }}>
                {completedConsultations.length} completed
              </Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>ENGAGEMENTS</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>{myConsultations.length}</Text>
            <View style={styles.kpiMeta}>
              <Clock size={13} color="#f59e0b" />
              <Text style={{ color: palette.textSecondary, fontSize: 11, fontWeight: '600' }}>
                SLA {user?.responseTime || '< 2h'}
              </Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>RATING</Text>
            <Text style={[styles.kpiVal, { color: palette.text }]}>
              {user?.rating || 5.0}{' '}
              <Text style={{ fontSize: 13, color: palette.textMuted }}>/ 5</Text>
            </Text>
            <View style={styles.kpiMeta}>
              <Star size={13} color="#f59e0b" fill="#f59e0b" />
              <Text style={{ color: '#d97706', fontSize: 11, fontWeight: '700' }}>
                {user?.reviewsCount || 0} reviews
              </Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>HOURLY RATE</Text>
            <Text style={[styles.kpiVal, { color: palette.accent }]}>${hourlyRate}</Text>
            <View style={styles.kpiMeta}>
              <Users size={13} color={palette.textSecondary} />
              <Text style={{ color: palette.textSecondary, fontSize: 11, fontWeight: '600' }}>
                Standard tier
              </Text>
            </View>
          </View>
        </View>

        {/* 6-Month Chart */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={[styles.chartTitle, { color: palette.text }]}>
                Monthly Earnings Velocity
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                Completed consultations (last 6 months)
              </Text>
            </View>
            <BarChart3 size={20} color={palette.accent} />
          </View>

          <View style={styles.barsContainer}>
            {monthlyData.map((d) => {
              const pct = d.earnings > 0 ? Math.max(14, Math.round((d.earnings / maxEarnings) * 100)) : 8;
              return (
                <View key={d.key} style={styles.barCol}>
                  <Text style={{ color: palette.textMuted, fontSize: 10, fontWeight: '700' }}>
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
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: '800' }}>
                    {d.month}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Domain Breakdown */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.chartTitle, { color: palette.text }]}>Consultations by Domain</Text>
          {domainBreakdown.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, paddingVertical: 12 }}>
              Claim client OverThinks to populate domain analytics.
            </Text>
          ) : (
            <View style={{ gap: 12, marginTop: 6 }}>
              {domainBreakdown.map((item) => (
                <View key={item.name} style={{ gap: 5 }}>
                  <View style={styles.domainRow}>
                    <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '700' }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>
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

        {/* Completed List */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.chartTitle, { color: palette.text }]}>
            Completed Consultations ({completedConsultations.length})
          </Text>
          {completedConsultations.length === 0 ? (
            <Text style={{ color: palette.textMuted, fontSize: 12.5, paddingVertical: 10 }}>
              No completed consultations yet. Deliver a solution reply to record one here.
            </Text>
          ) : (
            <View style={{ gap: 10, marginTop: 6 }}>
              {completedConsultations.map((row) => (
                <View
                  key={row.id}
                  style={[styles.completedRow, { borderTopColor: palette.borderSubtle }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '800' }} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      {row.clientName} • {formatDate(row.updatedAt || row.createdAt)}
                    </Text>
                  </View>
                  <View style={styles.completedRight}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '900' }}>
                      ${hourlyRate}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <CheckCircle size={11} color={palette.accent} />
                      <Text style={{ color: palette.accent, fontSize: 10.5, fontWeight: '700' }}>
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
    paddingTop: 10,
    gap: 8,
  },
  exploreIntro: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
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
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    paddingBottom: 28,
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
  chipsRow: { gap: 7, paddingVertical: 1 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 32,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 9,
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
  consName: { fontSize: 15.5, fontWeight: '800', flexShrink: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  skillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  skillMore: { backgroundColor: 'transparent', borderWidth: 1 },
  consFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  rateVal: { fontSize: 16, fontWeight: '900' },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.xl,
  },
  resumeBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  matchBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  jobTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 21 },
  jobMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  jobActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveJobBtn: {
    width: 40,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  kpiLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  kpiVal: { fontSize: 24, fontWeight: '900' },
  kpiMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartTitle: { fontSize: 15.5, fontWeight: '800' },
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
