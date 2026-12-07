import { BadgeCheck } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BRAND_COLORS } from '@/theme/tokens';

export function VerifiedBadge({
  showLabel = false,
  size = 'sm',
}: {
  showLabel?: boolean;
  size?: 'xs' | 'sm' | 'md';
}) {
  const iconSize = size === 'xs' ? 13 : size === 'md' ? 18 : 15;
  if (!showLabel) {
    return (
      <BadgeCheck
        size={iconSize}
        color="#ffffff"
        fill={BRAND_COLORS.brandCyan}
      />
    );
  }
  return (
    <View style={styles.pill}>
      <BadgeCheck size={iconSize} color="#ffffff" fill={BRAND_COLORS.brandCyan} />
      <Text style={styles.label}>Verified</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfeff',
    borderWidth: 1,
    borderColor: '#a5f3fc',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0e7490',
  },
});
