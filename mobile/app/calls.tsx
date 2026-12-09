import { useRouter } from 'expo-router';
import { ArrowLeft, PhoneCall, PhoneIncoming, PhoneOutgoing, Video } from 'lucide-react-native';
import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useCallsQuery } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { formatCallTimer, formatDate } from '@/utils/formatters';

export default function CallsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useCallsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);

  const calls = data?.calls || [];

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
          <Text style={[styles.title, { color: palette.text }]}>Call History</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            Audio &amp; video consultation call logs
          </Text>
        </View>
      </View>

      <FlatList
        data={calls}
        keyExtractor={(item: any, idx) => String(item.id || item._id || idx)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <QueryStateCard mode="loading" title="Loading call history..." />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load call history"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<PhoneCall size={24} color={palette.accent} />}
              title="No call history yet"
              description="Audio and video calls made inside consultation rooms are logged here."
            />
          )
        }
        renderItem={({ item }: { item: any }) => {
          const isOutgoing =
            user?.id && item.callerId && String(item.callerId) === String(user.id);
          const partnerName = isOutgoing
            ? item.calleeName || item.participantName || 'Participant'
            : item.callerName || item.participantName || 'Participant';

          return (
            <Pressable
              onPress={() => item.conversationId && router.push(`/chat/${item.conversationId}`)}
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <View style={[styles.iconWrap, { backgroundColor: palette.accentSoft }]}>
                {item.callType === 'video' ? (
                  <Video size={18} color={palette.accent} />
                ) : (
                  <PhoneCall size={18} color={palette.accent} />
                )}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800' }}>
                  {partnerName}
                </Text>
                <View style={styles.metaRow}>
                  {isOutgoing ? (
                    <PhoneOutgoing size={12} color={palette.accent} />
                  ) : (
                    <PhoneIncoming size={12} color={palette.success} />
                  )}
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {item.status || 'completed'} • {formatDate(item.createdAt)}
                  </Text>
                </View>
              </View>
              {item.durationSeconds ? (
                <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                  {formatCallTimer(item.durationSeconds)}
                </Text>
              ) : null}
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
  list: { padding: 16, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
