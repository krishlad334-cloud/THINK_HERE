import { useRouter } from 'expo-router';
import { PhoneCall, Search, MessageSquare, X } from 'lucide-react-native';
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
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { useConversationsQuery, useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { timeAgo } from '@/utils/formatters';

export default function MessagesTab() {
  const router = useRouter();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user, role } = useAuth();
  const { isUserOnline, typingByConv } = useSocket();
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
      <AppHeader title={t('messagesTitle')} />

      <View style={styles.topArea}>
        <View style={styles.searchRow}>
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
              placeholder={t('searchConversations')}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')}>
                <X size={16} color={palette.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={() => router.push('/calls')}
            style={[
              styles.callsIconBtn,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
            accessibilityLabel={t('callsShortLabel')}
          >
            <PhoneCall size={18} color={palette.textSecondary} />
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
              title={t('noChatsTitle')}
              description={isClientRole ? t('noChatsClientDesc') : t('noChatsStaffDesc')}
              actionLabel={isClientRole ? t('startConsultationCta') : t('browseFeed')}
              onAction={() => router.push(isClientRole ? '/thought/new' : '/(tabs)')}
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
                  borderColor: palette.border,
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
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {timeAgo(lastMsg?.createdAt || item.updatedAt || item.createdAt)}
                  </Text>
                </View>

                {thought?.title ? (
                  <Text
                    style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '600' }}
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
                        color: isTyping ? palette.accent : palette.textMuted,
                        fontWeight: isTyping || unreadCount > 0 ? '600' : '400',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {isTyping
                      ? 'Typing...'
                      : lastMsg?.text || 'Tap to open chat'}
                  </Text>

                  {unreadCount > 0 ? (
                    <View style={[styles.unreadBadge, { backgroundColor: palette.primary }]}>
                      <Text style={[styles.unreadText, { color: palette.primaryText }]}>
                        {unreadCount}
                      </Text>
                    </View>
                  ) : null}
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
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  callsIconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
