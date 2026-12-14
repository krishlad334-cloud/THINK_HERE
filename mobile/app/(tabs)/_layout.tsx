import { Tabs, useRouter, useSegments } from 'expo-router';
import {
  BarChart3,
  Briefcase,
  Compass,
  FileSearch,
  FolderKanban,
  Home,
  Lightbulb,
  MessageSquare,
  User as UserIcon,
} from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useConversationsQuery, useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { isClientThought } from '@/utils/thoughtFilters';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { t } = useLanguage();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const segments = useSegments();
  const router = useRouter();
  const lastBackPressRef = useRef(0);
  const { data: conversations = [] } = useConversationsQuery();
  const { data: thoughts = [] } = useThoughtsQuery();

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const segs = segments as string[];
      if (segs[0] !== '(tabs)') return false;
      const activeTab = segs[1] || 'index';
      if (activeTab !== 'index') {
        router.navigate('/(tabs)');
        return true;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        return false;
      }
      lastBackPressRef.current = now;
      showToast('Exit OverThink', 'Press back again to exit.', 'info');
      return true;
    });
    return () => sub.remove();
  }, [router, segments, showToast]);

  const isStaff = role === 'consultant' || role === 'admin';

  const thoughtsBadgeCount = isStaff
    ? thoughts.filter((t) => t.status === 'pending' || t.status === 'pending_human').length
    : thoughts.filter(
        (t) => isClientThought(t, user) && (t.status === 'accepted' || t.status === 'answered')
      ).length;

  const unreadMessagesCount = conversations.reduce((sum, conv) => {
    const unreadInConv = (conv.messages || []).filter(
      (m) =>
        m.messageType !== 'call' &&
        m.senderId &&
        user?.id &&
        String(m.senderId) !== String(user.id) &&
        !m.isRead
    ).length;
    return sum + unreadInConv;
  }, 0);

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.tabBarBg,
          borderTopColor: palette.tabBarBorder,
          borderTopWidth: 1,
          height: 58 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isStaff ? t('tabFeed') : t('tabHome'),
          tabBarIcon: ({ color, size }) =>
            isStaff ? <FileSearch size={size - 1} color={color} /> : <Home size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="thoughts"
        options={{
          title: isStaff ? t('tabConsults') : t('tabThoughts'),
          tabBarBadge: thoughtsBadgeCount > 0 ? thoughtsBadgeCount : undefined,
          tabBarIcon: ({ color, size }) =>
            isStaff ? (
              <FolderKanban size={size - 1} color={color} />
            ) : (
              <Lightbulb size={size - 1} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: t('tabMessages'),
          tabBarBadge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
          tabBarIcon: ({ color, size }) => <MessageSquare size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: isStaff ? t('tabAnalytics') : t('tabExplore'),
          tabBarIcon: ({ color, size }) =>
            isStaff ? (
              <BarChart3 size={size - 1} color={color} />
            ) : (
              <Compass size={size - 1} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabProfile'),
          tabBarIcon: ({ color, size }) =>
            isStaff ? <Briefcase size={size - 1} color={color} /> : <UserIcon size={size - 1} color={color} />,
        }}
      />
    </Tabs>
  );
}
