import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getChatStatusConfig } from '@/constants/chat';
import { useTheme } from '@/contexts/ThemeContext';

export function StatusBadge({
  status,
  pendingLabel,
}: {
  status?: string;
  pendingLabel?: string;
}) {
  const { isDark } = useTheme();
  const cfg = getChatStatusConfig(status);
  const label =
    (status === 'pending' || status === 'pending_human') && pendingLabel
      ? pendingLabel
      : cfg.label;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: isDark ? cfg.bgDark : cfg.bgLight,
          borderColor: isDark ? cfg.borderDark : cfg.borderLight,
        },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: cfg.dotColor }]} />
      <Text
        style={[
          styles.text,
          { color: isDark ? cfg.textDark : cfg.textLight },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
