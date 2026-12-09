import { useRouter } from 'expo-router';
import { MessageSquare, PhoneCall, Search, X } from 'lucide-react-native';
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
import { AppHeader } from '@/components/AppHeader';
import { EmptyState } from '@/components/EmptyState';
import { QueryStateCard } from '@/components/QueryStateCard';
import { SkeletonCardList } from '@/components/SkeletonCard';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useConversationsQuery, useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { timeAgo } from '@/utils/formatters';

export default function MessagesTab() {
  const router = useRouter();
  const { palette } = useTheme();
  const { user, role } = useAuth();
  const { isUserOnline, typingByConv, isSocketConnected } = useSocket();
  const { data: conversations = [], isLoading, isError, error, refetch } = useConversationsQuery();
  const { refreshing, onRefresh } = useManualRefresh(refetch);
  const { data: thoughts = [] } = useThoughtsQuery();

  const [searchQuery, setSearchQuery] = useState('');
  const isClientRole = role === 'client';

  const myConversations = useMemo(() => {
    return conversations
      .filter((c) => {
        if (!user?.id) return false;
        if (role === 'admin') return true;
        return isClientRole
          ? String(c.clientId) === String(user.id)
          : String(c.consultantId) === String(user.id);
      })
      .sort((a, b) => {
        const ta = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
        const tb = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
        return tb - ta;
      });
  }, [conversations, user, role, isClientRole]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return myConversations;
    return myConversations.filter((c) => {
      const partnerName = isClientRole ? c.consultantName : c.clientName;
      const thought = thoughts.find((t) => t.id === c.thinkId);
      return (
        partnerName?.toLowerCase().includes(q) ||
        c.thinkId?.toLowerCase().includes(q) ||
        thought?.title?.toLowerCase().includes(q) ||
        thought?.category?.toLowerCase().includes(q)
      );
    });
  }, [myConversations, searchQuery, isClientRole, thoughts]);

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <AppHeader title="Messages" />

      <View style={styles.topArea}>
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
            placeholder="Search consultations or people..."
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')}>
              <X size={16} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.liveRow}>
          <View style={styles.liveLeft}>
            <View
              style={[
                styles.socketDot,
                { backgroundColor: isSocketConnected ? '#10b981' : '#f59e0b' },
              ]}
            />
            <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '600' }}>
              {isSocketConnected ? 'Real-time sync connected' : 'Connecting real-time sync...'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/calls')}
            style={styles.callLogsLink}
            hitSlop={6}
          >
            <PhoneCall size={13} color={palette.accent} />
            <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '700' }}>
              Call History
            </Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.accent} />
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonCardList variant="conversation" count={4} />
          ) : isError ? (
            <QueryStateCard
              mode="error"
              title="Unable to load messages"
              message={(error as Error)?.message}
              onRetry={() => { refetch(); }}
            />
          ) : (
            <EmptyState
              icon={<MessageSquare size={24} color={palette.accent} />}
              title="No active consultation chats"
              description={
                isClientRole
                  ? 'Tap the + button on Home to share a thought. Once a consultant accepts it, your 1-on-1 chat room appears here.'
                  : 'Accept a client OverThink from the Feed tab to open a consultation room.'
              }
              actionLabel={isClientRole ? 'Go to Home' : 'Browse Feed'}
              onAction={() => router.push('/(tabs)')}
            />
          )
        }
        renderItem={({ item }) => {
          const partnerId = isClientRole ? item.consultantId : item.clientId;
          const partnerName = isClientRole ? item.consultantName : item.clientName;
          const partnerAvatar = isClientRole ? item.consultantAvatar : item.clientAvatar;
          const isOnline = isUserOnline(partnerId);
          const isTyping = Boolean(typingByConv[item.id]);
          const thought = thoughts.find((t) => t.id === item.thinkId);

          const chatMsgs = (item.messages || []).filter((m) => !m.isProblemPost);
          const lastMsg = chatMsgs[chatMsgs.length - 1];
          const unreadCount = chatMsgs.filter(
            (m) =>
              m.messageType !== 'call' &&
              m.senderId &&
              user?.id &&
              String(m.senderId) !== String(user.id) &&
              !m.isRead
          ).length;

          return (
            <Pressable
              onPress={() => router.push(`/chat/${item.id}`)}
              style={({ pressed }) => [
                styles.convCard,
                {
                  backgroundColor: palette.card,
                  borderColor: unreadCount > 0 ? palette.accent : palette.border,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              <UserAvatar
                src={partnerAvatar}
                name={partnerName}
                role={isClientRole ? 'consultant' : 'client'}
                size="md"
                showOnline={isOnline}
              />

              <View style={styles.convBody}>
                <View style={styles.convTop}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.partnerName, { color: palette.text }]} numberOfLines={1}>
                      {partnerName}
                    </Text>
                    {isClientRole ? <VerifiedBadge size="xs" /> : null}
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {timeAgo(lastMsg?.createdAt || item.updatedAt || item.createdAt)}
                  </Text>
                </View>

                {thought?.title ? (
                  <Text
                    style={{ color: palette.accent, fontSize: 11.5, fontWeight: '700' }}
                    numberOfLines={1}
                  >
                    {thought.title}
                  </Text>
                ) : null}

                <View style={styles.convBottom}>
                  <Text
                    style={[
                      styles.preview,
                      {
                        color: isTyping ? palette.accent : palette.textSecondary,
                        fontWeight: isTyping || unreadCount > 0 ? '700' : '400',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {isTyping
                      ? 'Typing...'
                      : lastMsg?.text || 'Tap to open consultation room'}
                  </Text>

                  {unreadCount > 0 ? (
                    <View style={[styles.unreadBadge, { backgroundColor: palette.accent }]}>
                      <Text style={styles.unreadText}>{unreadCount}</Text>
                    </View>
                  ) : (
                    <StatusBadge status={thought?.status || item.status} />
                  )}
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
  topArea: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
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
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 2,
  },
  liveLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callLogsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  socketDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  listContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 28,
  },
  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.xl,
    borderWidth: 1,
  },
  convBody: {
    flex: 1,
    gap: 4,
  },
  convTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  partnerName: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  convBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  preview: {
    flex: 1,
    fontSize: 12.5,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '900',
  },
});
