import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BRAND_COLORS } from '@/theme/tokens';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  role?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showOnline?: boolean;
  rounded?: 'full' | 'xl';
}

const SIZES = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 52,
  xl: 68,
  '2xl': 88,
};

export function UserAvatar({
  src,
  name,
  role = 'client',
  size = 'md',
  showOnline = false,
  rounded = 'full',
}: UserAvatarProps) {
  const dim = SIZES[size];
  const radius = rounded === 'full' ? dim / 2 : Math.round(dim * 0.28);
  const initials = (name || 'OT')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const bg = role === 'consultant' ? BRAND_COLORS.brandNavy : BRAND_COLORS.brandCyan;

  return (
    <View style={[styles.container, { width: dim, height: dim }]}>
      {src ? (
        <Image
          source={{ uri: src }}
          style={{
            width: dim,
            height: dim,
            borderRadius: radius,
            backgroundColor: '#e2e8f0',
          }}
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: dim,
              height: dim,
              borderRadius: radius,
              backgroundColor: bg,
            },
          ]}
        >
          <Text
            style={[
              styles.initials,
              { fontSize: Math.max(10, Math.round(dim * 0.36)) },
            ]}
          >
            {initials || 'OT'}
          </Text>
        </View>
      )}
      {showOnline && (
        <View
          style={[
            styles.onlineDot,
            {
              width: Math.max(9, Math.round(dim * 0.26)),
              height: Math.max(9, Math.round(dim * 0.26)),
              borderRadius: 99,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#ffffff',
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
});
