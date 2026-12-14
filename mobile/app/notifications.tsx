import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, CheckCircle, Clock, MessageSquare } from 'lucide-react-native';
import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import {
  useConversationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { AppNotification } from '@/types';
import { timeAgo } from '@/utils/formatters';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { data: notifications = [], isLoading, isError, error, refetch } = useNotificationsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: conversations = [] } = useConversationsQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllNotificationsReadMutation();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handlePress = (notif: AppNotification) => {
    if (!notif.isRead) {
      markRead.mutate(notif.id);
    }
    if (notif.conversationId) {
      router.push(`/chat/${notif.conversationId}`);
      return;
    }
    if (notif.thinkId) {
      const conv = conversations.find((c) => c.thinkId === notif.thinkId);
      if (conv) router.push(`/chat/${conv.id}`);
      else router.push(`/thought/${notif.thinkId}`);
    }
  };

  const renderIcon = (type: string) => {
    if (type === 'new_message') return <MessageSquare size={18} color={palette.accent} />;
    if (type === 'thought_matched') return <Clock size={18} color={palette.warning} />;
    if (
      [
        'consultant_accepted',
        'thought_accepted',
        'solution_received',
        'thought_answered',
        'thought_reply',
        'reply_received',
      ].includes(type)
    ) {
      return <CheckCircle size={18} color={palette.accent} />;
    }
    return <Bell size={18} color={palette.textSecondary} />;
  };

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
          <Text style={[styles.title, { color: palette.text }]}>{t('notificationsTitle')}</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            {unreadCount > 0 ? `${unreadCount} unread updates` : t('allCaughtUp')}
          </Text>
        </View>
        {unreadCount > 0 ? (
          <Pressable onPress={() => markAllRead.mutate()}>
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>
              {t('markAllRead')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <QueryStateCard mode="loading" title="Loading notifications..." />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load notifications"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<Bell size={24} color={palette.accent} />}
              title={t('noNotifTitle')}
              description={t('noNotifDesc')}
              actionLabel={t('goToHome')}
              onAction={() => router.replace('/(tabs)')}
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => handlePress(item)}
            style={[
              styles.card,
              {
                backgroundColor: item.isRead ? palette.card : palette.accentSoft,
                borderColor: item.isRead ? palette.border : palette.accent,
              },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: palette.surface }]}>
              {renderIcon(item.type)}
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.topRow}>
                <Text style={[styles.notifTitle, { color: palette.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>
                  {timeAgo(item.createdAt)}
                </Text>
              </View>
              <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                {item.message}
              </Text>
            </View>
            {!item.isRead ? (
              <View style={[styles.unreadDot, { backgroundColor: palette.accent }]} />
            ) : null}
          </Pressable>
        )}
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
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: { flex: 1, fontSize: 13.5, fontWeight: '800' },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
});
