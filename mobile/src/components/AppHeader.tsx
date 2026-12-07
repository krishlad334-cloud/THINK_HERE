import { useRouter } from 'expo-router';
import { Bell, Moon, PhoneCall, Sun } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useNotificationsQuery } from '@/hooks/useWorkspaceData';
import { BRAND_COLORS } from '@/theme/tokens';
import { OverThinkLogo } from './OverThinkLogo';
import { UserAvatar } from './UserAvatar';

export function AppHeader({ title }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useTheme();
  const { user, role } = useAuth();
  const { data: notifications = [] } = useNotificationsQuery();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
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
      <View style={styles.left}>
        {title ? (
          <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          <OverThinkLogo size="sm" />
        )}
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={toggleTheme}
          style={[styles.iconBtn, { backgroundColor: palette.surfaceSecondary }]}
          hitSlop={6}
        >
          {isDark ? (
            <Sun size={18} color={BRAND_COLORS.accentYellow} />
          ) : (
            <Moon size={18} color={palette.textSecondary} />
          )}
        </Pressable>

        <Pressable
          onPress={() => router.push('/calls')}
          style={[styles.iconBtn, { backgroundColor: palette.surfaceSecondary }]}
          hitSlop={6}
        >
          <PhoneCall size={18} color={palette.textSecondary} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/notifications')}
          style={[styles.iconBtn, { backgroundColor: palette.surfaceSecondary }]}
          hitSlop={6}
        >
          <Bell size={18} color={palette.textSecondary} />
          {unreadCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: palette.accent }]}>
              <Text style={styles.badgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable onPress={() => router.push('/(tabs)/profile')} hitSlop={6}>
          <UserAvatar
            src={user?.avatar}
            name={user?.name}
            role={role}
            size="sm"
            showOnline
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  left: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
  },
});
