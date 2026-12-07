import { AlertTriangle } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';
import { AppButton } from './AppButton';

interface QueryStateCardProps {
  mode: 'loading' | 'error';
  title?: string;
  message?: string;
  onRetry?: () => void;
}

/**
 * Shared loading and error state card with retry support for mobile workspace screens.
 */
export function QueryStateCard({ mode, title, message, onRetry }: QueryStateCardProps) {
  const { palette } = useTheme();

  if (mode === 'loading') {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <ActivityIndicator size="small" color={palette.accent} />
        <Text style={[styles.title, { color: palette.text }]}>
          {title || 'Loading workspace...'}
        </Text>
        <Text style={[styles.desc, { color: palette.textMuted }]}>
          {message || 'Syncing live data from OverThink servers.'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.danger },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.dangerSoft }]}>
        <AlertTriangle size={22} color={palette.danger} />
      </View>
      <Text style={[styles.title, { color: palette.text }]}>
        {title || 'Could not load data'}
      </Text>
      <Text style={[styles.desc, { color: palette.textMuted }]}>
        {message || 'Please check your internet connection or wait a moment for the server to wake up.'}
      </Text>
      {onRetry ? (
        <AppButton
          title="Try Again"
          onPress={onRetry}
          size="sm"
          style={{ marginTop: 8 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  desc: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 300,
  },
});
