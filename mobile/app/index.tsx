import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { OverThinkLogo } from '@/components/OverThinkLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export default function SplashRoute() {
  const router = useRouter();
  const { palette } = useTheme();
  const { isAuthenticated, isAuthLoading, hasSeenOnboarding, role, user } = useAuth();

  useEffect(() => {
    if (isAuthLoading) return;

    const timer = setTimeout(() => {
      if (isAuthenticated) {
        if (role === 'consultant' && !user?.assessmentPassed) {
          router.replace('/assessment');
        } else {
          router.replace('/(tabs)');
        }
      } else if (!hasSeenOnboarding) {
        router.replace('/onboarding');
      } else {
        router.replace('/(auth)/login');
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [hasSeenOnboarding, isAuthLoading, isAuthenticated, role, router, user?.assessmentPassed]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Animated.View entering={FadeIn.duration(400)} style={styles.center}>
        <OverThinkLogo size="lg" showWordmark={false} />

        <Text style={[styles.brand, { color: palette.text }]}>
          Over<Text style={{ color: palette.accent }}>Think</Text>
        </Text>

        <Text style={[styles.tagline, { color: palette.textMuted }]}>
          Think clearly. Move forward.
        </Text>
      </Animated.View>

      <View style={styles.footer}>
        <ActivityIndicator size="small" color={palette.accent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  center: {
    alignItems: 'center',
    gap: 10,
  },
  brand: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 6,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    position: 'absolute',
    bottom: 56,
  },
});
