import { useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, Bookmark } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useThoughtsQuery, useToggleSaveThoughtMutation } from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { isClientThought } from '@/utils/thoughtFilters';

export default function SavedSolutionsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { data: thoughts = [], isLoading, isError, error, refetch } = useThoughtsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const toggleSave = useToggleSaveThoughtMutation();

  const savedThoughts = useMemo(
    () => thoughts.filter((t) => t.isSaved && isClientThought(t, user)),
    [thoughts, user]
  );

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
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
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: palette.text }]}>{t('savedSolutions')}</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            {t('savedSolutionsSubtitle')}
          </Text>
        </View>
      </View>

      <FlatList
        data={savedThoughts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <QueryStateCard mode="loading" title="Loading saved solutions..." />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load saved solutions"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<Bookmark size={24} color={BRAND_COLORS.accentYellow} />}
              title={t('noSavedTitle')}
              description={t('noSavedDesc')}
              actionLabel={t('browseThoughtsAction')}
              onAction={() => router.replace('/(tabs)/thoughts')}
            />
          )
        }
        renderItem={({ item }) => {
          const latestSol = item.solutions?.[0] || null;
          const authorName =
            latestSol?.author?.name || item.assignedConsultantName || 'OverThink Specialist';
          const authorAvatar =
            latestSol?.author?.avatar || item.assignedConsultantAvatar || null;
          const summaryText =
            latestSol?.executiveSummary || item.aiResponse || item.description;

          return (
            <Pressable
              onPress={() => router.push(`/thought/${item.id}`)}
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <View style={styles.topRow}>
                <View style={[styles.catChip, { backgroundColor: palette.accentSoft }]}>
                  <Text style={{ color: palette.accentText, fontSize: 10.5, fontWeight: '700' }}>
                    {item.category}
                  </Text>
                </View>
                <Pressable onPress={() => toggleSave.mutate(item.id)} hitSlop={8}>
                  <Bookmark size={18} color="#d97706" fill="#d97706" />
                </Pressable>
              </View>

              <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>

              <View style={[styles.summaryBox, { backgroundColor: palette.surfaceSecondary }]}>
                <View style={styles.authorRow}>
                  <UserAvatar src={authorAvatar} name={authorName} role="consultant" size="xs" />
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '800' }}>
                    {authorName}
                  </Text>
                </View>
                <Text style={{ color: palette.textSecondary, fontSize: 12 }} numberOfLines={2}>
                  {summaryText}
                </Text>
              </View>

              <View style={styles.footerRow}>
                <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                  {item.solutions?.length || 0} solution(s) attached
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: palette.accent, fontSize: 12.5, fontWeight: '800' }}>
                    Open Roadmap
                  </Text>
                  <ArrowRight size={14} color={palette.accent} />
                </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: { padding: 6 },
  title: { fontSize: 18, fontWeight: '900' },
  list: { padding: 16, gap: 12 },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 21 },
  summaryBox: { padding: 12, borderRadius: RADII.md, gap: 6 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
