import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { OverThinkLogo } from '@/components/OverThinkLogo';
import { useAuth } from '@/contexts/AuthContext';
import { BRAND_COLORS } from '@/theme/tokens';

export default function SplashRoute() {
  const router = useRouter();
  const { isAuthenticated, isAuthLoading, hasSeenOnboarding, role, user } = useAuth();

  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1.12, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [pulse]);

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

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
    }, 1100);

    return () => clearTimeout(timer);
  }, [hasSeenOnboarding, isAuthLoading, isAuthenticated, role, router, user?.assessmentPassed]);

  return (
    <LinearGradient
      colors={[BRAND_COLORS.bgDark, '#120E29', BRAND_COLORS.bgDark]}
      style={styles.container}
    >
      <Animated.View style={[styles.orbPurple, glowStyle]} />
      <Animated.View style={[styles.orbTeal, glowStyle]} />

      <Animated.View entering={FadeIn.duration(500)} style={styles.center}>
        <View style={styles.logoCard}>
          <OverThinkLogo size="lg" showWordmark={false} forceDark />
        </View>

        <Animated.Text entering={FadeInDown.delay(150).duration(450)} style={styles.brand}>
          Over<Text style={{ color: BRAND_COLORS.brandSecondary }}>Think</Text>
        </Animated.Text>

        <Animated.Text entering={FadeInDown.delay(260).duration(450)} style={styles.tagline}>
          Every Thought Deserves a Solution
        </Animated.Text>

        <View style={styles.badge}>
          <Text style={styles.badgeText}>24-Hour Human & AI Consultation Network</Text>
        </View>
      </Animated.View>

      <View style={styles.footer}>
        <ActivityIndicator size="small" color={BRAND_COLORS.brandSecondary} />
        <Text style={styles.loadingText}>
          {isAuthLoading ? 'Restoring secure session...' : 'Launching workspace...'}
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  orbPurple: {
    position: 'absolute',
    top: '18%',
    left: '-15%',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
  },
  orbTeal: {
    position: 'absolute',
    bottom: '16%',
    right: '-15%',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(94, 234, 212, 0.14)',
  },
  center: {
    alignItems: 'center',
    gap: 12,
  },
  logoCard: {
    padding: 14,
    borderRadius: 28,
    backgroundColor: 'rgba(21, 18, 43, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    marginBottom: 8,
  },
  brand: {
    fontSize: 36,
    fontWeight: '900',
    color: '#F5F3FF',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    color: '#A9A4C8',
  },
  badge: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(94, 234, 212, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.3)',
  },
  badgeText: {
    color: BRAND_COLORS.brandSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    position: 'absolute',
    bottom: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#A9A4C8',
    fontSize: 12,
    fontWeight: '600',
  },
});
