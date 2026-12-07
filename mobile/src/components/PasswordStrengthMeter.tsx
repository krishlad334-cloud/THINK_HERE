import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';

export function PasswordStrengthMeter({ password = '' }: { password: string }) {
  const { palette } = useTheme();
  if (!password) return null;

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['#ef4444', '#f59e0b', '#0891b2', '#10b981'];
  const levelIdx = Math.max(0, Math.min(3, score - 1));
  const activeColor = colors[levelIdx];

  return (
    <View style={styles.wrap}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((idx) => (
          <View
            key={idx}
            style={[
              styles.bar,
              {
                backgroundColor: idx < score ? activeColor : palette.border,
              },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: activeColor }]}>
        Password strength: {labels[levelIdx]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 5,
    marginTop: 2,
  },
  bars: {
    flexDirection: 'row',
    gap: 6,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 99,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});
