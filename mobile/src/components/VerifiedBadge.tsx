import { BadgeCheck } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';

export function VerifiedBadge({
  showLabel = false,
  size = 'sm',
}: {
  showLabel?: boolean;
  size?: 'xs' | 'sm' | 'md';
}) {
  const { palette } = useTheme();
  const iconSize = size === 'xs' ? 13 : size === 'md' ? 18 : 15;
  if (!showLabel) {
    return (
      <BadgeCheck
        size={iconSize}
        color={palette.surface}
        fill={palette.accent}
      />
    );
  }
  return (
    <View style={styles.pill}>
      <BadgeCheck size={iconSize} color={palette.surface} fill={palette.accent} />
      <Text style={[styles.label, { color: palette.textSecondary }]}>Verified</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
