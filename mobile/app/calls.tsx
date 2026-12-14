import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Video,
} from 'lucide-react-native';
import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useCallsQuery } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { CallRecord } from '@/types';
import { formatCallTimer, formatDate } from '@/utils/formatters';

export default function CallsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { activeCall, incomingCall, startCall } = useSocket();
  const { data, isLoading, isError, error, refetch } = useCallsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);

  const calls = data?.calls || [];
  const currentUserId = user?.id || user?._id;
  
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
          <Text style={[styles.title, { color: palette.text }]}>{t('callsTitle')}</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            {t('callsSubtitle')}
          </Text>
        </View>
      </View>

      <FlatList
        data={calls}
        keyExtractor={(item: CallRecord, idx) => String(item.id || item._id || idx)}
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
              title={t('noCallsTitle')}
              description={t('noCallsDesc')}
              actionLabel={t('openMessagesAction')}
              onAction={() => router.replace('/(tabs)/messages')}
            />
          )
        }
        renderItem={({ item }: { item: CallRecord }) => {
          const isOutgoing = Boolean(
            currentUserId && item.callerId && String(item.callerId) === String(currentUserId)
          );
          const partnerName = isOutgoing
            ? item.calleeName || item.participantName || 'Participant'
            : item.callerName || item.participantName || 'Participant';
          const partnerId = isOutgoing ? item.calleeId : item.callerId;
          const status = String(item.status || 'completed').toLowerCase();
          const isMissed = ['missed', 'no_answer', 'no-answer', 'unanswered'].includes(status);
          const statusLabel = isMissed
            ? 'Missed'
            : status === 'rejected' || status === 'declined'
              ? 'Declined'
              : status === 'busy'
                ? 'Busy'
                : status === 'failed'
                  ? 'Failed'
                  : status === 'ringing'
                    ? 'Ringing'
                    : status === 'completed' || status === 'ended'
                      ? 'Completed'
                      : status.charAt(0).toUpperCase() + status.slice(1);
          const statusColor = isMissed || status === 'rejected' || status === 'declined'
            ? palette.danger
            : isOutgoing
              ? palette.accent
              : palette.success;
          const canCallBack = Boolean(
            partnerId && (item.conversationId || item.thoughtId) && !activeCall && !incomingCall
          );

          return (
            <View
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Pressable
                onPress={() => item.conversationId && router.push(`/chat/${item.conversationId}`)}
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`Open chat with ${partnerName}, ${statusLabel} ${item.callType} call`}
              >
                <View style={[styles.iconWrap, { backgroundColor: palette.accentSoft }]}>
                  {item.callType === 'video' ? (
                    <Video size={18} color={palette.accent} />
                  ) : (
                    <PhoneCall size={18} color={palette.accent} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: palette.text, fontSize: 14, fontWeight: '800' }}>
                    {partnerName}
                  </Text>
                  <View style={styles.metaRow}>
                    {isOutgoing ? (
                      <PhoneOutgoing size={12} color={statusColor} />
                    ) : (
                      <PhoneIncoming size={12} color={statusColor} />
                    )}
                    <Text style={{ color: statusColor, fontSize: 11.5, fontWeight: '700' }}>
                      {statusLabel}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                      · {formatDate(item.createdAt) || 'Unknown time'}
                    </Text>
                  </View>
                </View>
                {item.durationSeconds != null && !isMissed ? (
                  <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                    {formatCallTimer(item.durationSeconds)}
                  </Text>
                ) : null}
              </Pressable>
              {canCallBack ? (
                <Pressable
                  onPress={() =>
                    startCall({
                      conversationId: item.conversationId,
                      thoughtId: item.thoughtId,
                      calleeId: partnerId,
                      participantName: partnerName,
                      participantAvatar: item.participantAvatar,
                      participantRole:
                        item.participantRole ||
                        (user?.role === 'client' ? 'consultant' : 'client'),
                      callType: item.callType === 'video' ? 'video' : 'audio',
                    })
                  }
                  style={[styles.callBackBtn, { backgroundColor: palette.accentSoft }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${partnerName} back`}
                >
                  <PhoneCall size={17} color={palette.accent} />
                </Pressable>
              ) : null}
            </View>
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
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  callBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
